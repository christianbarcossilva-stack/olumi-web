package main

// Un switch de mentira que habla SNMP v2c de verdad (UDP, BER): 8 puertos de cobre, 2 SFP, una VLAN,
// LLDP hacia un switch principal, CDP de un teléfono, MAC por puerto, ARP y PoE. Sirve para probar la lectura sin equipos.

import (
	"encoding/json"
	"fmt"
	"net"
	"os"
	"sort"
	"sync"
	"testing"
	"time"
)

type agente struct {
	mu        sync.Mutex
	comunidad string
	datos     map[string]Valor
	orden     []OID
	conn      *net.UDPConn
	pedidos   int
	maxRep    int // si no es 0, pedir más repeticiones que esto devuelve «tooBig» (como un equipo de paquete chico)
	mudo      bool
	mudoTras  int                         // deja de contestar después de estos pedidos
	vlans     map[string]map[string]Valor // «comunidad@vlan» de un Cisco: su propia tabla
}

func nuevoAgente(t *testing.T, comunidad string) *agente {
	c, err := net.ListenUDP("udp", &net.UDPAddr{IP: net.IPv4(127, 0, 0, 1)})
	if err != nil {
		t.Fatal(err)
	}
	a := &agente{comunidad: comunidad, datos: map[string]Valor{}, conn: c}
	go a.atender()
	return a
}

func (a *agente) puerto() int { return a.conn.LocalAddr().(*net.UDPAddr).Port }

func (a *agente) poner(oid string, v Valor) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if _, ok := a.datos[oid]; !ok {
		a.orden = append(a.orden, parseOID(oid))
		sort.Slice(a.orden, func(i, j int) bool { return cmpOID(a.orden[i], a.orden[j]) < 0 })
	}
	a.datos[oid] = v
}

func (a *agente) atender() {
	buf := make([]byte, 65535)
	for {
		n, ra, err := a.conn.ReadFromUDP(buf)
		if err != nil {
			return
		}
		m, err := leerMensaje(buf[:n])
		if err == nil && a.vlans[m.comunidad] != nil {
			a.enVLAN(m, ra)
			continue
		}
		if err != nil || m.comunidad != a.comunidad {
			continue // como un equipo real: con la comunidad equivocada no contesta
		}
		a.mu.Lock()
		a.pedidos++
		if a.mudo || a.mudoTras > 0 && a.pedidos > a.mudoTras {
			a.mu.Unlock()
			continue
		}
		if m.tipo == pduBulk && a.maxRep > 0 && m.b > a.maxRep {
			a.mu.Unlock()
			a.conn.WriteToUDP(armarPDU(m.comunidad, pduResp, m.id, 1, 0, nil, nil), ra)
			continue
		}
		var oids []OID
		var vals []Valor
		siguiente := func(o OID) (OID, Valor) {
			k := sort.Search(len(a.orden), func(i int) bool { return cmpOID(a.orden[i], o) > 0 })
			if k >= len(a.orden) {
				return o, Valor{Tipo: 0x82}
			}
			return a.orden[k], a.datos[a.orden[k].String()]
		}
		switch m.tipo {
		case pduGet:
			for _, v := range m.vbs {
				x, ok := a.datos[v.OID.String()]
				if !ok {
					x = Valor{Tipo: 0x81}
				}
				oids, vals = append(oids, v.OID), append(vals, x)
			}
		case pduBulk:
			for _, v := range m.vbs {
				cur := v.OID
				for k := 0; k < m.b; k++ {
					o, x := siguiente(cur)
					oids, vals = append(oids, o), append(vals, x)
					if x.Tipo == 0x82 {
						break
					}
					cur = o
				}
			}
		}
		a.mu.Unlock()
		a.conn.WriteToUDP(armarPDU(m.comunidad, pduResp, m.id, 0, 0, oids, vals), ra)
	}
}

// lo que un Cisco IOS contesta a «comunidad@vlan»: las tablas del bridge de esa VLAN
func (a *agente) enVLAN(m mensaje, ra *net.UDPAddr) {
	b := &agente{datos: map[string]Valor{}}
	for k, v := range a.vlans[m.comunidad] {
		b.poner(k, v)
	}
	var oids []OID
	var vals []Valor
	for _, o := range b.orden {
		if cmpOID(o, m.vbs[0].OID) > 0 {
			oids, vals = append(oids, o), append(vals, b.datos[o.String()])
		}
	}
	oids, vals = append(oids, m.vbs[0].OID), append(vals, Valor{Tipo: 0x82})
	a.conn.WriteToUDP(armarPDU(m.comunidad, pduResp, m.id, 0, 0, oids, vals), ra)
}

