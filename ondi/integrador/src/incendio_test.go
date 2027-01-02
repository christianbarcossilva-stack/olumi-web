//go:build simulador

package main

// go test -tags simulador .   (las centrales son de mentira: simulador.go)

import (
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"
)

func limpio(t *testing.T) *gestorInc {
	t.Helper()
	t.Setenv("ONDI_DATOS", t.TempDir())
	os.Remove(archivo("incendio.json"))
	return nuevoGestorInc()
}

func (g *gestorInc) ve(id string) (string, []string) {
	g.mu.Lock()
	defer g.mu.Unlock()
	e, L := g.de(id), []string{}
	for _, c := range e.Conds {
		L = append(L, c.Clase+" "+c.Zona+" "+c.Punto+" "+c.Texto)
	}
	return e.como(), L
}

func (g *gestorInc) cuantos() int { g.mu.Lock(); defer g.mu.Unlock(); return len(g.cola) }

func hasta(t *testing.T, g *gestorInc, id, quiere string) []string {
	t.Helper()
	var e string
	var L []string
	for i := 0; i < 200; i++ {
		if e, L = g.ve(id); e == quiere {
			return L
		}
		time.Sleep(50 * time.Millisecond)
	}
	t.Fatalf("quería %q y está %q %v", quiere, e, L)
	return nil
}

func libre() int {
	l, _ := net.Listen("tcp", "127.0.0.1:0")
	defer l.Close()
	return l.Addr().(*net.TCPAddr).Port
}
func dir(s *simModbus) (string, int) { return "127.0.0.1", s.l.Addr().(*net.TCPAddr).Port }

func TestCRC(t *testing.T) {
	if c := crcDC09("123456789"); c != 0xBB3D { // valor de control publicado de CRC-16/ARC
		t.Fatalf("%04X", c)
	}
}

func TestContactos(t *testing.T) {
	g, s := limpio(t), nuevoSimModbus("127.0.0.1:0", map[int]int{2: 16})
	s.pon(2, 1, 1)
	ip, p := dir(s)
	c := CentralInc{ID: "a", Via: "contactos", IP: ip, Puerto: p, Unidad: 1, Cada: 1, Puntos: []PuntoInc{{FC: 2, Dir: 0, Bit: -1, Clase: cAlarma, Zona: "General", Activo: 1}, {FC: 2, Dir: 1, Bit: -1, Clase: cFalla, Activo: 0}, {FC: 2, Dir: 9, Bit: -1, Clase: cSup, Activo: 1}}}
	if e, _ := g.ve("a"); e != "sin_datos" {
		t.Fatal("antes de leer no es normal: ", e)
	}
	g.poner("x", ConfInc{Centrales: []CentralInc{c}})
	hasta(t, g, "a", "normal")
	s.pon(2, 0, 1)
	hasta(t, g, "a", cAlarma)
	s.pon(2, 1, 0) // se corta el cable del relé de falla
	s.pon(2, 0, 0)
	hasta(t, g, "a", cFalla)
	s.pon(2, 1, 1)
	hasta(t, g, "a", "normal")
	s.cortar()
	hasta(t, g, "a", "sin_comunicacion")
	q := map[string]int{}
	for _, e := range g.cola {
		q[e.Que+" "+e.Clase]++
	}
	if q["abre alarma"] != 1 || q["cierra alarma"] != 1 || q["abre falla"] != 1 || q["sin_comunicacion falla"] != 1 {
		t.Fatal(q)
	}
	if s.raro != 0 {
		t.Fatal("se mandó algo que no es lectura")
	}
}

