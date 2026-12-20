package main

import (
	"encoding/binary"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestFechaFirmware(t *testing.T) {
	for v, f := range map[string]int{"V5.5.800build 210628": 20210628, "V5.4.0 build 160530": 20160530, "2.800.0000000.25.R, Build Date: 2021-06-02": 20210602,
		"V2.622.0000000.31.R build:20200115": 20200115, "2.800.0000000.25.R": 0, "": 0, "V5.7.3build 221399": 0} {
		if x := fechaFirmware(v); x != f {
			t.Errorf("%q: %d, quería %d", v, x, f)
		}
	}
}

// la base: cada falla con su fuente y su resumen, y los modelos que entran
func TestBaseSeguridad(t *testing.T) {
	b := baseSeg()
	if len(b.Fallas) < 4 || len(b.Fabrica) < 5 {
		t.Fatalf("base corta: %d fallas, %d IP de fábrica", len(b.Fallas), len(b.Fabrica))
	}
	for _, f := range b.Fallas {
		if len(f.Fuentes) == 0 || !strings.HasPrefix(f.Fuentes[0], "https://") || f.Resumen == "" || len(f.CVE) == 0 || len(f.Afecta) == 0 {
			t.Errorf("falla sin fuente o sin resumen: %+v", f)
		}
		for _, r := range f.Afecta {
			if fechaNum(r.Hasta) < 20000101 || r.Desde != "" && fechaNum(r.Desde) > fechaNum(r.Hasta) {
				t.Errorf("%v: fechas mal: %+v", f.CVE, r)
			}
		}
	}
}

func avisosDe(e *Equipo) string {
	l := []string{}
	for _, a := range e.Avisos {
		l = append(l, a.ID+":"+a.N)
	}
	return strings.Join(l, " ")
}

func nuevoDatos() *datosRed {
	return &datosRed{prevMAC: map[string]string{}, arpRt: map[string]string{}, propias: map[string]bool{}, ahora: time.Date(2026, 12, 19, 21, 0, 0, 0, time.UTC),
		redes: []Red{{IP: "10.10.0.5", Red: "10.10.0.0/24", Prefijo: 24, Mascara: "255.255.255.0", Activa: true}},
		local: func(ip string) bool { return strings.HasPrefix(ip, "10.10.0.") }}
}

func TestRevisarEquipo(t *testing.T) {
	f, v := false, true
	casos := []struct {
		nombre string
		e      Equipo
		d      func(*datosRed)
		quiero string
		sem    string
	}{
		{"Hikvision sin activar en la IP de fábrica, firmware de 2019 (CVE-2021-36260)",
			Equipo{IP: "192.168.1.64", Fab: "Hikvision", Modelo: "DS-2CD2143G2-I", Version: "V5.5.800build 190710", Activa: &f, Otra: true, Tipo: "camara", Mascara: "255.255.255.0"},
			nil, "sinactivar:r cve:r fabrica_otra:a", "r"},
		{"Hikvision activada y al día: verde", Equipo{IP: "10.10.0.21", Fab: "Hangzhou Hikvision Digital Technology", Modelo: "DS-2CD2143G2-I", Version: "V5.8.10build 250410", Activa: &v, Tipo: "camara", Puertos: []int{80, 443, 554, 8000}}, nil, "", "v"},
		{"Hikvision de la serie de 2016 (CVE-2017-7921)", Equipo{IP: "10.10.0.22", Fab: "Hikvision", Modelo: "DS-2CD2132F-I", Version: "V5.3.0 build 150513", Tipo: "camara", Puertos: []int{80, 443}}, nil, "cve:r", "r"},
		{"Dahua sin fecha de firmware: se dice, no se adivina", Equipo{IP: "10.10.0.30", Fab: "Dahua", Modelo: "IPC-HDW3441T-ZS", Version: "2.800.0000000.8.R", Tipo: "camara", Puertos: []int{80, 554, 37777}},
			nil, "cve_nose:a cve_nose:a http:a", "a"},
		{"Dahua con firmware de marzo de 2020 (CVE-2021-33044 y 33045)", Equipo{IP: "10.10.0.31", Fab: "Dahua", Modelo: "IPC-HFW5241E-ZE", Version: "2.800.0000000.8.R, Build Date: 2020-03-10", Tipo: "camara", Puertos: []int{443}},
			nil, "cve:r cve:r", "r"},
		{"Dahua serie 2 de 2020: no entra en la lista, pero es viejo", Equipo{IP: "10.10.0.32", Fab: "Dahua", Modelo: "IPC-HFW2431S-S-S2", Version: "2.800.0000000.8.R, Build Date: 2020-03-10", Tipo: "camara", Puertos: []int{443}}, nil, "viejo:a", "a"},
		{"Telnet y FTP", Equipo{IP: "10.10.0.40", Tipo: "otro", Puertos: []int{21, 23, 80}}, nil, "telnet:r ftp:a", "r"},
		{"RTSP y ONVIF sin clave, UPnP en la cámara", Equipo{IP: "10.10.0.41", Tipo: "camara", Puertos: []int{443, 554}, Fuentes: []string{"onvif", "ssdp"}, rtsp: true, onvif: true}, nil, "rtsp:r onvif:a upnp:a", "r"},
		{"abierta a internet por UPnP del router", Equipo{IP: "10.10.0.42", Tipo: "camara", Puertos: []int{443}},
			func(d *datosRed) { d.igd = []Mapeo{{Ext: 8000, Proto: "TCP", IP: "10.10.0.42", Int: 8000}, {Ext: 80, Proto: "TCP", IP: "10.10.0.99", Int: 80}} }, "internet:r", "r"},
		{"IP repetida según el router", Equipo{IP: "10.10.0.50", MAC: "AA:AA:AA:00:00:01", Tipo: "pc"},
			func(d *datosRed) { d.arpRt["10.10.0.50"] = "BB:BB:BB:00:00:02" }, "repetida_router:r", "r"},
		{"el router contesta por otros (proxy ARP): no es repetida", Equipo{IP: "10.10.0.51", MAC: "AA:AA:AA:00:00:03", Tipo: "pc"},
			func(d *datosRed) { d.arpRt["10.10.0.51"] = "4C:5E:0C:00:00:01"; d.propias["4C:5E:0C:00:00:01"] = true }, "", "v"},
		{"la IP la tenía otra MAC en el escaneo anterior", Equipo{IP: "10.10.0.52", MAC: "AA:AA:AA:00:00:04", Tipo: "pc"},
			func(d *datosRed) { d.prevMAC["10.10.0.52"] = "CC:CC:CC:00:00:05" }, "macdistinta:a", "a"},
		{"IP de fábrica dentro de la red, con otra máscara", Equipo{IP: "10.10.0.64", Fab: "Hikvision", Tipo: "camara", Puertos: []int{443}, Mascara: "255.255.0.0"}, nil, "mascara:a", "a"},
		{"AP a 100 Mb/s, en medio dúplex y con errores", Equipo{IP: "10.10.0.60", Tipo: "ap", Switch: "SW-CORE", Puerto: "1/0/1", EnlVel: 100, EnlDuplex: "half", EnlErr: 1520}, nil, "vel100:a half:a crc:a", "a"},
		{"una cámara a 100 Mb/s es normal", Equipo{IP: "10.10.0.61", Tipo: "camara", Puertos: []int{443}, Switch: "SW-CORE", Puerto: "1/0/9", EnlVel: 100, EnlDuplex: "full"}, nil, "", "v"},
		{"ya no responde: sin semáforo", Equipo{IP: "10.10.0.70", Falta: true, Puertos: []int{23}}, nil, "", ""},
	}
	for _, c := range casos {
		d := nuevoDatos()
		if c.d != nil {
			c.d(d)
		}
		e := c.e
		revisarEquipo(&e, d)
		if g := avisosDe(&e); g != c.quiero || e.Sem != c.sem {
			t.Errorf("%s:\n  avisos «%s» semáforo %q\n  quería «%s» semáforo %q", c.nombre, g, e.Sem, c.quiero, c.sem)
		}
	}
	// el aviso de la falla trae lo que hace falta para explicarlo
	e := Equipo{IP: "10.10.0.31", Fab: "Dahua", Modelo: "IPC-HFW5241E-ZE", Version: "Build Date: 2020-03-10", Tipo: "camara", Puertos: []int{443}}
	revisarEquipo(&e, nuevoDatos())
	if p := e.Avisos[0].P; p["cve"] != "CVE-2021-33044" || p["r"] == "" || !strings.HasPrefix(p["fuente"], "https://nvd.nist.gov/") || p["cvss"] != "9.8" {
		t.Errorf("datos del aviso: %v", p)
	}
	e = Equipo{IP: "10.10.0.30", Fab: "Dahua", Modelo: "IPC-HDW3441T-ZS", Tipo: "camara", Puertos: []int{443}}
	revisarEquipo(&e, nuevoDatos())
	if p := e.Avisos[0].P; p["f"] != "2021-06-01" {
		t.Errorf("cve_nose: la fecha del arreglo es %q", p["f"])
	}
}

// después de leer los switches, los avisos del enlace se rehacen sin perder los otros
func TestReEnlaces(t *testing.T) {
	R := &Resultado{Equipos: []Equipo{{IP: "10.10.0.60", Tipo: "ap", Puertos: []int{23}, Switch: "SW", Puerto: "1/0/1", EnlVel: 100}}, Revision: &Revision{Red: []Chequeo{{ID: "enl_nose", E: "nose"}}},
		Topologia: &Topologia{Equipos: []*Dispositivo{{IP: "10.10.0.2", Nombre: "SW", Rol: "switch", Puertos: []Puerto{{N: 26, Nombre: "1/0/26", Estado: "arriba", Vel: 100, Vecino: &Vecino{Switch: true}}}}}}}
	revisarEquipo(&R.Equipos[0], nuevoDatos())
	R.Equipos[0].EnlVel, R.Equipos[0].EnlDuplex = 1000, "half"
	R.reEnlaces()
	if g := avisosDe(&R.Equipos[0]); g != "telnet:r half:a" || R.Revision.Rojo != 1 {
		t.Errorf("avisos después de leer los switches: %s (rojos %d)", g, R.Revision.Rojo)
	}
	if c := R.Revision.Red[0]; c.ID != "enl_mal" || c.P["n"] != "2" || !strings.Contains(c.P["s"], "SW 1/0/26") {
		t.Errorf("chequeo de enlaces: %+v", c)
	}
	// un escaneo de antes de la 1.7 (sin revisión): al leer los switches se revisa entero
	V := &Resultado{Equipos: []Equipo{{IP: "10.10.0.61", Tipo: "nas", Puertos: []int{21}, Switch: "SW", Puerto: "1/0/4", EnlVel: 1000, EnlErr: 1520}}, Topologia: R.Topologia}
	V.reEnlaces()
	if V.Revision == nil || avisosDe(&V.Equipos[0]) != "ftp:a crc:a" || V.Revision.Amarillo != 1 || V.Revision.Red[0].ID != "enl_mal" {
		t.Errorf("escaneo viejo: %s %+v", avisosDe(&V.Equipos[0]), V.Revision)
	}
}

// dos servidores DHCP (uno contesta el DISCOVER y otro el INFORM) y uno con otro xid que no cuenta
func TestDHCPDosServidores(t *testing.T) {
	if _, mac := placaSalida(); mac == nil {
		t.Skip("sin placa de red con MAC")
	}
	srv, err := net.ListenPacket("udp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer srv.Close()
	cli, _ := net.ListenPacket("udp4", "127.0.0.1:0")
	pc := cli.LocalAddr().(*net.UDPAddr).Port
	cli.Close()
	viejos := []any{dhcpCli, dhcpSrv, dhcpDestino}
	dhcpCli, dhcpSrv, dhcpDestino = pc, srv.LocalAddr().(*net.UDPAddr).Port, "127.0.0.1"
	defer func() { dhcpCli, dhcpSrv, dhcpDestino = viejos[0].(int), viejos[1].(int), viejos[2].(string) }()
	go func() {
		b := make([]byte, 1500)
		for {
			n, de, err := srv.ReadFrom(b)
			if err != nil {
				return
			}
			q := b[:n]
			tipo, id := byte(2), net.IP{192, 0, 2, 1}
			if q[242] == 8 { // INFORM: contesta otro servidor
				tipo, id = 5, net.IP{192, 0, 2, 250}
			}
			r := make([]byte, 240)
			r[0] = 2
			copy(r[4:8], q[4:8])
			copy(r[236:], galleta)
			r = append(r, 53, 1, tipo, 54, 4)
			r = append(r, id...)
			r = append(r, 3, 4, 192, 0, 2, 1, 6, 8, 192, 0, 2, 1, 8, 8, 8, 8, 1, 4, 255, 255, 255, 0, 255)
			srv.WriteTo(r, de)
			otro := append([]byte{}, r...)
			binary.BigEndian.PutUint32(otro[4:], binary.BigEndian.Uint32(q[4:8])+1)
			srv.WriteTo(otro, de)
		}
	}()
	l, err := pedirDHCP(900 * time.Millisecond)
	if err != nil {
		t.Fatal(err)
	}
	if len(l) != 2 || l[0].ID == l[1].ID || l[0].Router != "192.0.2.1" || l[0].DNS != "192.0.2.1, 8.8.8.8" || l[0].Masc != "255.255.255.0" {
		t.Fatalf("servidores: %+v", l)
	}
}

func TestRutasYDNS(t *testing.T) {
	if g := rutaLinux("Iface\tDestination\tGateway \tFlags\neth0\t000200C0\t00000000\t0001\neth0\t00000000\t010200C0\t0003\n"); g != "192.0.2.1" {
		t.Errorf("linux: %q", g)
	}
	win := "===========\nIPv4 Route Table\n===========\nActive Routes:\nNetwork Destination        Netmask          Gateway       Interface  Metric\n          0.0.0.0          0.0.0.0      192.168.1.1    192.168.1.20     25\n"
	if g := rutaWindows(win); g != "192.168.1.1" {
		t.Errorf("windows: %q", g)
	}
	ipc := "Adaptador de Ethernet Ethernet:\r\n   Sufijo DNS específico para la conexión. . : casa\r\n   Dirección IPv4. . . . . . . . . . . . . . : 192.168.1.20(Preferido)\r\n   Puerta de enlace predeterminada . . . . . : 192.168.1.1\r\n   Servidores DNS. . . . . . . . . . . . . . : 192.168.1.1\r\n                                       8.8.8.8\r\n   NetBIOS sobre TCP/IP. . . . . . . . . . . : habilitado\r\n"
	if g := strings.Join(dnsIpconfig(ipc), " "); g != "192.168.1.1 8.8.8.8" {
		t.Errorf("ipconfig: %q", g)
	}
	if g := strings.Join(dnsResolv("# hola\nnameserver 127.0.0.53\noptions edns0\n"), " "); g != "127.0.0.53" || !todosLocales([]string{g}) {
		t.Errorf("resolv.conf: %q", g)
	}
	// un DNS falso: contesta que no encuentra el nombre (como uno sin internet)
	s, _ := net.ListenPacket("udp4", "127.0.0.1:0")
	defer s.Close()
	go func() {
		b := make([]byte, 512)
		n, de, err := s.ReadFrom(b)
		if err == nil {
			r := append([]byte{}, b[:n]...)
			r[2], r[3] = 0x81, 0x82 // respuesta, SERVFAIL
			s.WriteTo(r, de)
		}
	}()
	if ok, res := consultaDNS(s.LocalAddr().String(), time.Second); !ok || res {
		t.Errorf("DNS sin internet: contesta %v, encuentra %v", ok, res)
	}
	if ok, _ := consultaDNS("127.0.0.1:1", 300*time.Millisecond); ok {
		t.Errorf("un DNS que no existe no puede contestar")
	}
}

// el router con UPnP: dos reglas (una apagada) y después el error que corta la lista
func TestIGD(t *testing.T) {
	var srv *httptest.Server
	srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/desc.xml" {
			fmt.Fprint(w, `<?xml version="1.0"?><root><device><deviceType>urn:schemas-upnp-org:device:InternetGatewayDevice:1</deviceType><deviceList><device><serviceList><service><serviceType>urn:schemas-upnp-org:service:WANIPConnection:1</serviceType><controlURL>/ctl/IPConn</controlURL></service></serviceList></device></deviceList></device></root>`)
			return
		}
		b, _ := io.ReadAll(r.Body)
		if r.Method != "POST" || !strings.Contains(r.Header.Get("SOAPAction"), "#GetGenericPortMappingEntry") {
			w.WriteHeader(400)
			return
		}
		reglas := []string{"8000|TCP|10.10.0.42|8000|1|camara", "554|TCP|10.10.0.43|554|0|apagada", "8080|TCP|10.10.0.44|80|1|NVR"}
		i := 0
		fmt.Sscanf(etiqueta(string(b), "NewPortMappingIndex"), "%d", &i)
		if i >= len(reglas) {
			w.WriteHeader(500)
			fmt.Fprint(w, `<s:Fault><errorCode>713</errorCode></s:Fault>`)
			return
		}
		x := strings.Split(reglas[i], "|")
		fmt.Fprintf(w, `<s:Envelope><s:Body><u:GetGenericPortMappingEntryResponse><NewRemoteHost></NewRemoteHost><NewExternalPort>%s</NewExternalPort><NewProtocol>%s</NewProtocol><NewInternalPort>%s</NewInternalPort><NewInternalClient>%s</NewInternalClient><NewEnabled>%s</NewEnabled><NewPortMappingDescription>%s</NewPortMappingDescription></u:GetGenericPortMappingEntryResponse></s:Body></s:Envelope>`, x[0], x[1], x[3], x[2], x[4], x[5])
	}))
	defer srv.Close()
	ok, m := leerIGD(srv.URL + "/desc.xml")
	if !ok || len(m) != 2 || m[0].IP != "10.10.0.42" || m[1].Ext != 8080 || m[1].Int != 80 {
		t.Fatalf("IGD: %v %+v", ok, m)
	}
}

