// «Usar desde el celular»: la pantalla de la compu prende un segundo puerto en la red del lugar (47801)
// para manejar el escáner desde el iPhone o un Android con el navegador. Sin instalar nada en el teléfono.
//
// Seguridad:
//   - Solo se abre cuando se pide desde la pantalla de la compu, y se apaga solo a los 30 min sin uso desde el teléfono.
//   - El QR lleva una clave larga al azar; a mano se entra con un código de 6 números que cambia después de 5 errores.
//   - Por ese puerto solo pasa la pantalla y su API (escanear, último resultado, encender por red).
//     No pasan ni Ondi web (/hola, /wifi, /escanear) ni «cerrar el programa», «abrir en la compu» o prender y apagar el celular.
package main

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"io/fs"
	"math/big"
	"net"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

const PUERTO_CEL = 47801

var cel struct {
	sync.Mutex
	ln     net.Listener
	srv    *http.Server // para cortar también las conexiones abiertas al apagar
	clave  string       // va en el QR
	codigo string       // a mano
	fallos int
	ultima time.Time // el teléfono pidió algo
	desde  time.Time
}

var mainMux *http.ServeMux

func azarHex(n int) string { b := make([]byte, n); rand.Read(b); return hex.EncodeToString(b) }
func azar6() string {
	n, _ := rand.Int(rand.Reader, big.NewInt(1000000))
	return fmt.Sprintf("%06d", n.Int64())
}

// puertoLocal: por cuál de los dos puertos entró el pedido
func puertoLocal(r *http.Request) int {
	if a, ok := r.Context().Value(http.LocalAddrContextKey).(net.Addr); ok {
		if t, ok := a.(*net.TCPAddr); ok {
			return t.Port
		}
		if _, p, err := net.SplitHostPort(a.String()); err == nil {
			n, _ := strconv.Atoi(p)
			return n
		}
	}
	return 0
}

func igual(a, b string) bool { return a != "" && subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1 }

// el teléfono, con la clave en el encabezado y desde su propia página
func delCelular(r *http.Request) bool {
	cel.Lock()
	defer cel.Unlock()
	if cel.ln == nil || !igual(r.Header.Get("X-Ondi-UI"), cel.clave) {
		return false
	}
	if o := r.Header.Get("Origin"); o != "" && o != "http://"+r.Host {
		return false
	}
	cel.ultima = time.Now()
	return true
}

type estadoCel struct {
	On     bool     `json:"on"`
	URL    string   `json:"url,omitempty"`    // la del QR, con la clave
	Corta  []string `json:"corta,omitempty"`  // para escribir a mano, una por placa de red
	Codigo string   `json:"codigo,omitempty"` // para la corta
	Usado  int64    `json:"usado,omitempty"`  // hace cuántos segundos lo usó el teléfono (-1 si nunca)
	Error  string   `json:"error,omitempty"`
}

func celEstado() estadoCel {
	cel.Lock()
	defer cel.Unlock()
	if cel.ln == nil {
		return estadoCel{On: false}
	}
	e := estadoCel{On: true, Codigo: cel.codigo, Usado: -1}
	for i, rd := range misRedes() {
		u := fmt.Sprintf("http://%s:%d", rd.IP, PUERTO_CEL)
		if i == 0 {
			e.URL = u + "/?k=" + cel.clave
		}
		e.Corta = append(e.Corta, u)
	}
	if !cel.ultima.IsZero() {
		e.Usado = int64(time.Since(cel.ultima).Seconds())
	}
	return e
}

func celPrender() error {
	cel.Lock()
	if cel.ln != nil {
		cel.Unlock()
		return nil
	}
	ln, err := net.Listen("tcp", fmt.Sprintf(":%d", PUERTO_CEL))
	if err != nil {
		cel.Unlock()
		return fmt.Errorf("No se pudo abrir el puerto %d: otro programa lo está usando.", PUERTO_CEL)
	}
	srv := &http.Server{Handler: http.HandlerFunc(celServir), ReadHeaderTimeout: 10 * time.Second}
	cel.ln, cel.srv, cel.clave, cel.codigo, cel.fallos, cel.ultima, cel.desde = ln, srv, azarHex(16), azar6(), 0, time.Time{}, time.Now()
	cel.Unlock()
	go srv.Serve(ln)
	go func(l net.Listener) { // se apaga solo: 30 min sin que el teléfono pida nada (o 30 min desde que se prendió, si nunca entró)
		for range time.Tick(20 * time.Second) {
			cel.Lock()
			if cel.ln != l {
				cel.Unlock()
				return
			}
			ref := cel.ultima
			if ref.IsZero() {
				ref = cel.desde
			}
			viejo := time.Since(ref) > 30*time.Minute
			cel.Unlock()
			if viejo {
				celApagar()
				return
			}
		}
	}(ln)
	return nil
}