func TestAlarmaNoSeTapaAlCortarse(t *testing.T) {
	g, s := limpio(t), nuevoSimModbus("127.0.0.1:0", map[int]int{2: 8})
	s.pon(2, 0, 1)
	ip, p := dir(s)
	g.poner("x", ConfInc{Centrales: []CentralInc{{ID: "a", Via: "contactos", IP: ip, Puerto: p, Cada: 1, Puntos: []PuntoInc{{FC: 2, Clase: cAlarma, Activo: 1}}}}})
	hasta(t, g, "a", cAlarma)
	for _, e := range g.cola {
		if e.Que == "comunica" {
			t.Fatal("la primera conexión no es una vuelta")
		}
	}
	s.cortar()
	for i := 0; i < 100; i++ {
		g.mu.Lock()
		c := g.de("a").Com
		g.mu.Unlock()
		if c == "no" {
			break
		}
		time.Sleep(100 * time.Millisecond)
	}
	if e, _ := g.ve("a"); e != cAlarma || g.de("a").Com != "no" {
		t.Fatal(e, g.de("a").Com)
	}
}

func TestNotifier(t *testing.T) {
	g, s := limpio(t), nuevoSimNotifier("127.0.0.1:0")
	ip, p := dir(s)
	g.poner("x", ConfInc{Centrales: []CentralInc{{ID: "n", Via: "modbus", Perfil: "notifier", IP: ip, Puerto: p, Unidad: 1, Lazos: 2, Cada: 1}}})
	hasta(t, g, "n", "normal")
	s.pon(3, 4, 1<<11|1<<10|0x10)
	s.pon(3, 202, 1<<11|0x40)
	s.pon(4, 5001, 1<<1|1<<2)
	L := hasta(t, g, "n", cAlarma)
	time.Sleep(1500 * time.Millisecond)
	_, L = g.ve("n")
	j := strings.Join(L, "|")
	for _, x := range []string{"Alarma de incendio · Detector 5 del lazo 1", "Supervisión · Módulo 3 del lazo 1", "Sin corriente eléctrica", "Batería"} {
		if !strings.Contains(j, x) {
			t.Fatal("falta ", x, " en ", j)
		}
	}
	s.pon(3, 4, 1<<10)
	hasta(t, g, "n", cFalla)
	s.pon(4, 5118, 0) // la pasarela contesta, pero la central no
	hasta(t, g, "n", "sin_comunicacion")
	s.mu.Lock()
	s.exc = 11
	s.mu.Unlock()
	time.Sleep(1500 * time.Millisecond)
	if e, _ := g.ve("n"); e != "sin_comunicacion" {
		t.Fatal(e)
	}
	if s.raro != 0 {
		t.Fatal("se mandó algo que no es lectura")
	}
}

func TestModbusNoEscribe(t *testing.T) {
	s := nuevoSimModbus("127.0.0.1:0", map[int]int{3: 10})
	ip, p := dir(s)
	m, err := abrirModbus(ip, p, 1)
	if err != nil {
		t.Fatal(err)
	}
	for _, fc := range []int{0, 5, 6, 8, 15, 16, 22, 23, 43} {
		if _, err := m.leer(fc, 0, 1); err == nil {
			t.Fatal("dejó salir la función ", fc)
		}
	}
	if _, err := m.leer(3, 9, 5); err == nil || !strings.Contains(err.Error(), "no existe") {
		t.Fatal(err)
	}
	if s.raro != 0 {
		t.Fatal("llegó algo raro")
	}
}

const k128 = "000102030405060708090A0B0C0D0E0F"

