package main

// Lectura de switches y routers por SNMP: estado de cada puerto, tráfico, errores, vecinos (LLDP y CDP),
// qué MAC se ve en cada puerto y, si el equipo la tiene, la tabla ARP (para saber la IP de cada MAC).

import (
	"fmt"
	"sort"
	"strings"
	"sync"
	"time"
)

const (
	oSysDescr   = "1.3.6.1.2.1.1.1.0"
	oSysObject  = "1.3.6.1.2.1.1.2.0"
	oSysUpTime  = "1.3.6.1.2.1.1.3.0"
	oSysName    = "1.3.6.1.2.1.1.5.0"
	oSysLugar   = "1.3.6.1.2.1.1.6.0"
	oIfDescr    = "1.3.6.1.2.1.2.2.1.2"
	oIfType     = "1.3.6.1.2.1.2.2.1.3"
	oIfSpeed    = "1.3.6.1.2.1.2.2.1.5"
	oIfMAC      = "1.3.6.1.2.1.2.2.1.6"
	oIfAdmin    = "1.3.6.1.2.1.2.2.1.7"
	oIfOper     = "1.3.6.1.2.1.2.2.1.8"
	oIfCambio   = "1.3.6.1.2.1.2.2.1.9"
	oIfInOct    = "1.3.6.1.2.1.2.2.1.10"
	oIfInErr    = "1.3.6.1.2.1.2.2.1.14"
	oIfOutOct   = "1.3.6.1.2.1.2.2.1.16"
	oIfOutErr   = "1.3.6.1.2.1.2.2.1.20"
	oIfName     = "1.3.6.1.2.1.31.1.1.1.1"
	oIfHCIn     = "1.3.6.1.2.1.31.1.1.1.6"
	oIfHCOut    = "1.3.6.1.2.1.31.1.1.1.10"
	oIfHighSpd  = "1.3.6.1.2.1.31.1.1.1.15"
	oIfAlias    = "1.3.6.1.2.1.31.1.1.1.18"
	oBasePortIf = "1.3.6.1.2.1.17.1.4.1.2"
	oFdbPort    = "1.3.6.1.2.1.17.4.3.1.2"     // dot1dTpFdbPort: MAC → puerto del bridge
	oQFdbPort   = "1.3.6.1.2.1.17.7.1.2.2.1.2" // dot1qTpFdbPort: VLAN + MAC → puerto del bridge
	oArpMAC     = "1.3.6.1.2.1.4.22.1.2"       // ipNetToMediaPhysAddress: ifIndex.IP → MAC
	oLldpLocId  = "1.0.8802.1.1.2.1.3.7.1.3"
	oLldpLocDsc = "1.0.8802.1.1.2.1.3.7.1.4"
	oLldpRem    = "1.0.8802.1.1.2.1.4.1.1" // .7 puerto, .8 descripción del puerto, .9 nombre, .10 descripción
	oLldpRemIP  = "1.0.8802.1.1.2.1.4.2.1.4"
	oCdp        = "1.3.6.1.4.1.9.9.23.1.2.1.1" // .4 dirección, .6 nombre, .7 puerto, .8 plataforma
	oPoeDet     = "1.3.6.1.2.1.105.1.1.1.6"    // pethPsePortDetectionStatus: 3 = entregando
	oPvid       = "1.3.6.1.2.1.17.7.1.4.5.1.1" // dot1qPvid: puerto del bridge → VLAN sin etiqueta
	oVlanNombre = "1.3.6.1.2.1.17.7.1.4.3.1.1" // dot1qVlanStaticName
)

type Vecino struct {
	Nombre string `json:"nombre,omitempty"`
	Puerto string `json:"puerto,omitempty"`
	Desc   string `json:"desc,omitempty"`
	IP     string `json:"ip,omitempty"`
	Por    string `json:"por"` // lldp o cdp
}

