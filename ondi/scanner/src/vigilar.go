// Relevar la patchera con la red (1.9, Christian 22/12: «en una red que ya está hace años, ¿cómo hacemos rápido la búsqueda
// de la patchera?»). Lo usa «Relevar las conexiones» de Ondi web:
//   - POST /bocas: mira cada segundo qué bocas de los switches tienen enlace y avisa cuál se apagó y cuál volvió. El técnico
//     desenchufa y vuelve a enchufar una boca de la patchera, y Ondi sabe en qué puerto del switch está.
//   - POST /aca: en qué switch y en qué puerto está enchufada esta notebook (para relevar desde las rosetas de la pared).
//
// Solo lee (GET y GETBULK), con el mismo tope de 50 pedidos por segundo que el resto. No cambia nada en los switches.
package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	oidTipo   = "1.3.6.1.2.1.2.2.1.3."
	oidOper   = "1.3.6.1.2.1.2.2.1.8." // 1 = con enlace
	oidCambio = "1.3.6.1.2.1.2.2.1.9." // cuándo cambió por última vez: delata al que se apagó y volvió entre dos miradas
	vigiaMax  = 12                     // switches a la vez
)

var vigiaCada = 800 * time.Millisecond

type vigia struct {
	ip     string
	a      *agente
	ifs    []int
	op     map[int]bool
	lc     map[int]int64
	conLC  bool
	ios    bool // Cisco IOS: las bocas salen de las interfaces (ver bocasIOS)
	fallas int
	mudo   bool
}

// las bocas físicas: las del bridge; en un router, las interfaces de cable
func (v *vigia) buscar() error {
	n, tipo := map[int]bool{}, columna(v.a, strings.TrimSuffix(oidTipo, "."))
	if v.ios {
		for _, i := range bocasIOS(columna(v.a, "1.3.6.1.2.1.31.1.1.1.1"), tipo, columna(v.a, strings.TrimSuffix(oidOper, "."))) {
			n[i] = true
		}
	} else {
		for _, x := range columna(v.a, "1.3.6.1.2.1.17.1.4.1.2") {
			n[int(x.num())] = true
		}
	}
	if len(n) == 0 {
		for i, x := range tipo {
			if x.num() == 6 {
				n[entero(i)] = true
			}
		}
	}
	for i := range n { // un enlace juntado se apaga con su boca: contaría dos veces
		if t := tipo[strconv.Itoa(i)].num(); i > 0 && t != 161 && t != 53 {
			v.ifs = append(v.ifs, i)
		}
	}
	sort.Ints(v.ifs)
	if len(v.ifs) == 0 {
		return errors.New("contesta, pero no dice qué bocas tiene")
	}
	return nil
}

// una mirada a todas las bocas: con enlace o sin enlace, y cuándo cambió cada una
func (v *vigia) mirar() (map[int]bool, map[int]int64, error) {
	op, lc := map[int]bool{}, map[int]int64{}
	paso := 20
	for i := 0; i < len(v.ifs); i += paso {
		var o []string
		for _, n := range v.ifs[i:min(i+paso, len(v.ifs))] {
			o = append(o, oidOper+strconv.Itoa(n))
			if v.conLC {
				o = append(o, oidCambio+strconv.Itoa(n))
			}
		}
		m, err := v.a.get(o...)
		if err != nil {
			return nil, nil, err
		}
		for _, n := range v.ifs[i:min(i+paso, len(v.ifs))] {
			if x, ok := m[oidOper+strconv.Itoa(n)]; ok {
				op[n] = x.num() == 1
			}
			if x, ok := m[oidCambio+strconv.Itoa(n)]; ok {
				lc[n] = x.num()
			}
		}
	}
	if len(op) == 0 {
		return nil, nil, errNoContesta
	}
	return op, lc, nil
}

