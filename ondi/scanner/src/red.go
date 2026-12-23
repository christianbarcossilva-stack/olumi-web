// Redes y VLAN: lo que dicen los switches y el router por SNMP (solo lectura, ver snmp.go).
// MIB estándar que se leen (las anda casi cualquier switch administrable): SNMPv2-MIB (nombre y modelo), IF-MIB (bocas,
// estado y velocidad), BRIDGE-MIB y Q-BRIDGE-MIB (VLAN de cada boca y la tabla de MAC por VLAN), POWER-ETHERNET-MIB (PoE),
// LLDP-MIB (vecinos), IP-MIB (subredes y ARP del router), ENTITY-MIB (modelo y serie) e IEEE8023-LAG-MIB (enlaces juntados).
// Cisco no tiene Q-BRIDGE en IOS: se usan CISCO-VTP-MIB, CISCO-VLAN-MEMBERSHIP-MIB, CDP y la tabla de MAC de cada VLAN.
package main

import (
	"encoding/binary"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

type Vecino struct {
	Por    string         `json:"por"` // LLDP o CDP
	Nombre string         `json:"nombre,omitempty"`
	Puerto string         `json:"puerto,omitempty"`
	IP     string         `json:"ip,omitempty"`
	Modelo string         `json:"modelo,omitempty"`
	Chasis string         `json:"chasis,omitempty"`
	Switch bool           `json:"switch,omitempty"` // es un switch o un router (del otro lado hay más equipos)
	VLAN   int            `json:"vlan,omitempty"`   // la VLAN de la boca (lo que anuncia el switch)
	VLANs  map[int]string `json:"vlans,omitempty"`
	Placa  string         `json:"placa,omitempty"` // la placa de esta compu donde se escuchó
}

type Puerto struct {
	N      int            `json:"n"` // la boca (puerto del bridge)
	If     int            `json:"if"`
	Nombre string         `json:"nombre"`
	Alias  string         `json:"alias,omitempty"`
	Fibra  bool           `json:"fibra,omitempty"`
	Lag    bool           `json:"lag,omitempty"` // un enlace juntado (Po1, ae0): no es una boca del frente
	Agg    string         `json:"agg,omitempty"` // esta boca es parte de ese enlace juntado
	Estado string         `json:"estado"`        // arriba, abajo, apagado
	Vel    int            `json:"vel,omitempty"` // Mb/s
	Duplex string         `json:"dx,omitempty"`  // half o full (EtherLike-MIB), si el switch lo dice
	Err    int64          `json:"err,omitempty"` // errores de CRC (o de entrada) desde que prendió
	PVID   int            `json:"pvid,omitempty"`
	Tag    []int          `json:"tag,omitempty"`  // VLAN que pasan etiquetadas
	PoE    string         `json:"poe,omitempty"`  // da, busca, apagado, falla
	MACs   map[string]int `json:"macs,omitempty"` // las MAC que aprendió en esta boca, con su VLAN
	Vecino *Vecino        `json:"vecino,omitempty"`
}

type VLAN struct {
	ID     int    `json:"id"`
	Nombre string `json:"nombre,omitempty"`
	Red    string `json:"red,omitempty"`
	GW     string `json:"gw,omitempty"`
}

type RedRouter struct {
	Red   string `json:"red"`
	IP    string `json:"ip"`
	If    string `json:"if,omitempty"`
	VLAN  int    `json:"vlan,omitempty"`
	ifIdx int
}

type Dispositivo struct {
	IP        string      `json:"ip"`
	Nombre    string      `json:"nombre,omitempty"`
	Descr     string      `json:"descr,omitempty"`
	Ubicacion string      `json:"ubicacion,omitempty"`
	Marca     string      `json:"marca,omitempty"`
	Modelo    string      `json:"modelo,omitempty"`
	Serie     string      `json:"serie,omitempty"`
	Uptime    int64       `json:"uptime,omitempty"` // segundos
	Rol       string      `json:"rol"`              // switch, router, equipo
	Puertos   []Puerto    `json:"puertos,omitempty"`
	VLANs     []VLAN      `json:"vlans,omitempty"`
	Redes     []RedRouter `json:"redes,omitempty"`
	ARP       int         `json:"arp,omitempty"`
	PoEW      float64     `json:"poeW,omitempty"`   // lo que puede dar en PoE
	PoEUso    float64     `json:"poeUso,omitempty"` // lo que está dando
	MAC       []string    `json:"mac,omitempty"`    // las MAC propias (no son equipos conectados)
	arp       map[string]string
}

type Propuesta struct {
	Red    string `json:"red"`
	VLAN   int    `json:"vlan,omitempty"`
	Nombre string `json:"nombre,omitempty"`
	Desde  string `json:"desde"`
	Cuanto int    `json:"cuantos"`
}

type Ubicacion struct {
	Switch string `json:"sw"`
	IP     string `json:"swip"`
	Puerto string `json:"puerto"`
	N      int    `json:"n"`
	VLAN   int    `json:"vlan,omitempty"`
}

type Topologia struct {
	Fecha   string            `json:"fecha"`
	Equipos []*Dispositivo    `json:"equipos"`
	VLANs   []VLAN            `json:"vlans"`
	Redes   []Propuesta       `json:"redes"`
	Yo      *Ubicacion        `json:"yo,omitempty"`
	Escucha *Vecino           `json:"escucha,omitempty"`
	ARP     map[string]string `json:"arp,omitempty"` // IP → MAC, de la tabla ARP del router (equipos de otras VLAN)
}

// la marca por el número de empresa del sysObjectID (1.3.6.1.4.1.N)
var empresas = map[int]string{9: "Cisco", 11: "HPE", 25506: "HPE", 47196: "HPE Aruba", 14823: "Aruba", 2011: "Huawei", 4526: "Netgear", 11863: "TP-Link", 14988: "MikroTik", 41112: "Ubiquiti", 4413: "Ubiquiti",
	171: "D-Link", 674: "Dell", 6027: "Dell", 2636: "Juniper", 30065: "Arista", 8072: "Linux (net-snmp)", 89: "Cisco", 3955: "Linksys", 6486: "Alcatel-Lucent", 1916: "Extreme", 1991: "Brocade",
	12356: "Fortinet", 3902: "ZTE", 39165: "Hikvision", 1004849: "Dahua", 25053: "Ruckus", 26928: "Aerohive", 29671: "Meraki", 5624: "Enterasys", 34086: "Intelbras", 27282: "Planet", 3807: "Edgecore",
	259: "Accton", 4329: "Siemens", 13576: "Zyxel", 890: "Zyxel", 3375: "F5", 2620: "Check Point", 6876: "VMware", 311: "Microsoft", 2: "IBM", 21839: "Synology", 24681: "QNAP", 17713: "Cambium", 10002: "Frogfoot"}

func marcaDe(objeto string) string {
	o := parseOID(objeto)
	if len(o) > 6 && oidTxt(o[:6]) == "1.3.6.1.4.1" {
		return empresas[int(o[6])]
	}
	return ""
}

var (
	reFibra = regexp.MustCompile(`(?i)sfp|fib(er|re)|^xe-|^te|tengig|^x\d|^xg|10g|25g|40g|100g`)
	reVLANn = regexp.MustCompile(`(?i)(?:vlan|vl|bridge-vlan|vlanif)[\s._-]*(\d{1,4})\b|\.(\d{1,4})$`)
)

func macTxt(b []byte) string {
	if len(b) != 6 {
		return ""
	}
	return strings.ToUpper(net.HardwareAddr(b).String())
}

func macIdx(o []uint32) string {
	if len(o) < 6 {
		return ""
	}
	b := make([]byte, 6)
	for i := range b {
		b[i] = byte(o[len(o)-6+i])
	}
	return macTxt(b)
}

// los bits de una PortList (Q-BRIDGE): el primer bit es la boca 1
func bocas(b []byte) []int {
	var l []int
	for i, x := range b {
		for j := 0; j < 8; j++ {
			if x&(0x80>>j) != 0 {
				l = append(l, i*8+j+1)
			}
		}
	}
	return l
}

const maxTabla = 20000 // ningún recorrido trae más que esto de una tabla

// lee lo básico de un equipo; si es switch o router, todo lo demás
func leerDispositivo(ip string, cfg SNMPCfg, completo bool) (*Dispositivo, error) {
	a, err := nuevoAgente(ip, cfg)
	if err != nil {
		return nil, err
	}
	defer a.cerrar()
	if !completo {
		a.espera, a.reint = 900*time.Millisecond, 0
	}
	b, err := a.get("1.3.6.1.2.1.1.1.0", "1.3.6.1.2.1.1.2.0", "1.3.6.1.2.1.1.3.0", "1.3.6.1.2.1.1.5.0", "1.3.6.1.2.1.1.6.0", "1.3.6.1.2.1.17.1.2.0", "1.3.6.1.2.1.4.1.0")
	if err != nil {
		return nil, err
	}
	if len(b) == 0 {
		return nil, errNoContesta
	}
	d := &Dispositivo{IP: ip, Descr: recorte(b["1.3.6.1.2.1.1.1.0"].txt(), 200), Nombre: recorte(b["1.3.6.1.2.1.1.5.0"].txt(), 80), Ubicacion: recorte(b["1.3.6.1.2.1.1.6.0"].txt(), 80), Rol: "equipo",
		Uptime: b["1.3.6.1.2.1.1.3.0"].num() / 100, Marca: marcaDe(b["1.3.6.1.2.1.1.2.0"].txt())}
	if b["1.3.6.1.2.1.17.1.2.0"].num() > 0 || d.esIOS() && reCatalyst.MatchString(d.Descr) {
		d.Rol = "switch"
	} else if b["1.3.6.1.2.1.4.1.0"].num() == 1 {
		d.Rol = "router"
	}
	if !completo || d.Rol == "equipo" {
		return d, nil
	}
	a.espera, a.reint = 2*time.Second, 1
	leerTodo(a, d)
	return d, nil
}

// el texto en una línea y sin pasarse de largo
// recorte: un texto leído de un equipo (SNMP, LLDP, CDP), decodificado (limpio) y cortado
func recorte(s string, n int) string { return corto(limpio(s), n) }

// una columna de una tabla: índice (como texto) → valor
func columna(a *agente, oid string) map[string]vb {
	m := map[string]vb{}
	raiz := parseOID(oid)
	a.recorrer(oid, maxTabla, func(v vb) { m[oidTxt(v.idx(raiz))] = v })
	return m
}

func entero(s string) int { n, _ := strconv.Atoi(s); return n }

func leerTodo(a *agente, d *Dispositivo) {
	// ----- las interfaces -----
	ifNombre, ifDescr, ifTipo := columna(a, "1.3.6.1.2.1.31.1.1.1.1"), columna(a, "1.3.6.1.2.1.2.2.1.2"), columna(a, "1.3.6.1.2.1.2.2.1.3")
	ifAdmin, ifOper, ifVel, ifVel32 := columna(a, "1.3.6.1.2.1.2.2.1.7"), columna(a, "1.3.6.1.2.1.2.2.1.8"), columna(a, "1.3.6.1.2.1.31.1.1.1.15"), columna(a, "1.3.6.1.2.1.2.2.1.5")
	ifAlias, ifMAC := columna(a, "1.3.6.1.2.1.31.1.1.1.18"), columna(a, "1.3.6.1.2.1.2.2.1.6")
	var dx, fcs, ifErr map[string]vb // 1.7: dúplex y errores de cada boca (solo en los switches)
	if d.Rol == "switch" {
		dx, fcs, ifErr = columna(a, "1.3.6.1.2.1.10.7.2.1.19"), columna(a, "1.3.6.1.2.1.10.7.2.1.3"), columna(a, "1.3.6.1.2.1.2.2.1.14")
	}
	nombreIf := func(i string) string {
		if n := ifNombre[i].txt(); n != "" {
			return n
		}
		return ifDescr[i].txt()
	}
	for _, m := range ifMAC {
		if s := macTxt(m.b); s != "" {
			d.MAC = append(d.MAC, s)
		}
	}
	// ----- modelo y serie (ENTITY-MIB: el chasis) -----
	clase := map[string]vb{}
	raizE := parseOID("1.3.6.1.2.1.47.1.1.1.1.5")
	a.recorrer("1.3.6.1.2.1.47.1.1.1.1.5", 300, func(v vb) { clase[oidTxt(v.idx(raizE))] = v })
	var chasis []string
	for k, v := range clase {
		if v.num() == 3 {
			chasis = append(chasis, k)
		}
	}
	sort.Slice(chasis, func(i, j int) bool { return entero(chasis[i]) < entero(chasis[j]) })
	if len(chasis) > 0 {
		if e, err := a.get("1.3.6.1.2.1.47.1.1.1.1.13."+chasis[0], "1.3.6.1.2.1.47.1.1.1.1.11."+chasis[0]); err == nil {
			d.Modelo, d.Serie = recorte(e["1.3.6.1.2.1.47.1.1.1.1.13."+chasis[0]].txt(), 60), recorte(e["1.3.6.1.2.1.47.1.1.1.1.11."+chasis[0]].txt(), 60)
		}
	}

	// ----- las bocas del switch -----
	if d.Rol == "switch" {
		base := columna(a, "1.3.6.1.2.1.17.1.4.1.2") // puerto del bridge → ifIndex
		agg := map[int]int{}                         // miembro → enlace juntado
		raizL := parseOID("1.2.840.10006.300.43.1.2.1.1.13")
		a.recorrer("1.2.840.10006.300.43.1.2.1.1.13", 2000, func(v vb) {
			if m, g := int(v.idx(raizL)[0]), int(v.num()); g > 0 && g != m {
				agg[m] = g
			}
		})
		porN, bocaDeIf := map[int]*Puerto{}, map[int]*Puerto{}
		var ns []int
		if d.esIOS() { // su tabla del bridge es solo la VLAN 1 y las bocas con enlace: las bocas salen de las interfaces
			for i, x := range bocasIOS(ifNombre, ifTipo, ifOper) {
				ns = append(ns, i+1)
				porN[i+1] = &Puerto{N: i + 1, If: x}
			}
		} else {
			for k, v := range base {
				ns = append(ns, entero(k))
				porN[entero(k)] = &Puerto{N: entero(k), If: int(v.num())}
			}
		}
		sort.Ints(ns)
		for _, n := range ns {
			p := porN[n]
			i := strconv.Itoa(p.If)
			p.Nombre, p.Alias = recorte(nombreIf(i), 40), recorte(ifAlias[i].txt(), 60)
			if p.Nombre == "" {
				p.Nombre = fmt.Sprintf("Puerto %d", n)
			}
			if p.Alias == p.Nombre || p.Alias == ifDescr[i].txt() {
				p.Alias = ""
			}
			t := ifTipo[i].num()
			p.Lag = t == 161 || regexp.MustCompile(`(?i)^(po|port-channel|ae|bond|lag|trk|ch)\d`).MatchString(p.Nombre)
			p.Vel = int(ifVel[i].num())
			if p.Vel == 0 {
				p.Vel = int(ifVel32[i].num() / 1e6)
			}
			p.Duplex = map[int64]string{2: "half", 3: "full"}[dx[i].num()]
			if v, ok := fcs[i]; ok {
				p.Err = v.num()
			} else {
				p.Err = ifErr[i].num()
			}
			p.Fibra = !p.Lag && (reFibra.MatchString(p.Nombre) || reFibra.MatchString(ifDescr[i].txt()) || p.Vel >= 10000)
			switch {
			case ifAdmin[i].num() == 2:
				p.Estado = "apagado"
			case ifOper[i].num() == 1:
				p.Estado = "arriba"
			default:
				p.Estado = "abajo"
			}
			if g, ok := agg[p.If]; ok {
				p.Agg = nombreIf(strconv.Itoa(g))
			}
			p.MACs = map[string]int{}
			bocaDeIf[p.If] = p
		}
		porBr := map[int]*Puerto{} // por el número del bridge, que es el que usan las tablas de VLAN y de MAC
		for k, v := range base {
			if p := bocaDeIf[int(v.num())]; p != nil {
				porBr[entero(k)] = p
			}
		}

		// VLAN (Q-BRIDGE): nombres, bocas sin etiqueta y etiquetadas
		nom, egr, unt := columna(a, "1.3.6.1.2.1.17.7.1.4.3.1.1"), columna(a, "1.3.6.1.2.1.17.7.1.4.3.1.2"), columna(a, "1.3.6.1.2.1.17.7.1.4.3.1.4")
		if len(egr) == 0 { // sin la tabla estática: la actual (índice tiempo.vlan)
			for _, par := range []struct {
				m   *map[string]vb
				oid string
			}{{&egr, "1.3.6.1.2.1.17.7.1.4.2.1.4"}, {&unt, "1.3.6.1.2.1.17.7.1.4.2.1.5"}} {
				x := map[string]vb{}
				for k, v := range columna(a, par.oid) {
					if i := strings.LastIndex(k, "."); i >= 0 {
						x[k[i+1:]] = v
					}
				}
				*par.m = x
			}
		}
		vids := map[int]bool{}
		for k := range egr {
			vids[entero(k)] = true
		}
		for k := range nom {
			vids[entero(k)] = true
		}
		for v := range vids {
			k := strconv.Itoa(v)
			sin := map[int]bool{}
			for _, n := range bocas(unt[k].b) {
				sin[n] = true
			}
			for _, n := range bocas(egr[k].b) {
				if p := porBr[n]; p != nil && !sin[n] {
					p.Tag = append(p.Tag, v)
				}
			}
			d.VLANs = append(d.VLANs, VLAN{ID: v, Nombre: recorte(nom[k].txt(), 40)})
		}
		for k, v := range columna(a, "1.3.6.1.2.1.17.7.1.4.5.1.1") { // PVID de cada boca
			if p := porBr[entero(k)]; p != nil {
				p.PVID = int(v.num())
			}
		}
		// la tabla de MAC por VLAN (dot1qTpFdb), o la vieja sin VLAN (dot1dTpFdb)
		fdbVLAN := map[int]int{}
		for k, v := range columna(a, "1.3.6.1.2.1.17.7.1.4.2.1.3") {
			if i := strings.LastIndex(k, "."); i >= 0 && v.num() > 0 {
				fdbVLAN[int(v.num())] = entero(k[i+1:])
			}
		}
		estFDB := columna(a, "1.3.6.1.2.1.17.7.1.2.2.1.3")
		raizF := parseOID("1.3.6.1.2.1.17.7.1.2.2.1.2")
		hayFDB := false
		a.recorrer("1.3.6.1.2.1.17.7.1.2.2.1.2", maxTabla, func(v vb) {
			hayFDB = true
			ix := v.idx(raizF)
			if len(ix) != 7 {
				return
			}
			if e, ok := estFDB[oidTxt(ix)]; ok && e.num() != 3 && e.num() != 1 { // solo las aprendidas
				return
			}
			vl := int(ix[0])
			if x, ok := fdbVLAN[vl]; ok {
				vl = x
			}
			if p := porBr[int(v.num())]; p != nil {
				p.MACs[macIdx(ix)] = vl
			}
		})
		if !hayFDB {
			leerFDBvieja(a, porBr, 0)
		}
		if len(d.VLANs) == 0 && d.Marca == "Cisco" {
			leerCisco(a, d, bocaDeIf)
		}
		// PoE (POWER-ETHERNET-MIB): índice grupo.boca
		raizP := parseOID("1.3.6.1.2.1.105.1.1.1.6")
		var poe []vb
		a.recorrer("1.3.6.1.2.1.105.1.1.1.6", 2000, func(v vb) { poe = append(poe, v) })
		cobre := []*Puerto{}
		for _, n := range ns {
			if p := porN[n]; !p.Lag && !p.Fibra {
				cobre = append(cobre, p)
			}
		}
		for i, v := range poe {
			ix := v.idx(raizP)
			p := porN[int(ix[len(ix)-1])]
			if d.esIOS() { // grupo.boca es miembro.boca: Gi2/0/5 → 2.5 (sin pila, Gi0/5 → 1.5)
				p = nil
				for _, c := range cobre {
					if m := reBocaIOS.FindStringSubmatch(c.Nombre); m != nil && len(ix) == 2 && (m[2] == fmt.Sprintf("%d/0/%d", ix[0], ix[1]) || m[2] == fmt.Sprintf("0/%d", ix[1]) && ix[0] < 2) {
						p = c
						break
					}
				}
			} else if len(ix) == 2 && ix[0] > 1 && i < len(cobre) {
				p = cobre[i]
			}
			if p != nil {
				p.PoE = map[int64]string{1: "apagado", 2: "busca", 3: "da", 4: "falla", 5: "busca", 6: "falla"}[v.num()]
			}
		}
		if len(poe) > 0 {
			if m, err := a.get("1.3.6.1.2.1.105.1.3.1.1.2.1", "1.3.6.1.2.1.105.1.3.1.1.4.1"); err == nil {
				d.PoEW, d.PoEUso = float64(m["1.3.6.1.2.1.105.1.3.1.1.2.1"].num()), float64(m["1.3.6.1.2.1.105.1.3.1.1.4.1"].num())
			}
		}
		leerVecinos(a, porBr, bocaDeIf, ifNombre, ifDescr)
		for _, n := range ns {
			d.Puertos = append(d.Puertos, *porN[n])
		}
		sort.Slice(d.VLANs, func(i, j int) bool { return d.VLANs[i].ID < d.VLANs[j].ID })
	}

	// ----- router: sus subredes (una por VLAN, casi siempre) y su tabla ARP -----
	ipAd, ipIf, ipMask := columna(a, "1.3.6.1.2.1.4.20.1.1"), columna(a, "1.3.6.1.2.1.4.20.1.2"), columna(a, "1.3.6.1.2.1.4.20.1.3")
	for k, v := range ipAd {
		ip, mk := net.ParseIP(v.txt()).To4(), ipMask[k].b
		if ip == nil || !ip.IsPrivate() || len(mk) != 4 { // solo redes privadas: nunca se propone escanear internet
			continue
		}
		uno, _ := net.IPMask(mk).Size()
		if uno < 8 || uno > 30 {
			continue
		}
		n := &net.IPNet{IP: ip.Mask(mk), Mask: mk}
		ifn := nombreIf(strconv.Itoa(int(ipIf[k].num())))
		r := RedRouter{Red: n.String(), IP: ip.String(), If: recorte(ifn, 40), ifIdx: int(ipIf[k].num())}
		if m := reVLANn.FindStringSubmatch(ifn); m != nil {
			r.VLAN = entero(m[1] + m[2])
		}
		d.Redes = append(d.Redes, r)
	}
	sort.Slice(d.Redes, func(i, j int) bool { return ipMenor(d.Redes[i].IP, d.Redes[j].IP) })
	d.arp = map[string]string{}
	raizA := parseOID("1.3.6.1.2.1.4.35.1.4")
	a.recorrer("1.3.6.1.2.1.4.35.1.4", maxTabla, func(v vb) { // ifIndex.tipo(1).largo(4).a.b.c.d
		ix := v.idx(raizA)
		if len(ix) == 7 && ix[1] == 1 && ix[2] == 4 {
			if m := macTxt(v.b); m != "" {
				ip := fmt.Sprintf("%d.%d.%d.%d", ix[3], ix[4], ix[5], ix[6])
				d.arp[ip] = m
			}
		}
	})
	if len(d.arp) == 0 {
		raizA = parseOID("1.3.6.1.2.1.4.22.1.2")
		a.recorrer("1.3.6.1.2.1.4.22.1.2", maxTabla, func(v vb) { // ifIndex.a.b.c.d
			ix := v.idx(raizA)
			if len(ix) == 5 {
				if m := macTxt(v.b); m != "" {
					d.arp[fmt.Sprintf("%d.%d.%d.%d", ix[1], ix[2], ix[3], ix[4])] = m
				}
			}
		})
	}
	d.ARP = len(d.arp)
	if d.Rol != "switch" && len(d.Redes) > 0 {
		d.Rol = "router"
	}
}

// la tabla de MAC sin VLAN (BRIDGE-MIB): la VLAN es la de la boca
func leerFDBvieja(a *agente, porBr map[int]*Puerto, vlan int) {
	raiz := parseOID("1.3.6.1.2.1.17.4.3.1.2")
	a.recorrer("1.3.6.1.2.1.17.4.3.1.2", maxTabla, func(v vb) {
		if p := porBr[int(v.num())]; p != nil {
			vl := vlan
			if vl == 0 {
				vl = p.PVID
			}
			p.MACs[macIdx(v.idx(raiz))] = vl
		}
	})
}

// Cisco IOS: las VLAN por VTP, la de cada boca por VMPS/acceso, y la tabla de MAC de cada VLAN con «comunidad@vlan»
// (v2c) o el contexto «vlan-N» (v3). En cada VLAN el número de puerto del bridge puede cambiar: se pasa por el ifIndex.
func leerCisco(a *agente, d *Dispositivo, bocaDeIf map[int]*Puerto) {
	d.VLANs = vlansCisco(a)
	for k, v := range columna(a, "1.3.6.1.4.1.9.9.68.1.2.2.1.2") { // ifIndex → VLAN de acceso
		if p := bocaDeIf[entero(k)]; p != nil {
			p.PVID = int(v.num())
		}
	}
	for k, v := range columna(a, "1.3.6.1.4.1.9.9.46.1.6.1.1.14") { // 1 = troncal
		if p := bocaDeIf[entero(k)]; p != nil && v.num() == 1 {
			for _, x := range d.VLANs {
				p.Tag = append(p.Tag, x.ID)
			}
		}
	}
	usadas := map[int]bool{}
	for _, p := range bocaDeIf {
		usadas[p.PVID] = true
	}
	vl := append([]VLAN(nil), d.VLANs...) // primero las que tienen bocas asignadas
	sort.SliceStable(vl, func(i, j int) bool { return usadas[vl[i].ID] && !usadas[vl[j].ID] })
	for _, v := range vl[:min(len(vl), vlanMax)] {
		a.enVLAN(v.ID, func() {
			base := map[int]*Puerto{}
			for k, x := range columna(a, "1.3.6.1.2.1.17.1.4.1.2") {
				if p := bocaDeIf[int(x.num())]; p != nil {
					base[entero(k)] = p
				}
			}
			if len(base) > 0 {
				leerFDBvieja(a, base, v.ID)
			}
		})
	}
}

const vlanMax = 64 // hasta cuántas VLAN de un Catalyst se recorren una por una

// las VLAN de un Cisco IOS que están andando (las 1002 a 1005, de FDDI y Token Ring, están siempre y no se usan)
func vlansCisco(a *agente) []VLAN {
	const T = "1.3.6.1.4.1.9.9.46.1.3.1.1."
	est, raiz := columna(a, T+"2"), parseOID(T+"4")
	var l []VLAN
	a.recorrer(T+"4", 4096, func(v vb) {
		ix := v.idx(raiz)
		e, hay := est[oidTxt(ix)]
		if id := int(ix[len(ix)-1]); (id < 1002 || id > 1005) && (!hay || e.num() == 1) {
			l = append(l, VLAN{ID: id, Nombre: recorte(v.txt(), 40)})
		}
	})
	return l
}

// hace los pedidos de f mirando una VLAN de un Cisco: «clave@20» en v1 y v2c, el contexto «vlan-20» en v3. Espera menos y no
// reintenta tanto: a una VLAN que no tiene tabla, IOS directamente no le contesta.
func (a *agente) enVLAN(n int, f func()) {
	com, ctx, esp := a.cfg.Comunidad, a.contexto, a.espera
	defer func() { a.cfg.Comunidad, a.contexto, a.espera = com, ctx, esp }()
	if a.espera = min(esp, time.Second); a.cfg.Version == "3" {
		a.contexto = fmt.Sprintf("vlan-%d", n)
	} else {
		a.cfg.Comunidad = fmt.Sprintf("%s@%d", com, n)
	}
	f()
}

// Cisco IOS (Catalyst 1000, 2960, 3560, 3750, 9200…). Los CBS, SG, y Catalyst 1200 y 1300 no son IOS: contestan como cualquier otro.
func (d *Dispositivo) esIOS() bool { return d.Marca == "Cisco" && reIOS.MatchString(d.Descr) }

var (
	reIOS      = regexp.MustCompile(`\bIOS\b`)
	reCatalyst = regexp.MustCompile(`(?i)catalyst|switch|\bC(10|29|35|36|37|38|9[2-6])\d\d|\bcat[349]`)
	reBocaIOS  = regexp.MustCompile(`^(Fa|Gi|Tw|Fi|Te|Twe|Fo|Hu|Et)[A-Za-z-]*(\d+(?:/\d+){1,2})$`)
)

// las bocas de un Cisco IOS, por ifIndex y en orden: las físicas y al final los enlaces juntados. Quedan afuera la de administración
// (Fa0, Gi0/0), la de aplicaciones (Ap1/0/1), las VLAN y las de la pila. En los 9300 y 3850 el módulo de arriba figura una vez por
// cada velocidad posible (Gi1/1/1, Te1/1/1…): se deja la que tiene enlace o, si no hay ninguna, la primera.
func bocasIOS(nombre, tipo, oper map[string]vb) []int {
	var ids, l, juntos []int
	for k := range nombre {
		ids = append(ids, entero(k))
	}
	sort.Ints(ids)
	modulo := map[string]int{} // «1/1/1» → lugar en l
	for _, i := range ids {
		k := strconv.Itoa(i)
		n, t := nombre[k].txt(), tipo[k].num()
		if strings.HasPrefix(n, "Po") && (t == 53 || t == 161) {
			juntos = append(juntos, i)
		}
		m := reBocaIOS.FindStringSubmatch(n)
		if m == nil || m[2] == "0/0" || t != 6 && t != 62 && t != 117 {
			continue
		}
		if p := strings.Split(m[2], "/"); len(p) == 3 && p[1] == "1" {
			if x, ya := modulo[m[2]]; ya {
				if oper[k].num() == 1 {
					l[x] = i
				}
				continue
			}
			modulo[m[2]] = len(l)
		}
		l = append(l, i)
	}
	return append(l, juntos...)
}

// vecinos por LLDP-MIB y CDP: qué hay del otro lado de cada boca
func leerVecinos(a *agente, porBr map[int]*Puerto, bocaDeIf map[int]*Puerto, ifNombre, ifDescr map[string]vb) {
	const L = "1.0.8802.1.1.2.1.4.1.1."
	col := func(n string) map[string]vb { // índice tiempo.boca.n → boca.n
		m := map[string]vb{}
		for k, v := range columna(a, L+n) {
			if p := strings.SplitN(k, ".", 2); len(p) == 2 {
				m[p[1]] = v
			}
		}
		return m
	}
	nom, pid, pdes, cha, des, capa := col("9"), col("7"), col("8"), col("5"), col("10"), col("12")
	locID, locDes := columna(a, "1.0.8802.1.1.2.1.3.7.1.3"), columna(a, "1.0.8802.1.1.2.1.3.7.1.4")
	ips := map[string]string{}
	raizM := parseOID("1.0.8802.1.1.2.1.4.2.1.3")
	a.recorrer("1.0.8802.1.1.2.1.4.2.1.3", 2000, func(v vb) { // tiempo.boca.n.tipo(1).largo(4).a.b.c.d
		ix := v.idx(raizM)
		if len(ix) == 9 && ix[3] == 1 && ix[4] == 4 {
			ips[fmt.Sprintf("%d.%d", ix[1], ix[2])] = fmt.Sprintf("%d.%d.%d.%d", ix[5], ix[6], ix[7], ix[8])
		}
	})
	// la boca local de LLDP: casi siempre el puerto del bridge; si no, la que se llama igual
	porTexto := map[string]*Puerto{}
	for _, p := range bocaDeIf {
		i := strconv.Itoa(p.If)
		for _, t := range []string{p.Nombre, ifDescr[i].txt(), ifNombre[i].txt()} {
			if t != "" {
				porTexto[strings.ToLower(t)] = p
			}
		}
	}
	bocaLLDP := func(n string) *Puerto {
		for _, t := range []string{locID[n].txt(), locDes[n].txt()} {
			if p := porTexto[strings.ToLower(t)]; p != nil {
				return p
			}
		}
		if p := porBr[entero(n)]; p != nil {
			return p
		}
		return bocaDeIf[entero(n)]
	}
	for k, v := range nom {
		p := bocaLLDP(strings.SplitN(k, ".", 2)[0])
		if p == nil {
			continue
		}
		c := capa[k].b
		x := &Vecino{Por: "LLDP", Nombre: recorte(v.txt(), 60), Puerto: recorte(pdes[k].txt(), 40), IP: ips[k], Modelo: recorte(des[k].txt(), 120), Switch: len(c) > 0 && c[0]&(0x20|0x08) != 0} // bridge o router (un AP no: es un equipo más)
		if x.Puerto == "" {
			x.Puerto = recorte(pid[k].txt(), 40)
		}
		if b := cha[k].b; len(b) == 6 {
			x.Chasis = macTxt(b)
		}
		p.Vecino = x
	}
	// CDP (Cisco, y muchos teléfonos IP y access points)
	const C = "1.3.6.1.4.1.9.9.23.1.2.1.1."
	cid, cpu, cpl, cad, cca := columna(a, C+"6"), columna(a, C+"7"), columna(a, C+"8"), columna(a, C+"4"), columna(a, C+"9")
	for k, v := range cid {
		p := bocaDeIf[entero(strings.SplitN(k, ".", 2)[0])]
		if p == nil || p.Vecino != nil {
			continue
		}
		x := &Vecino{Por: "CDP", Nombre: recorte(v.txt(), 60), Puerto: recorte(cpu[k].txt(), 40), Modelo: recorte(cpl[k].txt(), 80)}
		if b := cad[k].b; len(b) == 4 {
			x.IP = net.IP(b).String()
		}
		if b := cca[k].b; len(b) == 4 {
			x.Switch = binary.BigEndian.Uint32(b)&(0x01|0x08) != 0
		}
		p.Vecino = x
	}
}

// ----- juntar lo leído: VLAN, subredes, dónde está cada MAC -----

func armarTopologia(devs []*Dispositivo, mias []Red) *Topologia {
	sort.SliceStable(devs, func(i, j int) bool {
		if (devs[i].Rol == "equipo") != (devs[j].Rol == "equipo") {
			return devs[j].Rol == "equipo"
		}
		return ipMenor(devs[i].IP, devs[j].IP)
	})
	t := &Topologia{Fecha: time.Now().Format(time.RFC3339), Equipos: append([]*Dispositivo{}, devs...), VLANs: []VLAN{}, Redes: []Propuesta{}, ARP: map[string]string{}}
	vl := map[int]*VLAN{}
	for _, d := range devs {
		for _, v := range d.VLANs {
			if x := vl[v.ID]; x == nil {
				c := v
				vl[v.ID] = &c
			} else if x.Nombre == "" {
				x.Nombre = v.Nombre
			}
		}
	}
	ya := map[string]bool{}
	for _, r := range mias {
		ya[r.Red] = true
	}
	vista := map[string]bool{}
	for _, d := range devs {
		for _, r := range d.Redes {
			if r.VLAN > 0 {
				if vl[r.VLAN] == nil {
					vl[r.VLAN] = &VLAN{ID: r.VLAN}
				}
				vl[r.VLAN].Red, vl[r.VLAN].GW = r.Red, r.IP
			}
			if vista[r.Red] {
				continue
			}
			vista[r.Red] = true
			red := r.Red
			_, n, _ := net.ParseCIDR(red)
			uno, _ := n.Mask.Size()
			if uno < 20 { // una red muy grande: se propone la /24 del router
				red = (&net.IPNet{IP: net.ParseIP(r.IP).Mask(net.CIDRMask(24, 32)), Mask: net.CIDRMask(24, 32)}).String()
				uno = 24
			}
			if !ya[red] {
				nom := r.If
				if x := vl[r.VLAN]; x != nil && x.Nombre != "" {
					nom = x.Nombre
				}
				t.Redes = append(t.Redes, Propuesta{Red: red, VLAN: r.VLAN, Nombre: nom, Desde: fmt.Sprintf("%s (%s)", nombreDisp(d), r.IP), Cuanto: 1<<(32-uno) - 2})
			}
		}
		for ip, m := range d.arp {
			t.ARP[ip] = m
		}
	}
	for _, v := range vl {
		t.VLANs = append(t.VLANs, *v)
	}
	sort.Slice(t.VLANs, func(i, j int) bool { return t.VLANs[i].ID < t.VLANs[j].ID })
	sort.Slice(t.Redes, func(i, j int) bool {
		return ipMenor(strings.Split(t.Redes[i].Red, "/")[0], strings.Split(t.Redes[j].Red, "/")[0])
	})
	if len(t.ARP) == 0 {
		t.ARP = nil
	}
	return t
}

func nombreDisp(d *Dispositivo) string {
	if d.Nombre != "" {
		return d.Nombre
	}
	return d.IP
}

// dónde está conectada cada MAC: la boca con menos equipos detrás que no sea un enlace entre switches
func (t *Topologia) ubicaciones() map[string]Ubicacion {
	propias := map[string]bool{}
	for _, d := range t.Equipos {
		for _, m := range d.MAC {
			propias[m] = true
		}
	}
	type cand struct {
		u Ubicacion
		n int
	}
	mejor := map[string]cand{}
	for _, d := range t.Equipos {
		for _, p := range d.Puertos {
			if p.Lag || p.Vecino != nil && p.Vecino.Switch || p.Agg != "" && len(p.MACs) > 1 {
				continue
			}
			for m, vlan := range p.MACs {
				if propias[m] {
					continue
				}
				if c, ok := mejor[m]; !ok || len(p.MACs) < c.n {
					mejor[m] = cand{Ubicacion{Switch: nombreDisp(d), IP: d.IP, Puerto: p.Nombre, N: p.N, VLAN: vlan}, len(p.MACs)}
				}
			}
		}
	}
	out := map[string]Ubicacion{}
	for m, c := range mejor {
		out[m] = c.u
	}
	return out
}

// la VLAN de una IP por la subred del router
func (t *Topologia) vlanDeIP(ip string) int {
	x := net.ParseIP(ip)
	for _, v := range t.VLANs {
		if _, n, err := net.ParseCIDR(v.Red); err == nil && n.Contains(x) {
			return v.ID
		}
	}
	return 0
}

// le pone a cada equipo del escaneo su VLAN, su switch y su boca (y la MAC de los de otras VLAN, por la ARP del router)
func punteros(l []Equipo) []*Equipo {
	p := make([]*Equipo, len(l))
	for i := range l {
		p[i] = &l[i]
	}
	return p
}

func (t *Topologia) cruzar(eqs []*Equipo) {
	if t == nil {
		return
	}
	u := t.ubicaciones()
	snmp := map[string]*Dispositivo{}
	for _, d := range t.Equipos {
		snmp[d.IP] = d
	}
	for _, e := range eqs {
		if e.MAC == "" && t.ARP[e.IP] != "" && !e.Yo {
			e.MAC = t.ARP[e.IP]
			e.Fab = fabricante(e.MAC)
			e.Fuentes = append(e.Fuentes, "arp")
			e.K = e.IP + "|" + e.MAC
		}
		if e.Fab == "" && e.MAC != "" && !e.Yo {
			e.Fab = fabricante(e.MAC)
		}
		e.VLAN, e.Switch, e.SwitchIP, e.Puerto, e.PuertoN, e.PoE, e.EnlVel, e.EnlDuplex, e.EnlErr = 0, "", "", "", 0, "", 0, "", 0
		if x, ok := u[e.MAC]; ok && e.MAC != "" {
			e.VLAN, e.Switch, e.SwitchIP, e.Puerto, e.PuertoN = x.VLAN, x.Switch, x.IP, x.Puerto, x.N
			for _, d := range t.Equipos {
				if d.IP == x.IP {
					for _, p := range d.Puertos {
						if p.N == x.N {
							e.PoE = p.PoE
							if p.Estado == "arriba" {
								e.EnlVel, e.EnlDuplex, e.EnlErr = p.Vel, p.Duplex, p.Err
							}
						}
					}
				}
			}
		}
		if e.VLAN == 0 {
			e.VLAN = t.vlanDeIP(e.IP)
		}
		if d := snmp[e.IP]; d != nil {
			if e.Modelo == "" {
				e.Modelo = d.Modelo
			}
			if e.Serie == "" {
				e.Serie = d.Serie
			}
			ponerNombre(e, d.Nombre) // el de SNMP (sysName) le gana a uno genérico o al armado
			if d.Rol == "switch" || d.Rol == "router" {
				e.Tipo = d.Rol
			}
			e.SNMP = d.Descr
			nombrar(e)
		}
	}
}

// dónde está esta compu (por la MAC de sus placas)
func (t *Topologia) dondeEstoy() *Ubicacion {
	u := t.ubicaciones()
	ifs, _ := net.Interfaces()
	for _, i := range ifs {
		if x, ok := u[strings.ToUpper(i.HardwareAddr.String())]; ok {
			return &x
		}
	}
	return nil
}

// ----- la última topología (sin claves: no hay nada secreto acá) -----

var topo struct {
	sync.Mutex
	t *Topologia
}

func archivoTopo() string { return filepath.Join(dirConf(), "topologia.json") }

func guardarTopo(t *Topologia) {
	topo.Lock()
	topo.t = t
	topo.Unlock()
	b, _ := json.Marshal(t)
	os.WriteFile(archivoTopo(), b, 0o600)
}

// la topología guardada vale 12 horas: después puede haber cambiado todo
func topoActual() *Topologia {
	topo.Lock()
	defer topo.Unlock()
	if topo.t == nil {
		if b, err := os.ReadFile(archivoTopo()); err == nil {
			var t Topologia
			if json.Unmarshal(b, &t) == nil {
				topo.t = &t
			}
		}
	}
	if topo.t != nil {
		if f, err := time.Parse(time.RFC3339, topo.t.Fecha); err != nil || time.Since(f) > 12*time.Hour {
			return nil
		}
	}
	return topo.t
}

// ----- el pedido: «Leer switches y VLAN» -----

type pedidoRed struct {
	SNMPCfg
	Equipos  string `json:"equipos"`  // IPs o rangos; vacío = los del último escaneo
	Guardar  bool   `json:"guardar"`  // recordar la clave en esta compu (cifrada)
	Guardada bool   `json:"guardada"` // usar la que quedó guardada
	Lugar    string `json:"lugar"`
}

func redHTTP(w http.ResponseWriter, r *http.Request) {
	var p pedidoRed
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10)).Decode(&p); err != nil {
		jsonW(w, map[string]string{"error": "pedido inválido"}, 400)
		return
	}
	if p.Guardada {
		c, err := leerClave(p.Lugar)
		if err != nil {
			jsonW(w, map[string]string{"error": "No hay una clave SNMP guardada en esta compu para este lugar."}, 400)
			return
		}
		p.SNMPCfg = c
	}
	if err := p.valida(); err != nil {
		jsonW(w, map[string]string{"error": err.Error()}, 400)
		return
	}
	var ips []string
	if strings.TrimSpace(p.Equipos) != "" {
		l, err := direcciones(p.Equipos)
		if err != nil {
			jsonW(w, map[string]string{"error": err.Error()}, 400)
			return
		}
		ips = l
	} else {
		ips = candidatosSNMP()
	}
	if len(ips) == 0 {
		jsonW(w, map[string]string{"error": "Primero escaneá la red, o escribí la IP del switch o del router."}, 400)
		return
	}
	if p.Guardar && !p.Guardada {
		if err := guardarClave(p.Lugar, p.SNMPCfg); err != nil {
			jsonW(w, map[string]string{"error": "No se pudo guardar la clave: " + err.Error()}, 500)
			return
		}
	}
	fl, _ := w.(http.Flusher)
	w.Header().Set("Content-Type", "application/x-ndjson")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(200)
	var wmu sync.Mutex
	emitir := func(v any) {
		wmu.Lock()
		defer wmu.Unlock()
		b, _ := json.Marshal(v)
		w.Write(append(b, '\n'))
		if fl != nil {
			fl.Flush()
		}
	}
	t := leerRed(r.Context().Done(), ips, p.SNMPCfg, emitir)
	if t == nil {
		return
	}
	ultimo.Lock()
	if prev := ultimo.Topologia; prev != nil { // lo que no se volvió a leer queda (si nadie contestó, queda todo como estaba)
		ya := map[string]bool{}
		for _, d := range t.Equipos {
			ya[d.IP] = true
		}
		devs := t.Equipos
		for _, d := range prev.Equipos {
			if !ya[d.IP] {
				devs = append(devs, d)
			}
		}
		nueva := armarTopologia(devs, misRedes())
		for ip, m := range prev.ARP {
			if nueva.ARP == nil {
				nueva.ARP = map[string]string{}
			}
			if nueva.ARP[ip] == "" {
				nueva.ARP[ip] = m
			}
		}
		nueva.Escucha, t = prev.Escucha, nueva
	}
	t.cruzar(punteros(ultimo.Equipos))
	ultimo.Topologia = t
	ultimo.Resultado.reEnlaces() // 1.7: la velocidad, el dúplex y los errores de cada boca entran en la revisión
	t.Yo = t.dondeEstoy()
	if e := escuchado(); e != nil {
		t.Escucha = e
	}
	ultimo.Topologia = t
	res := ultimo.Resultado
	ultimo.Unlock()
	guardarTopo(t)
	guardarUltimo(&res)
	emitir(map[string]any{"t": "fin", "topologia": t, "equipos": res.Equipos, "revision": res.Revision})
}