func TestDC09(t *testing.T) {
	for _, clave := range []string{"", k128, k128 + k128} {
		g, p := limpio(t), libre()
		g.poner("x", ConfInc{Puerto: p, Centrales: []CentralInc{{ID: "b", Via: "dc09", Cuenta: "1234", Cada: 60, Clave: clave, Cifra: clave != ""}}})
		if e, _ := g.ve("b"); e != "sin_datos" {
			t.Fatal("sin hablar nunca no es normal: ", e)
		}
		d := fmt.Sprintf("127.0.0.1:%d", p)
		s := nuevoSimDC09(d, "1234", clave)
		bien := func(r string) {
			t.Helper()
			if !strings.Contains(r, `ACK"`) {
				t.Fatalf("%q", r)
			}
			if _, err := abrirMarco(r, func(string) string { return clave }); err != nil {
				t.Fatalf("la respuesta no se puede leer: %v %q", err, r)
			}
		}
		bien(s.di("vida"))
		hasta(t, g, "b", "normal")
		bien(s.di("E110 01 005"))
		if L := hasta(t, g, "b", cAlarma); !strings.Contains(L[0], "alarma 5 Área 1 Alarma de incendio") {
			t.Fatal(L)
		}
		bien(s.di("R110 01 005"))
		hasta(t, g, "b", "normal")
		bien(s.di("ri02/FA007*'Depósito'NM"))
		if L := hasta(t, g, "b", cAlarma); !strings.Contains(L[0], "7 Área 2 Alarma de incendio · Depósito") {
			t.Fatal(L)
		}
		bien(s.di("ri02/FR007"))
		hasta(t, g, "b", "normal")
		bien(s.di("E301 00 000"))
		hasta(t, g, "b", cFalla)
		bien(s.di("FS003"))
		hasta(t, g, "b", cFalla)
		bien(s.di("R301 00 000"))
		hasta(t, g, "b", cSup)
		n := g.cuantos()
		m := s.marco("ADM-CID", "#1234|1111 01 009", time.Now())
		bien(s.manda(m))
		bien(s.manda(m)) // la central repite si no oyó la respuesta
		if g.cuantos() != n+1 {
			t.Fatal("anotó dos veces lo repetido")
		}
		// dañado: no se contesta; de otra cuenta: no se dice «recibido»
		if r := s.manda(strings.Replace(s.marco("ADM-CID", "#1234|1110 01 005", time.Now()), "110", "111", 1)); clave == "" && r != "" {
			t.Fatalf("contestó algo dañado: %q", r)
		}
		s2 := nuevoSimDC09(d, "9999", clave)
		r := s2.di("E110 01 001")
		g.mu.Lock()
		quien := g.ajenas["9999"]
		g.mu.Unlock()
		if !strings.Contains(r, "NAK") || quien == "" {
			t.Fatalf("%q", r)
		}
		if clave != "" {
			s3 := nuevoSimDC09(d, "1234", "")
			if r := s3.di("R111 01 009"); !strings.Contains(r, "NAK") {
				t.Fatal("aceptó sin cifrar: ", r)
			}
			if r := s.manda(s.marco("ADM-CID", "#1234|3111 01 009", time.Now().Add(-10*time.Minute))); !strings.Contains(r, "NAK") {
				t.Fatal("aceptó un mensaje viejo: ", r)
			}
			hasta(t, g, "b", cAlarma)
		}
		// UDP
		u, _ := net.Dial("udp", d)
		u.SetDeadline(time.Now().Add(2 * time.Second))
		io.WriteString(u, s.marco("ADM-CID", "#1234|1115 01 002", time.Now()))
		b := make([]byte, 500)
		k, _ := u.Read(b)
		bien(string(b[:k]))
		// se corta: falla, y la alarma sigue a la vista
		g.mu.Lock()
		g.de("b").Visto = time.Now().Add(-2 * time.Minute)
		g.mu.Unlock()
		g.vigilar()
		if e, _ := g.ve("b"); e != cAlarma || g.de("b").Com != "no" {
			t.Fatal(e)
		}
		// «ya lo revisé en la central» limpia solo lo anterior
		c := g.cfg
		c.Centrales = append([]CentralInc{}, c.Centrales...)
		c.Centrales[0].Limpia = time.Now().UTC().Format(time.RFC3339Nano)
		g.poner("x", c)
		if e, L := g.ve("b"); e != "sin_comunicacion" {
			t.Fatal(e, L)
		}
		g.mu.Lock()
		g.escucha.cerrar()
		g.escucha = nil
		g.mu.Unlock()
	}
}

