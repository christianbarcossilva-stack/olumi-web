package main

import (
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"strings"
	"testing"
	"time"
	"unicode/utf16"
)

func TestCanalBandaFrecuencia(t *testing.T) {
	for _, c := range []struct {
		mhz, canal int
		banda      string
	}{
		{2412, 1, "2.4"}, {2437, 6, "2.4"}, {2462, 11, "2.4"}, {2472, 13, "2.4"}, {2484, 14, "2.4"},
		{5180, 36, "5"}, {5320, 64, "5"}, {5500, 100, "5"}, {5720, 144, "5"}, {5745, 149, "5"}, {5825, 165, "5"}, {5885, 177, "5"},
		{5935, 2, "6"}, {5955, 1, "6"}, {6035, 17, "6"}, {6115, 33, "6"}, {7115, 233, "6"},
	} {
		if g := canalDe(c.mhz); g != c.canal {
			t.Errorf("canalDe(%d) = %d, tendría que ser %d", c.mhz, g, c.canal)
		}
		if b := bandaDe(c.mhz, 0); b != c.banda {
			t.Errorf("bandaDe(%d) = %q, tendría que ser %q", c.mhz, b, c.banda)
		}
		if f := frecDe(c.canal, c.banda); f != c.mhz {
			t.Errorf("frecDe(%d, %q) = %d, tendría que ser %d", c.canal, c.banda, f, c.mhz)
		}
	}
	if bandaDe(0, 6) != "2.4" || bandaDe(0, 36) != "5" || bandaDe(0, 0) != "" {
		t.Error("bandaDe sin frecuencia tendría que usar el canal")
	}
}

// arma elementos de información como los manda un access point
func ie(id byte, d ...byte) []byte { return append([]byte{id, byte(len(d))}, d...) }
func ieExtension(ext byte, d ...byte) []byte {
	return append([]byte{255, byte(len(d) + 1), ext}, d...)
}

func TestElementosDelBeacon(t *testing.T) {
	// 5 GHz, 802.11ac a 80 MHz (canal 36, centro 42), 12 clientes y el canal ocupado 128/255 (50 %)
	var b []byte
	b = append(b, ie(0, 'O', 'f', 'i')...)
	b = append(b, ie(11, 12, 0, 128, 0, 0)...)
	b = append(b, ie(45, make([]byte, 26)...)...)
	b = append(b, ie(61, 36, 0x05, 0, 0, 0, 0)...)
	b = append(b, ie(191, make([]byte, 12)...)...)
	b = append(b, ie(192, 1, 42, 0, 0, 0)...)
	r := RedWifi{Banda: "5"}
	leerIEs(b, &r)
	if r.Ancho != 80 || r.Gen != 5 || r.Clientes == nil || *r.Clientes != 12 || r.Uso == nil || *r.Uso != 50 {
		t.Fatalf("80 MHz ac: %+v uso=%v clientes=%v", r, r.Uso, r.Clientes)
	}
	// 160 MHz (centros 50 y 58 → separados 8 canales)
	r = RedWifi{Banda: "5"}
	leerIEs(append(ie(61, 36, 0x05, 0, 0, 0, 0), ie(192, 1, 42, 50, 0, 0)...), &r)
	if r.Ancho != 160 {
		t.Fatalf("160 MHz: %+v", r)
	}
	// 2,4 GHz a 40 MHz: el de 802.11ac no cuenta en 2,4 GHz
	r = RedWifi{Banda: "2.4"}
	leerIEs(append(ie(61, 6, 0x07, 0, 0, 0, 0), ie(192, 1, 42, 0, 0, 0)...), &r)
	if r.Ancho != 40 || r.Gen != 5 {
		t.Fatalf("2,4 GHz 40 MHz: %+v", r)
	}
	// 6 GHz: HE Operation con la información de 6 GHz (bit 17) a 160 MHz
	r = RedWifi{Banda: "6"}
	leerIEs(ieExtension(36, 0x00, 0x00, 0x02, 0x3f, 0xfc, 0xff, 37, 0x03, 47, 15, 6), &r)
	if r.Ancho != 160 || r.Gen != 6 {
		t.Fatalf("6 GHz 160 MHz: %+v", r)
	}
	// 6 GHz con VHT y co-hosted presentes antes de la parte de 6 GHz (bits 14, 15 y 17)
	r = RedWifi{Banda: "6"}
	leerIEs(ieExtension(36, 0x00, 0xC0, 0x02, 0x3f, 0xfc, 0xff, 1, 42, 0, 7, 21, 0x02, 23, 0, 6), &r)
	if r.Ancho != 80 {
		t.Fatalf("6 GHz 80 MHz con campos opcionales: %+v", r)
	}
	// Wi-Fi 7 a 320 MHz
	r = RedWifi{Banda: "6"}
	leerIEs(append(ieExtension(108, 0, 0), ieExtension(106, 0x01, 0, 0, 0, 0, 0x04, 31, 63)...), &r)
	if r.Ancho != 320 || r.Gen != 7 {
		t.Fatalf("Wi-Fi 7: %+v", r)
	}
	// elementos cortados: no se cuelga ni inventa
	r = RedWifi{Banda: "5"}
	leerIEs([]byte{61, 40, 1, 2}, &r)
	if r.Ancho != 0 || r.Gen != 0 || r.Uso != nil {
		t.Fatalf("cortado: %+v", r)
	}
}