func num(t byte, n uint64) Valor { return Valor{Tipo: t, Num: n} }
func txt(s string) Valor         { return Valor{Tipo: 0x04, Bytes: []byte(s)} }

// arma el switch: 10 puertos físicos (ifIndex 1..10), VLAN 1 (ifIndex 100) y la CPU (ifIndex 200)
func switchDePrueba(a *agente, in uint64) {
	a.poner(oSysDescr, txt("Switch de prueba 8 PoE + 2 SFP, firmware 1.2.3"))
	a.poner(oSysObject, Valor{Tipo: 0x06, OID: parseOID("1.3.6.1.4.1.99999.1")})
	a.poner(oSysUpTime, num(0x43, 360000)) // 1 hora
	a.poner(oSysName, txt("SW-PRUEBA"))
	a.poner(oSysLugar, txt("Rack principal"))
	a.poner(oVlanNombre+".1", txt("default"))
	a.poner(oVlanNombre+".20", txt("CCTV"))
	for i := 1; i <= 12; i++ {
		idx := i
		nombre, tipo := fmt.Sprintf("Port %d", i), uint64(6)
		if i == 11 {
			idx, nombre, tipo = 100, "VLAN 1", 136
		}
		if i == 12 {
			idx, nombre, tipo = 200, "CPU Interface", 1
		}
		s := func(o string) string { return fmt.Sprintf("%s.%d", o, idx) }
		a.poner(s(oIfDescr), txt(nombre))
		a.poner(s(oIfName), txt(nombre))
		a.poner(s(oIfType), num(0x02, tipo))
		op := uint64(1)
		if i == 3 || i == 4 || i == 10 {
			op = 2
		}
		adm := uint64(1)
		if i == 4 {
			adm = 2
		}
		a.poner(s(oIfAdmin), num(0x02, adm))
		a.poner(s(oIfOper), num(0x02, op))
		a.poner(s(oIfSpeed), num(0x42, 1000000000))
		a.poner(s(oIfHighSpd), num(0x42, 1000))
		a.poner(s(oIfCambio), num(0x43, 120000)) // 20 minutos después de arrancar
		a.poner(s(oIfInOct), num(0x41, in*uint64(i)))
		a.poner(s(oIfOutOct), num(0x41, in*uint64(i)/2))
		a.poner(s(oIfHCIn), num(0x46, in*uint64(i)))
		a.poner(s(oIfHCOut), num(0x46, in*uint64(i)/2))
		a.poner(s(oIfInErr), num(0x41, 0))
		a.poner(s(oIfOutErr), num(0x41, 0))
		if i == 1 {
			a.poner(s(oIfAlias), txt("Subida al rack principal"))
		}
		if i <= 10 {
			a.poner(fmt.Sprintf("%s.%d", oBasePortIf, i), num(0x02, uint64(i)))
			a.poner(fmt.Sprintf("%s.%d", oLldpLocId, i), txt(nombre))
		}
		if i <= 10 {
			vl := uint64(1)
			if i == 2 || i == 3 {
				vl = 20
			}
			a.poner(fmt.Sprintf("%s.%d", oPvid, i), num(0x42, vl))
		}
		if i <= 8 {
			d := uint64(2)
			if i == 2 || i == 5 {
				d = 3
			}
			a.poner(fmt.Sprintf("%s.1.%d", oPoeDet, i), num(0x02, d))
		}
	}
	// LLDP: el puerto 1 ve al switch principal; el 9 (SFP) a otro switch
	a.poner(oLldpRem+".7.0.1.1", txt("Gi1/0/24"))
	a.poner(oLldpRem+".8.0.1.1", txt("Hacia SW-PRUEBA"))
	a.poner(oLldpRem+".9.0.1.1", txt("SW-CORE"))
	a.poner(oLldpRemIP+".0.1.1.1.4.10.0.0.1", num(0x02, 2))
	a.poner(oLldpRem+".7.0.9.3", Valor{Tipo: 0x04, Bytes: []byte{0x24, 0x5a, 0x4c, 0x11, 0x22, 0x33}})
	a.poner(oLldpRem+".9.0.9.3", txt("SW-NAVE-2"))
	// CDP: un teléfono en el puerto 6
	a.poner(oCdp+".4.6.1", Valor{Tipo: 0x04, Bytes: []byte{10, 0, 20, 31}})
	a.poner(oCdp+".6.6.1", txt("SEP001122334455"))
	a.poner(oCdp+".7.6.1", txt("Port 1"))
	a.poner(oCdp+".8.6.1", txt("Cisco IP Phone 7841"))
	// MAC: una cámara en el 2, un AP en el 5, muchas en la subida (1)
	fdb := func(vlan, port int, m ...byte) {
		a.poner(fmt.Sprintf("%s.%d.%d.%d.%d.%d.%d.%d", oQFdbPort, vlan, m[0], m[1], m[2], m[3], m[4], m[5]), num(0x02, uint64(port)))
	}
	fdb(20, 2, 0xbc, 0xad, 0x28, 0x01, 0x02, 0x03)
	fdb(10, 5, 0x24, 0x5a, 0x4c, 0xaa, 0xbb, 0xcc)
	fdb(10, 6, 0x00, 0x11, 0x22, 0x33, 0x44, 0x55)
	for k := 0; k < 40; k++ {
		fdb(1, 1, 0x02, 0, 0, 0, 0, byte(k))
	}
	a.poner(oArpMAC+".100.10.0.20.15", Valor{Tipo: 0x04, Bytes: []byte{0xbc, 0xad, 0x28, 0x01, 0x02, 0x03}})
	a.poner(oArpMAC+".100.10.0.10.40", Valor{Tipo: 0x04, Bytes: []byte{0x24, 0x5a, 0x4c, 0xaa, 0xbb, 0xcc}})
}

