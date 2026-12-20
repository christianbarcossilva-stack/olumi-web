// Bonjour / mDNS (RFC 6762 y 6763), 1.7.2: el nombre que le puso el dueño, el modelo y los servicios de los equipos que se
// anuncian así: iPhone, iPad, Mac, Apple TV, Android TV, Chromecast, impresoras, HomeKit. Un iPhone bloqueado no contesta el
// ping ni tiene puertos abiertos, pero sí contesta mDNS (como hace con AirDrop o la pantalla compartida).
//   - Por multicast a 224.0.0.251:5353, mientras se recorre la red: desde un puerto cualquiera (los equipos contestan
//     directo a ese puerto, «legacy unicast», así no hace falta el 5353, que en la Mac es de mDNSResponder) y, si se
//     puede compartir el 5353 (SO_REUSEADDR/SO_REUSEPORT, como hace Go en ListenMulticastUDP), también desde ahí. Por
//     cada placa de la red (no solo la de internet).
//   - Por IP, al terminar el recorrido: la misma pregunta directo a IP:5353, con el PTR inverso «4.3.2.1.in-addr.arpa»,
//     que iOS contesta aunque esté bloqueado. Sin permisos de administrador en Windows, Mac ni Linux.
//
// Lo que se pregunta y lo que se saca: el nombre del equipo (la instancia de _companion-link, _device-info, _airplay…, o
// el host «Christians-iPhone.local»), el modelo del TXT (model=iPhone18,2 de _device-info, rpMd de _companion-link, am
// de _raop, md de Chromecast y HomeKit, ty o product de las impresoras) y la lista de servicios. Los textos pasan por limpio().
package main

import (
	"crypto/rand"
	"encoding/binary"
	"errors"
	"net"
	"sort"
	"strings"
	"sync"
	"time"
)

// Bonjour: lo que dijo un equipo por mDNS
type Bonjour struct {
	Nombre    string   // el que le puso el dueño («iPhone de Christian»)
	Host      string   // su nombre en la red, sin «.local» («Christians-iPhone»)
	Modelo    string   // el identificador del fabricante (iPhone18,2, MacBookAir10,1, Chromecast…)
	Servicios []string // _companion-link._tcp, _airplay._tcp…
}

// los servicios que se preguntan
var servBonjour = []string{"_companion-link._tcp", "_apple-mobdev2._tcp", "_rdlink._tcp", "_device-info._tcp", "_airplay._tcp", "_raop._tcp",
	"_googlecast._tcp", "_androidtvremote2._tcp", "_hap._tcp", "_homekit._tcp", "_printer._tcp", "_ipp._tcp", "_ipps._tcp", "_pdl-datastream._tcp",
	"_scanner._tcp", "_uscan._tcp", "_smb._tcp", "_afpovertcp._tcp", "_adisk._tcp", "_sftp-ssh._tcp", "_ssh._tcp", "_http._tcp",
	"_spotify-connect._tcp", "_sleep-proxy._udp", "_matter._tcp", "_amzn-wplay._tcp"}

// el orden en que se toma el nombre del dueño: el de los servicios de Apple primero (son el nombre del equipo)
var ordenNombre = []string{"_companion-link._tcp", "_rdlink._tcp", "_airplay._tcp", "_raop._tcp", "_device-info._tcp", "_googlecast._tcp", "_androidtvremote2._tcp", "_hap._tcp", "_printer._tcp", "_ipp._tcp", "_ipps._tcp", "_smb._tcp", "_afpovertcp._tcp", "_spotify-connect._tcp", "_http._tcp"}

// las claves del TXT que traen el modelo, en orden
var clavesModelo = []string{"model", "rpMd", "am", "md", "ty", "product", "usb_MDL"}

// ----- el mensaje DNS -----

type pregMDNS struct {
	nombre []string
	tipo   uint16
}

const (
	dnsA   = 1
	dnsPTR = 12
	dnsTXT = 16
	dnsSRV = 33
)

func ponerNombreDNS(b []byte, n []string) []byte {
	for _, l := range n {
		if len(l) > 63 {
			l = l[:63]
		}
		b = append(b, byte(len(l)))
		b = append(b, l...)
	}
	return append(b, 0)
}

