package main

import "testing"

func TestMasNueva(t *testing.T) {
	for _, c := range []struct {
		a, b string
		ok   bool
	}{{"1.2.0", "1.1.0", true}, {"1.10.0", "1.9.2", true}, {"1.1.0", "1.1.0", false}, {"1.0.9", "1.1.0", false}, {"2", "1.9.9", true}, {"", "1.1.0", false}} {
		if masNueva(c.a, c.b) != c.ok {
			t.Errorf("masNueva(%q, %q) debería dar %v", c.a, c.b, c.ok)
		}
	}
}