func TestBER(t *testing.T) {
	for _, o := range []string{"1.3.6.1.2.1.1.1.0", "1.0.8802.1.1.2.1.4.1.1.9.0.1.1", "1.3.6.1.4.1.9.9.23.1.2.1.1.6.10101.1", "1.3.6.1.2.1.17.7.1.2.2.1.2.20.188.173.40.1.2.3"} {
		if got := decOID(berOID(parseOID(o))[2:]).String(); got != o {
			t.Errorf("OID %s → %s", o, got)
		}
	}
	for _, n := range []int64{0, 1, 127, 128, 255, 256, -1, -129, 2147483647, -2147483648} {
		if got := decInt(berInt(n)[2:]); got != n {
			t.Errorf("entero %d → %d", n, got)
		}
	}
	for _, n := range []uint64{0, 127, 128, 4294967295, 1 << 40, 18446744073709551615} {
		if got := decUint(berUint(0x46, n)[2:]); got != n {
			t.Errorf("Counter64 %d → %d", n, got)
		}
	}
	m, err := leerMensaje(armarPDU("public", pduBulk, 1234, 0, 25, []OID{parseOID("1.3.6.1.2.1.2.2.1.2")}, nil))
	if err != nil || m.comunidad != "public" || m.id != 1234 || m.b != 25 || len(m.vbs) != 1 {
		t.Fatalf("mensaje: %+v %v", m, err)
	}
}