func etiquetas(s string) []string { return strings.Split(strings.TrimSuffix(s, "."), ".") }

func armarMDNS(id uint16, qs []pregMDNS) []byte {
	b := make([]byte, 12, 512)
	binary.BigEndian.PutUint16(b[0:], id)
	binary.BigEndian.PutUint16(b[4:], uint16(len(qs)))
	for _, q := range qs {
		b = ponerNombreDNS(b, q.nombre)
		b = binary.BigEndian.AppendUint16(b, q.tipo)
		b = binary.BigEndian.AppendUint16(b, 1) // IN
	}
	return b
}

// el PTR inverso de una IP: 20.0.168.192.in-addr.arpa
func inversa(ip string) []string {
	p := strings.Split(ip, ".")
	return []string{p[3], p[2], p[1], p[0], "in-addr", "arpa"}
}

// las preguntas de siempre, y el PTR inverso si va a una IP
func preguntasMDNS(ip string) []pregMDNS {
	qs := []pregMDNS{{etiquetas("_services._dns-sd._udp.local"), dnsPTR}}
	if ip != "" {
		qs = append([]pregMDNS{{inversa(ip), dnsPTR}}, qs...)
	}
	for _, s := range servBonjour {
		qs = append(qs, pregMDNS{etiquetas(s + ".local"), dnsPTR})
	}
	return qs
}

type rrMDNS struct {
	nombre []string
	tipo   uint16
	ttl    uint32
	datos  []byte
	off    int // dónde empiezan los datos en el mensaje (los nombres de adentro pueden apuntar a cualquier parte)
}

var errDNS = errors.New("mensaje DNS roto")

// leerNombreDNS: un nombre con compresión (punteros), sin vueltas infinitas
func leerNombreDNS(m []byte, off int) ([]string, int, error) {
	var n []string
	fin, saltos := -1, 0
	for {
		if off >= len(m) {
			return nil, 0, errDNS
		}
		l := int(m[off])
		switch {
		case l == 0:
			if fin < 0 {
				fin = off + 1
			}
			return n, fin, nil
		case l&0xC0 == 0xC0:
			if off+1 >= len(m) || saltos > 30 {
				return nil, 0, errDNS
			}
			if fin < 0 {
				fin = off + 2
			}
			off = int(binary.BigEndian.Uint16(m[off:]) & 0x3FFF)
			saltos++
		case l&0xC0 != 0:
			return nil, 0, errDNS
		default:
			if off+1+l > len(m) || len(n) > 40 {
				return nil, 0, errDNS
			}
			n = append(n, string(m[off+1:off+1+l]))
			off += 1 + l
		}
	}
}

// leerMDNS: las respuestas de un mensaje (respuestas, autoridad y adicionales); las preguntas se saltean
func leerMDNS(m []byte) ([]rrMDNS, error) {
	if len(m) < 12 || m[2]&0x80 == 0 { // solo respuestas (QR = 1)
		return nil, errDNS
	}
	qd, n := int(binary.BigEndian.Uint16(m[4:])), int(binary.BigEndian.Uint16(m[6:]))+int(binary.BigEndian.Uint16(m[8:]))+int(binary.BigEndian.Uint16(m[10:]))
	off := 12
	for i := 0; i < qd; i++ {
		_, o, err := leerNombreDNS(m, off)
		if err != nil || o+4 > len(m) {
			return nil, errDNS
		}
		off = o + 4
	}
	var out []rrMDNS
	for i := 0; i < n && i < 200; i++ {
		nom, o, err := leerNombreDNS(m, off)
		if err != nil || o+10 > len(m) {
			return out, errDNS
		}
		r := rrMDNS{nombre: nom, tipo: binary.BigEndian.Uint16(m[o:]), ttl: binary.BigEndian.Uint32(m[o+4:])}
		l := int(binary.BigEndian.Uint16(m[o+8:]))
		if o+10+l > len(m) {
			return out, errDNS
		}
		r.off, r.datos = o+10, m[o+10:o+10+l]
		out = append(out, r)
		off = o + 10 + l
	}
	return out, nil
}