func celApagar() {
	cel.Lock()
	defer cel.Unlock()
	if cel.srv != nil {
		go cel.srv.Close() // cierra el puerto y las conexiones que el teléfono dejó abiertas
	} else if cel.ln != nil {
		cel.ln.Close()
	}
	cel.ln, cel.srv, cel.clave, cel.codigo = nil, nil, "", ""
}

func cookieCel(w http.ResponseWriter, clave string) {
	http.SetCookie(w, &http.Cookie{Name: "ondi_cel", Value: clave, Path: "/", HttpOnly: true, SameSite: http.SameSiteStrictMode, MaxAge: 12 * 3600})
}

// todo lo que llega por el puerto del celular
func celServir(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("X-Frame-Options", "DENY")
	w.Header().Set("Referrer-Policy", "no-referrer")
	p := r.URL.Path
	cel.Lock()
	clave, codigo := cel.clave, cel.codigo
	cel.Unlock()
	switch {
	case p == "/" || p == "/index.html":
		ck, _ := r.Cookie("ondi_cel")
		if igual(r.URL.Query().Get("k"), clave) {
			cookieCel(w, clave)
			http.Redirect(w, r, "/", http.StatusSeeOther) // saca la clave de la barra de direcciones
			return
		}
		if ck == nil || !igual(ck.Value, clave) {
			celEntrar(w, "")
			return
		}
		cel.Lock()
		cel.ultima = time.Now()
		cel.Unlock()
		ultimaUI.Store(time.Now().Unix())
		pantalla(w, clave, "celular")
	case p == "/entrar" && r.Method == http.MethodPost:
		r.ParseForm()
		if igual(strings.TrimSpace(r.PostForm.Get("codigo")), codigo) {
			cookieCel(w, clave)
			http.Redirect(w, r, "/", http.StatusSeeOther)
			return
		}
		time.Sleep(800 * time.Millisecond)
		cel.Lock()
		cel.fallos++
		if cel.fallos >= 5 { // demasiados intentos: código nuevo en la compu
			cel.codigo, cel.fallos = azar6(), 0
		}
		cel.Unlock()
		celEntrar(w, T("Ese código no es. Fijate el que muestra la compu."))
	case p == "/api/escanear" || p == "/api/ultimo" || p == "/api/wol" || p == "/api/estado" || p == "/api/lugares" || p == "/api/marca" || p == "/api/informe" || p == "/api/ping" || p == "/api/idioma" || p == "/api/camino" || p == "/api/diagnostico" || p == "/api/velcel":
		mainMux.ServeHTTP(w, r) // cada una mira la clave del teléfono (deLaUI)
	case p == "/estilo.css" || p == "/app.js" || p == "/diag.js" || p == "/icono.svg" || p == "/qr.js" || p == "/informe" || p == "/traducir.js" || p == "/ondi/herr/escaneo/visual.js" || p == "/idiomas.js" || p == "/ondi.svg" || p == "/tema.js" || strings.HasPrefix(p, "/letras/") && strings.HasSuffix(p, ".woff2") && !strings.Contains(p[1:], ".."):
		mainMux.ServeHTTP(w, r)
	default:
		http.NotFound(w, r)
	}
}

func celEntrar(w http.ResponseWriter, msg string) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	if msg != "" {
		msg = `<p class="err" role="alert">` + msg + `</p>`
	}
	l := idiomaActual()
	fmt.Fprintf(w, `<!doctype html><html lang="%s" dir="%s"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="google" content="notranslate"><title>Ondi Scanner</title><link rel="icon" href="icono.svg"><link rel="stylesheet" href="estilo.css"></head>
<body class="entrar"><main><img src="icono.svg" alt="" width="44" height="44"><h1>Ondi Scanner</h1><p>%s</p>%s
<form method="post" action="/entrar"><input name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="\d{6}" maxlength="6" required autofocus aria-label="%s" placeholder="000000"><button class="btn pri grande">%s</button></form>
<p class="muted">%s</p></main></body></html>`, l, dirDe(l), T("Poné el código de 6 números que muestra la compu en «Usar desde el celular»."), msg, T("Código de 6 números"), T("Entrar"), T("Lo más fácil es escanear el código QR de la compu con la cámara del teléfono."))
}

// la pantalla del escáner, para la compu o para el teléfono
func pantalla(w http.ResponseWriter, token, modo string) {
	sub, _ := fs.Sub(uiFS, "ui")
	b, _ := fs.ReadFile(sub, "index.html")
	html := strings.Replace(string(b), "{{TOKEN}}", token, 1)
	html = strings.Replace(html, "{{MODO}}", modo, 1)
	html = strings.Replace(html, "{{VERSION}}", VERSION, -1)
	l := idiomaActual()
	html = strings.Replace(html, `<html lang="es-UY">`, fmt.Sprintf(`<html lang="%s" dir="%s">`, l, dirDe(l)), 1)
	html = strings.Replace(html, "</head>", idiomaPagina(modo != "celular")+"</head>", 1)
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.Write([]byte(html))
}
