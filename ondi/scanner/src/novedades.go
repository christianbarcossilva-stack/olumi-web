// Aviso de versión nueva: al abrirse, pregunta una vez a la página de descarga qué versión hay.
// No baja nada ni se actualiza solo (la gente de IT no quiere que un programa se cambie sin preguntar):
// solo muestra «Hay una versión nueva» con el enlace. No manda datos de la compu ni de la red.
// Se apaga con «No avisar más» (queda anotado en la carpeta del programa) o abriéndolo con --sin-avisos.
package main

import (
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

const URL_VERSION = "https://unitytech.uy/ondi/scanner/descargas/version.json"
const URL_BAJAR = "https://unitytech.uy/ondi/scanner/"

var nueva struct {
	sync.Mutex
	version string
}

func avisosApagados() bool {
	for _, a := range os.Args[1:] {
		if a == "--sin-avisos" {
			return true
		}
	}
	_, err := os.Stat(filepath.Join(dirConf(), "sin-avisos.txt"))
	return err == nil
}

func apagarAvisos() {
	os.WriteFile(filepath.Join(dirConf(), "sin-avisos.txt"), []byte("No avisar de versiones nuevas. Borrá este archivo para volver a avisar.\n"), 0o644)
	nueva.Lock()
	nueva.version = ""
	nueva.Unlock()
}

// «1.10.0» es más nueva que «1.9.2»
func masNueva(a, b string) bool {
	pa, pb := strings.Split(a, "."), strings.Split(b, ".")
	for i := 0; i < 3; i++ {
		x, y := 0, 0
		if i < len(pa) {
			x, _ = strconv.Atoi(pa[i])
		}
		if i < len(pb) {
			y, _ = strconv.Atoi(pb[i])
		}
		if x != y {
			return x > y
		}
	}
	return false
}

func buscarNovedades() {
	if avisosApagados() {
		return
	}
	cl := &http.Client{Timeout: 6 * time.Second}
	q, _ := http.NewRequest("GET", URL_VERSION, nil)
	q.Header.Set("User-Agent", "OndiScanner/"+VERSION)
	r, err := cl.Do(q)
	if err != nil {
		return // sin internet: sigue igual
	}
	defer r.Body.Close()
	var v struct{ Version string }
	if r.StatusCode != 200 || json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&v) != nil {
		return
	}
	if masNueva(v.Version, VERSION) {
		nueva.Lock()
		nueva.version = v.Version
		nueva.Unlock()
	}
}

func versionNueva() string { nueva.Lock(); defer nueva.Unlock(); return nueva.version }
