// Equipos que se anuncian solos en la red, aunque tengan una IP de otra red (la de fábrica, por ejemplo).
// Es lo que hacen SADP (Hikvision) y ConfigTool (Dahua), pero todo junto:
//   - Hikvision SADP: multicast 239.255.255.250:37020 (las respuestas también vuelven por multicast: llegan aunque la cámara esté en otra red)
//   - Dahua DHDiscover: multicast 239.255.255.251:37810 y broadcast 255.255.255.255:5050
//   - ONVIF WS-Discovery: multicast 239.255.255.250:3702 (cualquier marca de cámara: Uniview, Axis, Intelbras, Hanwha…)
//   - UPnP/SSDP: multicast 239.255.255.250:1900 (routers, NAS, impresoras, televisores: su nombre y modelo)
//
// Funciona dentro del mismo switch o red física (como SADP): no pasa a través de routers.
package main

import (
	"crypto/rand"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"
)

type Anuncio struct {
	IP      string `json:"ip"`
	MAC     string `json:"mac,omitempty"`
	Mascara string `json:"mascara,omitempty"`
	Marca   string `json:"marca,omitempty"`
	Modelo  string `json:"modelo,omitempty"`
	Serie   string `json:"serie,omitempty"`
	Version string `json:"version,omitempty"`
	Nombre  string `json:"nombre,omitempty"`
	Activa  *bool  `json:"activa,omitempty"` // Hikvision: false = «sin activar» (sin contraseña todavía)
	Puerto  int    `json:"puerto,omitempty"` // puerto web
	Fuente  string `json:"fuente"`           // sadp, dahua, onvif, ssdp
	Tipo    string `json:"tipo,omitempty"`
	loc     string // UPnP: dónde está su descripción (la del router sirve para leer sus puertos abiertos)
}

func uuid4() string {
	b := make([]byte, 16)
	rand.Read(b)
	b[6] = b[6]&0x0f | 0x40
	b[8] = b[8]&0x3f | 0x80
	h := hex.EncodeToString(b)
	return strings.ToUpper(h[0:8] + "-" + h[8:12] + "-" + h[12:16] + "-" + h[16:20] + "-" + h[20:])
}

func normMAC(m string) string {
	m = strings.ToUpper(strings.NewReplacer("-", ":", ".", "").Replace(strings.TrimSpace(m)))
	if len(m) == 12 && !strings.Contains(m, ":") {
		m = m[0:2] + ":" + m[2:4] + ":" + m[4:6] + ":" + m[6:8] + ":" + m[8:10] + ":" + m[10:12]
	}
	if _, err := net.ParseMAC(m); err != nil {
		return ""
	}
	return m
}

// el texto de una etiqueta XML, ya decodificado (limpio: entidades numéricas y con nombre, también doble-escapadas)
func etiqueta(x, tag string) string {
	re := regexp.MustCompile(`(?is)<(?:[a-z0-9]+:)?` + tag + `(?:\s[^>]*)?>([^<]*)</`)
	if m := re.FindStringSubmatch(x); m != nil {
		return limpio(m[1])
	}
	return ""
}

// ----- Hikvision SADP -----
func sadpProbe() []byte {
	return []byte(`<?xml version="1.0" encoding="utf-8"?><Probe><Uuid>` + uuid4() + `</Uuid><Types>inquiry</Types></Probe>`)
}

func leerSADP(b []byte) *Anuncio {
	x := string(b)
	if !strings.Contains(x, "ProbeMatch") && !strings.Contains(x, "<DeviceSN>") {
		return nil
	}
	ip := etiqueta(x, "IPv4Address")
	if net.ParseIP(ip) == nil {
		return nil
	}
	a := &Anuncio{IP: ip, MAC: normMAC(etiqueta(x, "MAC")), Mascara: etiqueta(x, "IPv4SubnetMask"), Marca: "Hikvision", Fuente: "sadp", Tipo: "camara",
		Modelo: etiqueta(x, "DeviceDescription"), Serie: etiqueta(x, "DeviceSN"), Version: etiqueta(x, "SoftwareVersion")}
	if a.Modelo == "" {
		a.Modelo = etiqueta(x, "DeviceType")
	}
	fmt.Sscan(etiqueta(x, "HttpPort"), &a.Puerto)
	switch strings.ToLower(etiqueta(x, "Activated")) {
	case "true":
		t := true
		a.Activa = &t
	case "false":
		f := false
		a.Activa = &f
	}
	return a
}