func filetime(t time.Time) uint64 { return uint64(t.UnixNano()/100) + 116444736000000000 }

func entradaBSS(ssid string, mac []byte, rssi int32, khz uint32, oida time.Time, ies []byte) []byte {
	e := make([]byte, tamBSS)
	binary.LittleEndian.PutUint32(e[0:], uint32(len(ssid)))
	copy(e[4:], ssid)
	copy(e[40:], mac)
	binary.LittleEndian.PutUint32(e[56:], uint32(rssi))
	if !oida.IsZero() {
		binary.LittleEndian.PutUint64(e[80:], filetime(oida))
	}
	binary.LittleEndian.PutUint32(e[92:], khz)
	return e
}

func TestListaBSSDeWindows(t *testing.T) {
	ahora := time.Now()
	ies := append(ie(11, 3, 0, 51, 0, 0), ie(192, 1, 42, 0, 0, 0)...)
	e1 := entradaBSS("Oficina", []byte{0x74, 0x83, 0xc2, 0xaa, 0xbb, 0xcc}, -58, 5180000, ahora.Add(-1500*time.Millisecond), nil)
	e2 := entradaBSS("", []byte{0x7a, 0x83, 0xc2, 0xaa, 0xbb, 0xcd}, -71, 2437000, time.Time{}, nil)
	// los elementos de la primera van al final de la lista, con el desplazamiento desde el comienzo de su entrada
	total := 8 + 2*tamBSS + len(ies)
	binary.LittleEndian.PutUint32(e1[352:], uint32(2*tamBSS))
	binary.LittleEndian.PutUint32(e1[356:], uint32(len(ies)))
	b := make([]byte, 8, total)
	binary.LittleEndian.PutUint32(b[0:], uint32(total))
	binary.LittleEndian.PutUint32(b[4:], 2)
	b = append(append(append(b, e1...), e2...), ies...)
	L := leerListaBSS(b, ahora)
	if len(L) != 2 {
		t.Fatalf("tendrían que ser 2 redes: %+v", L)
	}
	a := L[0]
	if a.SSID != "Oficina" || a.BSSID != "74:83:C2:AA:BB:CC" || a.RSSI != -58 || a.Canal != 36 || a.Banda != "5" || a.Frec != 5180 {
		t.Fatalf("primera red: %+v", a)
	}
	if a.Edad == nil || *a.Edad < 1400 || *a.Edad > 1600 {
		t.Fatalf("la edad tendría que ser de 1,5 s: %v", a.Edad)
	}
	if a.Ancho != 80 || a.Gen != 5 || a.Clientes == nil || *a.Clientes != 3 || *a.Uso != 20 {
		t.Fatalf("elementos de la primera red: %+v", a)
	}
	o := L[1]
	if o.SSID != "" || o.Canal != 6 || o.Banda != "2.4" || o.Edad != nil {
		t.Fatalf("red oculta sin hora: %+v", o)
	}
	// una lista cortada no se lee de más
	if L := leerListaBSS(b[:8+tamBSS+10], ahora); len(L) != 1 {
		t.Fatalf("lista cortada: %d", len(L))
	}
}