type Puerto struct {
	I      int      `json:"i"`
	Nombre string   `json:"n,omitempty"`
	Descr  string   `json:"d,omitempty"`
	Alias  string   `json:"a,omitempty"`
	Tipo   int      `json:"t"`
	Fisico bool     `json:"f"`
	Adm    int      `json:"adm"`
	Op     int      `json:"op"`
	Vel    int64    `json:"vel"`              // Mb/s
	InBps  *float64 `json:"inBps,omitempty"`  // desde la lectura anterior
	OutBps *float64 `json:"outBps,omitempty"` //
	Err    *int64   `json:"err,omitempty"`    // errores nuevos desde la lectura anterior
	Cambio string   `json:"cambio,omitempty"` // desde cuándo está así (hora)
	PoE    *bool    `json:"poe,omitempty"`
	VLAN   int      `json:"vlan,omitempty"`  // VLAN sin etiqueta del puerto (PVID)
	VLANn  string   `json:"vlann,omitempty"` // su nombre en el switch
	Vec    []Vecino `json:"vec,omitempty"`
	MACs   []string `json:"macs,omitempty"`
	NMacs  int      `json:"nmacs,omitempty"`
	in     uint64
	out    uint64
	errs   uint64
	hc     bool
}

type LecturaSW struct {
	ID      string            `json:"id"`
	OK      bool              `json:"ok"`
	Error   string            `json:"error,omitempty"`
	At      string            `json:"at"`
	Sys     map[string]string `json:"sys,omitempty"`
	Puertos []Puerto          `json:"puertos,omitempty"`
	ARP     map[string]string `json:"arp,omitempty"` // MAC → IP
	Pedidos int               `json:"pedidos"`
	MS      int64             `json:"ms"`
}

type contadores struct {
	t          time.Time
	in, out, e map[int]uint64
	hc         map[int]bool
}

var (
	previoSW   = map[string]contadores{}
	previoSWmu sync.Mutex
)

func mac(b []byte) string {
	if len(b) != 6 {
		return ""
	}
	return fmt.Sprintf("%02x:%02x:%02x:%02x:%02x:%02x", b[0], b[1], b[2], b[3], b[4], b[5])
}

// el índice de una fila: lo que queda del OID después de la columna
func resto(o OID, base string) OID { return o[len(parseOID(base)):] }

