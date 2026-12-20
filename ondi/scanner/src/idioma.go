// Idiomas (1.6.1, Christian 18/12: «tiene que estar en muchos idiomas: cuando lo bajaste, elegís el idioma y entrás»).
// La elección queda en esta compu (idioma.txt, en la carpeta de configuración): la usan la pantalla, el teléfono, el
// informe y las otras puertas (Ondi Cámaras y Ondi Wifi). La primera vez la pantalla muestra la bienvenida para elegirlo,
// con el idioma del sistema ya marcado. Los diccionarios son ui/i18n/<idioma>.json (los arma i18n/armar.js): la clave es
// el texto en español; la pantalla los recibe adentro de la página (sin esperar nada) y acá se usan para el informe.
package main

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
)

// los idiomas que más usan los técnicos en el mundo (el orden es el de la bienvenida)
var IDIOMAS = []string{"es", "en", "pt", "fr", "de", "it", "ru", "zh-CN", "ja", "ko", "ar", "hi", "tr", "pl", "id", "vi"}

var dics struct {
	sync.Mutex
	crudo map[string][]byte            // el JSON tal cual, para meterlo en la página
	t     map[string]map[string]string // para el informe
}

func idiomaValido(l string) bool {
	for _, x := range IDIOMAS {
		if x == l {
			return true
		}
	}
	return false
}

// «es_UY.UTF-8», «pt-BR», «zh-Hant-TW» o «en» → uno de los nuestros (si no hay, inglés)
func idiomaDe(loc string) string {
	l := strings.ToLower(strings.TrimSpace(strings.SplitN(strings.SplitN(loc, ".", 2)[0], "@", 2)[0]))
	l = strings.ReplaceAll(l, "_", "-")
	if l == "" || l == "c" || l == "posix" {
		return ""
	}
	if strings.HasPrefix(l, "zh") {
		return "zh-CN"
	}
	if strings.HasPrefix(l, "in") && (len(l) == 2 || l[2] == '-') { // el código viejo del indonesio
		return "id"
	}
	for _, x := range IDIOMAS {
		if len(l) >= 2 && l[:2] == x[:2] && (len(l) == 2 || l[2] == '-') {
			return x
		}
	}
	return "en"
}

// el idioma del sistema ("" si no se sabe: entonces la bienvenida marca español y no dice que es el de la compu)
func idiomaSistema() string {
	if l := idiomaDe(idiomaSO()); l != "" {
		return l
	}
	for _, v := range []string{"LC_ALL", "LC_MESSAGES", "LANGUAGE", "LANG"} {
		if l := idiomaDe(strings.SplitN(os.Getenv(v), ":", 2)[0]); l != "" {
			return l
		}
	}
	return ""
}

var idiomaMu sync.Mutex

// el elegido ("" si todavía no se eligió) y el que se usa
func idiomaElegido() string {
	b, _ := os.ReadFile(filepath.Join(dirConf(), "idioma.txt"))
	if l := strings.TrimSpace(string(b)); idiomaValido(l) {
		return l
	}
	return ""
}

var sistemaUna = sync.OnceValue(idiomaSistema)

func idiomaActual() string {
	if l := idiomaElegido(); l != "" {
		return l
	}
	if l := sistemaUna(); l != "" {
		return l
	}
	return "es" // por defecto, español (Christian 18/12)
}

func dicCrudo(l string) []byte {
	if l == "es" {
		return []byte("{}")
	}
	dics.Lock()
	defer dics.Unlock()
	if dics.crudo == nil {
		dics.crudo, dics.t = map[string][]byte{}, map[string]map[string]string{}
	}
	if b, ok := dics.crudo[l]; ok {
		return b
	}
	b, err := fs.ReadFile(uiFS, "ui/i18n/"+l+".json")
	var d struct {
		T map[string]string `json:"t"`
	}
	if err != nil || json.Unmarshal(b, &d) != nil {
		b, d.T = []byte("{}"), map[string]string{}
	} else if b, err = json.Marshal(d.T); err != nil { // solo las traducciones, sin espacios
		b = []byte("{}")
	}
	dics.crudo[l], dics.t[l] = b, d.T
	return b
}

// T traduce un texto del informe al idioma elegido. La clave es el texto en español; con %d o %s, como fmt.Sprintf.
func T(s string, a ...any) string {
	l := idiomaActual()
	f := s
	if l != "es" {
		dicCrudo(l)
		dics.Lock()
		if x := dics.t[l][s]; x != "" {
			f = x
		}
		dics.Unlock()
	}
	if len(a) > 0 {
		return fmt.Sprintf(f, a...)
	}
	return f
}

func dirDe(l string) string {
	if l == "ar" {
		return "rtl"
	}
	return "ltr"
}

// lo que se mete en la pantalla antes de sus programas: el idioma, si hay que mostrar la bienvenida, el diccionario y
// (1.7) los textos de la revisión de la obra en español (la pantalla los traduce con el mismo diccionario)
func idiomaPagina(elegir bool) string {
	l := idiomaActual()
	av, _ := json.Marshal(avisoTxt) // json.Marshal escapa < y >: no se puede cerrar el script desde los textos
	return fmt.Sprintf(`<script>window.__ondi={idioma:%q,sistema:%q,elegir:%t,dic:%s,avisos:%s}</script>`, l, sistemaUna(), elegir && idiomaElegido() == "", dicCrudo(l), av)
}

// Ondi Cámaras y Ondi Wifi tienen su propia capa de idiomas (idiomas.js, es/en/pt): cuando se elige un idioma en el
// programa se les pasa una vez (si no lo tienen, inglés). Si después se cambia adentro de ellas, se respeta.
func idiomaHerramientas() string {
	l := idiomaActual()
	h := l
	if h != "es" && h != "en" && h != "pt" {
		h = "en"
	}
	return fmt.Sprintf(`<script>window.__ondiIdioma=%q;try{if(localStorage.getItem('ondi.scanner.idioma')!==%q){localStorage.setItem('ondi.scanner.idioma',%q);localStorage.setItem('ondi.idioma',%q);localStorage.setItem('ondi-camaras.idioma',%q)}}catch(e){}</script>`, l, l, l, h, h)
}

func idiomaHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodPost {
		if puertoLocal(r) == PUERTO_CEL {
			jsonW(w, map[string]string{"error": "no autorizado"}, 403)
			return
		}
		var d struct{ Idioma string }
		json.NewDecoder(r.Body).Decode(&d)
		if !idiomaValido(d.Idioma) {
			jsonW(w, map[string]string{"error": "idioma"}, 400)
			return
		}
		idiomaMu.Lock()
		err := os.WriteFile(filepath.Join(dirConf(), "idioma.txt"), []byte(d.Idioma), 0o644)
		idiomaMu.Unlock()
		if err != nil {
			jsonW(w, map[string]string{"error": err.Error()}, 500)
			return
		}
	}
	jsonW(w, map[string]any{"idioma": idiomaActual(), "elegido": idiomaElegido() != "", "sistema": sistemaUna(), "lista": IDIOMAS}, 200)
}