func TestEdadFiletime(t *testing.T) {
	ahora := time.Now()
	if d, ok := edadFiletime(filetime(ahora.Add(-250*time.Millisecond)), ahora); !ok || d < 240 || d > 260 {
		t.Fatalf("250 ms: %d %v", d, ok)
	}
	for _, mal := range []uint64{0, 12345, filetime(ahora.Add(-time.Hour)), filetime(ahora.Add(time.Minute))} {
		if _, ok := edadFiletime(mal, ahora); ok {
			t.Errorf("%d no es una hora creíble", mal)
		}
	}
}

func TestInterfacesYConexion(t *testing.T) {
	b := make([]byte, 8+2*tamInterfaz)
	binary.LittleEndian.PutUint32(b[0:], 2)
	pon := func(i int, desc string, estado uint32) {
		o := 8 + i*tamInterfaz
		b[o] = byte(i + 1)
		for k, c := range utf16.Encode([]rune(desc)) {
			binary.LittleEndian.PutUint16(b[o+16+2*k:], c)
		}
		binary.LittleEndian.PutUint32(b[o+528:], estado)
	}
	pon(0, "Realtek RTL8821CE", 0)
	pon(1, "Intel(R) Wi-Fi 6E AX211 160MHz", 1)
	L := leerInterfaces(b)
	f, ok := elegirInterfaz(L)
	if len(L) != 2 || !ok || f.desc != "Intel(R) Wi-Fi 6E AX211 160MHz" || f.guid[0] != 2 {
		t.Fatalf("interfaces: %+v", L)
	}
	c := make([]byte, 604)
	binary.LittleEndian.PutUint32(c[0:], 1)
	binary.LittleEndian.PutUint32(c[520:], 7)
	copy(c[524:], "Oficina")
	copy(c[560:], []byte{0x74, 0x83, 0xc2, 1, 2, 3})
	binary.LittleEndian.PutUint32(c[568:], 10)
	binary.LittleEndian.PutUint32(c[580:], 573500)
	a, ok := leerConexion(c)
	if !ok || a.SSID != "Oficina" || a.BSSID != "74:83:C2:01:02:03" || a.Gen != 6 || a.Tasa != 573 {
		t.Fatalf("conexión: %+v", a)
	}
	binary.LittleEndian.PutUint32(c[0:], 0)
	if _, ok := leerConexion(c); ok {
		t.Fatal("desconectada no tendría que dar red")
	}
}

func TestSystemProfiler(t *testing.T) {
	sp := `{"SPAirPortDataType":[{"spairport_airport_interfaces":[{"_name":"en0",
	  "spairport_current_network_information":{"_name":"<redacted>","spairport_network_channel":"36 (5GHz, 80MHz)","spairport_network_phymode":"802.11ax","spairport_signal_noise":"-54 dBm / -93 dBm"},
	  "spairport_airport_other_local_wireless_networks":[{"_name":"<redacted>","spairport_network_channel":"6 (2GHz, 20MHz)","spairport_signal_noise":"-71 dBm / -95 dBm"},
	    {"_name":"Vecino","spairport_network_channel":"37 (6GHz, 160MHz)","spairport_signal_noise":"-80 dBm / -96 dBm"}]}]}]}`
	l := leerPerfil([]byte(sp))
	if l == nil || l.Actual == nil || len(l.Redes) != 3 || l.Permiso != "ubicacion" || l.Adaptador != "en0" {
		t.Fatalf("system_profiler: %+v", l)
	}
	if a := l.Actual; a.SSID != "" || a.RSSI != -54 || a.Ruido != -93 || a.Canal != 36 || a.Banda != "5" || a.Ancho != 80 || a.Gen != 6 {
		t.Fatalf("red conectada: %+v", a)
	}
	if r := l.Redes[2]; r.SSID != "Vecino" || r.Banda != "6" || r.Ancho != 160 {
		t.Fatalf("red de 6 GHz: %+v", r)
	}
	if leerPerfil([]byte("no es json")) != nil {
		t.Fatal("salida rota tendría que dar nil")
	}
}

