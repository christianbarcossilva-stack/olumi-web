package main

import (
	"reflect"
	"testing"
)

func TestLeerPuertos(t *testing.T) {
	L, err := leerPuertos("8081, 9000-9003,8081")
	if err != nil || !reflect.DeepEqual(L, []int{8081, 9000, 9001, 9002, 9003}) {
		t.Fatalf("leerPuertos: %v %v", L, err)
	}
	for _, mal := range []string{"", "abc", "0", "70000", "90-80", "1-500"} {
		if _, err := leerPuertos(mal); err == nil {
			t.Errorf("%q tendría que dar error", mal)
		}
	}
}

func TestInseguro(t *testing.T) {
	if s := inseguro(Equipo{Puertos: []int{21, 23, 80}}); !reflect.DeepEqual(s, []string{"Telnet abierto", "FTP abierto"}) {
		t.Fatalf("inseguro: %v", s)
	}
	if s := inseguro(Equipo{Puertos: []int{80, 443}}); len(s) != 0 {
		t.Fatalf("inseguro sin riesgos: %v", s)
	}
	if e := estadoTxt(Equipo{Puertos: []int{23}, Nuevo: true}); e != "nuevo, Telnet abierto" {
		t.Fatalf("estadoTxt: %q", e)
	}
}
