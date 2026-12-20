package main

import (
	"encoding/hex"
	"strings"
	"testing"
)

// Las respuestas de un iPhone bloqueado a una pregunta directa (IP:5353 desde otro puerto, «legacy unicast»): armadas por
// servidor/pruebas/scanner/iphone-falso.py con el formato de iOS (compresión de nombres, cache-flush, TTL 10, la instancia
// de _apple-mobdev2 «MAC@IPv6», AAAA y NSEC que se ignoran). Datos inventados; no son capturas de un iPhone real.
const (
	iphoneDirecto  = "12348400000600070000000a0232300131033136380331393207696e2d61646472046172706100000c0001095f7365727669636573075f646e732d7364045f756470056c6f63616c00000c00010f5f636f6d70616e696f6e2d6c696e6b045f746370c042000c00010e5f6170706c652d6d6f6264657632c05d000c0001075f72646c696e6bc05d000c0001085f616972706c6179c05d000c0001c00c000c80010000000a00100d6950686f6e652d64652d416e61c042c02b000c00010000000a0002c04dc02b000c00010000000a0002c07dc02b000c00010000000a0002c068c04d000c00010000000a00100d6950686f6e6520646520416e61c04dc068000c00010000000a002b2836613a31663a30323a30303a30303a323040666538303a3a363831663a3266663a666530303a3230c068c07d000c00010000000a00100d6950686f6e6520646520416e61c07dc0ec002180010000000a000800000000c000c0a6c0ec001080010000000a003016727042413d30303a30303a30303a30303a30303a30310c7270466c3d307832303030300b727056723d3634302e3330c108002180010000000a000800000000c000c0a6c108001080010000000a000100c13f002180010000000a000800000000c000c0a6c13f001080010000000a0001000d6950686f6e6520646520416e610c5f6465766963652d696e666fc05d001080010000000a001c106d6f64656c3d6950686f6e6531382c320a6f7378766572733d3235c0a6000180010000000a0004c0a80114c0a6001c80010000000a0010fe80000000000000681f02fffe000020c0a6002f80010000000a0008c0a6000440000008"
	iphoneDevInfo  = "4321840000010001000000030d6970686f6e6520646520616e610c5f6465766963652d696e666f045f746370056c6f63616c0000100001c00c001080010000000a001c106d6f64656c3d6950686f6e6531382c320a6f7378766572733d32350d6950686f6e652d64652d416e61c02c000180010000000a0004c0a80114c05f001c80010000000a0010fe80000000000000681f02fffe000020c05f002f80010000000a0008c05f000440000008"
	soloIPhoneInv  = "000084000000000100000000" + "0232300131033136380331393207696e2d61646472046172706100" + "000c8001000000780010" + "0d6950686f6e652d64652d416e61" + "056c6f63616c00"
	chromecastMult = "000084000000000100000002" +
		"0b5f676f6f676c6563617374045f746370056c6f63616c00" + "000c00010000007800" + "09" + "064c6976696e67c00c" + // PTR → «Living._googlecast._tcp.local»
		"c02e" + "00108001000011940024" + "0d6d643d4368726f6d6563617374" + "09666e3d4c6976696e67" + "0b69643d6162636431323334" + // TXT md, fn, id
		"c02e" + "0021800100000078000e" + "000000001f49" + "054c69766e67c01d" // SRV 8009 → «Livng.local» (sin registro A: queda la IP que mandó)
)

