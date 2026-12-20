package main

import (
	"bufio"
	"bytes"
	"context"
	"crypto/tls"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"sort"
	"strings"
	"sync"
	"syscall"
	"time"
)

type Equipo struct {
	IP       string   `json:"ip"`
	MS       *float64 `json:"ms"`
	Nombre   string   `json:"nombre"`
	MAC      string   `json:"mac"`
	Fab      string   `json:"fab"`
	Puertos  []int    `json:"puertos"`
	Que      []string `json:"que"`
	Web      string   `json:"web"`
	Servidor string   `json:"servidor"`
	Tipo     string   `json:"tipo"`
	Yo       bool     `json:"yo,omitempty"`
	T        string   `json:"t,omitempty"`
	// desde la 1.3
	K        string   `json:"k"`                // clave de la fila: IP|MAC (dos equipos pueden tener la misma IP)
	Modelo   string   `json:"modelo,omitempty"` // lo que anuncia el equipo (SADP, Dahua, ONVIF, UPnP)
	Serie    string   `json:"serie,omitempty"`
	Version  string   `json:"version,omitempty"`
	Mascara  string   `json:"mascara,omitempty"`
	Activa   *bool    `json:"activa,omitempty"`   // Hikvision: false = sin activar
	Otra     bool     `json:"otra,omitempty"`     // su IP no es de ninguna red de esta compu
	Repetida bool     `json:"repetida,omitempty"` // otro equipo tiene la misma IP
	Nuevo    bool     `json:"nuevo,omitempty"`    // no estaba en el escaneo anterior de este lugar
	Antes    string   `json:"antes,omitempty"`    // la IP que tenía en el escaneo anterior (si cambió)
	Falta    bool     `json:"falta,omitempty"`    // estaba antes y ahora no contesta
	Fuentes  []string `json:"fuentes,omitempty"`
	Nota     string   `json:"nota,omitempty"`
	Visto    string   `json:"visto,omitempty"` // cuándo se vio por última vez (para los que faltan)
	// desde la 1.6: dónde está conectado (por SNMP), qué contestó por SNMP y el ícono de su página
	VLAN     int    `json:"vlan,omitempty"`
	Switch   string `json:"sw,omitempty"`
	SwitchIP string `json:"swip,omitempty"`
	Puerto   string `json:"puerto,omitempty"`
	PuertoN  int    `json:"puertoN,omitempty"`
	PoE      string `json:"poe,omitempty"`
	SNMP     string `json:"snmp,omitempty"`
	Icono    string `json:"icono,omitempty"` // data:image/… (solo PNG, ICO, GIF o JPG, hasta 24 KB)
	// desde la 1.7: la revisión de la obra (revision.go) y el enlace de su boca (velocidad, dúplex y errores, por SNMP)
	Avisos    []Aviso `json:"avisos,omitempty"`
	Sem       string  `json:"sem,omitempty"` // r, a, v: el semáforo
	EnlVel    int     `json:"enlVel,omitempty"`
	EnlDuplex string  `json:"enlDx,omitempty"`
	EnlErr    int64   `json:"enlErr,omitempty"`
	rtsp      bool    // el video contesta sin clave
	onvif     bool    // ONVIF contesta sin clave
}

// los puertos que se prueban y para qué sirven
var PUERTOS = []int{80, 443, 554, 8000, 37777, 22, 23, 8080, 8291, 8443, 5000, 5001, 9000, 3389, 445, 139, 1883, 9100, 631, 21, 5900, 7547}
var QUE = map[int]string{80: "web", 443: "web segura", 554: "video RTSP", 8000: "Hikvision", 37777: "Dahua", 22: "SSH", 23: "Telnet", 8080: "web", 8291: "Winbox (MikroTik)", 8443: "web segura",
	5000: "web (NAS)", 5001: "web segura (NAS)", 9000: "web", 3389: "escritorio remoto", 445: "carpetas compartidas", 139: "NetBIOS", 1883: "MQTT", 9100: "impresión", 631: "impresión (IPP)", 21: "FTP", 5900: "VNC", 7547: "gestión del proveedor (TR-069)"}

