// Modo Terminal: el mismo escaneo, sin pantalla, para scripts y para la gente que automatiza.
//
//	OndiScanner --escanear 192.168.1.0/24            tabla en la terminal
//	OndiScanner --escanear 192.168.1.0/24 --csv      lista separada por punto y coma (para Excel)
//	OndiScanner --escanear 192.168.1.0/24 --json     una línea JSON por equipo
//	OndiScanner --camaras                            solo lo que se anuncia (cámaras en otra red, UPnP)
//	--lugar "Cliente X"   compara con el escaneo anterior de ese lugar (nuevos, faltan, cambió de IP)
//	--sin-servicios       más rápido: sin probar puertos
//	--salida archivo      guarda el resultado en un archivo en vez de mostrarlo
package main

import (
	"context"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"os/signal"
	"strings"
	"text/tabwriter"
)

const AYUDA_CLI = `Ondi Scanner %s · escáner de red gratis de Ondi (unitytech.uy/ondi/scanner)

Uso:
  OndiScanner --escanear <red> [opciones]   recorre la red: 192.168.1.0/24, 10.0.0.1-50, o varias separadas por coma
  OndiScanner --camaras [opciones]          solo los equipos que se anuncian (cámaras Hikvision, Dahua y ONVIF, aunque estén en otra red)

Opciones:
  --csv                 lista separada por punto y coma (se abre en Excel)
  --json                una línea JSON por equipo
  --salida <archivo>    guarda el resultado en ese archivo
  --lugar <nombre>      compara con el escaneo anterior de ese lugar (nuevos, cambió de IP, faltan)
  --sin-servicios       más rápido: no prueba puertos
  --sin-camaras         no pregunta quién se anuncia
  --version             muestra la versión
  --ayuda               esta ayuda

Sin opciones abre la pantalla de siempre.
`

// esCLI: true si el programa se abrió con opciones de Terminal (y ya hizo su trabajo)
func esCLI() bool {
	a := os.Args[1:]
	tiene := func(f ...string) bool {
		for _, x := range a {
			for _, y := range f {
				if x == y {
					return true
				}
			}
		}
		return false
	}
	valor := func(f ...string) string {
		for i, x := range a {
			for _, y := range f {
				if x == y && i+1 < len(a) {
					return a[i+1]
				}
				if strings.HasPrefix(x, y+"=") {
					return x[len(y)+1:]
				}
			}
		}
		return ""
	}
	if !tiene("--escanear", "-e", "--camaras", "--ayuda", "-h", "--help", "--version") && valor("--escanear", "-e") == "" {
		return false
	}
	consolaPadre() // en Windows, escribe en la ventana desde la que se llamó
	if tiene("--ayuda", "-h", "--help") {
		fmt.Printf(AYUDA_CLI, VERSION)
		return true
	}
	if tiene("--version") {
		fmt.Println("Ondi Scanner " + VERSION)
		return true
	}
	o := Opciones{Red: valor("--escanear", "-e"), Lugar: valor("--lugar"), Solo: tiene("--camaras")}
	if tiene("--sin-servicios") {
		f := false
		o.Puertos = &f
	}
	if tiene("--sin-camaras") {
		f := false
		o.Anuncios = &f
	}
	if !o.Solo && o.Red == "" {
		fmt.Fprintln(os.Stderr, "Falta la red. Ej.: OndiScanner --escanear 192.168.1.0/24")
		os.Exit(2)
	}
	var out io.Writer = os.Stdout
	if f := valor("--salida", "-o"); f != "" {
		fh, err := os.Create(f)
		if err != nil {
			fmt.Fprintln(os.Stderr, "No se pudo crear el archivo:", err)
			os.Exit(1)
		}
		defer fh.Close()
		out = fh
	}
	cargarCodigo()
	go cargarOUI()
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt)
	defer cancel()
	total, hechos := 0, 0
	jsonl := tiene("--json")
	enc := json.NewEncoder(out)
	R, err := escanearTodo(ctx, o, func(v any) {
		switch m := v.(type) {
		case map[string]any:
			switch m["t"] {
			case "inicio":
				total, _ = m["total"].(int)
			case "avance":
				if n, ok := m["hechos"].(int64); ok {
					hechos = int(n)
				}
				if total > 0 {
					fmt.Fprintf(os.Stderr, "\rRecorriendo %d de %d…", hechos, total)
				}
			}
		case *Equipo:
			if jsonl {
				enc.Encode(m)
			}
		}
	})
	if total > 0 {
		fmt.Fprint(os.Stderr, "\r                                        \r")
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	if jsonl {
		return true
	}
	if tiene("--csv") {
		w := csv.NewWriter(out)
		w.Comma = ';'
		w.Write([]string{"IP", "Nombre", "Qué es", "Fabricante", "Modelo", "MAC", "Servicios", "Estado", "Nota"})
		for _, e := range R.Equipos {
			w.Write([]string{e.IP, siVacio(e.Nombre, e.Web), tipoNom[e.Tipo], e.Fab, e.Modelo, e.MAC, servicios(e), estadoTxt(e), e.Nota})
		}
		w.Flush()
	} else {
		tw := tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
		fmt.Fprintln(tw, "IP\tNOMBRE\tQUÉ ES\tFABRICANTE\tMAC\tSERVICIOS\tESTADO")
		for _, e := range R.Equipos {
			fmt.Fprintf(tw, "%s\t%s\t%s\t%s\t%s\t%s\t%s\n", e.IP, corto(siVacio(e.Nombre, siVacio(e.Web, "—")), 28), tipoNom[e.Tipo], corto(siVacio(strings.TrimSpace(e.Fab+" "+e.Modelo), "—"), 30), siVacio(e.MAC, "—"), corto(siVacio(servicios(e), "—"), 40), estadoTxt(e))
		}
		tw.Flush()
	}
	c := R.Cambios
	fmt.Fprintf(os.Stderr, "%d equipos en %.1f s", len(R.Equipos)-c.Faltan, R.Seg)
	if c.Antes != "" {
		fmt.Fprintf(os.Stderr, " · desde el %s: %d nuevos, %d cambiaron de IP, %d faltan", fechaLarga(c.Antes), c.Nuevos, c.CambioIP, c.Faltan)
	}
	if len(c.Repetidas) > 0 {
		fmt.Fprintf(os.Stderr, " · IP repetida: %s", strings.Join(c.Repetidas, ", "))
	}
	fmt.Fprintln(os.Stderr)
	return true
}

func servicios(e Equipo) string {
	s := []string{}
	for i, p := range e.Puertos {
		q := fmt.Sprint(p)
		if i < len(e.Que) && e.Que[i] != "" {
			q = e.Que[i] + " (" + q + ")"
		}
		s = append(s, q)
	}
	return strings.Join(s, ", ")
}

func estadoTxt(e Equipo) string {
	s := []string{}
	if e.Falta {
		s = append(s, "ya no responde")
	}
	if e.Nuevo {
		s = append(s, "nuevo")
	}
	if e.Antes != "" {
		s = append(s, "antes "+e.Antes)
	}
	if e.Repetida {
		s = append(s, "IP repetida")
	}
	if e.Otra {
		s = append(s, "otra red")
	}
	if e.Activa != nil && !*e.Activa {
		s = append(s, "sin activar")
	}
	return strings.Join(s, ", ")
}

func corto(s string, n int) string {
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[:n-1]) + "…"
}