func TestLimpiaNoEsRecibido(t *testing.T) { // marcos raros: nunca se cae ni contesta de más
	g, p := limpio(t), libre()
	g.poner("x", ConfInc{Puerto: p, Centrales: []CentralInc{{ID: "b", Via: "dc09", Cuenta: "1234", Cada: 60}}})
	a := &net.TCPAddr{IP: net.ParseIP("192.168.1.9")}
	for _, s := range []string{"", "\r", "\n\r", `"`, "\n00000000\"", strings.Repeat("A", 2000), enmarcar(`"SIA-DCS"`), enmarcar(`"*SIA-DCS"0001L0#1234[zz`), enmarcar(`"*SIA-DCS"0001L0#1234[00`), enmarcar(`"ADM-CID"0001L0#1234[#1234|1`), enmarcar(`"SIA-DCS"0001L0#1234[|]`), enmarcar(`"SIA-DCS"0001L0#1234[#1234|N/////]`), enmarcar(`"XXX"0001L0#1234[hola]`), enmarcar(`"SIA-DCS"0001L0#1234[#1234|Nri]`), enmarcar(`"SIA-DCS"0001L0#1234[#1234|Nti12:30/id1/pi2/]`)} {
		if r := g.escucha.recibe(s, a); strings.Contains(r, "ACK") {
			t.Fatalf("dijo «recibido» a %q", s)
		}
	}
	if e, L := g.ve("b"); len(L) > 0 || e == cAlarma {
		t.Fatal(e, L)
	}
	for _, x := range []struct {
		ip string
		v  bool
	}{{"192.168.0.1:5", true}, {"10.1.1.1:5", true}, {"8.8.8.8:5", false}, {"[2001:db8::1]:5", false}, {"[fe80::1%eth0]:5", true}} {
		d, _ := net.ResolveTCPAddr("tcp", x.ip)
		if redLocal(d) != x.v {
			t.Fatal(x.ip)
		}
	}
}

func TestReporteYCola(t *testing.T) {
	var mu sync.Mutex
	var llego []EventoInc
	abajo, ult := true, map[string]any{}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		if abajo {
			w.WriteHeader(500)
			return
		}
		var b struct {
			Centrales []map[string]any
			Eventos   []EventoInc
		}
		json.NewDecoder(r.Body).Decode(&b)
		llego = append(llego, b.Eventos...)
		ult = b.Centrales[0]
		io.WriteString(w, `{"ok":true}`)
	}))
	defer srv.Close()
	t.Setenv("ONDI_SERVIDOR", srv.URL)
	g, p := limpio(t), libre()
	g.poner("x", ConfInc{Puerto: p, Centrales: []CentralInc{{ID: "b", Via: "dc09", Cuenta: "AB12", Cada: 60}}})
	s := nuevoSimDC09(fmt.Sprintf("127.0.0.1:%d", p), "AB12", "")
	s.di("E110 01 005")
	// se corta la luz antes de poder mandarlo: al volver está
	g.escucha.cerrar()
	g2 := nuevoGestorInc()
	if e, _ := g2.ve("b"); e != cAlarma || len(g2.cola) != 1 {
		t.Fatal("se perdió la alarma al reiniciar: ", e, len(g2.cola))
	}
	g2.poner("x", g.cfg)
	go g2.correr()
	g2.ya()
	time.Sleep(600 * time.Millisecond)
	mu.Lock()
	abajo = false
	mu.Unlock()
	g2.ya()
	for i := 0; i < 60; i++ {
		time.Sleep(50 * time.Millisecond)
		mu.Lock()
		n := len(llego)
		mu.Unlock()
		if n > 0 {
			break
		}
	}
	time.Sleep(300 * time.Millisecond)
	mu.Lock()
	defer mu.Unlock()
	if len(llego) != 1 || llego[0].Clase != cAlarma || llego[0].UID == "" || ult["estado"] != cAlarma {
		t.Fatal(llego, ult)
	}
	b, _ := os.ReadFile(archivo("incendio.json"))
	if strings.Contains(string(b), k128) {
		t.Fatal("la clave quedó guardada")
	}
}