type Red struct {
	IP     string `json:"ip"`
	Red    string `json:"red"` // la que se propone recorrer (si la de la placa es más grande que /22, la /24 de esta compu)
	Placa  string `json:"placa"`
	Cuanto int    `json:"cuantos"`
	// desde la 1.6.1: la máscara de verdad, si es wifi y a qué red, y si es por donde sale la compu
	Prefijo int    `json:"prefijo"`
	Mascara string `json:"mascara"`
	Entera  string `json:"entera,omitempty"` // la red entera, si es más grande que la que se propone
	Wifi    bool   `json:"wifi,omitempty"`
	SSID    string `json:"ssid,omitempty"`
	Activa  bool   `json:"activa,omitempty"` // la placa por donde sale (la de la ruta por defecto)
}

// placas virtuales (VPN, máquinas virtuales, contenedores) que no son la red del lugar
var reVirtual = regexp.MustCompile(`(?i)^(vmnet|vbox|virtualbox|docker|br-|veth|virbr|utun|awdl|llw|tun|tap|wg|tailscale|zt|anpi|gif|stf|ham)|vethernet|hyper-v|vmware|virtual|loopback|npcap|bluetooth|isatap|teredo|zerotier|tailscale`)

// lo que tarda (el nombre de la red wifi) se lee aparte cada 20 segundos; misRedes nunca espera
var placasWifi struct {
	sync.Mutex
	m     map[string]string
	desde time.Time
	corre bool
}

func wifiDe(nombres []string) map[string]string {
	placasWifi.Lock()
	defer placasWifi.Unlock()
	if !placasWifi.corre && time.Since(placasWifi.desde) > 20*time.Second {
		placasWifi.corre = true
		go func() {
			m := wifiPlacas(nombres)
			placasWifi.Lock()
			placasWifi.m, placasWifi.desde, placasWifi.corre = m, time.Now(), false
			placasWifi.Unlock()
		}()
	}
	return placasWifi.m
}

// la IP de esta compu por donde sale a internet (UDP sin mandar nada: solo pregunta la ruta). Sin ruta, ""
func ipSalida() string {
	c, err := net.Dial("udp4", "198.51.100.1:9")
	if err != nil {
		return ""
	}
	defer c.Close()
	return c.LocalAddr().(*net.UDPAddr).IP.String()
}

// las redes de esta compu (sin las virtuales de VPN ni las de 169.254): primero la de la placa por donde sale,
// después las demás con cable o wifi
func misRedes() []Red {
	out := []Red{}
	ifs, _ := net.Interfaces()
	nombres := []string{}
	for _, i := range ifs {
		nombres = append(nombres, i.Name)
	}
	wf, sal := wifiDe(nombres), ipSalida()
	for _, i := range ifs {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 || reVirtual.MatchString(i.Name) {
			continue
		}
		addrs, _ := i.Addrs()
		for _, a := range addrs {
			ipn, ok := a.(*net.IPNet)
			if !ok || ipn.IP.To4() == nil || ipn.IP.IsLinkLocalUnicast() {
				continue
			}
			real, bits := ipn.Mask.Size()
			if bits != 32 {
				continue
			}
			uno := real
			if uno < 22 { // una red muy grande se recorre de a /24, la de esta compu
				uno = 24
			}
			red := &net.IPNet{IP: ipn.IP.Mask(net.CIDRMask(uno, 32)), Mask: net.CIDRMask(uno, 32)}
			r := Red{IP: ipn.IP.String(), Red: red.String(), Placa: i.Name, Cuanto: 1<<(32-uno) - 2, Prefijo: real, Mascara: net.IP(net.CIDRMask(real, 32)).String(), Activa: sal != "" && sal == ipn.IP.String()}
			if real != uno {
				r.Entera = (&net.IPNet{IP: ipn.IP.Mask(net.CIDRMask(real, 32)), Mask: net.CIDRMask(real, 32)}).String()
			}
			if s, ok := wf[i.Name]; ok {
				r.Wifi, r.SSID = true, s
			}
			out = append(out, r)
		}
	}
	sort.SliceStable(out, func(a, b int) bool { return out[a].Activa && !out[b].Activa })
	return out
}

