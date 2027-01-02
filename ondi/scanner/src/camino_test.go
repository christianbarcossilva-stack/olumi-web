package main

import (
	"context"
	"fmt"
	"net"
	"runtime"
	"sync"
	"testing"
	"time"
)

func TestVeredicto(t *testing.T) {
	// cada salto: {perdidos de 20, ms}; el último es el destino, salvo que «llega» sea falso
	arma := func(llega bool, H ...[2]float64) (S []salto) {
		for i, h := range H {
			s := salto{N: i + 1, Env: 20, Perdidos: int(h[0]), Prom: h[1]}
			if s.Perdidos < 20 {
				s.IP = fmt.Sprintf("10.0.0.%d", i+1)
			}
			s.Destino = llega && i == len(H)-1
			S = append(S, s)
		}
		return
	}
	for _, c := range []struct {
		que      string
		S        []salto
		dns, web bool
		id       string
		en       int
	}{
		{"todo bien", arma(true, [2]float64{0, 2}, [2]float64{0, 9}, [2]float64{0, 12}), true, true, "bien", 0},
		{"un router del medio que no contesta no es un corte", arma(true, [2]float64{0, 2}, [2]float64{20, 0}, [2]float64{9, 11}, [2]float64{0, 12}), true, true, "bien", 0},
		{"ni el router contesta", arma(false, [2]float64{20, 0}, [2]float64{20, 0}), false, false, "red", 1},
		{"el router sí, de ahí no sale", arma(false, [2]float64{0, 2}, [2]float64{20, 0}), false, false, "router", 2},
		{"se corta en el operador", arma(false, [2]float64{0, 2}, [2]float64{0, 9}, [2]float64{0, 11}, [2]float64{20, 0}), false, false, "operador", 4},
		{"no contesta el ping pero la web anda", arma(false, [2]float64{0, 2}, [2]float64{0, 9}, [2]float64{20, 0}), true, true, "callado", 0},
		{"pierde desde el primer salto: es la red de acá", arma(true, [2]float64{4, 2}, [2]float64{5, 9}, [2]float64{4, 12}), true, true, "pierde-red", 1},
		{"pierde desde el segundo: el operador", arma(true, [2]float64{0, 2}, [2]float64{4, 9}, [2]float64{20, 0}, [2]float64{5, 12}), true, true, "pierde-operador", 2},
		{"solo pierde el destino", arma(true, [2]float64{0, 2}, [2]float64{0, 9}, [2]float64{5, 12}), true, true, "pierde-destino", 3},
		{"anda pero sin DNS", arma(true, [2]float64{0, 2}, [2]float64{0, 9}), false, true, "dns", 0},
		{"el wifi ya tarda", arma(true, [2]float64{0, 60}, [2]float64{0, 70}), true, true, "wifi", 1},
		{"lento, y desde dónde", arma(true, [2]float64{0, 2}, [2]float64{0, 9}, [2]float64{0, 190}, [2]float64{0, 195}), true, true, "lento", 3},
		{"con pocas vueltas no dice nada", []salto{{N: 1, Env: 3}}, true, true, "", 0},
	} {
		if id, en := veredicto(c.S, c.dns, c.web); id != c.id || en != c.en {
			t.Errorf("%s: dijo %q en %d, se esperaba %q en %d", c.que, id, en, c.id, c.en)
		}
	}
}

func TestDestino(t *testing.T) {
	for s, q := range map[string]string{"1.1.1.1": "1.1.1.1", " https://ejemplo.com/x?a=1 ": "ejemplo.com", "nvr.local:8000": "nvr.local", "-f 1": "", "a;b": "", "": "", "$(x)": ""} {
		if r := destinoDe(s); r != q {
			t.Errorf("%q → %q, se esperaba %q", s, r, q)
		}
	}
}