// qué cambió desde la mirada anterior: cae, vuelve, o salto (se apagó y volvió sin que lo viéramos apagado)
func (v *vigia) comparar(op map[int]bool, lc map[int]int64) []map[string]any {
	var out []map[string]any
	saltos := 0
	for _, n := range v.ifs {
		ahora, ok := op[n]
		antes, habia := v.op[n]
		if !ok || !habia {
			continue
		}
		t := ""
		switch {
		case antes && !ahora:
			t = "cae"
		case !antes && ahora:
			t = "vuelve"
		case antes && ahora && lc[n] > 0 && v.lc[n] > 0 && lc[n] != v.lc[n]:
			t = "salto"
			saltos++
		}
		if t != "" {
			out = append(out, map[string]any{"t": t, "ip": v.ip, "if": n})
		}
	}
	for n, x := range op {
		v.op[n] = x
	}
	for n, x := range lc {
		v.lc[n] = x
	}
	if saltos > 4 && saltos*4 > len(v.ifs) { // cambiaron todas juntas: el switch se reinició
		return []map[string]any{{"t": "reinicio", "ip": v.ip}}
	}
	return out
}

// lo que se pide desde Ondi web: la clave (escrita o la guardada en esta compu) y las IP de los switches
func pedidoSwitches(w http.ResponseWriter, r *http.Request) (pedidoRed, []string, bool) {
	var p pedidoRed
	no := func(t string, cod int) (pedidoRed, []string, bool) {
		jsonW(w, map[string]string{"error": t}, cod)
		return p, nil, false
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10)).Decode(&p); err != nil {
		return no("pedido inválido", 400)
	}
	if p.Guardada {
		c, err := leerClave(p.Lugar)
		if err != nil {
			return no("No hay una clave SNMP guardada en esta compu para este lugar.", 400)
		}
		p.SNMPCfg = c
	}
	if err := p.valida(); err != nil {
		return no(err.Error(), 400)
	}
	ips, err := direcciones(p.Equipos)
	if err != nil {
		return no(err.Error(), 400)
	}
	if len(ips) == 0 {
		return no("Falta la IP del switch.", 400)
	}
	if len(ips) > vigiaMax {
		return no(fmt.Sprintf("Son %d switches: se pueden mirar hasta %d a la vez.", len(ips), vigiaMax), 400)
	}
	return p, ips, true
}

func bocasHTTP(w http.ResponseWriter, r *http.Request) {
	p, ips, ok := pedidoSwitches(w, r)
	if !ok {
		return
	}
	fl, _ := w.(http.Flusher)
	w.Header().Set("Content-Type", "application/x-ndjson")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(200)
	var mu sync.Mutex
	emitir := func(v any) {
		mu.Lock()
		defer mu.Unlock()
		b, _ := json.Marshal(v)
		w.Write(append(b, '\n'))
		if fl != nil {
			fl.Flush()
		}
	}
	mirarBocas(r.Context().Done(), ips, p.SNMPCfg, emitir)
}