func leerSwitch(e Equipo, comunidad string) (r LecturaSW) {
	t0 := time.Now()
	r = LecturaSW{ID: e.ID, At: t0.Format(time.RFC3339)}
	s := &SNMP{IP: strings.TrimSpace(e.IP), Comunidad: comunidad, Reintentos: 1}
	defer s.Cerrar()
	defer func() { r.Pedidos, r.MS = s.pedidos, time.Since(t0).Milliseconds() }()
	sys, err := s.Get(oSysDescr, oSysObject, oSysUpTime, oSysName, oSysLugar)
	if err != nil || len(sys) == 0 {
		if err == nil {
			err = errSinRespuesta
		}
		r.Error = err.Error()
		return r
	}
	r.OK = true
	r.Sys = map[string]string{"descr": sys[oSysDescr].Texto(), "nombre": sys[oSysName].Texto(), "lugar": sys[oSysLugar].Texto(), "oid": sys[oSysObject].Texto()}
	up := sys[oSysUpTime].Num // centésimas de segundo
	if up > 0 {
		r.Sys["arranco"] = t0.Add(-time.Duration(up) * 10 * time.Millisecond).Format(time.RFC3339)
	}
	const tope = 5000
	P := map[int]*Puerto{}
	get := func(i int) *Puerto {
		if P[i] == nil {
			P[i] = &Puerto{I: i}
		}
		return P[i]
	}
	col := func(oid string, f func(i int, v Valor)) {
		vbs, _ := s.Walk(oid, tope)
		for _, v := range vbs {
			if x := resto(v.OID, oid); len(x) == 1 {
				f(int(x[0]), v.Val)
			}
		}
	}
	col(oIfDescr, func(i int, v Valor) { get(i).Descr = v.Texto() })
	col(oIfType, func(i int, v Valor) { get(i).Tipo = int(v.Num) })
	col(oIfAdmin, func(i int, v Valor) { get(i).Adm = int(v.Num) })
	col(oIfOper, func(i int, v Valor) { get(i).Op = int(v.Num) })
	col(oIfSpeed, func(i int, v Valor) { get(i).Vel = int64(v.Num / 1e6) })
	col(oIfCambio, func(i int, v Valor) {
		if up > 0 && v.Num > 0 && v.Num <= up {
			get(i).Cambio = t0.Add(-time.Duration(up-v.Num) * 10 * time.Millisecond).Format(time.RFC3339)
		}
	})
	col(oIfInOct, func(i int, v Valor) { get(i).in = v.Num })
	col(oIfOutOct, func(i int, v Valor) { get(i).out = v.Num })
	col(oIfInErr, func(i int, v Valor) { get(i).errs += v.Num })
	col(oIfOutErr, func(i int, v Valor) { get(i).errs += v.Num })
	col(oIfName, func(i int, v Valor) { get(i).Nombre = v.Texto() })
	col(oIfAlias, func(i int, v Valor) { get(i).Alias = v.Texto() })
	col(oIfHighSpd, func(i int, v Valor) {
		if v.Num > 0 {
			get(i).Vel = int64(v.Num)
		}
	})
	col(oIfHCIn, func(i int, v Valor) { p := get(i); p.in, p.hc = v.Num, true })
	col(oIfHCOut, func(i int, v Valor) { get(i).out = v.Num })
	for _, p := range P {
		n := strings.ToLower(p.Nombre + " " + p.Descr)
		p.Fisico = (p.Tipo == 6 || p.Tipo == 117 || p.Tipo == 62 || p.Tipo == 69) &&
			!strings.Contains(n, "vlan") && !strings.Contains(n, "cpu") && !strings.Contains(n, "bridge") && !strings.Contains(n, "loopback") &&
			!strings.Contains(n, "channel") && !strings.Contains(n, "lag") && !strings.Contains(n, "bond") && !strings.Contains(n, "virtual")
	}

	// PoE: el índice es grupo.puerto; en casi todos los equipos de un solo grupo el puerto es el número del puerto físico
	fis := fisicos(P)
	col2 := func(oid string, f func(x OID, v Valor)) {
		vbs, _ := s.Walk(oid, tope)
		for _, v := range vbs {
			f(resto(v.OID, oid), v.Val)
		}
	}
	col2(oPoeDet, func(x OID, v Valor) {
		if len(x) == 2 && x[0] == 1 && int(x[1]) >= 1 && int(x[1]) <= len(fis) {
			b := v.Num == 3
			fis[x[1]-1].PoE = &b
		}
	})

	// vecinos por LLDP: el número de puerto local se cruza con el nombre del puerto (o es el ifIndex)
	loc := map[int]string{}
	col2(oLldpLocId, func(x OID, v Valor) {
		if len(x) == 1 {
			loc[int(x[0])] = v.Texto()
		}
	})
	col2(oLldpLocDsc, func(x OID, v Valor) {
		if len(x) == 1 && loc[int(x[0])] == "" {
			loc[int(x[0])] = v.Texto()
		}
	})
	porNombre := map[string]int{}
	for _, p := range P {
		for _, n := range []string{p.Nombre, p.Descr, p.Alias} {
			if n != "" {
				porNombre[strings.ToLower(n)] = p.I
			}
		}
	}
	ifDeLocal := func(n int) int {
		if i, ok := porNombre[strings.ToLower(loc[n])]; ok {
			return i
		}
		if P[n] != nil {
			return n
		}
		return 0
	}
	rem := map[string]*Vecino{}
	remIf := map[string]int{}
	col2(oLldpRem, func(x OID, v Valor) { // columna.timeMark.localPort.índice
		if len(x) != 4 {
			return
		}
		k := fmt.Sprint(x[2], ".", x[3])
		if rem[k] == nil {
			rem[k] = &Vecino{Por: "lldp"}
			remIf[k] = ifDeLocal(int(x[2]))
		}
		switch x[0] {
		case 7:
			rem[k].Puerto = textoID(v)
		case 8:
			rem[k].Desc = v.Texto()
		case 9:
			rem[k].Nombre = v.Texto()
		}
	})
	col2(oLldpRemIP, func(x OID, v Valor) { // timeMark.localPort.índice.subtipo.[largo.]dirección
		if len(x) < 8 || x[3] != 1 {
			return
		}
		d := x[4:]
		if len(d) == 5 && d[0] == 4 {
			d = d[1:]
		}
		if k := fmt.Sprint(x[1], ".", x[2]); len(d) == 4 && rem[k] != nil {
			rem[k].IP = fmt.Sprintf("%d.%d.%d.%d", d[0], d[1], d[2], d[3])
		}
	})
	for k, vz := range rem {
		if i := remIf[k]; i > 0 && P[i] != nil && (vz.Nombre != "" || vz.Puerto != "") {
			P[i].Vec = append(P[i].Vec, *vz)
		}
	}
	cdp := map[string]*Vecino{}
	col2(oCdp, func(x OID, v Valor) { // columna.ifIndex.índice
		if len(x) != 3 || P[int(x[1])] == nil {
			return
		}
		k := fmt.Sprint(x[1], ".", x[2])
		if cdp[k] == nil {
			cdp[k] = &Vecino{Por: "cdp"}
		}
		switch x[0] {
		case 4:
			if len(v.Bytes) == 4 {
				cdp[k].IP = fmt.Sprintf("%d.%d.%d.%d", v.Bytes[0], v.Bytes[1], v.Bytes[2], v.Bytes[3])
			}
		case 6:
			cdp[k].Nombre = v.Texto()
		case 7:
			cdp[k].Puerto = v.Texto()
		case 8:
			cdp[k].Desc = v.Texto()
		}
	})
	for k, vz := range cdp {
		var i int
		fmt.Sscan(strings.Split(k, ".")[0], &i)
		dup := false
		for _, w := range P[i].Vec {
			if strings.EqualFold(w.Nombre, vz.Nombre) {
				dup = true
			}
		}
		if !dup {
			P[i].Vec = append(P[i].Vec, *vz)
		}
	}

	// MAC por puerto: puerto del bridge → ifIndex
	bp := map[int]int{}
	col2(oBasePortIf, func(x OID, v Valor) {
		if len(x) == 1 {
			bp[int(x[0])] = int(v.Num)
		}
	})
	nombres := map[int]string{}
	col2(oVlanNombre, func(x OID, v Valor) {
		if len(x) == 1 {
			nombres[int(x[0])] = v.Texto()
		}
	})
	col2(oPvid, func(x OID, v Valor) {
		if len(x) != 1 || v.Num == 0 || v.Num > 4094 {
			return
		}
		i := bp[int(x[0])]
		if i == 0 && len(bp) == 0 {
			i = int(x[0])
		}
		if P[i] != nil {
			P[i].VLAN, P[i].VLANn = int(v.Num), nombres[int(v.Num)]
		}
	})
	vistas := map[int]map[string]bool{}
	anotar := func(puerto int, m string) {
		i := bp[puerto]
		if i == 0 && P[puerto] != nil && len(bp) == 0 {
			i = puerto
		}
		if P[i] == nil || m == "" {
			return
		}
		if vistas[i] == nil {
			vistas[i] = map[string]bool{}
		}
		vistas[i][m] = true
	}
	col2(oQFdbPort, func(x OID, v Valor) {
		if len(x) == 7 {
			anotar(int(v.Num), fmt.Sprintf("%02x:%02x:%02x:%02x:%02x:%02x", x[1], x[2], x[3], x[4], x[5], x[6]))
		}
	})
	if len(vistas) == 0 {
		col2(oFdbPort, func(x OID, v Valor) {
			if len(x) == 6 {
				anotar(int(v.Num), fmt.Sprintf("%02x:%02x:%02x:%02x:%02x:%02x", x[0], x[1], x[2], x[3], x[4], x[5]))
			}
		})
	}
	for i, ms := range vistas {
		l := make([]string, 0, len(ms))
		for m := range ms {
			l = append(l, m)
		}
		sort.Strings(l)
		P[i].NMacs = len(l)
		if len(l) > 32 { // un enlace entre switches ve cientos: con el número alcanza
			l = l[:32]
		}
		P[i].MACs = l
	}

	// ARP (routers y switches de capa 3): IP de cada MAC
	col2(oArpMAC, func(x OID, v Valor) {
		if len(x) == 5 {
			if m := mac(v.Bytes); m != "" && m != "ff:ff:ff:ff:ff:ff" {
				if r.ARP == nil {
					r.ARP = map[string]string{}
				}
				if len(r.ARP) < 4000 {
					r.ARP[m] = fmt.Sprintf("%d.%d.%d.%d", x[1], x[2], x[3], x[4])
				}
			}
		}
	})

	// tráfico y errores: diferencia con la lectura anterior (los contadores de 32 bits dan la vuelta)
	previoSWmu.Lock()
	ant, hay := previoSW[e.ID]
	nuevo := contadores{t0, map[int]uint64{}, map[int]uint64{}, map[int]uint64{}, map[int]bool{}}
	for i, p := range P {
		nuevo.in[i], nuevo.out[i], nuevo.e[i], nuevo.hc[i] = p.in, p.out, p.errs, p.hc
		dt := t0.Sub(ant.t).Seconds()
		if !hay || dt < 20 || dt > 1800 || ant.hc[i] != p.hc {
			continue
		}
		dif := func(a, b uint64) (uint64, bool) {
			if b >= a {
				return b - a, true
			}
			if !p.hc && a > 1<<31 { // vuelta del contador de 32 bits
				return (1<<32 - a) + b, true
			}
			return 0, false // se reinició el equipo
		}
		if a, ok := ant.in[i]; ok {
			if d, ok := dif(a, p.in); ok {
				x := float64(d) * 8 / dt
				p.InBps = &x
			}
		}
		if a, ok := ant.out[i]; ok {
			if d, ok := dif(a, p.out); ok {
				x := float64(d) * 8 / dt
				p.OutBps = &x
			}
		}
		if a, ok := ant.e[i]; ok && p.errs >= a {
			x := int64(p.errs - a)
			p.Err = &x
		}
	}
	previoSW[e.ID] = nuevo
	previoSWmu.Unlock()

	r.Puertos = make([]Puerto, 0, len(P))
	for _, p := range P {
		r.Puertos = append(r.Puertos, *p)
	}
	sort.Slice(r.Puertos, func(a, b int) bool { return r.Puertos[a].I < r.Puertos[b].I })
	if len(r.Puertos) > 600 {
		r.Puertos = r.Puertos[:600]
	}
	return r
}

func fisicos(P map[int]*Puerto) []*Puerto {
	var l []*Puerto
	for _, p := range P {
		if p.Fisico {
			l = append(l, p)
		}
	}
	sort.Slice(l, func(a, b int) bool { return l[a].I < l[b].I })
	return l
}

// lldpRemPortId puede venir como texto o como MAC
func textoID(v Valor) string {
	if len(v.Bytes) == 6 && !esTexto(v.Bytes) {
		return mac(v.Bytes)
	}
	return v.Texto()
}

func esTexto(b []byte) bool {
	for _, c := range b {
		if c < 32 || c > 126 {
			return false
		}
	}
	return true
}