func TestLeerSwitch(t *testing.T) {
	a := nuevoAgente(t, "ondi-ro")
	defer a.conn.Close()
	switchDePrueba(a, 1_000_000)
	ip := "127.0.0.1"
	// el cliente usa el 161: para la prueba apuntamos al puerto del agente
	viejo := puertoSNMP
	puertoSNMP = a.puerto()
	defer func() { puertoSNMP = viejo }()

	// comunidad equivocada: no contesta y se dice por qué
	t0 := time.Now()
	r := leerSwitch(Equipo{ID: "sw1", IP: ip}, "mala")
	if r.OK || r.Error == "" {
		t.Fatalf("con comunidad mala tendría que fallar: %+v", r)
	}
	t.Logf("comunidad mala: %q en %v", r.Error, time.Since(t0).Round(time.Millisecond))

	r = leerSwitch(Equipo{ID: "sw1", IP: ip}, "ondi-ro")
	if !r.OK {
		t.Fatal(r.Error)
	}
	if r.Sys["nombre"] != "SW-PRUEBA" || r.Sys["arranco"] == "" {
		t.Errorf("sys: %v", r.Sys)
	}
	P := map[int]Puerto{}
	fis := 0
	for _, p := range r.Puertos {
		P[p.I] = p
		if p.Fisico {
			fis++
		}
	}
	if fis != 10 || P[100].Fisico || P[200].Fisico {
		t.Errorf("físicos: %d (VLAN %v, CPU %v)", fis, P[100].Fisico, P[200].Fisico)
	}
	if P[1].Op != 1 || P[3].Op != 2 || P[4].Adm != 2 || P[1].Vel != 1000 || P[1].Alias != "Subida al rack principal" || P[1].Cambio == "" {
		t.Errorf("puertos: %+v / %+v / %+v", P[1], P[3], P[4])
	}
	if len(P[1].Vec) != 1 || P[1].Vec[0].Nombre != "SW-CORE" || P[1].Vec[0].Puerto != "Gi1/0/24" || P[1].Vec[0].IP != "10.0.0.1" {
		t.Errorf("LLDP puerto 1: %+v", P[1].Vec)
	}
	if len(P[9].Vec) != 1 || P[9].Vec[0].Puerto != "24:5a:4c:11:22:33" {
		t.Errorf("LLDP puerto 9: %+v", P[9].Vec)
	}
	if len(P[6].Vec) != 1 || P[6].Vec[0].Por != "cdp" || P[6].Vec[0].IP != "10.0.20.31" {
		t.Errorf("CDP puerto 6: %+v", P[6].Vec)
	}
	if P[2].NMacs != 1 || P[2].MACs[0] != "bc:ad:28:01:02:03" || P[1].NMacs != 40 || len(P[1].MACs) != 32 {
		t.Errorf("MAC: 2=%v 1=%d/%d", P[2].MACs, P[1].NMacs, len(P[1].MACs))
	}
	if r.ARP["bc:ad:28:01:02:03"] != "10.0.20.15" {
		t.Errorf("ARP: %v", r.ARP)
	}
	if P[2].PoE == nil || !*P[2].PoE || P[3].PoE == nil || *P[3].PoE || P[9].PoE != nil {
		t.Errorf("PoE: %v %v %v", P[2].PoE, P[3].PoE, P[9].PoE)
	}
	if P[1].InBps != nil {
		t.Errorf("la primera lectura no tiene tráfico")
	}
	if P[2].VLAN != 20 || P[2].VLANn != "CCTV" || P[1].VLAN != 1 || P[100].VLAN != 0 {
		t.Errorf("VLAN: %d %q %d %d", P[2].VLAN, P[2].VLANn, P[1].VLAN, P[100].VLAN)
	}
	t.Logf("primera lectura: %d puertos, %d pedidos SNMP, %d ms", len(r.Puertos), r.Pedidos, r.MS)

	// 60 segundos después pasaron 7,5 MB por el puerto 1 (1 Mb/s)
	previoSWmu.Lock()
	pv := previoSW["sw1"]
	pv.t = pv.t.Add(-60 * time.Second)
	previoSW["sw1"] = pv
	previoSWmu.Unlock()
	switchDePrueba(a, 1_000_000+7_500_000)
	a.poner(oIfInErr+".7", num(0x41, 12))
	r = leerSwitch(Equipo{ID: "sw1", IP: ip}, "ondi-ro")
	for _, p := range r.Puertos {
		P[p.I] = p
	}
	if P[1].InBps == nil || *P[1].InBps < 0.99e6 || *P[1].InBps > 1.01e6 {
		t.Errorf("tráfico puerto 1: %v", P[1].InBps)
	}
	if P[7].Err == nil || *P[7].Err != 12 {
		t.Errorf("errores puerto 7: %v", P[7].Err)
	}
	t.Logf("puerto 1: entra %.0f b/s, sale %.0f b/s", *P[1].InBps, *P[1].OutBps)
}

func TestVueltaContador32(t *testing.T) {
	a := nuevoAgente(t, "c")
	defer a.conn.Close()
	viejo := puertoSNMP
	puertoSNMP = a.puerto()
	defer func() { puertoSNMP = viejo }()
	a.poner(oSysName, txt("viejo"))
	a.poner(oIfDescr+".1", txt("eth1"))
	a.poner(oIfType+".1", num(0x02, 6))
	a.poner(oIfInOct+".1", num(0x41, 4294967000))
	leerSwitch(Equipo{ID: "v", IP: "127.0.0.1"}, "c")
	previoSWmu.Lock()
	pv := previoSW["v"]
	pv.t = pv.t.Add(-100 * time.Second)
	previoSW["v"] = pv
	previoSWmu.Unlock()
	a.poner(oIfInOct+".1", num(0x41, 704)) // dio la vuelta: pasaron 1000 bytes
	r := leerSwitch(Equipo{ID: "v", IP: "127.0.0.1"}, "c")
	if x := r.Puertos[0].InBps; x == nil || *x < 79.9 || *x > 80.1 {
		t.Errorf("vuelta del contador: %v", x)
	}
}