func mirarBocas(cortar <-chan struct{}, ips []string, cfg SNMPCfg, emitir func(any)) {
	var wg sync.WaitGroup
	for _, ip := range ips {
		wg.Add(1)
		go func(ip string) {
			defer wg.Done()
			a, err := nuevoAgente(ip, cfg)
			if err != nil {
				emitir(map[string]any{"t": "mal", "ip": ip, "error": err.Error()})
				return
			}
			defer a.cerrar()
			v := &vigia{ip: ip, a: a, op: map[int]bool{}, lc: map[int]int64{}, conLC: cfg.Version != "1"}
			nom, err := a.get("1.3.6.1.2.1.1.5.0", "1.3.6.1.2.1.1.1.0", "1.3.6.1.2.1.1.2.0")
			if err == nil {
				v.ios = (&Dispositivo{Marca: marcaDe(nom["1.3.6.1.2.1.1.2.0"].txt()), Descr: nom["1.3.6.1.2.1.1.1.0"].txt()}).esIOS()
				err = v.buscar()
			}
			var op map[int]bool
			var lc map[int]int64
			if err == nil {
				op, lc, err = v.mirar()
			}
			if err != nil {
				emitir(map[string]any{"t": "mal", "ip": ip, "error": err.Error()})
				return
			}
			v.comparar(op, lc) // la primera mirada: así están ahora
			v.conLC = v.conLC && len(lc) > 0
			var arriba []int
			for _, n := range v.ifs {
				if op[n] {
					arriba = append(arriba, n)
				}
			}
			emitir(map[string]any{"t": "sw", "ip": ip, "nombre": recorte(nom["1.3.6.1.2.1.1.5.0"].txt(), 80), "ifs": v.ifs, "arriba": arriba})
			a.espera, a.reint = 1200*time.Millisecond, 0
			for {
				select {
				case <-cortar:
					return
				case <-time.After(vigiaCada):
				}
				t0 := time.Now()
				op, lc, err := v.mirar()
				if err != nil {
					if v.fallas++; v.fallas == 2 {
						v.mudo = true
						emitir(map[string]any{"t": "mudo", "ip": ip})
					}
					continue
				}
				if v.fallas = 0; v.mudo {
					v.mudo = false
					emitir(map[string]any{"t": "habla", "ip": ip})
				}
				for _, e := range v.comparar(op, lc) {
					emitir(e)
				}
				ultimaOn.Store(time.Now().Unix()) // mientras se releva, el programa no se cierra solo
				emitir(map[string]any{"t": "pulso", "ip": ip, "ms": time.Since(t0).Milliseconds()})
			}
		}(ip)
	}
	wg.Wait()
	emitir(map[string]any{"t": "fin"})
}

// ----- desde la pared: dónde está enchufada esta notebook -----

type lugarAca struct {
	IP     string `json:"ip"`
	Switch string `json:"sw,omitempty"`
	If     int    `json:"if"`
	N      int    `json:"n"`
	Nombre string `json:"nombre,omitempty"`
	MACs   int    `json:"macs"`          // cuántos equipos hay detrás de esa boca
	Enlace bool   `json:"enl,omitempty"` // une con otro switch: la notebook está más allá
	MAC    string `json:"mac"`
}

func misMACs() map[string]bool {
	m := map[string]bool{}
	ifs, _ := net.Interfaces()
	for _, i := range ifs {
		if i.Flags&net.FlagUp != 0 && i.Flags&net.FlagLoopback == 0 && len(i.HardwareAddr) == 6 && !reVirtual.MatchString(i.Name) {
			m[strings.ToUpper(i.HardwareAddr.String())] = true
		}
	}
	return m
}

