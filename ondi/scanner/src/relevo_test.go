package main

import (
	"fmt"
	"net"
	"net/http"
	"testing"
	"time"
)

// una versión nueva releva a una de antes; a una igual, a una más nueva o a otro programa no los toca
func TestRelevar(t *testing.T) {
	for _, c := range []struct {
		pagina, version string
		releva          bool
	}{
		{`<meta name="ondi-ui" content="0123456789abcdef0123456789abcdef">`, "1.0.0", true},
		{`<meta name="ondi-ui" content="0123456789abcdef0123456789abcdef">`, VERSION, false},
		{`<meta name="ondi-ui" content="0123456789abcdef0123456789abcdef">`, "99.0.0", false},
		{`<h1>otro programa</h1>`, "1.0.0", false},
	} {
		ln, _ := net.Listen("tcp", "127.0.0.1:0")
		puerto, mux, salio := ln.Addr().(*net.TCPAddr).Port, http.NewServeMux(), false
		s := &http.Server{Handler: mux}
		mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) { fmt.Fprint(w, c.pagina) })
		mux.HandleFunc("/api/estado", func(w http.ResponseWriter, r *http.Request) {
			if r.Header.Get("X-Ondi-UI") != "0123456789abcdef0123456789abcdef" {
				w.WriteHeader(403)
				return
			}
			fmt.Fprintf(w, `{"version":%q}`, c.version)
		})
		mux.HandleFunc("/api/salir", func(w http.ResponseWriter, r *http.Request) {
			salio = r.Method == "POST"
			go func() { time.Sleep(200 * time.Millisecond); s.Close() }()
		})
		go s.Serve(ln)
		l := relevar(puerto)
		if (l != nil) != c.releva || salio != c.releva {
			t.Errorf("%q %s: relevó %v, le pidió cerrarse %v; quería %v", c.pagina, c.version, l != nil, salio, c.releva)
		}
		if l != nil {
			l.Close()
		}
		s.Close()
	}
}