func txtMDNS(d []byte) map[string]string {
	t := map[string]string{}
	for i := 0; i < len(d); {
		l := int(d[i])
		if i+1+l > len(d) {
			break
		}
		k, v, _ := strings.Cut(string(d[i+1:i+1+l]), "=")
		if k != "" {
			if _, ya := t[k]; !ya {
				t[k] = v
			}
		}
		i += 1 + l
	}
	return t
}

func clave(n []string) string { return strings.ToLower(strings.Join(n, ".")) }

// el servicio de una instancia «Nombre._servicio._tcp.local»: («Nombre», «_servicio._tcp»)
func instancia(n []string) (string, string) {
	if len(n) < 4 || !strings.EqualFold(n[len(n)-1], "local") || !strings.HasPrefix(n[len(n)-3], "_") {
		return "", ""
	}
	return strings.Join(n[:len(n)-3], "."), strings.ToLower(n[len(n)-3] + "." + n[len(n)-2])
}

// ----- juntar lo que llega -----

type colectaMDNS struct {
	sync.Mutex
	hostIP map[string]string            // host.local → IP (registros A)
	instH  map[string]string            // clave de la instancia → host.local (SRV)
	instDe map[string]string            // clave de la instancia → la IP que mandó el paquete (si no hay SRV ni A)
	inst   map[string][]string          // clave → nombre completo de la instancia
	txt    map[string]map[string]string // clave → TXT
	tipos  map[string]map[string]bool   // IP que mandó → servicios (enumeración _services._dns-sd)
	inv    map[string]string            // IP → host.local (PTR inverso)
	nomH   map[string]string            // host.local en minúsculas → como lo escribe el equipo
	pedido map[string]bool              // instancias a las que ya se les pidió el _device-info
}

func nuevaColecta() *colectaMDNS {
	return &colectaMDNS{hostIP: map[string]string{}, instH: map[string]string{}, instDe: map[string]string{}, inst: map[string][]string{},
		txt: map[string]map[string]string{}, tipos: map[string]map[string]bool{}, inv: map[string]string{}, nomH: map[string]string{}, pedido: map[string]bool{}}
}

// paquete: suma lo que trae un mensaje que mandó la IP «de». Devuelve las instancias nuevas sin modelo, para pedirles el
// _device-info (iOS lo manda solo como adicional, a veces no entra)
func (c *colectaMDNS) paquete(m []byte, de string) [][]string {
	rrs, _ := leerMDNS(m)
	c.Lock()
	defer c.Unlock()
	var pedir [][]string
	for _, r := range rrs {
		k := clave(r.nombre)
		switch r.tipo {
		case dnsA:
			if len(r.datos) == 4 {
				c.hostIP[k] = net.IP(r.datos).String()
			}
		case dnsPTR:
			d, _, err := leerNombreDNS(m, r.off)
			if err != nil {
				continue
			}
			switch {
			case len(r.nombre) == 6 && strings.EqualFold(r.nombre[4], "in-addr") && strings.EqualFold(r.nombre[5], "arpa"):
				c.inv[r.nombre[3]+"."+r.nombre[2]+"."+r.nombre[1]+"."+r.nombre[0]] = clave(d)
				c.nomH[clave(d)] = strings.Join(d, ".")
			case k == "_services._dns-sd._udp.local":
				if len(d) == 3 {
					if c.tipos[de] == nil {
						c.tipos[de] = map[string]bool{}
					}
					c.tipos[de][strings.ToLower(d[0]+"."+d[1])] = true
				}
			default:
				if n, s := instancia(d); n != "" && s != "" {
					ki := clave(d)
					if _, ya := c.inst[ki]; !ya {
						c.inst[ki], c.instDe[ki] = d, de
						if s != "_apple-mobdev2._tcp" && s != "_device-info._tcp" && !c.pedido[strings.ToLower(n)] {
							c.pedido[strings.ToLower(n)] = true
							pedir = append(pedir, append(append([]string{}, d[:len(d)-3]...), "_device-info", "_tcp", "local"))
						}
					}
				}
			}
		case dnsSRV:
			if len(r.datos) > 6 {
				if d, _, err := leerNombreDNS(m, r.off+6); err == nil {
					c.instH[k] = clave(d)
					c.nomH[clave(d)] = strings.Join(d, ".")
					if _, ya := c.inst[k]; !ya {
						c.inst[k], c.instDe[k] = r.nombre, de
					}
				}
			}
		case dnsTXT:
			if n, _ := instancia(r.nombre); n != "" {
				c.txt[k] = txtMDNS(r.datos)
				if _, ya := c.inst[k]; !ya {
					c.inst[k], c.instDe[k] = r.nombre, de
				}
			}
		}
	}
	return pedir
}

