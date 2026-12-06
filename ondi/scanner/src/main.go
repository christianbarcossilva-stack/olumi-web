// Ondi Scanner: escáner de red gratuito de Ondi (Unity Tech).
// Se abre con doble clic, muestra su pantalla en el navegador (http://127.0.0.1:47800) y recorre la red:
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
	VERSION = "1.3.0"
	PUERTO  = 47800
)

//go:embed ui
var uiFS embed.FS

var (
	codigo   string                                   // emparejado con Ondi web
	tokenUI  string                                   // solo la pantalla propia lo conoce
	origenes = regexp.MustCompile(`^(https://(www\.)?unitytech\.uy|http://(127\.0\.0\.1|localhost)(:\d+)?)$`)
	ultimaUI atomic.Int64                             // la pantalla avisa que sigue abierta
	ultimaOn atomic.Int64                             // Ondi web pidió algo
	ultimo   struct{ sync.Mutex; Resultado }              // el último escaneo, para la pantalla, el informe y Ondi web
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

func main() {
	if esCLI() {
		return
	}
	url := fmt.Sprintf("http://127.0.0.1:%d/", PUERTO)
	ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", PUERTO))
	if err != nil { // ya está abierto: se muestra la pantalla del que está corriendo
		if ventana {
			avisarApp("URL " + url)
			escucharApp()
		}
		abrirVentana(url)
		return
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
	if ventana { // la app de Mac muestra la pantalla y decide cuándo cerrar
		go escucharApp()
		ln2 := ln
		go func() { time.Sleep(100 * time.Millisecond); avisarApp("URL " + url) }()
		http.Serve(ln2, mux)
		return
	}
	go func() {
		// se cierra solo si nadie lo usa. La pantalla avisa cada 5 s (con la ventana minimizada, el navegador lo baja
		// a una vez por minuto): 3 minutos sin aviso es que se cerró la ventana. Si Ondi web o el celular lo usan, sigue.
		for range time.Tick(30 * time.Second) {
			n := time.Now().Unix()
			if n-ultimaUI.Load() > 3*60 && n-ultimaOn.Load() > 30*60 && !celEstado().On {
				os.Exit(0)
			}
		}
	}()
	go func() { time.Sleep(300 * time.Millisecond); abrirVentana(url) }()
	fmt.Printf("Ondi Scanner %s · %s\nCódigo para Ondi web: %s\n", VERSION, url, codigo)
	http.Serve(ln, mux)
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
	if (o != "" && o != fmt.Sprintf("http://127.0.0.1:%d", PUERTO)) || r.Header.Get("X-Ondi-UI") != tokenUI {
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
		archivos.ServeHTTP(w, r)
	})

	// ----- para la pantalla propia -----
	mux.HandleFunc("/api/estado", func(w http.ResponseWriter, r *http.Request) {
		if !deLaUI(w, r) {
			return
		}
		if puertoLocal(r) == PUERTO_CEL { // al teléfono no se le pasa el código de Ondi web
			jsonW(w, map[string]any{"version": VERSION, "so": runtime.GOOS, "redes": misRedes(), "equipo": nombreEquipo(), "celular": true}, 200)
			return
		}
		jsonW(w, map[string]any{"version": VERSION, "codigo": codigo, "so": runtime.GOOS, "redes": misRedes(), "ondi": time.Now().Unix()-ultimaOn.Load() < 60, "equipo": nombreEquipo(), "cel": celEstado(), "nueva": versionNueva()}, 200)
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
		var d struct{ Que, IP string; Puerto int }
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
	mux.HandleFunc("/api/lugares", func(w http.ResponseWriter, r *http.Request) {
		if deLaUI(w, r) {
			lugaresHTTP(w, r)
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
		if d.Abrir && puertoLocal(r) != PUERTO_CEL { // en la compu se abre en el navegador, que es el que guarda en PDF
			abrirURL(fmt.Sprintf("http://127.0.0.1:%d/informe?k=%s", PUERTO, k))
		}
		jsonW(w, map[string]string{"url": "/informe?k=" + k}, 200)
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
		jsonW(w, map[string]any{"ok": true, "version": "1.1", "programa": "Ondi Scanner " + VERSION, "so": soNombre(), "equipo": nombreEquipo(), "redes": misRedes(), "emparejado": emparejado(r)}, 200)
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