// RTSP y ONVIF de mentira: uno abierto y uno que pide clave
func TestSinClave(t *testing.T) {
	ln, _ := net.Listen("tcp", "127.0.0.1:0")
	defer ln.Close()
	abierto := true
	go func() {
		for {
			c, err := ln.Accept()
			if err != nil {
				return
			}
			b := make([]byte, 1024)
			c.Read(b)
			if abierto {
				fmt.Fprint(c, "RTSP/1.0 200 OK\r\nCSeq: 2\r\nContent-Type: application/sdp\r\nContent-Length: 10\r\n\r\nm=video 0\n")
			} else {
				fmt.Fprint(c, "RTSP/1.0 401 Unauthorized\r\nCSeq: 2\r\nWWW-Authenticate: Digest realm=\"x\"\r\n\r\n")
			}
			c.Close()
		}
	}()
	viejo := puertoRTSP
	_, puertoRTSP, _ = net.SplitHostPort(ln.Addr().String())
	defer func() { puertoRTSP = viejo }()
	if !rtspAbierto("127.0.0.1", "hikvision") {
		t.Error("RTSP abierto no detectado")
	}
	abierto = false
	if rtspAbierto("127.0.0.1", "dahua") {
		t.Error("RTSP con clave marcado como abierto")
	}
	on := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "" || r.URL.Path != "/onvif/device_service" {
			t.Error("ONVIF: no se manda ninguna clave")
		}
		if abierto {
			fmt.Fprint(w, `<s:Envelope><s:Body><tds:GetDeviceInformationResponse><tds:Manufacturer>Marca X</tds:Manufacturer><tds:Model>CAM-1</tds:Model><tds:FirmwareVersion>V5.5.800build 200101</tds:FirmwareVersion><tds:SerialNumber>SN1</tds:SerialNumber></tds:GetDeviceInformationResponse></s:Body></s:Envelope>`)
			return
		}
		w.WriteHeader(400)
		fmt.Fprint(w, `<s:Fault><s:Code><s:Subcode><s:Value>ter:NotAuthorized</s:Value></s:Subcode></s:Code></s:Fault>`)
	}))
	defer on.Close()
	u := on.Listener.Addr().(*net.TCPAddr)
	abierto = true
	if ok, d := onvifAbierto("127.0.0.1", u.Port); !ok || d["version"] != "V5.5.800build 200101" || d["modelo"] != "CAM-1" {
		t.Errorf("ONVIF abierto: %v %v", ok, d)
	}
	abierto = false
	if ok, _ := onvifAbierto("127.0.0.1", u.Port); ok {
		t.Error("ONVIF con clave marcado como abierto")
	}
}