// en qué boca de este switch aprendió alguna de estas MAC, y cuántas más hay en esa boca
func bocaDe(ip string, cfg SNMPCfg, mias map[string]bool, t *Topologia) (*lugarAca, error) {
	a, err := nuevoAgente(ip, cfg)
	if err != nil {
		return nil, err
	}
	defer a.cerrar()
	a.espera = 1200 * time.Millisecond
	b, err := a.get("1.3.6.1.2.1.1.5.0", "1.3.6.1.2.1.1.2.0")
	if err != nil {
		return nil, err
	}
	base := map[int]int{}
	for k, v := range columna(a, "1.3.6.1.2.1.17.1.4.1.2") {
		base[entero(k)] = int(v.num())
	}
	cuenta, donde := map[int]map[string]bool{}, 0
	mac := ""
	suma := func(ifx int, m string) {
		if ifx <= 0 || m == "" {
			return
		}
		if cuenta[ifx] == nil {
			cuenta[ifx] = map[string]bool{}
		}
		cuenta[ifx][m] = true
		if mias[m] {
			donde, mac = ifx, m
		}
	}
	leer := func(a *agente, oid string, base map[int]int) {
		raiz := parseOID(oid)
		a.recorrer(oid, maxTabla, func(v vb) { suma(base[int(v.num())], macIdx(v.idx(raiz))) })
	}
	leer(a, "1.3.6.1.2.1.17.7.1.2.2.1.2", base)
	if donde == 0 {
		leer(a, "1.3.6.1.2.1.17.4.3.1.2", base)
	}
	if donde == 0 && marcaDe(b["1.3.6.1.2.1.1.2.0"].txt()) == "Cisco" { // Catalyst: una tabla por VLAN. Primero se pregunta solo por esta notebook
		var mio []string
		for m := range mias {
			if h, err := net.ParseMAC(m); err == nil {
				o := "1.3.6.1.2.1.17.4.3.1.2"
				for _, x := range h {
					o += "." + strconv.Itoa(int(x))
				}
				mio = append(mio, o)
			}
		}
		vl := vlansCisco(a)
		for _, v := range vl[:min(len(vl), vlanMax)] {
			if donde != 0 {
				break
			}
			a.enVLAN(v.ID, func() {
				esta := false
				for _, o := range mio {
					r, err := a.get(o)
					if err != nil && err != errV1NoHay {
						return
					}
					esta = esta || r[o].num() > 0
				}
				if !esta {
					return
				}
				bv := map[int]int{}
				for k, x := range columna(a, "1.3.6.1.2.1.17.1.4.1.2") {
					bv[entero(k)] = int(x.num())
				}
				leer(a, "1.3.6.1.2.1.17.4.3.1.2", bv)
			})
		}
	}
	if donde == 0 {
		return nil, nil
	}
	l := &lugarAca{IP: ip, Switch: recorte(b["1.3.6.1.2.1.1.5.0"].txt(), 80), If: donde, MACs: len(cuenta[donde]), MAC: mac}
	for n, i := range base {
		if i == donde && (l.N == 0 || n < l.N) {
			l.N = n
		}
	}
	if m, err := a.get("1.3.6.1.2.1.31.1.1.1.1." + strconv.Itoa(donde)); err == nil {
		l.Nombre = recorte(m["1.3.6.1.2.1.31.1.1.1.1."+strconv.Itoa(donde)].txt(), 40)
	}
	if t != nil {
		for _, d := range t.Equipos {
			if d.IP != ip {
				continue
			}
			for _, p := range d.Puertos {
				if p.If == donde && l.N == 0 {
					l.N = p.N
				}
				if p.If == donde && (p.Lag || p.Agg != "" || p.Vecino != nil && p.Vecino.Switch) {
					l.Enlace = true
				}
			}
		}
	}
	return l, nil
}

// la boca de verdad es la que no une switches y tiene menos equipos detrás; las otras ven a la notebook de paso
func dondeAca(ips []string, cfg SNMPCfg, mias map[string]bool, t *Topologia) ([]lugarAca, map[string]string) {
	var mu sync.Mutex
	var wg sync.WaitGroup
	l, mal := []lugarAca{}, map[string]string{}
	for _, ip := range ips {
		wg.Add(1)
		go func(ip string) {
			defer wg.Done()
			x, err := bocaDe(ip, cfg, mias, t)
			mu.Lock()
			defer mu.Unlock()
			if err != nil {
				mal[ip] = err.Error()
			} else if x != nil {
				l = append(l, *x)
			}
		}(ip)
	}
	wg.Wait()
	sort.SliceStable(l, func(i, j int) bool {
		if l[i].Enlace != l[j].Enlace {
			return !l[i].Enlace
		}
		return l[i].MACs < l[j].MACs
	})
	return l, mal
}

func acaHTTP(w http.ResponseWriter, r *http.Request) {
	p, ips, ok := pedidoSwitches(w, r)
	if !ok {
		return
	}
	l, mal := dondeAca(ips, p.SNMPCfg, misMACs(), topoActual())
	jsonW(w, map[string]any{"aca": l, "mal": mal, "llega": len(mal) < len(ips), "redes": misRedes()}, 200)
}
