// Ondi Scanner: escáner de red gratuito de Ondi (Unity Tech).
// Se abre con doble clic, muestra su pantalla en su propia ventana (servida en http://127.0.0.1:47800) y recorre la red:
// quién responde, nombre, fabricante, MAC y qué servicios tiene. También es el ayudante de Ondi web:
// le pasa el escaneo y la señal wifi para el mapa de calor, después de emparejar con un código de 6 números.
package main

import (
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io/fs"
	"math/big"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

const (
	VERSION = "1.10.1"
	PUERTO  = 47800
)

// canal: «prueba» en la versión de prueba (lo pone el armado con -ldflags "-X main.canal=prueba"); vacío en la publicada
var canal = ""

//go:embed ui
var uiFS embed.FS

var (
	codigo   string // emparejado con Ondi web
	tokenUI  string // solo la pantalla propia lo conoce
	origenes = regexp.MustCompile(`^(https://(www\.)?unitytech\.uy|http://(127\.0\.0\.1|localhost)(:\d+)?)$`)
	ultimaUI atomic.Int64 // la pantalla avisa que sigue abierta
	ultimaOn atomic.Int64 // Ondi web pidió algo
	ultimo   struct {
		sync.Mutex
		Resultado
	} // el último escaneo, para la pantalla, el informe y Ondi web
	puertoUI = PUERTO // el de la pantalla propia (otro si ya hay un Ondi Scanner de antes abierto, ver main)
)

func dirConf() string {
	d, err := os.UserConfigDir()
	if err != nil {
		d = os.TempDir()
	}
	d = filepath.Join(d, "OndiScanner")
	os.MkdirAll(d, 0o755)
	return d
}

func cargarCodigo() {
	f := filepath.Join(dirConf(), "codigo.txt")
	if b, err := os.ReadFile(f); err == nil && regexp.MustCompile(`^\d{6}$`).Match([]byte(strings.TrimSpace(string(b)))) {
		codigo = strings.TrimSpace(string(b))
		return
	}
	n, _ := rand.Int(rand.Reader, big.NewInt(1000000))
	codigo = fmt.Sprintf("%06d", n.Int64())
	os.WriteFile(f, []byte(codigo), 0o600)
}

// una puerta por herramienta (Christian, 12/12): el mismo programa se baja como «Ondi Scanner», «Ondi Cámaras» u
// «Ondi Wifi» y abre la herramienta según el nombre del archivo (Windows) o de la app (Mac). En la Mac los nombres de
// archivo vienen descompuestos (la «á» es «a» + tilde), por eso se busca «c…maras» y no «cámaras».
var rePuerta = []struct {
	re  *regexp.Regexp
	url string
}{{regexp.MustCompile(`(?i)c[^/\\]{0,3}maras`), "/ondi/herr/camaras/"}, {regexp.MustCompile(`(?i)wi-?fi`), "/ondi/herr/wifi/"}}

func puerta(ruta string) string {
	return puertaDe(ruta, func(u string) bool { _, err := fs.Stat(uiFS, "ui"+u+"index.html"); return err == nil })
}

func puertaDe(ruta string, existe func(string) bool) string {
	base := filepath.Base(ruta)
	if i := strings.LastIndex(ruta, ".app"); i > 0 { // Mac: el nombre de la app, no el del ejecutable de adentro
		base = filepath.Base(ruta[:i])
	}
	for _, p := range rePuerta {
		if p.re.MatchString(base) && existe(p.url) {
			return p.url
		}
	}
	return "/"
}

func main() {
	if esCLI() {
		return
	}
	exe, _ := os.Executable()
	camino := puerta(exe)
	url := fmt.Sprintf("http://127.0.0.1:%d%s", PUERTO, camino)
	ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", PUERTO))
	if err != nil {
		if l := relevar(PUERTO); l != nil { // el que estaba abierto era una versión de antes: se cerró y sigue este
			ln, err = l, nil
		}
	}
	if err != nil && (ventana || camino == "/" || sirve(url)) { // ya está abierto y tiene esta herramienta: se muestra su pantalla
		if ventana {
			avisarApp("URL " + url)
			escucharApp()
		}
		mostrar(url)
		return
	}
	if err != nil { // el que está abierto es un Ondi Scanner de antes, sin esta herramienta: esta puerta abre la suya en otro puerto
		for p := PUERTO + 2; p < PUERTO+10 && err != nil; p++ {
			if ln, err = net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", p)); err == nil {
				puertoUI = p
			}
		}
		if err != nil {
			mostrar(url)
			return
		}
		url = fmt.Sprintf("http://127.0.0.1:%d%s", puertoUI, camino)
	}
	cargarCodigo()
	b := make([]byte, 16)
	rand.Read(b)
	tokenUI = hex.EncodeToString(b)
	go cargarOUI()
	go buscarNovedades()
	cargarUltimo()
	ultimaUI.Store(time.Now().Unix())
	mux := http.NewServeMux()
	mainMux = mux
	rutas(mux)
	go vigilar()
	if ventana { // la app de Mac muestra la pantalla y decide cuándo cerrar
		ventanaAbierta.Store(true)
		propia.Store(true)
		go escucharApp()
		go func() { time.Sleep(100 * time.Millisecond); avisarApp("URL " + url) }()
		http.Serve(ln, mux)
		return
	}
	go http.Serve(ln, mux)
	fmt.Printf("Ondi Scanner %s · %s\nCódigo para Ondi web: %s\n", VERSION, url, codigo)
	if ventanaPropia(url) { // Windows: se cerró la ventana. Si Ondi web o el celular lo usan, sigue sin ventana
		if !enUso() {
			os.Exit(0)
		}
	} else {
		abrirVentana(url)
	}
	select {}
}