// ONDI_VOLCAR=archivo.json go test -run TestVolcar: deja un reporte «puertos» real del switch de mentira para probar el servidor
func TestVolcar(t *testing.T) {
	f := os.Getenv("ONDI_VOLCAR")
	if f == "" {
		t.Skip()
	}
	a := nuevoAgente(t, "ondi-ro")
	defer a.conn.Close()
	viejo := puertoSNMP
	puertoSNMP = a.puerto()
	defer func() { puertoSNMP = viejo }()
	switchDePrueba(a, 1_000_000)
	leerSwitch(Equipo{ID: "swprueba", IP: "127.0.0.1"}, "ondi-ro")
	previoSWmu.Lock()
	pv := previoSW["swprueba"]
	pv.t = pv.t.Add(-300 * time.Second)
	previoSW["swprueba"] = pv
	previoSWmu.Unlock()
	switchDePrueba(a, 40_000_000)
	r := leerSwitch(Equipo{ID: "swprueba", IP: "127.0.0.1"}, "ondi-ro")
	b, _ := json.Marshal(map[string]any{"accion": "puertos", "equipos": []LecturaSW{r, {ID: "swcaido", At: r.At, Error: errSinRespuesta.Error()}}})
	os.WriteFile(f, b, 0o644)
}

// ONDI_AGENTE=127.0.0.1:161 go test -run TestAgente: deja el switch de mentira atendiendo (para probar el programa armado)
func TestAgente(t *testing.T) {
	dir := os.Getenv("ONDI_AGENTE")
	if dir == "" {
		t.Skip()
	}
	ua, _ := net.ResolveUDPAddr("udp", dir)
	c, err := net.ListenUDP("udp", ua)
	if err != nil {
		t.Fatal(err)
	}
	a := &agente{comunidad: "ondi-ro", datos: map[string]Valor{}, conn: c}
	go a.atender()
	for k := uint64(1); ; k++ {
		switchDePrueba(a, 1_000_000*k*k)
		time.Sleep(20 * time.Second)
	}
}

// un equipo que no acepta respuestas grandes se lee igual (de a menos filas), y uno que deja de contestar no frena la lectura
func TestPaqueteChicoYCaida(t *testing.T) {
	a := nuevoAgente(t, "c")
	defer a.conn.Close()
	viejo := puertoSNMP
	puertoSNMP = a.puerto()
	defer func() { puertoSNMP = viejo }()
	switchDePrueba(a, 1000)
	a.comunidad, a.maxRep = "c", 6
	r := leerSwitch(Equipo{ID: "chico", IP: "127.0.0.1"}, "c")
	n := 0
	for _, p := range r.Puertos {
		if p.Fisico {
			n++
		}
	}
	if !r.OK || n != 10 {
		t.Fatalf("con paquete chico: ok=%v físicos=%d %s", r.OK, n, r.Error)
	}
	s := &SNMP{IP: "127.0.0.1", Comunidad: "c", Timeout: 150 * time.Millisecond}
	defer s.Cerrar()
	if _, err := s.Get(oSysName); err != nil {
		t.Fatal(err)
	}
	a.mu.Lock()
	a.mudo = true
	a.mu.Unlock()
	t0 := time.Now()
	for k := 0; k < 20; k++ {
		s.Walk(oIfDescr, 100)
	}
	if d := time.Since(t0); d > time.Second {
		t.Errorf("un equipo caído frenó la lectura %v (tendría que cortar a los dos pedidos)", d)
	}
}

