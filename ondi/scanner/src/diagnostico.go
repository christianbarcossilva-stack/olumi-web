// Los resultados de Diagnóstico que se suman al informe del cliente (1.10). La pantalla manda el texto ya en el idioma
// elegido; acá se guarda en memoria (al cerrar el programa se van: son de esta visita) y se escribe siempre escapado.
package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"sync"
)

type diagItem struct {
	Tipo   string     `json:"tipo"` // camino, canal o velocidad: uno de cada uno
	Titulo string     `json:"titulo"`
	Dice   string     `json:"dice"`
	Nivel  string     `json:"nivel"` // v, a o r
	Cabeza []string   `json:"cabeza"`
	Filas  [][]string `json:"filas"`
	Fecha  string     `json:"fecha"`
}

var diags struct {
	sync.Mutex
	l []diagItem
}

// POST {"sacar": "camino"} o un diagItem
func diagHTTP(w http.ResponseWriter, r *http.Request) {
	var d struct {
		diagItem
		Sacar string `json:"sacar"`
	}
	err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<17)).Decode(&d)
	t := siVacio(d.Sacar, d.Tipo)
	if err != nil || (t != "camino" && t != "canal" && t != "velocidad") || len(d.Filas) > 80 {
		jsonW(w, map[string]string{"error": "pedido"}, 400)
		return
	}
	diags.Lock()
	defer diags.Unlock()
	l := []diagItem{}
	for _, x := range diags.l {
		if x.Tipo != t {
			l = append(l, x)
		}
	}
	if d.Sacar == "" {
		l = append(l, d.diagItem)
	}
	diags.l = l
	jsonW(w, map[string]int{"n": len(l)}, 200)
}

func informeDiag(b *strings.Builder, e func(string) string) {
	diags.Lock()
	defer diags.Unlock()
	if len(diags.l) == 0 {
		return
	}
	fmt.Fprintf(b, `<h2>%s</h2>`, T("Diagnóstico de la conexión"))
	for _, d := range diags.l {
		cl := map[string]string{"r": "av crit", "v": "av ok"}[d.Nivel]
		fmt.Fprintf(b, `<h3>%s</h3><p class="sub">%s</p><div class="%s">%s</div><table><thead><tr>`, e(d.Titulo), e(d.Fecha), siVacio(cl, "av"), e(d.Dice))
		for _, c := range d.Cabeza {
			fmt.Fprintf(b, `<th>%s</th>`, e(c))
		}
		b.WriteString(`</tr></thead><tbody>`)
		for _, f := range d.Filas {
			b.WriteString(`<tr>`)
			for _, c := range f {
				fmt.Fprintf(b, `<td>%s</td>`, e(c))
			}
			b.WriteString(`</tr>`)
		}
		b.WriteString(`</tbody></table>`)
	}
}
