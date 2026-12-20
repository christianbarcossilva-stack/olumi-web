package main

import (
	"bufio"
	"encoding/hex"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"testing"
	"time"
)

// RFC 3414, A.3: la clave «maplesyrup» pasada al equipo 00…02
func TestClaveLocal(t *testing.T) {
	motor, _ := hex.DecodeString("000000000000000000000002")
	for _, c := range []struct{ h, k string }{{"MD5", "526f5eed9fcce26f8964c2930787d82b"}, {"SHA", "6695febc9288e36282235fc7151f128497b38f3f"}} {
		if k := hex.EncodeToString(claveLocal(hashDe(c.h), "maplesyrup", motor)); k != c.k {
			t.Errorf("%s: %s, tenía que ser %s", c.h, k, c.k)
		}
	}
}

func TestBER(t *testing.T) {
	for _, n := range []int64{0, 1, 127, 128, 255, 256, -1, -128, -129, 65535, 1 << 31, -(1 << 31)} {
		tp, v, _, err := leerTLV(berInt(n))
		if err != nil || tp != 2 || berNum(v) != n {
			t.Errorf("entero %d: %x", n, berInt(n))
		}
	}
	for _, o := range []string{"1.3.6.1.2.1.1.1.0", "1.0.8802.1.1.2.1.4.1.1.9.0.26.1", "1.3.6.1.4.1.1004849.1.2", "1.3.6.1.2.1.17.7.1.2.2.1.2.20.68.25.182.32.0.9"} {
		_, v, _, _ := leerTLV(berOID(parseOID(o)))
		if oidTxt(oidDe(v)) != o {
			t.Errorf("OID %s → %s", o, oidTxt(oidDe(v)))
		}
	}
	if l := bocas([]byte{0x80, 0x01, 0xff}); len(l) != 10 || l[0] != 1 || l[1] != 16 || l[2] != 17 {
		t.Errorf("PortList: %v", l)
	}
	if v := (vb{t: 4, b: []byte("Cam Portón")}).txt(); v != "Cam Portón" {
		t.Errorf("texto: %q", v)
	}
	if v := (vb{t: 4, b: []byte{0x44, 0x19, 0xb6, 0, 0, 1}}).txt(); v != "4419B6000001" {
		t.Errorf("binario: %q", v)
	}
	// nunca se arma un SET: los únicos pedidos son GET, GETNEXT y GETBULK
	b, _ := os.ReadFile("snmp.go")
	if strings.Contains(string(b), "0xa3") {
		t.Error("snmp.go tiene un SET (0xa3)")
	}
}