// ----- Dahua DHDiscover -----
func dahuaProbe() []byte {
	j := []byte(`{"method":"DHDiscover.search","params":{"mac":"","uni":1}}`)
	h := make([]byte, 32)
	copy(h, []byte{0x20, 0, 0, 0, 'D', 'H', 'I', 'P'})
	binary.LittleEndian.PutUint32(h[16:], uint32(len(j)))
	binary.LittleEndian.PutUint32(h[24:], uint32(len(j)))
	return append(h, j...)
}

func leerDahua(b []byte) *Anuncio {
	i := strings.IndexByte(string(b), '{')
	if i < 0 || !strings.Contains(string(b), "deviceInfo") {
		return nil
	}
	var m struct {
		Mac    string `json:"mac"`
		Params struct {
			DeviceInfo struct {
				DeviceType  string `json:"DeviceType"`
				DeviceClass string `json:"DeviceClass"`
				SerialNo    string `json:"SerialNo"`
				Version     string `json:"Version"`
				Vendor      string `json:"Vendor"`
				Mac         string `json:"Mac"`
				MachineName string `json:"MachineName"`
				HttpPort    int    `json:"HttpPort"`
				IPv4Address struct {
					IPAddress  string `json:"IPAddress"`
					SubnetMask string `json:"SubnetMask"`
				} `json:"IPv4Address"`
			} `json:"deviceInfo"`
		} `json:"params"`
	}
	if json.Unmarshal(b[i:], &m) != nil {
		return nil
	}
	d := m.Params.DeviceInfo
	if net.ParseIP(d.IPv4Address.IPAddress) == nil {
		return nil
	}
	mac := d.Mac
	if mac == "" {
		mac = m.Mac
	}
	marca := d.Vendor
	if marca == "" || strings.EqualFold(marca, "general") || strings.EqualFold(marca, "private") {
		marca = "Dahua"
	}
	a := &Anuncio{IP: d.IPv4Address.IPAddress, Mascara: d.IPv4Address.SubnetMask, MAC: normMAC(mac), Marca: limpio(marca), Modelo: limpio(d.DeviceType), Serie: limpio(d.SerialNo), Version: limpio(d.Version), Nombre: limpio(d.MachineName), Puerto: d.HttpPort, Fuente: "dahua", Tipo: "camara"}
	return a
}

// ----- ONVIF WS-Discovery -----
func onvifProbe() []byte {
	return []byte(`<?xml version="1.0" encoding="UTF-8"?><e:Envelope xmlns:e="http://www.w3.org/2003/05/soap-envelope" xmlns:w="http://schemas.xmlsoap.org/ws/2004/08/addressing" xmlns:d="http://schemas.xmlsoap.org/ws/2005/04/discovery" xmlns:dn="http://www.onvif.org/ver10/network/wsdl"><e:Header><w:MessageID>uuid:` + strings.ToLower(uuid4()) + `</w:MessageID><w:To e:mustUnderstand="true">urn:schemas-xmlsoap-org:ws:2005:04:discovery</w:To><w:Action e:mustUnderstand="true">http://schemas.xmlsoap.org/ws/2005/04/discovery/Probe</w:Action></e:Header><e:Body><d:Probe><d:Types>dn:NetworkVideoTransmitter</d:Types></d:Probe></e:Body></e:Envelope>`)
}

func leerONVIF(b []byte, desde string) *Anuncio {
	x := string(b)
	if !strings.Contains(x, "ProbeMatch") {
		return nil
	}
	ip := desde
	for _, u := range strings.Fields(etiqueta(x, "XAddrs")) {
		if h := regexp.MustCompile(`^https?://([0-9.]+)`).FindStringSubmatch(u); h != nil && net.ParseIP(h[1]) != nil {
			ip = h[1]
			break
		}
	}
	if net.ParseIP(ip) == nil {
		return nil
	}
	a := &Anuncio{IP: ip, Fuente: "onvif", Tipo: "camara"}
	for _, s := range strings.Fields(etiqueta(x, "Scopes")) {
		v := s[strings.LastIndex(s, "/")+1:]
		if d, err := urlUnescape(v); err == nil {
			v = limpio(d)
		}
		switch {
		case strings.Contains(s, "/name/"):
			a.Nombre = v
		case strings.Contains(s, "/hardware/"):
			a.Modelo = v
		case strings.Contains(s, "/mfr/") || strings.Contains(s, "/manufacturer/"):
			a.Marca = v
		}
	}
	return a
}

