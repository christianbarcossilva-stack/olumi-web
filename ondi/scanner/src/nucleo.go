// El escaneo completo, el mismo para la pantalla, el celular, Ondi web y la Terminal:
//  1. recorre las direcciones (quién contesta, puertos, nombre, página web) y, al mismo tiempo,
//  2. pregunta quién se anuncia (cámaras Hikvision/Dahua/ONVIF aunque estén en otra red, y UPnP),
//  3. junta las dos cosas con la tabla ARP (MAC y fabricante); desde la 1.7.2 suma los que contestan solo ARP o Bonjour
//     (celulares bloqueados, vecinos.go y mdns.go) y reconoce celulares y tablets (moviles.go),
//  4. marca IP repetidas y equipos de otra red,
//  5. compara con el escaneo anterior del mismo lugar (nuevos, cambió de IP, faltan) y pone las notas,
//  6. la revisión de la obra (revision.go): el semáforo de cada equipo y los chequeos de la red (DHCP, puerta de enlace, DNS, UPnP).
package main

import (
	"context"
	"encoding/json"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

type Opciones struct {
	Red      string `json:"red"`
	Lugar    string `json:"lugar"`
	Puertos  *bool  `json:"puertos"`
	Anuncios *bool  `json:"anuncios"`        // buscar cámaras y equipos que se anuncian (por defecto sí)
	Solo     bool   `json:"solo"`            // solo lo que se anuncia, sin recorrer direcciones («Buscar cámaras»)
	Extra    []int  `json:"extra,omitempty"` // puertos de más para probar en cada equipo (--puertos), además de los de siempre
}

type Cambios struct {
	Antes     string   `json:"antes,omitempty"` // fecha del escaneo con el que se compara ("" = primera vez)
	Nuevos    int      `json:"nuevos"`
	CambioIP  int      `json:"cambioIP"`
	Faltan    int      `json:"faltan"`
	Repetidas []string `json:"repetidas"`
	Otra      int      `json:"otra"`
	SinActiv  int      `json:"sinActivar"`
}

type Resultado struct {
	Red     string   `json:"red"`
	Lugar   string   `json:"lugar,omitempty"`
	Fecha   string   `json:"fecha,omitempty"`
	Equipos []Equipo `json:"equipos"`
	Cambios *Cambios `json:"cambios,omitempty"`
	Seg     float64  `json:"seg,omitempty"`
	// desde la 1.6: switches, VLAN y redes leídos por SNMP
	Topologia *Topologia `json:"topologia,omitempty"`
	// desde la 1.7: la revisión de la obra (seguridad y problemas de red)
	Revision *Revision `json:"revision,omitempty"`
}

func claveEq(e *Equipo) string {
	if e.MAC != "" {
		return e.MAC
	}
	return e.IP
}

func escanearTodo(ctx context.Context, o Opciones, emitir func(any)) (*Resultado, error) {
	var ips []string
	if !o.Solo {
		var err error
		if ips, err = direcciones(o.Red); err != nil {
			return nil, err
		}
	}
	conP := o.Puertos == nil || *o.Puertos
	conA := o.Solo || o.Anuncios == nil || *o.Anuncios
	t0 := time.Now()
	emitir(map[string]any{"t": "inicio", "total": len(ips), "red": o.Red, "solo": o.Solo})
	redRev := make(chan *redRevisada, 1) // 6. DHCP, puerta de enlace y DNS, mientras se escanea
	go func() { redRev <- revisarRedLocal() }()
	antesARP := map[string]vecino{} // 1.7.2: la tabla de antes, para no tomar MAC viejas (vecinos.go)
	if !o.Solo {
		antesARP = vecinosSistema(false)
	}

	// 2. lo que se anuncia, en paralelo
	var anuncios []*Anuncio
	var wgA sync.WaitGroup
	if conA {
		wgA.Add(1)
		go func() {
			defer wgA.Done()
			espera := 3500 * time.Millisecond
			anuncios = descubrir(espera, func(a *Anuncio) {
				if a.Fuente != "ssdp" {
					emitir(map[string]any{"t": "anuncio", "ip": a.IP, "fuente": a.Fuente, "modelo": a.Modelo})
				}
			})
		}()
	}

	// 2b. Bonjour por multicast, en paralelo (1.7.2: celulares, Apple TV, Chromecast, impresoras…)
	var bonM map[string]*Bonjour
	if !o.Solo {
		wgA.Add(1)
		go func() { defer wgA.Done(); bonM = bonjour(nil, 3500*time.Millisecond, true) }()
	}

	// 1. el recorrido
	var hechos atomic.Int64
	res := make([]*Equipo, len(ips))
	sem := make(chan struct{}, 96)
	var wg sync.WaitGroup
	for i, ip := range ips {
		if ctx.Err() != nil {
			break
		}
		wg.Add(1)
		sem <- struct{}{}
		go func(i int, ip string) {
			defer func() { <-sem; wg.Done() }()
			if ctx.Err() != nil {
				return
			}
			if e := explorar(ip, conP, o.Extra); e != nil {
				res[i] = e
				emitir(map[string]any{"t": "visto", "ip": e.IP})
			}
			if n := hechos.Add(1); n%8 == 0 || int(n) == len(ips) {
				emitir(map[string]any{"t": "avance", "hechos": n})
			}
		}(i, ip)
	}
	wg.Wait()
	wgA.Wait()
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}

	// 3. MAC, fabricante y tipo
	despues := vecinosSistema(!o.Solo)
	arp, yo := map[string]string{}, misIPs()
	for ip, v := range despues {
		arp[ip] = v.MAC
	}
	enRango := map[string]bool{}
	for _, ip := range ips {
		enRango[ip] = true
	}
	// 1.7.2: Bonjour directo a cada IP (la vista y la que está en la tabla ARP) y los que contestan solo a nivel de red
	bon := map[string]*Bonjour{}
	if !o.Solo {
		vistos, pedir := map[string]bool{}, []string{}
		for _, e := range res {
			if e != nil {
				vistos[e.IP] = true
				pedir = append(pedir, e.IP)
			}
		}
		for ip := range despues {
			if enRango[ip] && !vistos[ip] {
				pedir = append(pedir, ip)
			}
		}
		bon = juntarBonjour(bonjour(pedir, 1500*time.Millisecond, false), bonM)
		res = append(res, soloRedEquipos(antesARP, despues, enRango, vistos, yo, bon, func(ip string) { emitir(map[string]any{"t": "visto", "ip": ip}) })...)
	}
	lista := []*Equipo{}
	porIP := map[string][]*Equipo{}
	for _, e := range res {
		if e == nil {
			continue
		}
		if yo[e.IP] {
			e.Yo, e.Fab = true, "Esta compu"
			ponerNombre(e, nombreEquipo())
		} else {
			e.MAC = arp[e.IP]
			e.Fab = fabricante(e.MAC)
		}
		lista = append(lista, e)
		porIP[e.IP] = append(porIP[e.IP], e)
	}
	// junta lo anunciado: completa el equipo que ya está, o lo suma (otra red, o uno que no contestó a los puertos)
	sort.Slice(anuncios, func(i, j int) bool { return anuncios[i].Fuente < anuncios[j].Fuente })
	for _, a := range anuncios {
		if a.MAC == "" && arp[a.IP] != "" && enMisRedes(a.IP) {
			a.MAC = arp[a.IP]
		}
		var e *Equipo
		for _, x := range porIP[a.IP] {
			if a.MAC == "" || x.MAC == "" || x.MAC == a.MAC {
				e = x
				break
			}
		}
		if e == nil {
			if a.Fuente == "ssdp" && !enRango[a.IP] && !o.Solo {
				continue // UPnP de fuera de lo que se pidió: no suma
			}
			if yo[a.IP] {
				continue
			}
			e = &Equipo{IP: a.IP, MAC: a.MAC, Fab: fabricante(a.MAC)}
			if len(porIP[a.IP]) > 0 { // la misma IP que otro equipo, con otra MAC
				e.Repetida = true
				for _, x := range porIP[a.IP] {
					x.Repetida = true
				}
			}
			lista = append(lista, e)
			porIP[a.IP] = append(porIP[a.IP], e)
		}
		if e.MAC == "" {
			e.MAC = a.MAC
			e.Fab = fabricante(a.MAC)
		}
		if a.Marca != "" && (e.Fab == "" || strings.Contains(strings.ToLower(e.Fab), "privada")) {
			e.Fab = a.Marca
		}
		if a.Modelo != "" && (e.Modelo == "" || a.Fuente != "ssdp") {
			e.Modelo = a.Modelo
		}
		if a.Serie != "" {
			e.Serie = a.Serie
		}
		if a.Version != "" {
			e.Version = a.Version
		}
		if a.Mascara != "" {
			e.Mascara = a.Mascara
		}
		if a.Activa != nil {
			e.Activa = a.Activa
		}
		ponerNombre(e, a.Nombre)
		if a.Puerto > 0 && !tiene(e.Puertos, a.Puerto) && enMisRedes(a.IP) && e.MS == nil && len(e.Puertos) == 0 {
			e.Puertos = []int{a.Puerto}
			e.Que = []string{QUE[a.Puerto]}
		}
		e.Fuentes = append(e.Fuentes, a.Fuente)
		if a.Tipo != "" && (a.Fuente != "ssdp" || e.Tipo == "" || e.Tipo == "otro") {
			e.Tipo = a.Tipo
		}
	}
	// IP repetida también entre anuncios (varias cámaras nuevas con la IP de fábrica)
	for ip, l := range porIP {
		macs := map[string]bool{}
		for _, x := range l {
			if x.MAC != "" {
				macs[x.MAC] = true
			}
		}
		if len(macs) > 1 {
			for _, x := range l {
				x.Repetida = true
			}
		}
		_ = ip
	}
	for _, e := range lista {
		if !e.Yo {
			aplicarBonjour(e, bon[e.IP])
		}
		tipoFinal(e) // 1.7.2: con celulares y tablets
		e.Otra = !e.Yo && !enMisRedes(e.IP)
		e.K = e.IP + "|" + e.MAC
		e.T = "equipo"
	}
	sort.SliceStable(lista, func(i, j int) bool { return ipMenor(lista[i].IP, lista[j].IP) })

	// 5. comparación con el escaneo anterior del mismo lugar, y notas
	clave := o.Lugar
	if clave == "" {
		clave = o.Red
		if o.Solo {
			clave = "anuncios"
		}
	}
	notas := notasDe(o.Lugar)
	prev := leerHistorial(clave)
	cam := &Cambios{Repetidas: []string{}}
	actual := map[string]*Equipo{}
	for _, e := range lista {
		actual[claveEq(e)] = e
		if n := notas[claveEq(e)]; n != "" {
			e.Nota = n
		} else if n := notas[e.IP]; n != "" {
			e.Nota = n
		}
	}
	if prev != nil {
		cam.Antes = prev.Fecha
		antes, rotadas := map[string]Equipo{}, map[string]bool{}
		for _, p := range prev.Equipos {
			antes[claveEq(&p)] = p
		}
		for _, e := range lista {
			p, ok := antes[claveEq(e)]
			if q := (*Equipo)(nil); !ok { // 1.7.2: el mismo celular con otra MAC privada (moviles.go)
				if q = mismoCelular(e, prev.Equipos); q != nil {
					p, ok = *q, true
					rotadas[claveEq(q)] = true
					if e.Nota == "" {
						e.Nota = notas[claveEq(q)]
					}
				}
			}
			if !ok {
				e.Nuevo = true
				cam.Nuevos++
			} else if e.MAC != "" && p.IP != e.IP {
				e.Antes = p.IP
				cam.CambioIP++
			}
		}
		for k, p := range antes {
			if _, ok := actual[k]; ok || p.Falta || rotadas[k] || p.Tipo == "movil" {
				continue // 1.7.2: los celulares van y vienen: que no estén no es una falla
			}
			anunciado := false
			for _, f := range p.Fuentes {
				anunciado = anunciado || f != "ssdp"
			}
			if o.Solo && !anunciado {
				continue // «Buscar cámaras» no recorre direcciones: los demás equipos no cuentan como que faltan
			}
			if !o.Solo && !enRango[p.IP] && !(p.Otra && conA) {
				continue // estaba fuera de lo que se recorrió esta vez
			}
			f := p
			f.Falta, f.Nuevo, f.Antes, f.Repetida, f.MS, f.T = true, false, "", false, nil, "equipo"
			f.Visto = prev.Fecha
			f.K = f.IP + "|" + f.MAC + "|falta"
			if n := notas[claveEq(&f)]; n != "" {
				f.Nota = n
			}
			lista = append(lista, &f)
			cam.Faltan++
		}
	}
	tp := topoActual() // lo leído de los switches: VLAN, switch y boca de cada equipo
	tp.cruzar(lista)
	for _, e := range lista {
		nombrar(e) // 1.7.1: un nombre genérico («UPnP IGD») no queda si hay uno mejor
	}
	rev := revisar(lista, prev, tp, <-redRev, anuncios)
	rep := map[string]bool{}
	for _, e := range lista {
		if e.Repetida && !rep[e.IP] {
			rep[e.IP] = true
			cam.Repetidas = append(cam.Repetidas, e.IP)
		}
		if e.Otra && !e.Falta {
			cam.Otra++
		}
		if e.Activa != nil && !*e.Activa {
			cam.SinActiv++
		}
	}
	out := &Resultado{Revision: rev, Topologia: tp, Red: o.Red, Lugar: o.Lugar, Fecha: time.Now().Format(time.RFC3339), Cambios: cam, Seg: float64(time.Since(t0).Milliseconds()/100) / 10}
	presentes := []Equipo{}
	for _, e := range lista {
		emitir(e)
		out.Equipos = append(out.Equipos, *e)
		if !e.Falta {
			presentes = append(presentes, *e)
		}
	}
	guardarHistorial(clave, &Resultado{Red: o.Red, Lugar: o.Lugar, Fecha: out.Fecha, Equipos: presentes})
	ultimo.Lock()
	ultimo.Resultado = *out
	ultimo.Unlock()
	guardarUltimo(out)
	emitir(map[string]any{"t": "fin", "encontrados": len(presentes), "seg": out.Seg, "cambios": cam, "topologia": tp, "revision": rev})
	return out, nil
}