// a quién se le pregunta si no se dijo: routers, switches y access points del último escaneo primero, después el resto
func candidatosSNMP() []string {
	ultimo.Lock()
	defer ultimo.Unlock()
	pri := map[string]int{"router": 0, "switch": 0, "ap": 1, "otro": 2, "camara": 3, "grabador": 3}
	l := []Equipo{}
	for _, e := range ultimo.Equipos {
		if !e.Falta && !e.Yo && !e.Otra {
			l = append(l, e)
		}
	}
	sort.SliceStable(l, func(i, j int) bool {
		a, b := pri[l[i].Tipo], pri[l[j].Tipo]
		if _, ok := pri[l[i].Tipo]; !ok {
			a = 2
		}
		if _, ok := pri[l[j].Tipo]; !ok {
			b = 2
		}
		return a < b
	})
	out := []string{}
	for _, e := range l {
		if len(out) < 512 {
			out = append(out, e.IP)
		}
	}
	return out
}

// pregunta a todos (rápido y de a poco) y lee entero a los switches y routers que contestan, y a sus vecinos LLDP
func leerRed(cortar <-chan struct{}, ips []string, cfg SNMPCfg, emitir func(any)) *Topologia {
	emitir(map[string]any{"t": "inicio", "total": len(ips)})
	var mu sync.Mutex
	var devs []*Dispositivo
	vistos := map[string]bool{}
	sem := make(chan struct{}, 32)
	var wg sync.WaitGroup
	var hechos int
	for _, ip := range ips {
		select {
		case <-cortar:
			return nil
		case sem <- struct{}{}:
		}
		vistos[ip] = true
		wg.Add(1)
		go func(ip string) {
			defer func() { <-sem; wg.Done() }()
			d, err := leerDispositivo(ip, cfg, false)
			mu.Lock()
			defer mu.Unlock()
			hechos++
			if err == nil {
				devs = append(devs, d)
				emitir(map[string]any{"t": "snmp", "ip": ip, "nombre": d.Nombre, "rol": d.Rol, "marca": d.Marca})
			} else if err != errNoContesta {
				emitir(map[string]any{"t": "error", "ip": ip, "error": err.Error()})
			}
			if hechos%8 == 0 || hechos == len(ips) {
				emitir(map[string]any{"t": "avance", "hechos": hechos})
			}
		}(ip)
	}
	wg.Wait()
	// los switches y routers se leen enteros, de a uno; y los vecinos LLDP/CDP que sean switches, hasta 16 en total
	cola := []string{}
	for _, d := range devs {
		if d.Rol != "equipo" {
			cola = append(cola, d.IP)
		}
	}
	leidos := 0
	porIP := map[string]*Dispositivo{}
	for _, d := range devs {
		porIP[d.IP] = d
	}
	for len(cola) > 0 && leidos < 16 {
		select {
		case <-cortar:
			return nil
		default:
		}
		ip := cola[0]
		cola = cola[1:]
		emitir(map[string]any{"t": "leyendo", "ip": ip})
		d, err := leerDispositivo(ip, cfg, true)
		if err != nil {
			emitir(map[string]any{"t": "error", "ip": ip, "error": err.Error()})
			continue
		}
		leidos++
		porIP[ip] = d
		emitir(map[string]any{"t": "leido", "ip": ip, "nombre": d.Nombre, "rol": d.Rol, "puertos": len(d.Puertos), "vlans": len(d.VLANs)})
		for _, p := range d.Puertos {
			if v := p.Vecino; v != nil && v.Switch && v.IP != "" && !vistos[v.IP] {
				vistos[v.IP] = true
				cola = append(cola, v.IP)
			}
		}
	}
	devs = devs[:0]
	for _, d := range porIP {
		devs = append(devs, d)
	}
	if len(devs) == 0 {
		emitir(map[string]any{"t": "nadie"})
	}
	return armarTopologia(devs, misRedes())
}