// un Cisco IOS: la boca de administración primero, las VLAN por tablas propias, las MAC con «comunidad@vlan»,
// y el vecino con un número de puerto local que no es el ifIndex
func TestCiscoIOS(t *testing.T) {
	a := nuevoAgente(t, "c")
	defer a.conn.Close()
	viejo := puertoSNMP
	puertoSNMP = a.puerto()
	defer func() { puertoSNMP = viejo }()
	a.poner(oSysDescr, txt("Cisco IOS Software, C2960X Software"))
	a.poner(oSysObject, Valor{Tipo: 0x06, OID: parseOID("1.3.6.1.4.1.9.1.1208")})
	a.poner(oSysName, txt("SW-IOS"))
	for i, n := range map[int]string{1: "FastEthernet0", 10101: "GigabitEthernet1/0/1", 10102: "GigabitEthernet1/0/2", 10103: "GigabitEthernet1/0/3"} {
		a.poner(fmt.Sprint(oIfDescr, ".", i), txt(n))
		a.poner(fmt.Sprint(oIfType, ".", i), num(0x02, 6))
		a.poner(fmt.Sprint(oIfOper, ".", i), num(0x02, 1))
	}
	a.poner(oIfAlias+".10103", txt("GigabitEthernet1/0/1")) // una etiqueta igual al nombre de otra boca no confunde
	for k, d := range []uint64{3, 2, 3} {
		a.poner(fmt.Sprint(oPoeDet, ".1.", k+1), num(0x02, d))
	}
	a.poner(oLldpLocId+".7", Valor{Tipo: 0x04, Bytes: []byte{0, 1, 2, 3, 4, 5}})
	a.poner(oLldpLocDsc+".7", txt("GigabitEthernet1/0/1"))
	a.poner(oLldpRem+".9.0.7.1", txt("SW-VECINO"))
	for v, e := range map[int]uint64{1: 1, 20: 1, 30: 2, 1002: 1} {
		a.poner(fmt.Sprint(oVtpEstado, ".1.", v), num(0x02, e))
	}
	a.poner(oVtpNombre+".1.20", txt("CAMARAS"))
	a.poner(oVmVlan+".10102", num(0x02, 20))
	a.poner(oBasePortIf+".1", num(0x02, 10101))
	a.poner(oFdbPort+".0.1.2.3.4.5", num(0x02, 1)) // VLAN 1
	a.poner(oArpNueva+".20.1.4.10.0.20.15", Valor{Tipo: 0x04, Bytes: []byte{0xbc, 0xad, 0x28, 0x01, 0x02, 0x03}})
	a.vlans = map[string]map[string]Valor{ // la 1 no contesta con @1, como algunos: queda lo de la comunidad sola
		"c@20": {oBasePortIf + ".1": num(0x02, 10102), oFdbPort + ".188.173.40.1.2.3": num(0x02, 1)},
	}
	r := leerSwitch(Equipo{ID: "ios", IP: "127.0.0.1"}, "c")
	if !r.OK {
		t.Fatal(r.Error)
	}
	if r.ARP["bc:ad:28:01:02:03"] != "10.0.20.15" {
		t.Errorf("ARP por la tabla nueva: %v", r.ARP)
	}
	P := map[int]Puerto{}
	for _, p := range r.Puertos {
		P[p.I] = p
	}
	if P[1].PoE != nil || P[10101].PoE == nil || !*P[10101].PoE || *P[10102].PoE || !*P[10103].PoE {
		t.Errorf("PoE corrido: %v %v %v %v", P[1].PoE, P[10101].PoE, P[10102].PoE, P[10103].PoE)
	}
	if len(P[10101].Vec) != 1 || P[10101].Vec[0].Nombre != "SW-VECINO" {
		t.Errorf("vecino: %+v", P[10101].Vec)
	}
	if P[10102].VLAN != 20 || P[10102].VLANn != "CAMARAS" {
		t.Errorf("VLAN: %d %q", P[10102].VLAN, P[10102].VLANn)
	}
	if P[10101].NMacs != 1 || P[10102].NMacs != 1 || P[10102].MACs[0] != "bc:ad:28:01:02:03" {
		t.Errorf("MAC: %v %v", P[10101].MACs, P[10102].MACs)
	}
}

// si el switch deja de contestar a mitad de camino, la lectura se da por mala (con media lista se borraban bocas en Ondi)
func TestCorteAMitad(t *testing.T) {
	a := nuevoAgente(t, "c")
	defer a.conn.Close()
	viejo := puertoSNMP
	puertoSNMP = a.puerto()
	defer func() { puertoSNMP = viejo }()
	switchDePrueba(a, 1000)
	a.mudoTras = 1
	if r := leerSwitch(Equipo{ID: "corte", IP: "127.0.0.1"}, "c"); r.OK || r.Error == "" || len(r.Puertos) > 0 {
		t.Errorf("tendría que dar error: ok=%v %q %d bocas", r.OK, r.Error, len(r.Puertos))
	}
}