func ipMenor(a, b string) bool {
	x, y := net.ParseIP(a).To4(), net.ParseIP(b).To4()
	if x == nil || y == nil {
		return a < b
	}
	for i := 0; i < 4; i++ {
		if x[i] != y[i] {
			return x[i] < y[i]
		}
	}
	return false
}

func guardarUltimo(r *Resultado) {
	b, _ := json.Marshal(r)
	os.WriteFile(filepath.Join(dirConf(), "ultimo.json"), b, 0o600)
}

func cargarUltimo() {
	b, err := os.ReadFile(filepath.Join(dirConf(), "ultimo.json"))
	if err != nil {
		return
	}
	var r Resultado
	if json.Unmarshal(b, &r) == nil {
		for i := range r.Equipos {
			arreglarViejo(&r.Equipos[i])
		}
		ultimo.Lock()
		ultimo.Resultado = r
		ultimo.Unlock()
	}
}

// escaneo con avance: una línea JSON por novedad (lo leen la pantalla propia, el celular y Ondi web)
func escanearHTTP(w http.ResponseWriter, r *http.Request, propia bool) {
	var o Opciones
	json.NewDecoder(r.Body).Decode(&o)
	if !o.Solo {
		if _, err := direcciones(o.Red); err != nil {
			jsonW(w, map[string]string{"error": err.Error()}, 400)
			return
		}
	}
	fl, _ := w.(http.Flusher)
	w.Header().Set("Content-Type", "application/x-ndjson")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(200)
	var wmu sync.Mutex
	escanearTodo(r.Context(), o, func(v any) {
		wmu.Lock()
		defer wmu.Unlock()
		b, _ := json.Marshal(v)
		w.Write(append(b, '\n'))
		if fl != nil {
			fl.Flush()
		}
	})
}
