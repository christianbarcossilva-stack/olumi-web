// Lugares guardados (cada cliente o sitio con su red), notas por equipo, historial para comparar
// y los datos de la instaladora para el informe. Todo queda en la carpeta del programa, en esta compu.
package main

import (
	"crypto/sha1"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

type Lugar struct {
	Nombre string            `json:"nombre"`
	Red    string            `json:"red"`
	Notas  map[string]string `json:"notas,omitempty"` // por MAC (o IP si no tiene)
	Fecha  string            `json:"fecha,omitempty"`
}

var lugaresMu sync.Mutex

func archivoLugares() string { return filepath.Join(dirConf(), "lugares.json") }

func leerLugares() []Lugar {
	var L []Lugar
	if b, err := os.ReadFile(archivoLugares()); err == nil {
		json.Unmarshal(b, &L)
	}
	return L
}

func escribirLugares(L []Lugar) error {
	sort.Slice(L, func(i, j int) bool { return strings.ToLower(L[i].Nombre) < strings.ToLower(L[j].Nombre) })
	b, _ := json.MarshalIndent(L, "", " ")
	return os.WriteFile(archivoLugares(), b, 0o600)
}

// las notas de un lugar ("" = las de los escaneos sin lugar)
func notasDe(lugar string) map[string]string {
	lugaresMu.Lock()
	defer lugaresMu.Unlock()
	for _, l := range leerLugares() {
		if l.Nombre == lugar {
			if l.Notas == nil {
				return map[string]string{}
			}
			return l.Notas
		}
	}
	return map[string]string{}
}

func cambiarLugares(f func(L []Lugar) ([]Lugar, error)) error {
	lugaresMu.Lock()
	defer lugaresMu.Unlock()
	L, err := f(leerLugares())
	if err != nil {
		return err
	}
	return escribirLugares(L)
}

func buscarLugar(L []Lugar, nombre string) int {
	for i := range L {
		if L[i].Nombre == nombre {
			return i
		}
	}
	return -1
}

func lugaresHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		lugaresMu.Lock()
		L := leerLugares()
		lugaresMu.Unlock()
		out := []map[string]any{}
		for _, l := range L {
			if l.Nombre == "" {
				continue
			}
			out = append(out, map[string]any{"nombre": l.Nombre, "red": l.Red, "notas": len(l.Notas), "fecha": l.Fecha})
		}
		jsonW(w, out, 200)
		return
	}
	var d struct {
		Accion, Nombre, Red, Lugar, Clave, Texto string
		Notas                                    map[string]string
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 2<<20)).Decode(&d); err != nil {
		jsonW(w, map[string]string{"error": "No se entendió el pedido."}, 400)
		return
	}
	d.Nombre, d.Lugar = strings.TrimSpace(d.Nombre), strings.TrimSpace(d.Lugar)
	err := cambiarLugares(func(L []Lugar) ([]Lugar, error) {
		switch d.Accion {
		case "guardar": // crea o actualiza un lugar con su red
			if d.Nombre == "" || len(d.Nombre) > 80 {
				return nil, errors.New("Poné un nombre de hasta 80 letras.")
			}
			if _, err := direcciones(d.Red); err != nil {
				return nil, err
			}
			if i := buscarLugar(L, d.Nombre); i >= 0 {
				L[i].Red = d.Red
			} else {
				L = append(L, Lugar{Nombre: d.Nombre, Red: d.Red, Fecha: time.Now().Format(time.RFC3339)})
			}
		case "borrar":
			if i := buscarLugar(L, d.Nombre); i >= 0 {
				L = append(L[:i], L[i+1:]...)
			}
			os.Remove(archivoHist(d.Nombre))
		case "nota", "notas": // una nota, o varias juntas (al importar una lista)
			i := buscarLugar(L, d.Lugar)
			if i < 0 {
				L = append(L, Lugar{Nombre: d.Lugar})
				i = len(L) - 1
			}
			if L[i].Notas == nil {
				L[i].Notas = map[string]string{}
			}
			if d.Accion == "nota" {
				d.Notas = map[string]string{d.Clave: d.Texto}
			}
			for k, t := range d.Notas {
				k, t = strings.TrimSpace(k), strings.TrimSpace(t)
				if k == "" {
					continue
				}
				if len(t) > 300 {
					t = t[:300]
				}
				if t == "" {
					delete(L[i].Notas, k)
				} else {
					L[i].Notas[k] = t
				}
			}
		default:
			return nil, errors.New("acción desconocida")
		}
		return L, nil
	})
	if err != nil {
		jsonW(w, map[string]string{"error": err.Error()}, 400)
		return
	}
	jsonW(w, map[string]bool{"ok": true}, 200)
}

// ----- historial: el último escaneo de cada lugar (o red), para decir qué cambió -----
func archivoHist(clave string) string {
	h := sha1.Sum([]byte(clave))
	d := filepath.Join(dirConf(), "historial")
	os.MkdirAll(d, 0o755)
	return filepath.Join(d, hex.EncodeToString(h[:8])+".json")
}

func leerHistorial(clave string) *Resultado {
	b, err := os.ReadFile(archivoHist(clave))
	if err != nil {
		return nil
	}
	var r Resultado
	if json.Unmarshal(b, &r) != nil {
		return nil
	}
	return &r
}

func guardarHistorial(clave string, r *Resultado) {
	b, _ := json.Marshal(r)
	os.WriteFile(archivoHist(clave), b, 0o600)
}

// ----- la instaladora, para el informe -----
type Marca struct {
	Empresa  string `json:"empresa"`
	Contacto string `json:"contacto"`
	Logo     string `json:"logo"` // data:image/…;base64,…
}

func archivoMarca() string { return filepath.Join(dirConf(), "marca.json") }

func leerMarca() Marca {
	var m Marca
	if b, err := os.ReadFile(archivoMarca()); err == nil {
		json.Unmarshal(b, &m)
	}
	return m
}

func marcaHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		jsonW(w, leerMarca(), 200)
		return
	}
	var m Marca
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 700<<10)).Decode(&m); err != nil {
		jsonW(w, map[string]string{"error": "El logo es muy pesado: usá uno de menos de 500 KB."}, 400)
		return
	}
	if m.Logo != "" && !(strings.HasPrefix(m.Logo, "data:image/png;base64,") || strings.HasPrefix(m.Logo, "data:image/jpeg;base64,") || strings.HasPrefix(m.Logo, "data:image/webp;base64,")) {
		jsonW(w, map[string]string{"error": "El logo tiene que ser una imagen PNG, JPG o WEBP."}, 400)
		return
	}
	if len(m.Empresa) > 80 || len(m.Contacto) > 160 {
		jsonW(w, map[string]string{"error": "Nombre o contacto demasiado largos."}, 400)
		return
	}
	b, _ := json.Marshal(m)
	os.WriteFile(archivoMarca(), b, 0o600)
	jsonW(w, map[string]bool{"ok": true}, 200)
}
