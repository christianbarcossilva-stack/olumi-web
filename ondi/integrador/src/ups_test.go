//go:build simulador

package main

import (
	"net"
	"testing"
	"time"
)

func upsPrueba(t *testing.T, apc bool) (*simUPS, func() LecturaUPS) {
	s := nuevoSimUPS("127.0.0.1:0", apc)
	viejo := puertoSNMP
	puertoSNMP = s.c.LocalAddr().(*net.UDPAddr).Port
	t.Cleanup(func() { s.c.Close(); puertoSNMP = viejo })
	return s, func() LecturaUPS {
		return leerUPS(Equipo{ID: "u1", IP: "127.0.0.1", UPS: &ConfUPS{Via: "snmp"}}, "public")
	}
}

func TestUPS(t *testing.T) {
	for _, apc := range []bool{false, true} {
		s, lee := upsPrueba(t, apc)
		if r := lee(); !r.OK || r.Estado != "linea" || *r.Carga != 100 || *r.Minutos != 46 || r.Modelo == "" || *r.Entrada != 226 || r.Salida == nil {
			t.Fatalf("apc %v · con luz: %+v", apc, r)
		}
		for di, es := range map[string]string{"corte": "bateria", "baja": "baja", "bypass": "aviso", "luz": "linea"} {
			if s.di(di); lee().Estado != es {
				t.Errorf("apc %v · %s: %+v", apc, di, lee())
			}
		}
		s.di("corte")
		s.di("carga 19")
		if r := lee(); r.Estado != "baja" {
			t.Errorf("en batería con 19 %%: %+v", r)
		}
		s.di("callar")
		if r := lee(); r.OK || r.Estado != "" || r.Error == "" {
			t.Errorf("muda no es normal: %+v", r)
		}
		if s.raro != 0 {
			t.Error("se le escribió algo a la UPS")
		}
	}
}

// un equipo que contesta pero no es una UPS, y una que no sabe cuánto le queda (−1)
func TestUPSRaras(t *testing.T) {
	s, lee := upsPrueba(t, false)
	s.datos[oUPS+"2.3.0"] = Valor{Tipo: 0x02, Num: ^uint64(0)}
	if r := lee(); !r.OK || r.Minutos != nil {
		t.Errorf("minutos −1: %+v", r)
	}
	s.datos = map[string]Valor{}
	if r := lee(); r.OK || r.Error == "" {
		t.Errorf("no es una UPS: %+v", r)
	}
}

func TestUPSPorContacto(t *testing.T) {
	m := nuevoSimModbus("127.0.0.1:0", map[int]int{2: 8})
	e := Equipo{ID: "c", IP: "127.0.0.1", UPS: &ConfUPS{Via: "contacto", Puerto: m.l.Addr().(*net.TCPAddr).Port, Unidad: 1, Dir: 3, Corte: 0}}
	if r := leerUPS(e, ""); r.Estado != "bateria" {
		t.Errorf("abierto = sin luz: %+v", r)
	}
	m.pon(2, 3, 1)
	if r := leerUPS(e, ""); r.Estado != "linea" || r.Carga != nil {
		t.Errorf("cerrado = con luz: %+v", r)
	}
	m.cortar()
	if r := leerUPS(e, ""); r.OK {
		t.Errorf("sin módulo no se sabe: %+v", r)
	}
}

func TestCorteSeCuentaAlVolver(t *testing.T) {
	t.Setenv("ONDI_DATOS", t.TempDir())
	v, h := nuevoVigiaUPS(), time.Date(2027, 1, 1, 12, 0, 0, 0, time.UTC)
	v.eqs = []Equipo{{ID: "u"}}
	lee := func(e string, s int) bool {
		return v.anota(LecturaUPS{ID: "u", OK: e != "", Estado: e}, h.Add(time.Duration(s)*time.Second))
	}
	lee("linea", 0)
	if lee("bateria", 15) || lee("linea", 30) || len(v.corte)+len(v.cortes) != 0 {
		t.Error("una prueba de batería de segundos no es un corte")
	}
	lee("bateria", 45)
	if !lee("bateria", 60) || v.corte["u"] != "2027-01-01T12:01:00Z" {
		t.Error("el corte", v.corte)
	}
	lee("", 90) // se apaga el switch: no se sabe, pero el corte sigue
	if v.corte["u"] == "" || v.est["u"].OK {
		t.Error("sin lectura el corte no termina")
	}
	v = nuevoVigiaUPS() // se apagó también la máquina del integrador
	v.eqs = []Equipo{{ID: "u"}}
	if !lee("linea", 3600) || len(v.cortes) != 1 || v.cortes[0] != (CorteUPS{"u", "2027-01-01T12:01:00Z", "2027-01-01T13:00:00Z"}) {
		t.Error("el corte entero", v.cortes)
	}
	if r := v.reporte(); len(r["ups"].([]map[string]any)) != 1 || len(r["cortes"].([]CorteUPS)) != 1 {
		t.Error("el reporte", r)
	}
}