// «192.168.1.0/24», «192.168.1.10-200», «10.0.0.1-10.0.0.50» o varias separadas por coma
func direcciones(txt string) ([]string, error) {
	var out []string
	seen := map[string]bool{}
	add := func(ip net.IP) {
		s := ip.String()
		if !seen[s] {
			seen[s] = true
			out = append(out, s)
		}
	}
	for _, parte := range regexp.MustCompile(`[,;\s]+`).Split(strings.TrimSpace(txt), -1) {
		if parte == "" {
			continue
		}
		if strings.Contains(parte, "/") {
			_, n, err := net.ParseCIDR(parte)
			if err != nil || n.IP.To4() == nil {
				return nil, fmt.Errorf("no entiendo «%s»", parte)
			}
			uno, _ := n.Mask.Size()
			if uno < 20 {
				return nil, fmt.Errorf("«%s» es muy grande: hasta 4096 direcciones", parte)
			}
			base := binary.BigEndian.Uint32(n.IP.To4())
			cant := uint32(1) << (32 - uno)
			for k := uint32(0); k < cant; k++ {
				if cant > 2 && (k == 0 || k == cant-1) {
					continue
				}
				b := make(net.IP, 4)
				binary.BigEndian.PutUint32(b, base+k)
				add(b)
			}
			continue
		}
		if strings.Contains(parte, "-") {
			ab := strings.SplitN(parte, "-", 2)
			a := net.ParseIP(ab[0]).To4()
			if a == nil {
				return nil, fmt.Errorf("no entiendo «%s»", parte)
			}
			var b net.IP
			if strings.Contains(ab[1], ".") {
				b = net.ParseIP(ab[1]).To4()
			} else {
				var n int
				fmt.Sscanf(ab[1], "%d", &n)
				b = net.IPv4(a[0], a[1], a[2], byte(n)).To4()
			}
			if b == nil {
				return nil, fmt.Errorf("no entiendo «%s»", parte)
			}
			x, y := binary.BigEndian.Uint32(a), binary.BigEndian.Uint32(b)
			if y < x || y-x > 4096 {
				return nil, fmt.Errorf("«%s»: hasta 4096 direcciones", parte)
			}
			for k := x; k <= y; k++ {
				c := make(net.IP, 4)
				binary.BigEndian.PutUint32(c, k)
				add(c)
			}
			continue
		}
		ip := net.ParseIP(parte).To4()
		if ip == nil {
			return nil, fmt.Errorf("no entiendo «%s»", parte)
		}
		add(ip)
	}
	if len(out) > 4096 {
		return nil, errors.New("hasta 4096 direcciones por vez")
	}
	if len(out) == 0 {
		return nil, errors.New("poné una red, por ejemplo 192.168.1.0/24")
	}
	return out, nil
}

// devuelve (abierto, el equipo existe): un rechazo también prueba que el equipo está
func tcp(ip string, p int, t time.Duration) (bool, bool) {
	c, err := net.DialTimeout("tcp", fmt.Sprintf("%s:%d", ip, p), t)
	if err == nil {
		c.Close()
		return true, true
	}
	if errors.Is(err, syscall.ECONNREFUSED) || strings.Contains(strings.ToLower(err.Error()), "refused") {
		return false, true
	}
	return false, false
}

var reMS = regexp.MustCompile(`(?i)(?:time|tiempo)[=<]\s*([\d.,]+)\s*ms`)

func ping1(ip string) (bool, *float64) {
	ok, ms, _ := pingTTL(ip)
	return ok, ms
}