// equipos: lo juntado, por IP
func (c *colectaMDNS) equipos() map[string]*Bonjour {
	c.Lock()
	defer c.Unlock()
	out := map[string]*Bonjour{}
	de := func(ip string) *Bonjour {
		if out[ip] == nil {
			out[ip] = &Bonjour{}
		}
		return out[ip]
	}
	nombres := map[string]map[string]string{} // IP → servicio → nombre
	for ip, h := range c.inv {
		de(ip).Host = h
	}
	for ip, ts := range c.tipos {
		for s := range ts {
			de(ip).Servicios = append(de(ip).Servicios, s)
		}
	}
	porNom := map[string]string{} // el nombre de la instancia → su host (el _device-info no trae SRV: es el mismo equipo)
	for k, n := range c.inst {
		if nom, _ := instancia(n); c.instH[k] != "" {
			porNom[strings.ToLower(nom)+"|"+c.instDe[k]] = c.instH[k] // primero el que vino de la misma IP (hay muchos «iPhone»)
			porNom[strings.ToLower(nom)] = c.instH[k]
		}
	}
	for k, n := range c.inst {
		nom, s := instancia(n)
		h := c.instH[k]
		if h == "" {
			if h = porNom[strings.ToLower(nom)+"|"+c.instDe[k]]; h == "" {
				h = porNom[strings.ToLower(nom)]
			}
		}
		ip := c.hostIP[h]
		if ip == "" {
			ip = c.instDe[k]
		}
		if ip == "" || s == "" {
			continue
		}
		b := de(ip)
		if s != "_device-info._tcp" { // es la ficha del equipo, no un servicio
			b.Servicios = append(b.Servicios, s)
		}
		if h != "" && b.Host == "" && c.hostIP[h] == ip {
			b.Host = h
		}
		if t := c.txt[k]; t != nil {
			for _, x := range clavesModelo {
				if v := limpio(t[x]); v != "" && b.Modelo == "" {
					b.Modelo = strings.TrimSpace(strings.Trim(v, "()"))
					break
				}
			}
			if v := limpio(t["fn"]); v != "" && s == "_googlecast._tcp" { // Chromecast: el nombre que le puso el dueño
				nom = v
			}
		}
		if s == "_raop._tcp" { // «A0B1C2D3E4F5@Living»
			if _, d, ok := strings.Cut(nom, "@"); ok {
				nom = d
			}
		}
		if s == "_apple-mobdev2._tcp" || s == "_sleep-proxy._udp" || s == "_matter._tcp" { // «a0:b1:…@fe80::…», «70-35-60-63.1 Sala», códigos
			continue
		}
		if nombres[ip] == nil {
			nombres[ip] = map[string]string{}
		}
		if _, ya := nombres[ip][s]; !ya {
			nombres[ip][s] = limpio(nom)
		}
	}
	for ip, b := range out {
		for _, s := range ordenNombre {
			if n := nombres[ip][s]; n != "" {
				b.Nombre = n
				break
			}
		}
		if h := c.nomH[b.Host]; h != "" {
			b.Host = h
		}
		b.Host = strings.TrimSuffix(strings.TrimSuffix(b.Host, "."), ".local")
		if b.Host != "" {
			b.Host = limpio(b.Host)
		}
		sort.Strings(b.Servicios)
		u := b.Servicios[:0]
		for i, s := range b.Servicios {
			if i == 0 || s != b.Servicios[i-1] {
				u = append(u, s)
			}
		}
		b.Servicios = u
		if b.Nombre == "" && b.Host == "" && b.Modelo == "" && len(b.Servicios) == 0 {
			delete(out, ip)
		}
	}
	return out
}

