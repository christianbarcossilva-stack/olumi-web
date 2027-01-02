// «¿Dónde se corta?» (1.10, Christian 1/1/2027): el camino hasta internet (o hasta cualquier dirección), salto por salto,
// una vuelta por segundo, con lo que se pierde y lo que tarda en cada uno, y una conclusión en palabras. Sin permisos de
// administrador: cada sistema manda el mismo ping de siempre, pero con un límite de saltos (camino_<sistema>.go).
package main

import (
	"context"
	"encoding/json"
	"math"
	"net"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	saltosMax  = 24
	vueltasMax = 600 // diez minutos
)

// lo que contestó un ping con límite de saltos: quién, en cuánto y si era el destino
type eco struct {
	IP    string
	Ms    float64
	Llego bool
	OK    bool
	Corta bool // contestó «de acá no hay camino»: el router anda, pero no tiene salida
}

type salto struct {
	N        int       `json:"n"`
	IP       string    `json:"ip,omitempty"`
	Nombre   string    `json:"nombre,omitempty"`
	Env      int       `json:"env"`
	Perdidos int       `json:"perdidos"`
	Ult      []float64 `json:"ult"` // los últimos 40 (-1: no contestó)
	Prom     float64   `json:"prom"`
	Min      float64   `json:"min"`
	Max      float64   `json:"max"`
	Destino  bool      `json:"destino,omitempty"`
	suma     float64
}

func (s *salto) anotar(e eco) {
	s.Env++
	v := -1.0
	if e.OK {
		v = math.Round(e.Ms*10) / 10
		s.IP, s.Destino = e.IP, e.Llego
		k := s.Env - s.Perdidos
		if k == 1 || v < s.Min {
			s.Min = v
		}
		s.Max = max(s.Max, v)
		s.suma += v
		s.Prom = math.Round(s.suma/float64(k)*10) / 10
	} else {
		s.Perdidos++
	}
	if s.Ult = append(s.Ult, v); len(s.Ult) > 40 {
		s.Ult = s.Ult[len(s.Ult)-40:]
	}
}
func (s salto) perdida() float64 {
	if s.Env == 0 {
		return 0
	}
	return 100 * float64(s.Perdidos) / float64(s.Env)
}

// La conclusión. Un salto del medio que no contesta no es un corte: muchos routers no contestan, o contestan poco, y dejan
// pasar todo. Solo cuenta lo que se pierde desde un salto y se sigue perdiendo en todos los que vienen después.
//   - red: no llega (o pierde) ya en el primer salto · router: el router contesta y de ahí no sale · operador: se corta o pierde más allá
//   - lento, wifi (el primer salto ya tarda), dns, callado (el destino no contesta el ping pero la web anda), bien
func veredicto(S []salto, dns, web bool) (id string, en int) {
	if len(S) == 0 || S[0].Env < 5 {
		return "", 0
	}
	ult, resp := S[len(S)-1], []salto{}
	for _, s := range S {
		if s.Env > s.Perdidos {
			resp = append(resp, s)
		}
	}
	fin := ult.perdida()
	if !ult.Destino || fin > 99 { // no se llegó
		if web {
			return "callado", 0
		}
		if len(resp) == 0 {
			return "red", 1
		}
		if k := resp[len(resp)-1].N; k > 1 {
			return "operador", k + 1
		}
		return "router", 2
	}
	if fin >= 2 && ult.Perdidos >= 2 {
		en = ult.N
		for i := len(resp) - 1; i >= 0 && resp[i].perdida() >= max(2, fin*0.5); i-- {
			en = resp[i].N
		}
		switch {
		case en == 1:
			return "pierde-red", 1
		case en == ult.N && ult.N > 2:
			return "pierde-destino", en
		}
		return "pierde-operador", en
	}
	switch {
	case !dns:
		return "dns", 0
	case S[0].Env > S[0].Perdidos && S[0].Prom > 25:
		return "wifi", 1
	case ult.Prom > 150:
		en, d := ult.N, 0.0
		for i := 1; i < len(resp); i++ {
			if x := resp[i].Prom - resp[i-1].Prom; x > d {
				en, d = resp[i].N, x
			}
		}
		return "lento", en
	}
	return "bien", 0
}

var reHost = regexp.MustCompile(`^[A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$`)

// «https://ejemplo.com/algo» → ejemplo.com; vacío si no es una dirección ni un nombre
func destinoDe(s string) string {
	s = strings.TrimSpace(s)
	if i := strings.Index(s, "://"); i >= 0 {
		s = s[i+3:]
	}
	if i := strings.IndexAny(s, "/:?"); i >= 0 {
		s = s[:i]
	}
	if !reHost.MatchString(s) {
		return ""
	}
	return s
}

func dnsAnda(ctx context.Context) bool {
	c, fin := context.WithTimeout(ctx, 3*time.Second)
	defer fin()
	_, err := net.DefaultResolver.LookupHost(c, azarHex(4)+".example.com")
	if e, ok := err.(*net.DNSError); ok && e.IsNotFound { // «no existe» también es una respuesta
		return true
	}
	return err == nil
}