func paquete(t *testing.T, h string) []byte {
	b, err := hex.DecodeString(h)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func TestBonjourIPhone(t *testing.T) {
	c := nuevaColecta()
	pedir := c.paquete(paquete(t, iphoneDirecto), "192.168.1.20")
	if len(pedir) != 1 || strings.Join(pedir[0], ".") != "iPhone de Ana._device-info._tcp.local" {
		t.Errorf("pide el _device-info una vez por instancia: %q", pedir)
	}
	b := c.equipos()["192.168.1.20"]
	if b == nil || b.Nombre != "iPhone de Ana" || b.Host != "iPhone-de-Ana" || b.Modelo != "iPhone18,2" {
		t.Fatalf("iPhone: %+v", b)
	}
	if s := strings.Join(b.Servicios, " "); s != "_apple-mobdev2._tcp _companion-link._tcp _rdlink._tcp" {
		t.Errorf("servicios: %s", s)
	}
	// la respuesta al _device-info (el nombre en minúsculas, como lo preguntó): el modelo y nada más
	c = nuevaColecta()
	c.paquete(paquete(t, iphoneDevInfo), "192.168.1.20")
	if b = c.equipos()["192.168.1.20"]; b == nil || b.Modelo != "iPhone18,2" {
		t.Errorf("_device-info: %+v", b)
	}
	// solo el PTR inverso (lo único que contesta a veces un iPhone dormido)
	c = nuevaColecta()
	c.paquete(paquete(t, soloIPhoneInv), "192.168.1.20")
	if b = c.equipos()["192.168.1.20"]; b == nil || b.Host != "iPhone-de-Ana" || b.Nombre != "" {
		t.Errorf("PTR inverso: %+v", b)
	}
	// lo que contesta otro por él (el «Bonjour Sleep Proxy» de un Apple TV): va a la IP del registro A, no a la del que mandó
	c = nuevaColecta()
	c.paquete(paquete(t, iphoneDirecto), "192.168.1.2")
	if b = c.equipos()["192.168.1.20"]; b == nil || b.Nombre != "iPhone de Ana" || b.Modelo != "iPhone18,2" {
		t.Errorf("por el proxy: %+v %+v", c.equipos()["192.168.1.20"], c.equipos()["192.168.1.2"])
	}
}

func TestBonjourChromecast(t *testing.T) {
	c := nuevaColecta()
	c.paquete(paquete(t, chromecastMult), "192.168.1.30")
	b := c.equipos()["192.168.1.30"]
	if b == nil || b.Nombre != "Living" || b.Modelo != "Chromecast" || strings.Join(b.Servicios, " ") != "_googlecast._tcp" {
		t.Errorf("Chromecast: %+v", b)
	}
}

// un paquete roto o con trampas no tiene que colgar ni romper el programa
func TestBonjourRoto(t *testing.T) {
	p := paquete(t, iphoneDirecto)
	for n := 0; n < len(p); n++ {
		c := nuevaColecta()
		c.paquete(p[:n], "192.168.1.20")
		c.equipos()
	}
	vuelta := []byte{0, 0, 0x84, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0xC0, 12, 0, 12, 0, 1, 0, 0, 0, 10, 0, 2, 0xC0, 24}
	if _, err := leerMDNS(vuelta); err == nil {
		t.Error("un nombre que se apunta a sí mismo tiene que dar error")
	}
	if _, err := leerMDNS(paquete(t, "0000000000010000000000000000010001")); err == nil {
		t.Error("una pregunta (QR = 0) no es una respuesta")
	}
}

func TestPreguntaMDNS(t *testing.T) {
	q := armarMDNS(7, preguntasMDNS("10.77.0.20"))
	n, o, err := leerNombreDNS(q, 12)
	if err != nil || strings.Join(n, ".") != "20.0.77.10.in-addr.arpa" || q[o+1] != dnsPTR {
		t.Errorf("la primera pregunta es el PTR inverso: %q %v", n, err)
	}
	if len(q) > 1400 {
		t.Errorf("la pregunta entra en un paquete: %d bytes", len(q))
	}
}

func TestModelos(t *testing.T) {
	for id, n := range map[string]string{"iPhone18,2": "iPhone 17 Pro Max", "iPhone18,4": "iPhone Air", "iPhone17,5": "iPhone 16e", "iPhone19,4": "iPhone Duo",
		"iPad16,8": `iPad Air 11" (M4)`, "iPad15,7": "iPad (A16)", "iPhone99,9": "iPhone99,9"} {
		if g := modeloComercial(id); g != n {
			t.Errorf("%s = %q, quería %q", id, g, n)
		}
	}
	if len(modelosApple) < 100 {
		t.Errorf("la tabla de modelos tiene %d", len(modelosApple))
	}
}

func TestCelulares(t *testing.T) {
	ipn := Bonjour{Nombre: "iPhone de Ana", Host: "iPhone-de-Ana", Modelo: "iPhone18,2", Servicios: []string{"_companion-link._tcp", "_rdlink._tcp"}}
	casos := []struct {
		nom  string
		e    Equipo
		b    *Bonjour
		tipo string
		prob bool
	}{
		{"iPhone bloqueado: solo ARP y Bonjour", Equipo{IP: "10.0.0.20", MAC: "6A:1F:02:00:00:20", Fab: fabricante("6A:1F:02:00:00:20"), SoloRed: true}, &ipn, "movil", false},
		{"iPad por el modelo", Equipo{IP: "10.0.0.21", MAC: "6A:1F:02:00:00:21"}, &Bonjour{Modelo: "iPad16,3"}, "movil", false},
		{"iOS por _apple-mobdev2 sin modelo", Equipo{IP: "10.0.0.22", MAC: "A4:83:E7:00:00:22", Fab: "Apple, Inc.", SoloRed: true}, &Bonjour{Servicios: []string{"_apple-mobdev2._tcp"}}, "movil", false},
		{"Mac por el modelo (con MAC de Apple y puertos)", Equipo{IP: "10.0.0.23", MAC: "A4:83:E7:00:00:23", Fab: "Apple, Inc.", Puertos: []int{22, 445}}, &Bonjour{Modelo: "MacBookAir10,1"}, "pc", false},
		{"Android por el nombre del DHCP", Equipo{IP: "10.0.0.24", Nombre: "android-3f2a9c1d", MAC: "DA:00:00:00:00:24", SoloRed: true}, nil, "movil", false},
		{"Galaxy por el nombre", Equipo{IP: "10.0.0.25", Nombre: "Galaxy-S24", MAC: "DA:00:00:00:00:25"}, nil, "movil", false},
		{"MAC privada sin puertos: probable", Equipo{IP: "10.0.0.26", MAC: "6A:00:00:00:00:26", Fab: fabricante("6A:00:00:00:00:26"), SoloRed: true}, nil, "movil", true},
		{"MAC de Apple sin puertos ni ping: probable (iPhone sin dirección privada)", Equipo{IP: "10.0.0.27", MAC: "A4:83:E7:00:00:27", Fab: "Apple, Inc.", SoloRed: true}, nil, "movil", true},
		{"MAC privada con carpetas compartidas: compu", Equipo{IP: "10.0.0.28", MAC: "6A:00:00:00:00:28", Fab: fabricante("6A:00:00:00:00:28"), Puertos: []int{445}}, nil, "pc", false},
		{"cámara: no se toca", Equipo{IP: "10.0.0.29", MAC: "44:19:B6:00:00:29", Fab: "Hikvision", Puertos: []int{80, 554}}, nil, "camara", false},
		{"Chromecast: no es un celular", Equipo{IP: "10.0.0.30", MAC: "6A:00:00:00:00:30", Puertos: []int{8008, 8009}, Web: "Chromecast"}, &Bonjour{Nombre: "Living", Modelo: "Chromecast", Servicios: []string{"_googlecast._tcp"}}, "iot", false},
		{"impresora por Bonjour", Equipo{IP: "10.0.0.31", MAC: "6A:00:00:00:00:31"}, &Bonjour{Servicios: []string{"_ipp._tcp", "_printer._tcp"}}, "impresora", false},
	}
	for _, c := range casos {
		e := c.e
		aplicarBonjour(&e, c.b)
		tipoFinal(&e)
		if e.Tipo != c.tipo || e.Prob != c.prob {
			t.Errorf("%s: tipo %q prob %v (quería %q %v)", c.nom, e.Tipo, e.Prob, c.tipo, c.prob)
		}
	}
	e := Equipo{IP: "10.0.0.20", MAC: "6A:1F:02:00:00:20", Fab: fabricante("6A:1F:02:00:00:20"), SoloRed: true, Nombre: "iphone-de-ana.lan"}
	aplicarBonjour(&e, &ipn)
	if e.Nombre != "iPhone de Ana" || e.Modelo != "iPhone 17 Pro Max" || e.ModeloID != "iPhone18,2" || e.Fab != "Apple" || len(e.Bonjour) != 2 {
		t.Errorf("iPhone: %+v", e)
	}
}

// la MAC privada que cambia (iOS rotativa, Android aleatoria) no es una IP repetida ni un equipo nuevo
func TestMACRotada(t *testing.T) {
	d := nuevoDatos()
	d.prevMAC["10.10.0.40"] = "6A:00:00:00:00:01"
	d.arpRt["10.10.0.40"] = "6E:00:00:00:00:09"
	e := Equipo{IP: "10.10.0.40", MAC: "6A:00:00:00:00:02", Tipo: "movil", SoloRed: true}
	revisarEquipo(&e, d)
	if len(e.Avisos) != 0 || e.Sem != "v" {
		t.Errorf("celular con MAC rotada: %+v", e.Avisos)
	}
	d.prevMAC["10.10.0.41"] = "44:19:B6:00:00:41"
	e = Equipo{IP: "10.10.0.41", MAC: "6A:00:00:00:00:41", Tipo: "movil"}
	revisarEquipo(&e, d)
	if len(e.Avisos) != 1 || e.Avisos[0].ID != "macdistinta" {
		t.Errorf("una cámara con MAC de fábrica reemplazada por un celular sí se avisa: %+v", e.Avisos)
	}
	antes := []Equipo{{IP: "10.10.0.50", MAC: "6A:00:00:00:00:50", Nombre: "iPhone de Ana", Tipo: "movil"}, {IP: "10.10.0.51", MAC: "44:19:B6:00:00:51"}}
	if q := mismoCelular(&Equipo{IP: "10.10.0.77", MAC: "6E:00:00:00:00:77", Nombre: "iPhone de Ana"}, antes); q == nil || q.IP != "10.10.0.50" {
		t.Errorf("el mismo celular por el nombre: %+v", q)
	}
	if q := mismoCelular(&Equipo{IP: "10.10.0.50", MAC: "6E:00:00:00:00:78"}, antes); q == nil {
		t.Error("el mismo celular por la IP")
	}
	if q := mismoCelular(&Equipo{IP: "10.10.0.51", MAC: "6E:00:00:00:00:79"}, antes); q != nil {
		t.Error("una MAC universal no se confunde")
	}
}