// el informe tiene la sección de la revisión, con el semáforo y la fuente de la falla
func TestInformeRevision(t *testing.T) {
	d := t.TempDir() // en español aunque la compu de la prueba esté en otro idioma (los runners de Mac y Windows, en inglés)
	t.Setenv("HOME", d)
	t.Setenv("XDG_CONFIG_HOME", d)
	t.Setenv("AppData", d)
	os.WriteFile(filepath.Join(dirConf(), "idioma.txt"), []byte("es"), 0o644)
	f := false
	R := Resultado{Red: "10.10.0.0/24", Fecha: "2026-12-19T21:00:00-03:00", Equipos: []Equipo{
		{IP: "192.168.1.64", Fab: "Hikvision", Modelo: "DS-2CD2143G2-I", Version: "V5.5.800build 190710", Activa: &f, Otra: true, Tipo: "camara"},
		{IP: "10.10.0.2", Tipo: "ap", Puertos: []int{443}}}}
	lista := punteros(R.Equipos)
	rv := &Revision{}
	for _, e := range lista {
		revisarEquipo(e, nuevoDatos())
		rv.contar(e)
	}
	rv.Red = (&redRevisada{dhcp: []ServDHCP{{ID: "10.10.0.1"}, {ID: "10.10.0.250"}}, gw: "10.10.0.1", dns: []string{"10.10.0.1"}, dnsOK: []bool{true}, dnsRes: []bool{false}}).chequeos(lista, "", false, nil, nil)
	R.Revision = rv
	h := armarInforme(R, Marca{}, "Obra de prueba")
	for _, s := range []string{"Revisión de seguridad y de la red", "Hay 2 servidores DHCP", "La puerta de enlace no responde", "CVE-2021-36260", "nvd.nist.gov/vuln/detail/CVE-2021-36260", "Sin activar", "IP de fábrica", "class=\"sem r\""} {
		if !strings.Contains(h, s) {
			t.Errorf("al informe le falta %q", s)
		}
	}
}