func urlUnescape(s string) (string, error) {
	var b strings.Builder
	for i := 0; i < len(s); i++ {
		if s[i] == '%' && i+2 < len(s) {
			var c byte
			if _, err := fmt.Sscanf(s[i+1:i+3], "%02x", &c); err != nil {
				return s, err
			}
			b.WriteByte(c)
			i += 2
		} else {
			b.WriteByte(s[i])
		}
	}
	return b.String(), nil
}

// ----- UPnP / SSDP -----
var ssdpProbe = []byte("M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 2\r\nST: upnp:rootdevice\r\n\r\n")

func leerSSDP(b []byte, desde string) (*Anuncio, string) {
	x := string(b)
	if !strings.HasPrefix(x, "HTTP/1.1 200") && !strings.HasPrefix(strings.ToUpper(x), "NOTIFY") {
		return nil, ""
	}
	var loc, srv string
	for _, ln := range strings.Split(x, "\r\n") {
		k, v, ok := strings.Cut(ln, ":")
		if !ok {
			continue
		}
		switch strings.ToUpper(strings.TrimSpace(k)) {
		case "LOCATION":
			loc = strings.TrimSpace(v)
		case "SERVER":
			srv = strings.TrimSpace(v)
		}
	}
	if net.ParseIP(desde) == nil {
		return nil, ""
	}
	if generico(srv) { // «Linux/3.14 UPnP/1.0 MiniUPnPd/2.1» no es un modelo
		srv = ""
	}
	return &Anuncio{IP: desde, Fuente: "ssdp", Modelo: limpio(srv)}, loc
}

// el nombre y modelo que el equipo declara en su descripción UPnP
func describirUPnP(a *Anuncio, loc string) {
	if !strings.HasPrefix(loc, "http://") {
		return
	}
	cl := &http.Client{Timeout: 1500 * time.Millisecond}
	r, err := cl.Get(loc)
	if err != nil {
		return
	}
	defer r.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(r.Body, 64*1024))
	x := string(b)
	a.Nombre = etiqueta(x, "friendlyName") // si es genérico («UPnP IGD») no le gana a uno mejor (ponerNombre, nombrar)
	mo := []string{}
	for _, t := range []string{"modelName", "modelNumber"} { // sin repetir: muchos mandan el mismo en los dos
		if v := etiqueta(x, t); !generico(v) && !strings.Contains(strings.ToLower(strings.Join(mo, " ")), strings.ToLower(v)) {
			mo = append(mo, v)
		}
	}
	if len(mo) > 0 {
		a.Modelo = strings.Join(mo, " ")
	}
	if m := etiqueta(x, "manufacturer"); !generico(m) {
		a.Marca = m
	}
	dt := strings.ToLower(etiqueta(x, "deviceType"))
	switch {
	case strings.Contains(dt, "internetgatewaydevice"):
		a.Tipo = "router"
	case strings.Contains(dt, "printer"):
		a.Tipo = "impresora"
	case strings.Contains(dt, "mediaserver") && strings.Contains(strings.ToLower(a.Modelo+a.Marca), "synology"):
		a.Tipo = "nas"
	}
}

// las placas que sirven para buscar: arriba, con multicast, IPv4, no de VPN ni virtuales
func placasMulticast() []net.Interface {
	var out []net.Interface
	ifs, _ := net.Interfaces()
	for _, i := range ifs {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 || i.Flags&net.FlagMulticast == 0 {
			continue
		}
		n := strings.ToLower(i.Name)
		if strings.Contains(n, "vmnet") || strings.Contains(n, "vbox") || strings.Contains(n, "docker") || strings.HasPrefix(n, "utun") || strings.HasPrefix(n, "awdl") || strings.HasPrefix(n, "llw") {
			continue
		}
		addrs, _ := i.Addrs()
		for _, a := range addrs {
			if ipn, ok := a.(*net.IPNet); ok && ipn.IP.To4() != nil && !ipn.IP.IsLinkLocalUnicast() {
				out = append(out, i)
				break
			}
		}
	}
	return out
}

