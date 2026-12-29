package main

// Una versión más nueva toma el lugar de la que ya estaba abierta (Christian, 29/12: abría la nueva y veía la vieja).
// El Ondi Scanner de antes tiene ocupado el puerto: se le pide que se cierre con su propio botón de apagado
// (/api/salir, el mismo pedido que hace su pantalla) y, cuando suelta el puerto, sigue el nuevo. Si el que está abierto es de la misma
// versión o más nuevo, no se toca: se muestra su pantalla, como siempre.

import (
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"regexp"
	"time"
)

var reToken = regexp.MustCompile(`<meta name="ondi-ui" content="([0-9a-f]{16,})">`)

func relevar(puerto int) net.Listener {
	base, cl := fmt.Sprintf("http://127.0.0.1:%d", puerto), &http.Client{Timeout: 2 * time.Second}
	pide := func(metodo, ruta, token string) []byte {
		q, _ := http.NewRequest(metodo, base+ruta, nil)
		q.Header.Set("X-Ondi-UI", token)
		r, err := cl.Do(q)
		if err != nil {
			return nil
		}
		defer r.Body.Close()
		b, _ := io.ReadAll(io.LimitReader(r.Body, 1<<20))
		if r.StatusCode != http.StatusOK {
			return nil
		}
		return b
	}
	m := reToken.FindSubmatch(pide("GET", "/", ""))
	if m == nil {
		return nil // no es un Ondi Scanner
	}
	var e struct{ Version string }
	if json.Unmarshal(pide("GET", "/api/estado", string(m[1])), &e) != nil || e.Version == "" || !masNueva(VERSION, e.Version) {
		return nil
	}
	pide("POST", "/api/salir", string(m[1]))
	for i := 0; i < 50; i++ {
		if ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", puerto)); err == nil {
			return ln
		}
		time.Sleep(100 * time.Millisecond)
	}
	return nil
}