func salida(c interface {
	Output() ([]byte, error)
}, t time.Duration) (string, error) {
	type r struct {
		b   []byte
		err error
	}
	ch := make(chan r, 1)
	go func() { b, err := c.Output(); ch <- r{b, err} }()
	select {
	case x := <-ch:
		return decodificar(x.b), x.err
	case <-time.After(t):
		return "", errors.New("tiempo")
	}
}

// NetBIOS: el nombre de las compus Windows (y de muchos NAS e impresoras)
func netbios(ip string) string {
	c, err := net.DialTimeout("udp", ip+":137", 600*time.Millisecond)
	if err != nil {
		return ""
	}
	defer c.Close()
	q := []byte{0x4f, 0x4e, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0x20, 'C', 'K'}
	for i := 0; i < 30; i++ {
		q = append(q, 'A')
	}
	q = append(q, 0, 0, 0x21, 0, 1)
	c.SetDeadline(time.Now().Add(700 * time.Millisecond))
	if _, err := c.Write(q); err != nil {
		return ""
	}
	b := make([]byte, 1024)
	n, err := c.Read(b)
	if err != nil || n < 57 {
		return ""
	}
	cant := int(b[56])
	for i := 0; i < cant; i++ {
		o := 57 + i*18
		if o+18 > n {
			break
		}
		nombre := strings.TrimSpace(string(b[o : o+15]))
		suf, flags := b[o+15], binary.BigEndian.Uint16(b[o+16:o+18])
		if suf == 0 && flags&0x8000 == 0 && nombre != "" { // único, no de grupo
			return nombre
		}
	}
	return ""
}

var reTit = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)
var webCli = &http.Client{Timeout: 1800 * time.Millisecond, Transport: &http.Transport{TLSClientConfig: &tls.Config{InsecureSkipVerify: true}, DisableKeepAlives: true},
	CheckRedirect: func(r *http.Request, via []*http.Request) error {
		if len(via) > 2 {
			return http.ErrUseLastResponse
		}
		return nil
	}}

// el título de la página de administración (casi siempre dice qué equipo es) y su ícono
func tituloWeb(ip string, puertos []int) (string, string, string) {
	for _, p := range []int{80, 8080, 443, 8443, 5000, 9000} {
		if !tiene(puertos, p) {
			continue
		}
		esq := "http"
		if p == 443 || p == 8443 {
			esq = "https"
		}
		base := fmt.Sprintf("%s://%s:%d/", esq, ip, p)
		r, err := webCli.Get(base)
		if err != nil {
			continue
		}
		b, _ := io.ReadAll(io.LimitReader(r.Body, 12000))
		r.Body.Close()
		t := ""
		if m := reTit.FindSubmatch(b); m != nil {
			t = corto(limpio(string(m[1])), 70)
		}
		srv := corto(limpio(r.Header.Get("Server")), 40)
		return t, srv, icono(r.Request.URL, b)
	}
	return "", "", ""
}

var reIcono = regexp.MustCompile(`(?is)<link[^>]+rel=["']?[^"'>]*icon[^>]*>`)
var reHref = regexp.MustCompile(`(?is)href=["']?([^"' >]+)`)