// muestra la pantalla de un Ondi Scanner que ya estaba abierto: en una ventana propia si se puede
func mostrar(url string) {
	if !ventanaPropia(url) {
		abrirVentana(url)
	}
}

var (
	ventanaAbierta atomic.Bool // la ventana propia (Windows o la app de Mac) está abierta
	propia         atomic.Bool // hubo ventana propia: al cerrarla no hay que esperar a que la pantalla deje de avisar
)

// lo usa Ondi web (en la última media hora) o el celular
func enUso() bool { return time.Now().Unix()-ultimaOn.Load() < 30*60 || celEstado().On }

// se cierra solo si nadie lo usa. Con la ventana propia abierta, nunca. Si la pantalla está en el navegador avisa cada 5 s
// (minimizada, el navegador lo baja a una vez por minuto): 3 minutos sin aviso es que se cerró la pestaña.
func vigilar() {
	for range time.Tick(30 * time.Second) {
		if ventanaAbierta.Load() || enUso() {
			continue
		}
		if propia.Load() || time.Now().Unix()-ultimaUI.Load() > 3*60 {
			os.Exit(0)
		}
	}
}

// el informe para guardar en PDF: en otra ventana del programa (la app de Mac o Windows) o, si no, en el navegador
func abrirInforme(u string) bool {
	if ventana {
		avisarApp("VENTANA " + u)
		return true
	}
	if otraVentana(u) {
		return true
	}
	abrirURL(u)
	return false
}

// la página de una herramienta (Ondi Cámaras, Ondi Wifi) con la clave de la pantalla propia: así habla con /api/...
// sin emparejar. Solo se sirve en el puerto de la compu, nunca en el del celular.
func herramienta(w http.ResponseWriter, ruta string) bool {
	f := strings.TrimPrefix(ruta, "/")
	if strings.HasSuffix(f, "/") {
		f += "index.html"
	}
	b, err := fs.ReadFile(uiFS, "ui/"+f)
	if err != nil {
		return false
	}
	clave := fmt.Sprintf("<script>window.__ondiUI=%q;window.__ondiVersion=%q</script>", tokenUI, VERSION)
	html := string(b)
	if i := strings.Index(html, "<head>"); i >= 0 { // el idioma, antes que cualquier otro programa de la página (su idiomas.js lo lee al cargar)
		html = html[:i+6] + idiomaHerramientas() + html[i+6:]
	}
	if i := strings.Index(html, "</head>"); i >= 0 {
		html = html[:i] + clave + html[i:]
	} else {
		html = clave + html
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.Write([]byte(html))
	return true
}

// ¿el Ondi Scanner que ya está abierto sirve esta página? (uno de antes de las herramientas contesta 404)
func sirve(u string) bool {
	c := http.Client{Timeout: 2 * time.Second}
	r, err := c.Get(u)
	if err != nil {
		return false
	}
	r.Body.Close()
	return r.StatusCode == http.StatusOK
}

func jsonW(w http.ResponseWriter, v any, cod int) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(cod)
	json.NewEncoder(w).Encode(v)
}

