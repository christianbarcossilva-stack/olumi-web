package main

// Modo ventana: lo usa la app de Mac (Ondi Scanner.app), que muestra la pantalla en su propia ventana
// y arranca este motor como proceso hijo. Se hablan por líneas de texto:
//   motor → app: «URL http://127.0.0.1:47800/» al arrancar, «WIFI» cuando necesita una lectura del wifi
//   motor → app: «VENTANA http://…» para abrir otra ventana (el informe, que se guarda en PDF desde ahí)
//   app → motor: «WIFI {json}» con la lectura (CoreWLAN, más rápida y exacta que system_profiler)
//   app → motor: «CERRAR» cuando se cierra la ventana. Si Ondi web o el celular lo usan contesta «SEGUIR» (la app queda
//                en el Dock, sin ventana, hasta que nadie lo use); si no, se cierra y la app con él
//   app → motor: «ABIERTA» cuando se vuelve a abrir la ventana desde el Dock
// Si la app se cierra, se cierra la entrada estándar y el motor se va con ella.

import (
	"bufio"
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"sync"
	"time"
)

var (
	ventana        = len(os.Args) > 1 && os.Args[1] == "--ventana"
	salidaMu       sync.Mutex
	wifiMu         sync.Mutex
	wifiResp       = make(chan *Lectura, 1)
	sinNativoHasta time.Time // la app no contestó: hasta esa hora se usa system_profiler y después se le vuelve a pedir
)

func avisarApp(s string) {
	salidaMu.Lock()
	fmt.Fprintln(os.Stdout, s)
	salidaMu.Unlock()
}

// lee lo que manda la app; cuando la app se cierra (fin de la entrada) el motor también se cierra
func escucharApp() {
	sc := bufio.NewScanner(os.Stdin)
	sc.Buffer(make([]byte, 1<<20), 1<<22)
	for sc.Scan() {
		t := sc.Text()
		switch t {
		case "CERRAR":
			if !enUso() {
				os.Exit(0)
			}
			ventanaAbierta.Store(false)
			avisarApp("SEGUIR")
		case "ABIERTA":
			ventanaAbierta.Store(true)
		}
		if strings.HasPrefix(t, "WIFI ") {
			var l Lectura
			if json.Unmarshal([]byte(t[5:]), &l) == nil {
				select {
				case wifiResp <- &l:
				default:
				}
			}
		}
	}
	os.Exit(0)
}

// le pide la lectura del wifi a la app; nil si no está en modo ventana o no contesta
func wifiNativo() *Lectura {
	if !ventana {
		return nil
	}
	wifiMu.Lock()
	defer wifiMu.Unlock()
	if time.Now().Before(sinNativoHasta) {
		return nil
	}
	select { // descarta una respuesta vieja
	case <-wifiResp:
	default:
	}
	avisarApp("WIFI")
	select {
	case l := <-wifiResp:
		return l
	case <-time.After(12 * time.Second):
		// el primer escaneo después de dar el permiso de Localización puede tardar: se vuelve a probar en un minuto
		sinNativoHasta = time.Now().Add(time.Minute)
		return nil
	}
}