// POST {"destino": "1.1.1.1"} → una línea JSON por vuelta, mientras la pantalla siga pidiendo
func caminoHTTP(w http.ResponseWriter, r *http.Request) {
	var d struct{ Destino string }
	json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<12)).Decode(&d)
	h := destinoDe(d.Destino)
	if h == "" {
		jsonW(w, map[string]string{"error": "Poné una IP o un nombre, por ejemplo 1.1.1.1 o ejemplo.com."}, 400)
		return
	}
	w.Header().Set("Content-Type", "application/x-ndjson; charset=utf-8")
	fl, _ := w.(http.Flusher)
	enc := json.NewEncoder(w)
	emitir := func(v any) error {
		err := enc.Encode(v)
		if fl != nil {
			fl.Flush()
		}
		return err
	}
	ctx := r.Context()
	ip := ""
	if x := net.ParseIP(h); x != nil && x.To4() != nil {
		ip = x.To4().String()
	} else {
		c, fin := context.WithTimeout(ctx, 5*time.Second)
		L, _ := net.DefaultResolver.LookupIP(c, "ip4", h)
		fin()
		if len(L) == 0 {
			emitir(map[string]any{"error": "No se encontró {h}: o el nombre está mal o no anda el DNS. Probá con 1.1.1.1.", "h": h})
			return
		}
		ip = L[0].String()
	}
	recorrer(ctx, ip, sondaTTL, emitir)
}

func recorrer(ctx context.Context, ip string, sonda func(string, int) eco, emitir func(any) error) {
	S := make([]salto, saltosMax)
	for i := range S {
		S[i] = salto{N: i + 1, Ult: []float64{}}
	}
	var mu sync.Mutex
	nombres, pedidos := map[string]string{}, map[string]bool{}
	dns, web := true, false
	largo, visibles := saltosMax, 1
	for v := 1; v <= vueltasMax && ctx.Err() == nil; v++ {
		t0 := time.Now()
		if v%5 == 1 {
			go func() {
				a := dnsAnda(ctx)
				b, _ := tcp(ip, 443, 2*time.Second)
				mu.Lock()
				dns, web = a, b
				mu.Unlock()
			}()
		}
		tope := largo
		if v > 4 && v%10 != 0 && !S[largo-1].Destino { // no llega: se insiste cerca del corte, y cada tanto hasta el fondo
			tope = min(largo, visibles+2)
		}
		R := make([]eco, largo)
		var wg sync.WaitGroup
		for i := range R[:tope] {
			wg.Add(1)
			go func() { defer wg.Done(); R[i] = sonda(ip, i+1) }()
			time.Sleep(8 * time.Millisecond) // de a uno: una ráfaga junta la contestan peor
		}
		wg.Wait()
		for i, e := range R { // un router sin salida contesta lo mismo, de a ratos, a todos los saltos que siguen: cuenta una vez, en el suyo
			if !e.Corta {
				continue
			}
			k := i
			for j := 0; j < i; j++ {
				if S[j].IP == e.IP || R[j].IP == e.IP {
					k = j
					break
				}
			}
			R[k] = e
			for j := k + 1; j < largo; j++ {
				R[j] = eco{}
			}
			break
		}
		n := largo
		for i, e := range R {
			if e.OK && e.Llego {
				n = i + 1
				break
			}
		}
		for i := 0; i < n; i++ {
			S[i].anotar(R[i])
		}
		if n < largo || R[n-1].Llego { // se llegó: de ahí no hay más saltos
			largo = n
		}
		fin := largo
		if !S[largo-1].Destino { // no se llegó: hasta el último que contestó y uno más
			for fin > 1 && S[fin-1].Env == S[fin-1].Perdidos && S[fin-2].Env == S[fin-2].Perdidos {
				fin--
			}
		}
		visibles = fin
		mu.Lock()
		for i := 0; i < fin; i++ {
			x := S[i].IP
			if x != "" && !pedidos[x] {
				pedidos[x] = true
				go func() {
					c, f := context.WithTimeout(context.Background(), 4*time.Second)
					defer f()
					if L, err := net.DefaultResolver.LookupAddr(c, x); err == nil && len(L) > 0 {
						mu.Lock()
						nombres[x] = limpio(strings.TrimSuffix(L[0], "."))
						mu.Unlock()
					}
				}()
			}
			S[i].Nombre = nombres[x]
		}
		id, en := veredicto(S[:fin], dns, web)
		err := emitir(map[string]any{"v": v, "ip": ip, "saltos": S[:fin], "id": id, "en": en, "dns": dns, "web": web})
		mu.Unlock()
		if err != nil {
			return
		}
		if d := time.Second - time.Since(t0); d > 0 {
			select {
			case <-ctx.Done():
			case <-time.After(d):
			}
		}
	}
}

var reSalto = regexp.MustCompile(`(?m)^\s*\d+\s+(\d+\.\d+\.\d+\.\d+)\s+([\d.]+) ms(\s+!)?`)

// la línea de un salto del traceroute de la Mac: « 5  200.40.1.9  12.345 ms» o « 5  *»
func leerTraceroute(out, dest string) eco {
	m := reSalto.FindStringSubmatch(out)
	if m == nil {
		return eco{}
	}
	ms, _ := strconv.ParseFloat(m[2], 64)
	corta := m[3] != "" && m[1] != dest
	return eco{IP: m[1], Ms: ms, Llego: m[1] == dest, OK: !corta || !misIPs()[m[1]], Corta: corta}
}