// el ícono de la página (favicon), solo del mismo equipo y solo imágenes comunes (nada de SVG, que puede traer código)
func icono(pag *url.URL, html []byte) string {
	cands := []string{}
	if m := reIcono.Find(html); m != nil {
		if h := reHref.FindSubmatch(m); h != nil {
			cands = append(cands, string(h[1]))
		}
	}
	for _, c := range append(cands, "/favicon.ico") {
		u, err := pag.Parse(c)
		if err != nil || u.Hostname() != pag.Hostname() || (u.Scheme != "http" && u.Scheme != "https") {
			continue
		}
		r, err := webCli.Get(u.String())
		if err != nil {
			continue
		}
		b, _ := io.ReadAll(io.LimitReader(r.Body, 24<<10+1))
		r.Body.Close()
		if r.StatusCode != 200 || len(b) > 24<<10 || len(b) < 16 {
			continue
		}
		tipo := ""
		switch {
		case bytes.HasPrefix(b, []byte("\x89PNG")):
			tipo = "png"
		case bytes.HasPrefix(b, []byte{0, 0, 1, 0}):
			tipo = "x-icon"
		case bytes.HasPrefix(b, []byte("GIF8")):
			tipo = "gif"
		case bytes.HasPrefix(b, []byte{0xff, 0xd8, 0xff}):
			tipo = "jpeg"
		default:
			continue
		}
		return "data:image/" + tipo + ";base64," + base64.StdEncoding.EncodeToString(b)
	}
	return ""
}

func tiene(l []int, p int) bool {
	for _, x := range l {
		if x == p {
			return true
		}
	}
	return false
}

func tipoDe(e *Equipo) string {
	t := strings.ToLower(e.Fab + " " + e.Web + " " + e.Servidor + " " + e.Nombre)
	P := func(p int) bool { return tiene(e.Puertos, p) }
	switch {
	case e.Yo:
		return "pc"
	case P(8291) || strings.Contains(t, "mikrotik") || strings.Contains(t, "routeros"):
		return "router"
	case P(37777) || P(554) || P(8000) || strings.Contains(t, "hikvision") || strings.Contains(t, "dahua") || strings.Contains(t, "nvr") || strings.Contains(t, "dvr") || strings.Contains(t, "camera") || strings.Contains(t, "cámara") || strings.Contains(t, "app-webs"):
		return "camara"
	case P(9100) || P(631) || strings.Contains(t, "printer") || strings.Contains(t, "impresora") || strings.Contains(t, "epson") || strings.Contains(t, "brother") || strings.Contains(t, "hewlett") || strings.Contains(t, "laserjet") || strings.Contains(t, "kyocera") || strings.Contains(t, "ricoh"):
		return "impresora"
	case strings.Contains(t, "unifi") || strings.Contains(t, "ubiquiti") || strings.Contains(t, "omada") || strings.Contains(t, "access point") || strings.Contains(t, "ruckus") || strings.Contains(t, "aruba"):
		return "ap"
	case strings.Contains(t, "switch"):
		return "switch"
	case strings.Contains(t, "synology") || strings.Contains(t, "qnap") || strings.Contains(t, "diskstation") || (P(5000) && P(5001)):
		return "nas"
	case P(3389) || P(445) || P(139):
		return "pc"
	case strings.Contains(t, "espressif") || strings.Contains(t, "sonoff") || strings.Contains(t, "tuya") || P(1883):
		return "iot"
	case strings.Contains(t, "privada"):
		return "movil"
	case P(7547) || strings.Contains(t, "router") || strings.Contains(t, "gateway") || strings.Contains(t, "huawei") || strings.Contains(t, "zte") || strings.Contains(t, "sagemcom") || strings.Contains(t, "technicolor") || strings.Contains(t, "tp-link"):
		return "router"
	case strings.Contains(t, "apple"):
		return "pc"
	}
	return "otro"
}