// ----- preguntar -----

var grupoMDNS = &net.UDPAddr{IP: net.IPv4(224, 0, 0, 251), Port: 5353}

// bonjour: pregunta durante «espera»: por multicast (si multicast) y directo a cada IP de «ips». Devuelve lo que contestó
// cada IP (sin las de esta compu).
func bonjour(ips []string, espera time.Duration, multicast bool) map[string]*Bonjour {
	c := nuevaColecta()
	fin := time.Now().Add(espera)
	var wg sync.WaitGroup
	uni, err := net.ListenUDP("udp4", &net.UDPAddr{})
	if err != nil {
		return map[string]*Bonjour{}
	}
	leer := func(s *net.UDPConn, responder bool) {
		defer wg.Done()
		defer s.Close()
		buf := make([]byte, 9000)
		s.SetReadDeadline(fin)
		for {
			n, de, err := s.ReadFromUDP(buf)
			if err != nil {
				return
			}
			pedir := c.paquete(buf[:n], de.IP.String())
			if responder && len(pedir) > 0 && time.Until(fin) > 150*time.Millisecond {
				qs := []pregMDNS{}
				for _, p := range pedir {
					qs = append(qs, pregMDNS{p, dnsTXT})
				}
				s.WriteToUDP(armarMDNS(idAzar(), qs), &net.UDPAddr{IP: de.IP, Port: 5353})
			}
		}
	}
	wg.Add(1)
	go leer(uni, true)
	if multicast {
		for _, ifi := range placasMulticast() {
			ifi := ifi
			if s, err := net.ListenMulticastUDP("udp4", &ifi, grupoMDNS); err == nil { // el 5353 compartido (si se puede)
				wg.Add(1)
				go leer(s, false)
				s.WriteToUDP(armarMDNS(0, preguntasMDNS("")), grupoMDNS)
			}
			// «legacy unicast»: desde un puerto cualquiera que sale por esta placa; contestan directo a ese puerto
			if s, err := net.ListenMulticastUDP("udp4", &ifi, &net.UDPAddr{IP: grupoMDNS.IP}); err == nil {
				wg.Add(1)
				go leer(s, true)
				for i := 0; i < 2; i++ {
					s.WriteToUDP(armarMDNS(idAzar(), preguntasMDNS("")), grupoMDNS)
				}
			}
		}
	}
	yo := misIPs()
	for i, ip := range ips {
		if x := net.ParseIP(ip).To4(); x == nil || yo[ip] {
			continue
		}
		uni.WriteToUDP(armarMDNS(idAzar(), preguntasMDNS(ip)), &net.UDPAddr{IP: net.ParseIP(ip), Port: 5353})
		if i%64 == 63 {
			time.Sleep(15 * time.Millisecond) // sin llenar la cola de la placa
		}
	}
	wg.Wait()
	out := c.equipos()
	for ip := range out {
		if yo[ip] {
			delete(out, ip)
		}
	}
	return out
}

func idAzar() uint16 {
	b := make([]byte, 2)
	rand.Read(b)
	return binary.BigEndian.Uint16(b) | 1
}

// juntarBonjour: lo de la pregunta directa y lo del multicast (completa lo que falte y junta los servicios)
func juntarBonjour(a, b map[string]*Bonjour) map[string]*Bonjour {
	if a == nil {
		a = map[string]*Bonjour{}
	}
	for ip, y := range b {
		x := a[ip]
		if x == nil {
			a[ip] = y
			continue
		}
		if x.Nombre == "" {
			x.Nombre = y.Nombre
		}
		if x.Host == "" {
			x.Host = y.Host
		}
		if x.Modelo == "" {
			x.Modelo = y.Modelo
		}
		for _, s := range y.Servicios {
			if !contiene(x.Servicios, s) {
				x.Servicios = append(x.Servicios, s)
			}
		}
		sort.Strings(x.Servicios)
	}
	return a
}

func contiene(l []string, s string) bool {
	for _, x := range l {
		if x == s {
			return true
		}
	}
	return false
}
