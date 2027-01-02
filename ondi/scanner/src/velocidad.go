// «Velocidad real» (1.10, Christian 1/1/2027): cuánto pasa de verdad entre dos puntos de la misma red, sin internet.
//   - Entre dos compus con Ondi Scanner: una «espera» (abre el puerto 47811 y muestra un código) y la otra mide.
//   - Desde el celular: con «Usar desde el celular» prendido, el teléfono mide su wifi contra esta compu (velCelHTTP).
//
// Seguridad: el puerto se abre solo cuando se pide y se cierra a los 10 minutos; hace falta el código; cinco errores lo
// cierran; solo acepta direcciones de redes privadas, y lo que viaja son ceros y unos al azar: nada de la compu.
package main

import (
	"bufio"
	"context"
	"crypto/rand"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net"
	"net/http"
	"regexp"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

const (
	PUERTO_VEL = 47811
	velHilos   = 4
	velSaludo  = "ONDIVEL1"
)

var velSeg = 5 * time.Second // lo que se mide en cada sentido, después de medio segundo de arranque

var vel struct {
	sync.Mutex
	ln     net.Listener
	udp    net.PacketConn
	codigo string
	fallos int
	hasta  time.Time
	usada  string // la última compu que midió contra esta
}

var relleno = func() []byte { b := make([]byte, 256<<10); rand.Read(b); return b }()

func privada(a net.Addr) bool {
	h, _, _ := net.SplitHostPort(a.String())
	ip := net.ParseIP(h)
	return ip != nil && (ip.IsPrivate() || ip.IsLoopback() || ip.IsLinkLocalUnicast())
}

func velEstado() map[string]any {
	vel.Lock()
	defer vel.Unlock()
	if vel.ln == nil {
		return map[string]any{"on": false}
	}
	ips := []string{}
	for _, r := range misRedes() {
		ips = append(ips, r.IP)
	}
	return map[string]any{"on": true, "codigo": vel.codigo, "ips": ips, "usada": vel.usada, "equipo": nombreEquipo()}
}

func velPrender(puerto int) error {
	vel.Lock()
	defer vel.Unlock()
	vel.hasta = time.Now().Add(10 * time.Minute)
	if vel.ln != nil {
		return nil
	}
	ln, err := net.Listen("tcp4", fmt.Sprintf(":%d", puerto))
	if err != nil {
		return errors.New("Otro programa está usando el puerto de la medición. Cerrá el otro Ondi Scanner y probá de nuevo.")
	}
	vel.ln, vel.codigo, vel.fallos, vel.usada = ln, azar6(), 0, ""
	vel.udp, _ = net.ListenPacket("udp4", fmt.Sprintf(":%d", ln.Addr().(*net.TCPAddr).Port))
	go func() {
		for {
			c, err := ln.Accept()
			if err != nil {
				return
			}
			if !privada(c.RemoteAddr()) {
				c.Close()
				continue
			}
			go velAtender(c)
		}
	}()
	if u := vel.udp; u != nil { // «¿hay alguien esperando?»: contesta solo el nombre
		go func() {
			b := make([]byte, 64)
			for {
				n, a, err := u.ReadFrom(b)
				if err != nil {
					return
				}
				if privada(a) && string(b[:n]) == velSaludo+"?" {
					u.WriteTo([]byte(velSaludo+" "+nombreEquipo()), a)
				}
			}
		}()
	}
	go func() {
		for range time.Tick(5 * time.Second) {
			vel.Lock()
			otro, vencio := vel.ln != ln, time.Now().After(vel.hasta)
			vel.Unlock()
			if otro {
				return
			}
			if vencio {
				velApagar()
				return
			}
		}
	}()
	return nil
}

func velApagar() {
	vel.Lock()
	defer vel.Unlock()
	if vel.ln != nil {
		vel.ln.Close()
	}
	if vel.udp != nil {
		vel.udp.Close()
	}
	vel.ln, vel.udp, vel.codigo = nil, nil, ""
}

// manda relleno hasta que pase el tiempo; recibe contando. Lo que vale es lo que llegó, así que siempre cuenta el que recibe.
func velMandar(c net.Conn, d time.Duration) {
	c.SetDeadline(time.Now().Add(d + 3*time.Second))
	for t0 := time.Now(); time.Since(t0) < d; {
		if _, err := c.Write(relleno); err != nil {
			return
		}
	}
	if t, ok := c.(*net.TCPConn); ok {
		t.CloseWrite()
	}
}

func velRecibir(c io.Reader, n *atomic.Int64) {
	b := make([]byte, 256<<10)
	for {
		k, err := c.Read(b)
		n.Add(int64(k))
		if err != nil {
			return
		}
	}
}

// el que espera: «ONDIVEL1 código modo nombre». Modos: eco (latencia), baja (manda) y sube (recibe y dice cuánto llegó)
func velAtender(c net.Conn) {
	defer c.Close()
	c.SetDeadline(time.Now().Add(5 * time.Second))
	rd := bufio.NewReaderSize(c, 4096)
	ln, err := rd.ReadSlice('\n')
	f := strings.Fields(string(ln))
	if err != nil || len(f) < 3 || f[0] != velSaludo {
		return
	}
	vel.Lock()
	bien := igual(f[1], vel.codigo)
	if !bien {
		if vel.fallos++; vel.fallos >= 5 {
			go velApagar()
		}
	} else {
		vel.hasta = time.Now().Add(10 * time.Minute)
		if len(f) > 3 {
			vel.usada = limpio(strings.Join(f[3:], " "))
		}
	}
	vel.Unlock()
	if !bien {
		time.Sleep(500 * time.Millisecond)
		fmt.Fprintln(c, "NO")
		return
	}
	fmt.Fprintln(c, "OK", nombreEquipo())
	d := velSeg + 500*time.Millisecond
	switch f[2] {
	case "eco":
		c.SetDeadline(time.Now().Add(4 * d))
		b := make([]byte, 1)
		for {
			if _, err := io.ReadFull(rd, b); err != nil {
				return
			}
			if _, err := c.Write(b); err != nil {
				return
			}
		}
	case "baja":
		velMandar(c, d)
	case "sube": // va diciendo cuánto lleva recibido, diez veces por segundo
		c.SetDeadline(time.Now().Add(d + 4*time.Second))
		var n atomic.Int64
		fin := make(chan struct{})
		go func() { velRecibir(rd, &n); close(fin) }()
		t := time.NewTicker(100 * time.Millisecond)
		defer t.Stop()
		b := make([]byte, 8)
		for {
			select {
			case <-fin:
				return
			case <-t.C:
				binary.BigEndian.PutUint64(b, uint64(n.Load()))
				if _, err := c.Write(b); err != nil {
					return
				}
			}
		}
	}
}

func velConectar(ctx context.Context, dir, cod, modo string) (net.Conn, *bufio.Reader, string, error) {
	c, err := (&net.Dialer{Timeout: 4 * time.Second}).DialContext(ctx, "tcp4", dir)
	if err != nil {
		return nil, nil, "", errors.New("No contesta. Fijate que en la otra compu esté puesto «Esperar la medición», que estén en la misma red y que su firewall deje entrar a Ondi Scanner.")
	}
	c.SetDeadline(time.Now().Add(5 * time.Second))
	fmt.Fprintln(c, velSaludo, cod, modo, nombreEquipo())
	rd := bufio.NewReader(c)
	ln, _ := rd.ReadString('\n')
	if !strings.HasPrefix(ln, "OK") {
		c.Close()
		return nil, nil, "", errors.New("Ese código no es. Fijate el que muestra la otra compu.")
	}
	return c, rd, limpio(strings.TrimSpace(ln[2:])), nil
}

// la latencia: un byte que va y vuelve; devuelve la mediana en ms mientras dure «d»
func velEco(c net.Conn, rd io.Reader, d time.Duration) float64 {
	L, b := []float64{}, []byte{1}
	for t0 := time.Now(); time.Since(t0) < d; time.Sleep(20 * time.Millisecond) {
		t := time.Now()
		c.SetDeadline(t.Add(3 * time.Second))
		if _, err := c.Write(b); err != nil {
			break
		}
		if _, err := io.ReadFull(rd, b); err != nil {
			break
		}
		L = append(L, float64(time.Since(t).Microseconds())/1000)
	}
	if len(L) == 0 {
		return -1
	}
	sort.Float64s(L)
	return math.Round(L[len(L)/2]*100) / 100
}

type velRes struct {
	Otra  string  `json:"otra"`
	Baja  float64 `json:"baja"` // Mb/s, de la otra a esta
	Sube  float64 `json:"sube"`
	Eco   float64 `json:"eco"`   // ms sin carga
	Carga float64 `json:"carga"` // ms con la red llena
}

// mide un sentido: «total» dice cuántos bytes llegaron hasta ahora. No cuenta el arranque (medio segundo)
func velContar(ctx context.Context, total func() int64, paso func(float64)) float64 {
	t := time.NewTicker(250 * time.Millisecond)
	defer t.Stop()
	t0 := time.Now()
	var b0, ba int64
	var ti, ta time.Time
	for {
		select {
		case <-ctx.Done():
			return 0
		case <-t.C:
		}
		n, h := total(), time.Now()
		if ti.IsZero() {
			if h.Sub(t0) >= 500*time.Millisecond {
				b0, ba, ti, ta = n, n, h, h
			}
			continue
		}
		paso(float64(n-ba) * 8 / 1e6 / h.Sub(ta).Seconds())
		ba, ta = n, h
		if h.Sub(t0) >= velSeg {
			return float64(n-b0) * 8 / 1e6 / h.Sub(ti).Seconds()
		}
	}
}

func medirVel(ctx context.Context, dir, cod string, emitir func(any) error) (velRes, error) {
	var R velRes
	ec, er, otra, err := velConectar(ctx, dir, cod, "eco")
	if err != nil {
		return R, err
	}
	defer ec.Close()
	R.Otra, R.Eco = otra, velEco(ec, er, 600*time.Millisecond)
	emitir(map[string]any{"fase": "eco", "otra": otra, "eco": R.Eco})
	for _, modo := range []string{"baja", "sube"} {
		C, tot := []net.Conn{}, make([]atomic.Int64, velHilos)
		cerrar := func() {
			for _, c := range C {
				c.Close()
			}
		}
		for i := 0; i < velHilos; i++ {
			c, rd, _, err := velConectar(ctx, dir, cod, modo)
			if err != nil {
				cerrar()
				return R, err
			}
			c.SetDeadline(time.Now().Add(velSeg + 5*time.Second))
			C = append(C, c)
			if modo == "baja" {
				go velRecibir(rd, &tot[i])
			} else {
				go velMandar(c, velSeg+500*time.Millisecond)
				go func() {
					for b := make([]byte, 8); ; {
						if _, err := io.ReadFull(rd, b); err != nil {
							return
						}
						tot[i].Store(int64(binary.BigEndian.Uint64(b)))
					}
				}()
			}
		}
		carga := make(chan float64, 1)
		go func() { time.Sleep(700 * time.Millisecond); carga <- velEco(ec, er, velSeg-1500*time.Millisecond) }()
		v := velContar(ctx, func() (n int64) {
			for i := range tot {
				n += tot[i].Load()
			}
			return
		}, func(x float64) { emitir(map[string]any{"fase": modo, "mbps": math.Round(x*10) / 10}) })
		R.Carga = max(R.Carga, <-carga)
		cerrar()
		if ctx.Err() != nil {
			return R, ctx.Err()
		}
		if v = math.Round(v*10) / 10; modo == "baja" {
			R.Baja = v
		} else {
			R.Sube = v
		}
	}
	return R, nil
}

// las compus de la red que están esperando (por cada placa, a la dirección de difusión)
func velBuscar(puerto int, d time.Duration) []map[string]string {
	u, err := net.ListenPacket("udp4", ":0")
	if err != nil {
		return nil
	}
	defer u.Close()
	mias := misIPs()
	difundir(u, puerto)
	u.SetReadDeadline(time.Now().Add(d))
	out, ya, b := []map[string]string{}, map[string]bool{}, make([]byte, 256)
	for {
		n, a, err := u.ReadFrom(b)
		if err != nil {
			return out
		}
		ip, _, _ := net.SplitHostPort(a.String())
		if s := string(b[:n]); strings.HasPrefix(s, velSaludo+" ") && !ya[ip] && !mias[ip] && privada(a) {
			ya[ip] = true
			out = append(out, map[string]string{"ip": ip, "nombre": limpio(s[len(velSaludo)+1:])})
		}
	}
}

func difundir(u net.PacketConn, puerto int) {
	P, _ := net.Interfaces()
	for _, p := range P {
		if p.Flags&net.FlagUp == 0 || p.Flags&net.FlagBroadcast == 0 {
			continue
		}
		A, _ := p.Addrs()
		for _, a := range A {
			if n, ok := a.(*net.IPNet); ok && n.IP.To4() != nil && len(n.Mask) == 4 {
				ip := n.IP.To4()
				u.WriteTo([]byte(velSaludo+"?"), &net.UDPAddr{IP: net.IPv4(ip[0]|^n.Mask[0], ip[1]|^n.Mask[1], ip[2]|^n.Mask[2], ip[3]|^n.Mask[3]), Port: puerto})
			}
		}
	}
}

var reCod = regexp.MustCompile(`^\d{6}$`)

// POST {"accion": "esperar" | "parar" | "estado" | "buscar" | "medir", "ip", "codigo"}
func velocidadHTTP(w http.ResponseWriter, r *http.Request) {
	var d struct{ Accion, IP, Codigo string }
	json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<12)).Decode(&d)
	switch d.Accion {
	case "esperar":
		if err := velPrender(PUERTO_VEL); err != nil {
			jsonW(w, map[string]string{"error": err.Error()}, 200)
			return
		}
	case "parar":
		velApagar()
	case "buscar":
		jsonW(w, velBuscar(PUERTO_VEL, 1200*time.Millisecond), 200)
		return
	case "medir":
		x := net.ParseIP(strings.TrimSpace(d.IP)).To4()
		if x == nil || !(x.IsPrivate() || x.IsLoopback() || x.IsLinkLocalUnicast()) || !reCod.MatchString(d.Codigo) {
			jsonW(w, map[string]string{"error": "Poné la IP de la otra compu y el código de 6 números que muestra."}, 400)
			return
		}
		w.Header().Set("Content-Type", "application/x-ndjson; charset=utf-8")
		fl, _ := w.(http.Flusher)
		enc := json.NewEncoder(w)
		var mu sync.Mutex
		emitir := func(v any) error {
			mu.Lock()
			defer mu.Unlock()
			err := enc.Encode(v)
			if fl != nil {
				fl.Flush()
			}
			return err
		}
		R, err := medirVel(r.Context(), fmt.Sprintf("%s:%d", x, PUERTO_VEL), d.Codigo, emitir)
		if err != nil {
			emitir(map[string]string{"error": err.Error()})
			return
		}
		emitir(map[string]any{"fase": "fin", "r": R})
		return
	}
	jsonW(w, velEstado(), 200)
}

// El wifi del celular contra esta compu, desde el navegador del teléfono. GET: la compu manda durante velSeg.
// POST: el teléfono manda y la compu contesta cuánto llegó y en cuánto tiempo.
func velCelHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if r.Method == http.MethodPost {
		var n atomic.Int64
		t0 := time.Now()
		velRecibir(http.MaxBytesReader(w, r.Body, 64<<20), &n)
		jsonW(w, map[string]any{"bytes": n.Load(), "seg": time.Since(t0).Seconds()}, 200)
		return
	}
	w.Header().Set("Content-Type", "application/octet-stream")
	for t0 := time.Now(); time.Since(t0) < velSeg+500*time.Millisecond && r.Context().Err() == nil; {
		if _, err := w.Write(relleno); err != nil {
			return
		}
	}
}