// lo que pide Ondi web (otro origen): CORS, red privada y código de emparejado
func cors(w http.ResponseWriter, r *http.Request) bool {
	o := r.Header.Get("Origin")
	if o != "" && !origenes.MatchString(o) {
		jsonW(w, map[string]string{"error": "origen"}, 403)
		return false
	}
	if o != "" {
		w.Header().Set("Access-Control-Allow-Origin", o)
		w.Header().Set("Vary", "Origin")
	}
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-Ondi-Codigo")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Private-Network", "true")
	if r.Method == http.MethodOptions {
		w.WriteHeader(204)
		return false
	}
	return true
}

func emparejado(r *http.Request) bool { return r.Header.Get("X-Ondi-Codigo") == codigo }

// lo que pide la pantalla propia: mismo origen y el token que solo ella tiene
func deLaUI(w http.ResponseWriter, r *http.Request) bool {
	if puertoLocal(r) == PUERTO_CEL { // el teléfono (ver celular.go)
		if !delCelular(r) {
			jsonW(w, map[string]string{"error": "no autorizado"}, 403)
			return false
		}
		ultimaUI.Store(time.Now().Unix())
		return true
	}
	o := r.Header.Get("Origin")
	if (o != "" && o != fmt.Sprintf("http://127.0.0.1:%d", puertoUI)) || r.Header.Get("X-Ondi-UI") != tokenUI {
		jsonW(w, map[string]string{"error": "no autorizado"}, 403)
		return false
	}
	ultimaUI.Store(time.Now().Unix())
	return true
}