// descubrir: manda las cuatro preguntas por cada placa y junta lo que contestan durante `espera`.
// Llama a nuevo() por cada equipo la primera vez que aparece (o cuando suma datos).
func descubrir(espera time.Duration, nuevo func(*Anuncio)) []*Anuncio {
	var mu sync.Mutex
	vistos := map[string]*Anuncio{} // por fuente + IP + MAC
	agregar := func(a *Anuncio) {
		if a == nil {
			return
		}
		k := a.Fuente + "|" + a.IP + "|" + a.MAC
		mu.Lock()
		_, ya := vistos[k]
		if !ya {
			vistos[k] = a
		}
		mu.Unlock()
		if !ya && nuevo != nil {
			nuevo(a)
		}
	}
	fin := time.Now().Add(espera)
	var wg sync.WaitGroup
	escuchar := func(c *net.UDPConn, leer func([]byte, string)) {
		defer wg.Done()
		defer c.Close()
		buf := make([]byte, 65535)
		c.SetReadDeadline(fin)
		for {
			n, de, err := c.ReadFromUDP(buf)
			if err != nil {
				return
			}
			leer(append([]byte(nil), buf[:n]...), de.IP.String())
		}
	}
	grupos := []struct {
		ip    string
		port  int
		probe func() []byte
		leer  func([]byte, string)
	}{
		{"239.255.255.250", 37020, sadpProbe, func(b []byte, _ string) { agregar(leerSADP(b)) }},
		{"239.255.255.251", 37810, dahuaProbe, func(b []byte, _ string) { agregar(leerDahua(b)) }},
		{"239.255.255.250", 3702, onvifProbe, func(b []byte, de string) { agregar(leerONVIF(b, de)) }},
	}
	var ssdpMu sync.Mutex
	ssdpLoc := map[string]string{}
	for _, ifi := range placasMulticast() {
		ifi := ifi
		for _, g := range grupos {
			grupo := &net.UDPAddr{IP: net.ParseIP(g.ip), Port: g.port}
			c, err := net.ListenMulticastUDP("udp4", &ifi, grupo)
			if err != nil {
				continue
			}
			wg.Add(1)
			go escuchar(c, g.leer)
			for i := 0; i < 2; i++ { // dos veces, por si se pierde un paquete
				c.WriteToUDP(g.probe(), grupo)
			}
		}
	}
	// Dahua también por broadcast, y SSDP desde un puerto cualquiera (contestan directo a ese puerto)
	if c, err := net.ListenUDP("udp4", &net.UDPAddr{}); err == nil {
		wg.Add(1)
		go escuchar(c, func(b []byte, _ string) { agregar(leerDahua(b)) })
		for i := 0; i < 2; i++ {
			c.WriteToUDP(dahuaProbe(), &net.UDPAddr{IP: net.IPv4bcast, Port: 5050})
		}
	}
	if c, err := net.ListenUDP("udp4", &net.UDPAddr{}); err == nil {
		wg.Add(1)
		go escuchar(c, func(b []byte, de string) {
			a, loc := leerSSDP(b, de)
			if a == nil {
				return
			}
			ssdpMu.Lock()
			_, ya := ssdpLoc[a.IP]
			if !ya {
				ssdpLoc[a.IP] = loc
			}
			ssdpMu.Unlock()
			if !ya {
				a.loc = loc
				describirUPnP(a, loc)
				agregar(a)
			}
		})
		for i := 0; i < 2; i++ {
			c.WriteToUDP(ssdpProbe, &net.UDPAddr{IP: net.ParseIP("239.255.255.250"), Port: 1900})
		}
	}
	wg.Wait()
	mu.Lock()
	defer mu.Unlock()
	out := make([]*Anuncio, 0, len(vistos))
	for _, a := range vistos {
		out = append(out, a)
	}
	return out
}

// ¿esa IP está en alguna de las redes de esta compu?
func enMisRedes(ip string) bool {
	x := net.ParseIP(ip)
	for _, r := range misRedes() {
		if _, n, err := net.ParseCIDR(r.Red); err == nil && n.Contains(x) {
			return true
		}
	}
	return false
}