func trama(t *testing.T, h string) []byte {
	b, err := hex.DecodeString(strings.ReplaceAll(h, " ", ""))
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func TestLLDPyCDP(t *testing.T) {
	// LLDP de un switch: chasis MAC, boca «Gi1/0/12», descripción, nombre, capacidades bridge, IP 10.0.0.2, PVID 20 y nombre de la VLAN
	l := trama(t, "0180c200000e 50c7bf000002 88cc"+
		"0207 04 50c7bf000002"+"0409 05 4769312f302f3132"+"0602 0078"+"080b 43616d204f666963696e61"+"0a07 53572d434f5245"+
		"0e04 0014 0004"+"100c 05 01 0a000002 02 00000064 00"+"fe06 0080c2 01 0014"+"fe0e 0080c2 03 0014 07 43616d61726173"+"0000")
	v := parseTrama(l)
	if v == nil || v.Nombre != "SW-CORE" || v.Puerto != "Gi1/0/12 · Cam Oficina" || v.VLAN != 20 || v.IP != "10.0.0.2" || !v.Switch || v.VLANs[20] != "Camaras" || v.Chasis != "50:C7:BF:00:00:02" {
		t.Errorf("LLDP: %+v", v)
	}
	// CDP: nombre, dirección, boca, capacidades (switch), plataforma y VLAN nativa
	c := trama(t, "01000ccccccc 001122334455 0060 aaaa03 00000c 2000 02 b4 0000"+
		"0001 000b 53572d43495343"+"0002 0011 00000001 01 01 cc 0004 0a000003"+"0003 0016 4769676162697445746865726e6574302f35"+"0004 0008 00000028"+"0006 000f 57532d43323936302d3234"+"000a 0006 001e")
	v = parseTrama(c)
	if v == nil || v.Por != "CDP" || v.Nombre != "SW-CISC" || v.IP != "10.0.0.3" || v.Puerto != "GigabitEthernet0/5" || !v.Switch || v.VLAN != 30 || v.Modelo != "WS-C2960-24" {
		t.Errorf("CDP: %+v", v)
	}
	if parseTrama(trama(t, "ffffffffffff 001122334455 0800 4500001c0000")) != nil {
		t.Error("un paquete IP común no es un vecino")
	}
}

func parseTrama(b []byte) *Vecino { return parsearTrama(b) }

// el switch falso (servidor/pruebas/scanner/switch-falso.py, otra implementación de SNMP escrita aparte): VLAN, bocas,
// tabla de MAC, PoE, LLDP, router con sus subredes y ARP, por v2c y por v3 con cada combinación de seguridad
func TestRedFalsa(t *testing.T) {
	py := filepath.Join("..", "..", "..", "servidor", "pruebas", "scanner", "switch-falso.py")
	if runtime.GOOS != "linux" || exec.Command("python3", "-c", "import cryptography").Run() != nil {
		t.Skip("hace falta Linux (127.0.0.2-4) y python3 con cryptography")
	}
	puertoSNMP = 16161
	defer func() { puertoSNMP = 161 }()
	cmd := exec.Command("python3", py, "120", "--puerto", "16161")
	out, _ := cmd.StdoutPipe()
	cmd.Stderr = os.Stderr
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer cmd.Process.Kill()
	if l, _ := bufio.NewReader(out).ReadString('\n'); !strings.Contains(l, "listo") {
		t.Fatal("el switch falso no arrancó")
	}
	ips := []string{"127.0.0.2", "127.0.0.3", "127.0.0.4", "127.0.0.9"}
	for _, cfg := range []SNMPCfg{{Version: "2c", Comunidad: "ondi-prueba"}, {Version: "1", Comunidad: "ondi-prueba"},
		{Version: "3", Usuario: "tecnico", Auth: "SHA", AuthClave: "clave-auth-1", Priv: "AES", PrivClave: "clave-priv-1"},
		{Version: "3", Usuario: "lector", Auth: "MD5", AuthClave: "clave-lector"},
		{Version: "3", Usuario: "viejo", Auth: "SHA", AuthClave: "clave-viejo-1", Priv: "DES", PrivClave: "clave-viejo-2"}} {
		t0 := time.Now()
		top := leerRed(nil, ips, cfg, func(any) {})
		nom := cfg.Version + " " + cfg.Usuario + " " + cfg.Priv
		if top == nil || len(top.Equipos) != 3 {
			t.Fatalf("%s: tenía que leer 3 equipos: %+v", nom, top)
		}
		var core, piso, rt *Dispositivo
		for _, d := range top.Equipos {
			switch d.Nombre {
			case "SW-CORE":
				core = d
			case "SW-PISO2":
				piso = d
			case "RT-BORDE":
				rt = d
			}
		}
		if core == nil || piso == nil || rt == nil || core.Rol != "switch" || rt.Rol != "router" || core.Marca != "TP-Link" || core.Modelo != "T2600G-28MPS" || core.Serie == "" {
			t.Fatalf("%s: equipos %+v %+v %+v", nom, core, piso, rt)
		}
		if len(core.Puertos) != 28 || len(piso.Puertos) != 10 {
			t.Errorf("%s: bocas %d y %d", nom, len(core.Puertos), len(piso.Puertos))
		}
		p := func(d *Dispositivo, n int) Puerto { return d.Puertos[n-1] }
		if b := p(core, 1); b.Vel != 100 || b.Duplex != "half" || p(core, 4).Err != 1520 || p(core, 4).Duplex != "full" || p(core, 2).Err != 0 {
			t.Errorf("1.7 · dúplex y errores (EtherLike-MIB): boca 1 %d Mb/s %q, boca 4 %d errores %q", b.Vel, b.Duplex, p(core, 4).Err, p(core, 4).Duplex)
		}
		if b := p(core, 9); b.PVID != 20 || b.PoE != "da" || b.Alias != "Cam Porton" || b.Estado != "arriba" || b.Vel != 100 || b.Fibra {
			t.Errorf("%s: boca 9 %+v", nom, b)
		}
		if b := p(core, 25); !b.Fibra || len(b.Tag) != 3 || b.Vecino == nil || b.Vecino.Nombre != "RT-BORDE" || !b.Vecino.Switch {
			t.Errorf("%s: boca 25 %+v", nom, b)
		}
		if b := p(core, 1); b.Vecino == nil || b.Vecino.Switch || b.Vecino.Nombre != "ap-recepcion" {
			t.Errorf("%s: el AP de la boca 1 es un equipo, no un switch: %+v", nom, b.Vecino)
		}
		if p(core, 24).Estado != "apagado" || p(core, 20).Estado != "abajo" {
			t.Errorf("%s: estados %s %s", nom, p(core, 24).Estado, p(core, 20).Estado)
		}
		var vs []string
		for _, v := range top.VLANs {
			vs = append(vs, v.Nombre+":"+v.Red)
		}
		sort.Strings(vs)
		if strings.Join(vs, " ") != "Camaras:192.168.20.0/24 Invitados:192.168.30.0/24 Oficinas:192.168.10.0/24 default:" {
			t.Errorf("%s: VLAN %v", nom, vs)
		}
		var rs []string
		for _, r := range top.Redes {
			rs = append(rs, r.Red)
		}
		if strings.Join(rs, " ") != "192.168.10.0/24 192.168.20.0/24 192.168.30.0/24" {
			t.Errorf("%s: redes propuestas %v (sin la pública ni las de la compu)", nom, rs)
		}
		if len(top.ARP) != 14 {
			t.Errorf("%s: ARP %d", nom, len(top.ARP))
		}
		u := top.ubicaciones()
		if x := u["44:19:B6:20:00:09"]; x.Switch != "SW-CORE" || x.N != 9 || x.VLAN != 20 {
			t.Errorf("%s: la cámara de la boca 9: %+v", nom, x)
		}
		if x := u["3C:52:82:10:01:03"]; x.Switch != "SW-PISO2" || x.N != 3 || x.VLAN != 10 {
			t.Errorf("%s: PC-VENTAS en SW-PISO2 (no en la troncal de SW-CORE): %+v", nom, x)
		}
		if _, ok := u["4C:5E:0C:00:00:01"]; ok {
			t.Errorf("%s: el router solo se ve por troncales: no tiene boca", nom)
		}
		eqs := []Equipo{{IP: "192.168.20.11"}, {IP: "192.168.30.22"}, {IP: "127.0.0.2"}}
		top.cruzar(punteros(eqs))
		if e := eqs[0]; e.MAC != "44:19:B6:20:00:09" || e.VLAN != 20 || e.Switch != "SW-CORE" || e.Puerto != "1/0/9" || e.PoE != "da" {
			t.Errorf("%s: cruce de la cámara %+v", nom, e)
		}
		if e := eqs[1]; e.VLAN != 30 || e.Puerto != "1/0/17" {
			t.Errorf("%s: cruce del celular de invitados %+v", nom, e)
		}
		if e := eqs[2]; e.Tipo != "switch" || e.Modelo != "T2600G-28MPS" {
			t.Errorf("%s: el switch del escaneo queda como switch %+v", nom, e)
		}
		t.Logf("%s: %v", nom, time.Since(t0).Round(time.Millisecond))
	}
	// lo que sale mal tiene que decirse claro
	for _, c := range []struct {
		cfg SNMPCfg
		err string
	}{{SNMPCfg{Version: "2c", Comunidad: "public"}, "no contesta"},
		{SNMPCfg{Version: "3", Usuario: "nadie", Auth: "SHA", AuthClave: "12345678"}, "no conoce ese usuario"},
		{SNMPCfg{Version: "3", Usuario: "tecnico", Auth: "SHA", AuthClave: "otra-clave", Priv: "AES", PrivClave: "clave-priv-1"}, "clave de autenticación"},
		{SNMPCfg{Version: "3", Usuario: "tecnico", Auth: "SHA", AuthClave: "clave-auth-1", Priv: "AES", PrivClave: "otra-clave"}, "clave de cifrado"},
		{SNMPCfg{Version: "3", Usuario: "tecnico", Auth: "SHA", AuthClave: "clave-auth-1"}, "nivel de seguridad"}} {
		_, err := leerDispositivo("127.0.0.2", c.cfg, false)
		if err == nil || !strings.Contains(err.Error(), c.err) {
			t.Errorf("%+v: %v (tenía que decir «%s»)", c.cfg.Usuario+c.cfg.Comunidad, err, c.err)
		}
		if err != nil && (strings.Contains(err.Error(), "otra-clave") || strings.Contains(err.Error(), "clave-auth-1")) {
			t.Error("el error muestra la clave")
		}
	}
	cmd.Process.Signal(os.Interrupt)
}

// el cofre: guarda cifrado, devuelve lo mismo, la pantalla solo sabe que hay una y nada queda en claro en el disco
func TestCofre(t *testing.T) {
	d := t.TempDir()
	t.Setenv("HOME", d)
	t.Setenv("XDG_CONFIG_HOME", d)
	t.Setenv("AppData", d)
	c := SNMPCfg{Version: "3", Usuario: "tecnico", Auth: "SHA256", AuthClave: "una-clave-larga", Priv: "AES", PrivClave: "otra-clave-larga"}
	if err := guardarClave("Depósito", c); err != nil {
		t.Fatal(err)
	}
	if x, err := leerClave("Depósito"); err != nil || x != c {
		t.Fatalf("%v %+v", err, x)
	}
	if i := infoClave("Depósito"); i["hay"] != true || i["usuario"] != "tecnico" || len(i) != 5 {
		t.Errorf("info %v", i)
	}
	b, _ := os.ReadFile(archivoCofre())
	if strings.Contains(string(b), "una-clave-larga") || strings.Contains(string(b), "tecnico") {
		t.Error("la clave quedó en claro")
	}
	if _, err := leerClave("Otro lugar"); err == nil {
		t.Error("otro lugar no tiene clave")
	}
	olvidarClave("Depósito")
	if infoClave("Depósito")["hay"] != false {
		t.Error("no se olvidó")
	}
}

// escuchar: en Linux y la Mac, sin permiso tiene que explicar qué hacer; con permiso, no falla
func TestEscucharPermiso(t *testing.T) {
	placa := placaPrincipal()
	if placa == "" {
		t.Skip("sin placa de red")
	}
	err := capturar(placa, time.Now().Add(1500*time.Millisecond), nil, func([]byte) bool { return false })
	var ne errNoSePuede
	switch {
	case err == nil:
		t.Logf("%s: se puede escuchar en %s", runtime.GOOS, placa)
	case errors.As(err, &ne):
		t.Logf("%s: %s", runtime.GOOS, ne.motivo)
	default:
		t.Errorf("%s: error sin explicar: %v", runtime.GOOS, err)
	}
}

// contra net-snmp de verdad (en el runner de Linux de GitHub, con snmpd instalado ahí): v2c y v3 SHA/AES y SHA-256/AES
func TestSnmpdReal(t *testing.T) {
	if os.Getenv("ONDI_SNMPD") == "" {
		t.Skip("ONDI_SNMPD=1 con snmpd en 127.0.0.1 (lo arma el workflow)")
	}
	for _, cfg := range []SNMPCfg{{Version: "2c", Comunidad: "ondi-ci"}, {Version: "1", Comunidad: "ondi-ci"},
		{Version: "3", Usuario: "ondi", Auth: "SHA", AuthClave: "clave-auth-1", Priv: "AES", PrivClave: "clave-priv-1"},
		{Version: "3", Usuario: "ondi256", Auth: "SHA256", AuthClave: "clave-auth-256", Priv: "AES", PrivClave: "clave-priv-256"},
		{Version: "3", Usuario: "ondimd5", Auth: "MD5", AuthClave: "clave-auth-md5", Priv: "DES", PrivClave: "clave-priv-des"}} {
		nom := cfg.Version + " " + cfg.Usuario + " " + cfg.Auth + " " + cfg.Priv
		d, err := leerDispositivo("127.0.0.1", cfg, false)
		if err != nil {
			t.Errorf("%s: %v", nom, err)
			continue
		}
		if !strings.Contains(d.Descr, "Linux") || d.Marca == "" {
			t.Errorf("%s: %+v", nom, d)
		}
		a, _ := nuevoAgente("127.0.0.1", cfg)
		n := 0
		a.recorrer("1.3.6.1.2.1.2.2.1.2", 1000, func(vb) { n++ })
		var arp, redes int
		dd := &Dispositivo{Rol: "router"}
		leerTodo(a, dd)
		arp, redes = dd.ARP, len(dd.Redes)
		a.cerrar()
		t.Logf("%s: %s · %d interfaces · %d redes · %d en la ARP", nom, d.Nombre, n, redes, arp)
		if n < 2 {
			t.Errorf("%s: interfaces %d", nom, n)
		}
	}
	_, err := leerDispositivo("127.0.0.1", SNMPCfg{Version: "3", Usuario: "ondi", Auth: "SHA", AuthClave: "otra-clave-x", Priv: "AES", PrivClave: "clave-priv-1"}, false)
	if err == nil || !strings.Contains(err.Error(), "autenticación") {
		t.Errorf("clave mal: %v", err)
	}
}