func rutas(mux *http.ServeMux) {
	sub, _ := fs.Sub(uiFS, "ui")
	archivos := http.FileServer(http.FS(sub))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/" || r.URL.Path == "/index.html" {
			pantalla(w, tokenUI, "pc")
			return
		}
		if strings.HasPrefix(r.URL.Path, "/ondi/herr/") && (strings.HasSuffix(r.URL.Path, "/") || strings.HasSuffix(r.URL.Path, "/index.html")) && puertoLocal(r) == puertoUI {
			if herramienta(w, r.URL.Path) {
				return
			}
		}
		archivos.ServeHTTP(w, r)
	})

	// ----- para la pantalla propia -----
	mux.HandleFunc("/api/wifi", func(w http.ResponseWriter, r *http.Request) { // Ondi Wifi adentro del programa
		if puertoLocal(r) == PUERTO_CEL || !deLaUI(w, r) {
			if puertoLocal(r) == PUERTO_CEL {
				jsonW(w, map[string]string{"error": "no autorizado"}, 403)
			}
			return
		}
		jsonW(w, muestreo.leer(), 200)
	})
	mux.HandleFunc("/api/estado", func(w http.ResponseWriter, r *http.Request) {
		if !deLaUI(w, r) {
			return
		}
		if puertoLocal(r) == PUERTO_CEL { // al teléfono no se le pasa el código de Ondi web
			jsonW(w, map[string]any{"version": VERSION, "so": runtime.GOOS, "redes": misRedes(), "equipo": nombreEquipo(), "celular": true}, 200)
			return
		}
		jsonW(w, map[string]any{"version": VERSION, "canal": canal, "codigo": codigo, "so": runtime.GOOS, "redes": misRedes(), "ondi": time.Now().Unix()-ultimaOn.Load() < 60, "equipo": nombreEquipo(), "cel": celEstado(), "nueva": versionNueva()}, 200)
	})
	mux.HandleFunc("/api/celular", func(w http.ResponseWriter, r *http.Request) {
		if puertoLocal(r) == PUERTO_CEL || !deLaUI(w, r) {
			if puertoLocal(r) == PUERTO_CEL {
				jsonW(w, map[string]string{"error": "no autorizado"}, 403)
			}
			return
		}
		if r.Method == http.MethodPost {
			var d struct{ On bool }
			json.NewDecoder(r.Body).Decode(&d)
			if d.On {
				if err := celPrender(); err != nil {
					jsonW(w, estadoCel{Error: err.Error()}, 200)
					return
				}
			} else {
				celApagar()
			}
		}
		jsonW(w, celEstado(), 200)
	})
	mux.HandleFunc("/api/escanear", func(w http.ResponseWriter, r *http.Request) {
		if !deLaUI(w, r) {
			return
		}
		escanearHTTP(w, r, true)
	})
	mux.HandleFunc("/api/ultimo", func(w http.ResponseWriter, r *http.Request) {
		if !deLaUI(w, r) {
			return
		}
		ultimo.Lock()
		defer ultimo.Unlock()
		jsonW(w, ultimo.Resultado, 200)
	})
	mux.HandleFunc("/api/abrir", func(w http.ResponseWriter, r *http.Request) {
		if !deLaUI(w, r) {
			return
		}
		var d struct {
			Que, IP string
			Puerto  int
		}
		json.NewDecoder(r.Body).Decode(&d)
		if net.ParseIP(d.IP) == nil {
			jsonW(w, map[string]string{"error": "IP inválida"}, 400)
			return
		}
		switch d.Que {
		case "web":
			esq := "http"
			if d.Puerto == 443 || d.Puerto == 8443 {
				esq = "https"
			}
			u := esq + "://" + d.IP
			if d.Puerto != 0 && d.Puerto != 80 && d.Puerto != 443 {
				u += fmt.Sprintf(":%d", d.Puerto)
			}
			abrirURL(u + "/")
		case "rdp":
			abrirRDP(d.IP)
		case "rtsp": // el reproductor que tenga la compu (VLC, por ejemplo)
			abrirURL(fmt.Sprintf("rtsp://%s:%d/", d.IP, max(d.Puerto, 554)))
		case "ondi":
			abrirURL("https://unitytech.uy/ondi/?desde=scanner")
		case "ondi-traer": // «Mandar a Ondi»: Ondi web trae el último escaneo (con el código de emparejado)
			abrirURL("https://unitytech.uy/ondi/r/?scanner")
		case "bajar":
			abrirURL(URL_BAJAR + "?desde=aviso")
		case "sin-avisos":
			apagarAvisos()
		}
		jsonW(w, map[string]bool{"ok": true}, 200)
	})
	mux.HandleFunc("/api/ping", func(w http.ResponseWriter, r *http.Request) { // ping continuo a uno o a varios
		if deLaUI(w, r) && r.Method == http.MethodPost {
			pingHTTP(w, r)
		}
	})
	// 1.10: Diagnóstico. El camino y el resumen, también desde el celular; la velocidad entre compus, solo desde la pantalla de la compu
	for ruta, f := range map[string]http.HandlerFunc{"/api/camino": caminoHTTP, "/api/diagnostico": diagHTTP, "/api/velocidad": velocidadHTTP, "/api/velcel": velCelHTTP} {
		mux.HandleFunc(ruta, func(w http.ResponseWriter, r *http.Request) {
			if ruta == "/api/velocidad" && puertoLocal(r) == PUERTO_CEL {
				http.NotFound(w, r)
				return
			}
			if deLaUI(w, r) && (r.Method == http.MethodPost || ruta == "/api/velcel") {
				f(w, r)
			}
		})
	}
	mux.HandleFunc("/api/idioma", func(w http.ResponseWriter, r *http.Request) {
		if deLaUI(w, r) {
			idiomaHTTP(w, r)
		}
	})
	mux.HandleFunc("/api/lugares", func(w http.ResponseWriter, r *http.Request) {
		if deLaUI(w, r) {
			lugaresHTTP(w, r)
		}
	})
	// switches y VLAN por SNMP, y escuchar al switch (LLDP/CDP)
	// (no desde el celular: la comunidad y las claves no viajan por el wifi del lugar)
	mux.HandleFunc("/api/red", func(w http.ResponseWriter, r *http.Request) {
		if puertoLocal(r) == PUERTO_CEL {
			http.NotFound(w, r)
			return
		}
		if deLaUI(w, r) && r.Method == http.MethodPost {
			redHTTP(w, r)
		}
	})
	mux.HandleFunc("/api/red/clave", func(w http.ResponseWriter, r *http.Request) {
		if puertoLocal(r) == PUERTO_CEL {
			http.NotFound(w, r)
			return
		}
		if deLaUI(w, r) {
			claveHTTP(w, r)
		}
	})
	mux.HandleFunc("/api/escuchar", func(w http.ResponseWriter, r *http.Request) {
		if puertoLocal(r) == PUERTO_CEL {
			http.NotFound(w, r)
			return
		}
		if deLaUI(w, r) {
			escucharHTTP(w, r)
		}
	})
	mux.HandleFunc("/api/marca", func(w http.ResponseWriter, r *http.Request) {
		if deLaUI(w, r) {
			marcaHTTP(w, r)
		}
	})
	mux.HandleFunc("/api/informe", func(w http.ResponseWriter, r *http.Request) {
		if !deLaUI(w, r) {
			return
		}
		var d struct {
			Cliente string
			Abrir   bool
		}
		json.NewDecoder(r.Body).Decode(&d)
		k := nuevoInforme(d.Cliente)
		enVentana := false
		if d.Abrir && puertoLocal(r) != PUERTO_CEL { // en la compu se abre en otra ventana, con «Guardar como PDF o imprimir»
			enVentana = abrirInforme(fmt.Sprintf("http://127.0.0.1:%d/informe?k=%s", puertoUI, k))
		}
		jsonW(w, map[string]any{"url": "/informe?k=" + k, "ventana": enVentana}, 200)
	})
	mux.HandleFunc("/informe", informeHTTP)
	mux.HandleFunc("/api/wol", func(w http.ResponseWriter, r *http.Request) {
		if !deLaUI(w, r) {
			return
		}
		var d struct{ MAC string }
		json.NewDecoder(r.Body).Decode(&d)
		if err := despertar(d.MAC); err != nil {
			jsonW(w, map[string]string{"error": err.Error()}, 400)
			return
		}
		jsonW(w, map[string]bool{"ok": true}, 200)
	})
	mux.HandleFunc("/api/salir", func(w http.ResponseWriter, r *http.Request) {
		if !deLaUI(w, r) {
			return
		}
		jsonW(w, map[string]bool{"ok": true}, 200)
		go func() { time.Sleep(200 * time.Millisecond); os.Exit(0) }()
	})

	// ----- para Ondi web (compatible con Ondi Técnico) -----
	mux.HandleFunc("/hola", func(w http.ResponseWriter, r *http.Request) {
		if !cors(w, r) {
			return
		}
		ultimaOn.Store(time.Now().Unix())
		jsonW(w, map[string]any{"ok": true, "version": "1.1", "programa": "Ondi Scanner " + VERSION, "so": soNombre(), "equipo": nombreEquipo(), "redes": misRedes(), "emparejado": emparejado(r), "puede": []string{"red", "bocas", "aca", "ping", "ios"}}, 200)
	})
	mux.HandleFunc("/wifi", func(w http.ResponseWriter, r *http.Request) {
		if !cors(w, r) {
			return
		}
		if !emparejado(r) {
			jsonW(w, map[string]string{"error": "codigo"}, 401)
			return
		}
		ultimaOn.Store(time.Now().Unix())
		jsonW(w, muestreo.leer(), 200)
	})
	mux.HandleFunc("/ultimo", func(w http.ResponseWriter, r *http.Request) { // «Mandar a Ondi»
		if !cors(w, r) {
			return
		}
		if !emparejado(r) {
			jsonW(w, map[string]string{"error": "codigo"}, 401)
			return
		}
		ultimaOn.Store(time.Now().Unix())
		ultimo.Lock()
		defer ultimo.Unlock()
		jsonW(w, ultimo.Resultado, 200)
	})
	for ruta, f := range map[string]http.HandlerFunc{"/red": redHTTP, "/red/clave": claveHTTP, "/escuchar": escucharHTTP, "/bocas": bocasHTTP, "/aca": acaHTTP, "/ping": pingHTTP} { // lo mismo para Ondi web
		mux.HandleFunc(ruta, func(w http.ResponseWriter, r *http.Request) {
			if !cors(w, r) {
				return
			}
			if !emparejado(r) {
				jsonW(w, map[string]string{"error": "codigo"}, 401)
				return
			}
			ultimaOn.Store(time.Now().Unix())
			f(w, r)
		})
	}
	mux.HandleFunc("/escanear", func(w http.ResponseWriter, r *http.Request) {
		if !cors(w, r) {
			return
		}
		if !emparejado(r) {
			jsonW(w, map[string]string{"error": "codigo"}, 401)
			return
		}
		ultimaOn.Store(time.Now().Unix())
		escanearHTTP(w, r, false)
	})
}

func nombreEquipo() string { h, _ := os.Hostname(); return h }

func soNombre() string {
	switch runtime.GOOS {
	case "windows":
		return "Windows"
	case "darwin":
		return "Mac"
	}
	return "Linux"
}