func TestTracerouteMac(t *testing.T) {
	if e := leerTraceroute(" 5  200.40.1.9  12.345 ms\n", "1.1.1.1"); !e.OK || e.Llego || e.IP != "200.40.1.9" || e.Ms != 12.345 {
		t.Errorf("salto: %+v", e)
	}
	if e := leerTraceroute("traceroute to 1.1.1.1 (1.1.1.1), 9 hops max, 72 byte packets\n 9  1.1.1.1  8.1 ms\n", "1.1.1.1"); !e.Llego {
		t.Errorf("destino: %+v", e)
	}
	if e := leerTraceroute(" 1  192.0.2.77  0.9 ms !N\n", "1.1.1.1"); !e.OK || !e.Corta || e.Llego {
		t.Errorf("router sin salida: %+v", e)
	}
	if e := leerTraceroute(" 3  *\n", "1.1.1.1"); e.OK {
		t.Errorf("mudo: %+v", e)
	}
}

func TestRecorrer(t *testing.T) {
	falsa := func(ip string, ttl int) eco { // 4 saltos; el 2 nunca contesta
		switch {
		case ttl == 2:
			return eco{}
		case ttl >= 4:
			return eco{IP: ip, Ms: 12, Llego: true, OK: true}
		}
		return eco{IP: fmt.Sprintf("10.9.0.%d", ttl), Ms: float64(ttl), OK: true}
	}
	ctx, fin := context.WithCancel(context.Background())
	var ult map[string]any
	recorrer(ctx, "192.0.2.9", falsa, func(v any) error {
		ult = v.(map[string]any)
		if ult["v"] == 2 {
			fin()
		}
		return nil
	})
	S := ult["saltos"].([]salto)
	if len(S) != 4 || S[1].Perdidos != 2 || !S[3].Destino || S[3].Env != 2 || S[3].Prom != 12 {
		t.Errorf("%+v", S)
	}
}

// el router anda pero se quedó sin salida: contesta «no hay camino» a todo. Es el corte más común y no es el router apagado
func TestSinSalida(t *testing.T) {
	ctx, fin := context.WithCancel(context.Background())
	var ult map[string]any
	recorrer(ctx, "192.0.2.9", func(string, int) eco { return eco{IP: "192.168.1.1", Ms: 1, OK: true, Corta: true} }, func(v any) error {
		if ult = v.(map[string]any); ult["v"] == 5 {
			fin()
		}
		return nil
	})
	if S := ult["saltos"].([]salto); ult["id"] != "router" || len(S) != 2 || S[0].Perdidos != 0 || S[1].Perdidos != 5 {
		t.Errorf("%v %+v", ult["id"], ult["saltos"])
	}
}

// el sondeo de verdad de cada sistema, a esta misma compu; y, si hay salida, el camino a internet (solo se anota)
func TestSondaLocal(t *testing.T) {
	if e := sondaTTL("127.0.0.1", 5); !e.OK || !e.Llego || e.Ms > 500 {
		t.Errorf("127.0.0.1: %+v", e)
	}
	for i := 1; i <= 6; i++ {
		t.Logf("%s · salto %d a 1.1.1.1: %+v", runtime.GOOS, i, sondaTTL("1.1.1.1", i))
	}
}

// las dos puntas en esta compu: mide los dos sentidos, pide el código y se cierra sola con cinco errores
func TestVelocidad(t *testing.T) {
	velSeg = 1500 * time.Millisecond
	defer func() { velSeg = 5 * time.Second }()
	if err := velPrender(0); err != nil {
		t.Fatal(err)
	}
	defer velApagar()
	dir, cod := fmt.Sprintf("127.0.0.1:%d", vel.ln.Addr().(*net.TCPAddr).Port), vel.codigo
	pasos := map[string]int{}
	var mu sync.Mutex
	R, err := medirVel(context.Background(), dir, cod, func(v any) error { mu.Lock(); pasos[v.(map[string]any)["fase"].(string)]++; mu.Unlock(); return nil })
	t.Logf("%+v %v", R, pasos)
	if err != nil || R.Baja < 200 || R.Sube < 200 || R.Eco < 0 || R.Eco > 50 || R.Otra != limpio(nombreEquipo()) || pasos["baja"] < 3 || pasos["sube"] < 3 {
		t.Errorf("%+v %v", R, err)
	}
	for i := 0; i < 5; i++ {
		if _, err := medirVel(context.Background(), dir, "000000x", func(any) error { return nil }); err == nil {
			t.Fatal("entró con un código malo")
		}
	}
	time.Sleep(200 * time.Millisecond)
	if velEstado()["on"] == true {
		t.Error("con cinco códigos malos tenía que cerrarse")
	}
}