func explorar(ip string, conPuertos bool, extra []int) *Equipo {
	vivo, ms := ping1(ip)
	var mu sync.Mutex
	abiertos := []int{}
	var wg sync.WaitGroup
	for _, p := range []int{80, 443, 554, 445, 22} {
		wg.Add(1)
		go func(p int) {
			defer wg.Done()
			ab, esta := tcp(ip, p, 450*time.Millisecond)
			mu.Lock()
			vivo = vivo || esta
			if ab {
				abiertos = append(abiertos, p)
			}
			mu.Unlock()
		}(p)
	}
	wg.Wait()
	if !vivo {
		return nil
	}
	if conPuertos {
		lista := append([]int{}, PUERTOS...)
		for _, p := range extra { // los de más (--puertos), sin repetir
			if p > 0 && p < 65536 && !tiene(lista, p) {
				lista = append(lista, p)
			}
		}
		for _, p := range lista {
			if tiene([]int{80, 443, 554, 445, 22}, p) {
				continue
			}
			wg.Add(1)
			go func(p int) {
				defer wg.Done()
				if ab, _ := tcp(ip, p, 600*time.Millisecond); ab {
					mu.Lock()
					abiertos = append(abiertos, p)
					mu.Unlock()
				}
			}(p)
		}
		wg.Wait()
	}
	sort.Ints(abiertos)
	e := &Equipo{IP: ip, MS: ms, Puertos: abiertos}
	ctx, cancel := context.WithTimeout(context.Background(), 1200*time.Millisecond)
	if n, err := net.DefaultResolver.LookupAddr(ctx, ip); err == nil && len(n) > 0 {
		ponerNombre(e, strings.TrimSuffix(n[0], "."))
	}
	cancel()
	if generico(e.Nombre) { // sin nombre o con uno que no dice nada («_gateway»): el de NetBIOS
		ponerNombre(e, netbios(ip))
	}
	e.Web, e.Servidor, e.Icono = tituloWeb(ip, abiertos)
	for _, p := range abiertos {
		e.Que = append(e.Que, QUE[p])
	}
	return e
}

var reIP = regexp.MustCompile(`(\d{1,3}(?:\.\d{1,3}){3})`)
var reMAC = regexp.MustCompile(`([0-9A-Fa-f]{1,2}(?:[:-][0-9A-Fa-f]{1,2}){5})`)

func tablaARP() map[string]string {
	out, _ := salida(cmdOculto("arp", "-a"), 8*time.Second)
	if out == "" {
		out, _ = salida(cmdOculto("ip", "neigh"), 5*time.Second)
	}
	t := map[string]string{}
	sc := bufio.NewScanner(strings.NewReader(out))
	for sc.Scan() {
		ln := sc.Text()
		ip, mac := reIP.FindString(ln), reMAC.FindString(ln)
		if ip == "" || mac == "" {
			continue
		}
		ps := regexp.MustCompile(`[:-]`).Split(mac, -1)
		for i := range ps {
			if len(ps[i]) == 1 {
				ps[i] = "0" + ps[i]
			}
		}
		m := strings.ToUpper(strings.Join(ps, ":"))
		if m != "FF:FF:FF:FF:FF:FF" && m != "00:00:00:00:00:00" && !strings.HasPrefix(m, "01:00:5E") {
			t[ip] = m
		}
	}
	return t
}

func misIPs() map[string]bool {
	r := map[string]bool{}
	for _, x := range misRedes() {
		r[x.IP] = true
	}
	return r
}

// encender una compu por la red (la placa tiene que tener Wake-on-LAN activado)
func despertar(mac string) error {
	hw, err := net.ParseMAC(mac)
	if err != nil || len(hw) != 6 {
		return errors.New("MAC inválida")
	}
	p := make([]byte, 0, 102)
	for i := 0; i < 6; i++ {
		p = append(p, 0xff)
	}
	for i := 0; i < 16; i++ {
		p = append(p, hw...)
	}
	destinos := []string{"255.255.255.255:9"}
	for _, r := range misRedes() {
		_, n, _ := net.ParseCIDR(r.Red)
		b := make(net.IP, 4)
		for i := 0; i < 4; i++ {
			b[i] = n.IP.To4()[i] | ^n.Mask[i]
		}
		destinos = append(destinos, b.String()+":9")
	}
	var ultimoErr error
	enviados := 0
	for _, d := range destinos {
		c, err := net.Dial("udp", d)
		if err != nil {
			ultimoErr = err
			continue
		}
		if _, err := c.Write(p); err == nil {
			enviados++
		}
		c.Close()
	}
	if enviados == 0 {
		return ultimoErr
	}
	return nil
}