func TestNmcliYProc(t *testing.T) {
	out := "*:Oficina:74\\:83\\:C2\\:AA\\:BB\\:CC:84:36:5180 MHz\n" +
		"::7A\\:83\\:C2\\:AA\\:BB\\:CD:40:6:2437 MHz\n" +
		" :Mi\\:Casa:00\\:11\\:22\\:33\\:44\\:55:100:149:5745 MHz\n"
	L, a := leerNmcli(out)
	if len(L) != 3 || a == nil || a.SSID != "Oficina" || a.BSSID != "74:83:C2:AA:BB:CC" || a.RSSI != -58 || a.Canal != 36 || !a.Aprox {
		t.Fatalf("nmcli: %+v %+v", L, a)
	}
	if L[1].SSID != "" || L[1].BSSID != "7A:83:C2:AA:BB:CD" || L[1].Banda != "2.4" || L[2].SSID != "Mi:Casa" || L[2].RSSI != -50 {
		t.Fatalf("nmcli, red oculta y nombre con «:»: %+v", L)
	}
	proc := "Inter-| sta-|   Quality        |   Discarded packets               | Missed | WE\n face | tus | link level noise |  nwid  crypt   frag  retry   misc | beacon | 22\nwlp2s0: 0000   54.  -56.  -256        0      0      0      0     25        0\n"
	if i, r, n, ok := leerProcWireless(proc); !ok || i != "wlp2s0" || r != -56 || n != 0 {
		t.Fatalf("/proc/net/wireless: %q %d %d %v", i, r, n, ok)
	}
}

// lo que manda la app de Mac (CoreWLAN): elementos en base64, MAC en minúscula; salen sin los elementos
func TestCompletarLecturaDeLaMac(t *testing.T) {
	ies := base64.StdEncoding.EncodeToString(append(ie(11, 5, 0, 255, 0, 0), ieExtension(35, 0, 0)...))
	js := `{"fuente":"Mac","exacto":true,"adaptador":"en0","actual":{"ssid":"Oficina","bssid":"74:83:c2:aa:bb:cc","rssi":-52,"canal":36,"banda":"5","tasa":864,"edad":0},
	  "redes":[{"ssid":"Vecino","bssid":"00:11:22:33:44:55","rssi":-80,"canal":6,"banda":"2.4","edad":900},
	           {"ssid":"Oficina","bssid":"74:83:c2:aa:bb:cc","rssi":-53,"canal":36,"banda":"5","ancho":80,"edad":900,"ies":"` + ies + `"}]}`
	var l Lectura
	if err := json.Unmarshal([]byte(js), &l); err != nil {
		t.Fatal(err)
	}
	completar(&l, time.Now())
	if len(l.Redes) != 2 || l.Redes[0].BSSID != "74:83:C2:AA:BB:CC" || l.Redes[0].Gen != 6 || *l.Redes[0].Uso != 100 || l.Redes[0].IEs != nil {
		t.Fatalf("redes: %+v", l.Redes)
	}
	if a := l.Actual; a.BSSID != "74:83:C2:AA:BB:CC" || a.Ancho != 80 || a.Gen != 6 || a.Frec != 5180 || a.Tasa != 864 {
		t.Fatalf("la conectada tendría que tomar ancho, generación y frecuencia del escaneo: %+v", a)
	}
	s, _ := json.Marshal(l)
	if strings.Contains(string(s), `"ies"`) || !strings.Contains(string(s), `"edad":900`) || l.T == 0 {
		t.Fatalf("JSON de salida: %s", s)
	}
	// sin la red conectada en el escaneo: se agrega
	l2 := Lectura{Actual: &RedWifi{SSID: "Oficina", BSSID: "aa:bb:cc:dd:ee:ff", RSSI: -60, Canal: 1}, Redes: []RedWifi{{BSSID: "11:22:33:44:55:66", RSSI: -70, Canal: 11}}}
	completar(&l2, time.Now())
	if len(l2.Redes) != 2 || l2.Redes[0].BSSID != "AA:BB:CC:DD:EE:FF" || l2.Redes[0].Tasa != 0 {
		t.Fatalf("la conectada tendría que quedar en la lista: %+v", l2.Redes)
	}
	// redes sin nombre ni MAC: el sistema las esconde
	l3 := Lectura{Redes: []RedWifi{{RSSI: -60, Canal: 36}, {RSSI: -75, Canal: 1}}}
	completar(&l3, time.Now())
	if l3.Permiso != "oculto" {
		t.Fatalf("tendría que avisar que las esconde: %+v", l3)
	}
	// una red en % hace que la lectura no sea exacta
	l4 := Lectura{Exacto: true, Redes: []RedWifi{{BSSID: "11:22:33:44:55:66", RSSI: -70, Canal: 11, Aprox: true}}}
	completar(&l4, time.Now())
	if l4.Exacto {
		t.Fatal("con redes en % no es exacta")
	}
}
