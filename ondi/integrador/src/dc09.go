package main

// Receptor SIA DC-09 (avisos de alarma por la red): mensajes SIA-DCS y ADM-CID (Contact ID), con o sin cifrado AES, por TCP y UDP.
// Solo escucha y contesta «recibido» (ACK), como pide la norma. Es el único puerto que abre el integrador, solo si hay una central
// cargada así, y atiende solo a la red del cliente. Un aviso se guarda en el disco antes de contestar que llegó.

import (
	"bufio"
	"crypto/aes"
	"crypto/cipher"
	"encoding/hex"
	"errors"
	"fmt"
	"log"
	"net"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

type oidoDC09 struct {
	g      *gestorInc
	puerto int
	tcp    net.Listener
	udp    net.PacketConn
	mu     sync.Mutex
	ya     map[string]time.Time // cuenta + número + contenido: lo repetido se contesta pero no se anota dos veces
}

func abrirDC09(g *gestorInc, puerto int) (*oidoDC09, error) {
	d := ":" + strconv.Itoa(puerto)
	t, err := net.Listen("tcp", d)
	if err != nil {
		return nil, err
	}
	u, err := net.ListenPacket("udp", d)
	if err != nil {
		t.Close()
		return nil, err
	}
	o := &oidoDC09{g: g, puerto: puerto, tcp: t, udp: u, ya: map[string]time.Time{}}
	go o.porTCP()
	go o.porUDP()
	return o, nil
}

func (o *oidoDC09) cerrar() { o.tcp.Close(); o.udp.Close() }

func (o *oidoDC09) porTCP() {
	cupo := make(chan struct{}, 40)
	for {
		c, err := o.tcp.Accept()
		if errors.Is(err, net.ErrClosed) {
			return
		}
		if err != nil {
			time.Sleep(200 * time.Millisecond)
			continue
		}
		if !redLocal(c.RemoteAddr()) {
			c.Close()
			continue
		}
		select {
		case cupo <- struct{}{}:
		default:
			c.Close()
			continue
		}
		go func() {
			defer func() { c.Close(); <-cupo }()
			r := bufio.NewReaderSize(c, 2048)
			for {
				c.SetDeadline(time.Now().Add(5 * time.Minute))
				b, err := r.ReadSlice('\r') // más de 2 KB sin terminar: se corta
				if err != nil {
					return
				}
				if x := o.recibe(string(b), c.RemoteAddr()); x != "" {
					if _, err := c.Write([]byte(x)); err != nil {
						return
					}
				}
			}
		}()
	}
}

func (o *oidoDC09) porUDP() {
	b := make([]byte, 2048)
	for {
		n, a, err := o.udp.ReadFrom(b)
		if errors.Is(err, net.ErrClosed) {
			return
		}
		if err != nil || !redLocal(a) {
			continue
		}
		if x := o.recibe(string(b[:n]), a); x != "" {
			o.udp.WriteTo([]byte(x), a)
		}
	}
}

// CRC-16 de la norma (polinomio 0x8005 reflejado, arranca en cero)
func crcDC09(s string) uint16 {
	var c uint16
	for i := 0; i < len(s); i++ {
		c ^= uint16(s[i])
		for range 8 {
			if c&1 == 1 {
				c = c>>1 ^ 0xA001
			} else {
				c >>= 1
			}
		}
	}
	return c
}

func enmarcar(s string) string { return fmt.Sprintf("\n%04X%04X%s\r", crcDC09(s), len(s), s) }

type msjDC09 struct {
	ID, Sec, Cab, Cuenta string
	Datos                string // entre corchetes, sin ellos
	Hora                 time.Time
	Cifrado              bool
}

var (
	reDC09  = regexp.MustCompile(`^"(\*?)([A-Z0-9-]{3,10})"(\d{4})((?:R[0-9A-Fa-f]{1,6})?(?:L[0-9A-Fa-f]{1,6})?)#([0-9A-Fa-f]{3,16})\[(.*)$`)
	reHora  = regexp.MustCompile(`_(\d\d:\d\d:\d\d,\d\d-\d\d-\d{4})$`)
	errCRC  = errors.New("llegó dañado")
	errSinK = errors.New("viene cifrado y no tiene la clave cargada, o la clave no es la misma")
)

// separa el marco; clave = la AES de esa cuenta (” = sin cifrar)
func abrirMarco(s string, clave func(cuenta string) string) (m msjDC09, err error) {
	s = strings.TrimRight(strings.TrimLeft(s, "\n"), "\r")
	i := strings.IndexByte(s, '"')
	if i != 8 {
		return m, errCRC
	}
	crc, e1 := strconv.ParseUint(s[:4], 16, 16)
	largo, e2 := strconv.ParseUint(s[4:8], 16, 16)
	s = s[8:]
	if e1 != nil || e2 != nil || int(largo) != len(s) || uint16(crc) != crcDC09(s) {
		return m, errCRC
	}
	p := reDC09.FindStringSubmatch(s)
	if p == nil {
		return m, errors.New("no se entiende")
	}
	m = msjDC09{ID: p[2], Sec: p[3], Cab: p[4], Cuenta: strings.ToUpper(p[5]), Cifrado: p[1] == "*"}
	resto := p[6]
	if m.Cifrado {
		if resto, err = descifrar(clave(m.Cuenta), resto); err != nil {
			return
		}
	}
	if h := reHora.FindStringSubmatch(resto); h != nil {
		m.Hora, _ = time.Parse("15:04:05 01-02-2006", strings.Replace(h[1], ",", " ", 1)) // con la coma, Go la toma por decimales de segundo
		resto = resto[:len(resto)-len(h[0])]
	}
	j := strings.IndexByte(resto, ']')
	if j < 0 {
		return m, errors.New("no se entiende")
	}
	m.Datos = resto[:j]
	return
}

func bloque(clave string) (cipher.Block, error) {
	k, err := hex.DecodeString(strings.TrimSpace(clave))
	if err != nil || len(k) != 16 && len(k) != 24 && len(k) != 32 {
		return nil, errSinK
	}
	return aes.NewCipher(k)
}

func descifrar(clave, h string) (string, error) {
	b, err := bloque(clave)
	if err != nil {
		return "", err
	}
	t, err := hex.DecodeString(h)
	if err != nil || len(t) == 0 || len(t)%16 != 0 {
		return "", errSinK
	}
	cipher.NewCBCDecrypter(b, make([]byte, 16)).CryptBlocks(t, t)
	s := string(t)
	i := strings.IndexByte(s, '|') // el relleno va adelante y nunca lleva | [ ]
	if i < 0 || !reHora.MatchString(s) {
		return "", errSinK
	}
	return s[i+1:], nil
}

// relleno + '|' + contenido, en bloques de 16
func cifrar(clave, s string) (string, error) {
	b, err := bloque(clave)
	if err != nil {
		return "", err
	}
	s = "|" + s
	r := 16 - len(s)%16
	t := []byte(strings.Map(func(c rune) rune {
		if c == '|' || c == '[' || c == ']' {
			return 'x'
		}
		return c
	}, uidInc())[:r] + s)
	cipher.NewCBCEncrypter(b, make([]byte, 16)).CryptBlocks(t, t)
	return strings.ToUpper(hex.EncodeToString(t)), nil
}

func (o *oidoDC09) recibe(s string, de net.Addr) string {
	g := o.g
	g.mu.Lock()
	defer g.mu.Unlock()
	busca := func(cta string) *CentralInc {
		for i := range g.cfg.Centrales {
			if x := &g.cfg.Centrales[i]; x.Via == "dc09" && strings.EqualFold(x.Cuenta, cta) {
				return x
			}
		}
		return nil
	}
	m, err := abrirMarco(s, func(c string) string {
		if x := busca(c); x != nil {
			return x.Clave
		}
		return ""
	})
	if err == errCRC { // la norma: lo dañado no se contesta, así la central lo repite
		return ""
	}
	ip, _, _ := net.SplitHostPort(de.String())
	x := busca(m.Cuenta)
	if m.Cuenta != "" && x == nil { // no se contesta «recibido» a quien nadie está mirando
		if len(g.ajenas) < 20 {
			g.ajenas[m.Cuenta] = ip
		}
		return nak()
	}
	if x == nil {
		return ""
	}
	if x.IP != "" && x.IP != ip { // la dirección de la central está cargada: otra no puede hablar por ella
		log.Printf("Incendio: %s habló por la cuenta %s, que es de %s: se descarta", ip, m.Cuenta, x.IP)
		return nak()
	}
	e := g.de(x.ID)
	if err == nil && x.Cifra && !m.Cifrado {
		err = errors.New("llegó sin cifrar y la central tiene clave cargada")
	}
	if err != nil {
		if e.Error != err.Error() {
			e.Error = err.Error()
			g.ya()
		}
		return nak()
	}
	if m.Cifrado { // la hora evita que alguien repita un mensaje viejo
		if d := time.Since(m.Hora); d > 40*time.Second || d < -20*time.Second {
			e.Error = "el reloj de la central está corrido: se le mandó la hora"
			return nak()
		}
	}
	delete(g.ajenas, m.Cuenta)
	g.habla(x.ID)
	if m.ID != "NULL" {
		k := m.Cuenta + m.Sec + m.Datos
		for q, t := range o.ya {
			if time.Since(t) > time.Minute {
				delete(o.ya, q)
			}
		}
		if _, rep := o.ya[k]; !rep {
			L, entiende := entender(m)
			if !entiende {
				return contesta("DUH", m, x.Clave)
			}
			for _, c := range L {
				g.aplicar(x.ID, c)
			}
			if err := g.guardar(); err != nil { // sin guardar no se dice «recibido»
				log.Print("Incendio: no se pudo guardar: ", err)
				return nak()
			}
			o.ya[k] = time.Now()
		}
	}
	return contesta("ACK", m, x.Clave)
}

func nak() string {
	return enmarcar(`"NAK"0000R0L0A0[]` + time.Now().UTC().Format("_15:04:05,01-02-2006"))
}

func contesta(q string, m msjDC09, clave string) string {
	cab := m.Cab
	if !strings.Contains(cab, "L") {
		cab += "L0"
	}
	if m.Cifrado {
		if c, err := cifrar(clave, "]"+time.Now().UTC().Format("_15:04:05,01-02-2006")); err == nil {
			return enmarcar(`"*` + q + `"` + m.Sec + cab + "#" + m.Cuenta + "[" + c)
		}
	}
	return enmarcar(`"` + q + `"` + m.Sec + cab + "#" + m.Cuenta + "[]")
}

// lo que dice un aviso
type dichoInc struct {
	Cond CondInc
	Que  string // abre · cierra · aviso
}

func (g *gestorInc) aplicar(id string, d dichoInc) {
	switch d.Que {
	case "abre":
		g.abre(id, d.Cond)
	case "cierra":
		if !g.cierra(id, d.Cond.K) { // se restauró algo que no vimos abrir: queda anotado igual
			d.Cond.Texto += " (restaurado)"
			g.anota(EventoInc{Central: id, Que: "aviso", Clase: cAviso, Zona: d.Cond.Zona, Punto: d.Cond.Punto, Texto: d.Cond.Texto, Codigo: d.Cond.Codigo})
		}
	default:
		g.anota(EventoInc{Central: id, Que: "aviso", Clase: cAviso, Zona: d.Cond.Zona, Punto: d.Cond.Punto, Texto: d.Cond.Texto, Codigo: d.Cond.Codigo})
	}
}

var reCID = regexp.MustCompile(`^(?:#[0-9A-Fa-f]+)?\|?([136])([1-9][0-9A-Fa-f]{2}) ?([0-9A-Fa-f]{2}) ?([0-9A-Fa-f]{3})`)
var reSIA = regexp.MustCompile(`^([A-Z]{2})([0-9A-Fa-f]{0,6})$`)

func entender(m msjDC09) ([]dichoInc, bool) {
	switch m.ID {
	case "ADM-CID":
		p := reCID.FindStringSubmatch(m.Datos)
		if p == nil {
			return nil, false
		}
		return []dichoInc{deCID(p[1], p[2], p[3], p[4])}, true
	case "SIA-DCS":
		i := strings.IndexByte(m.Datos, '|')
		if i < 0 {
			return nil, m.Datos == ""
		}
		return deSIA(m.Datos[i+1:])
	}
	return nil, false
}

func clasCID(c string) (string, string) {
	t := map[string]string{"110": "Alarma de incendio", "111": "Alarma de humo", "112": "Alarma por combustión", "113": "Alarma por flujo de agua", "114": "Alarma por temperatura", "115": "Pulsador de incendio", "116": "Alarma en ducto", "117": "Alarma por llama", "118": "Alarma de incendio cercana",
		"151": "Alarma de gas", "162": "Alarma de monóxido de carbono", "200": "Supervisión de incendio", "201": "Presión de agua baja", "202": "CO₂ bajo", "203": "Válvula de agua", "204": "Nivel de agua bajo", "205": "Bomba en marcha", "206": "Falla de la bomba",
		"300": "Falla del sistema", "301": "Sin corriente eléctrica", "302": "Batería baja", "305": "La central se reinició", "309": "Falla de la prueba de batería", "310": "Falla a tierra", "311": "Batería ausente o agotada", "320": "Falla de sirena o relé", "321": "Falla de sirena 1", "322": "Falla de sirena 2",
		"330": "Falla de un módulo", "331": "Lazo abierto", "332": "Lazo en corto", "350": "Falla de comunicación de la central", "354": "La central no pudo avisar", "373": "Falla del circuito de incendio", "380": "Falla de un detector", "381": "Sin señal de un detector", "382": "Falta un detector", "384": "Batería baja de un detector", "393": "Detector sucio",
		"570": "Zona anulada", "571": "Zona de incendio anulada", "601": "Prueba manual", "602": "Prueba periódica", "604": "Prueba de incendio", "607": "Modo prueba"}[c]
	o := func(d string) string {
		if t == "" {
			return d
		}
		return t
	}
	switch {
	case c[:2] == "11" || c == "151" || c == "162":
		return cAlarma, o("Alarma de incendio")
	case c[0] == '2':
		return cSup, o("Supervisión")
	case c[0] == '3':
		return cFalla, o("Falla")
	case c == "570" || c == "571" || c == "607" || c == "604":
		return cSup, o("Supervisión")
	}
	return cAviso, o("Aviso " + c)
}

func deCID(q, c, area, zona string) dichoInc {
	cl, t := clasCID(c)
	z := strings.TrimLeft(zona, "0")
	d := dichoInc{Que: "abre", Cond: CondInc{K: "c" + c + "." + area + "." + zona, Clase: cl, Zona: z, Texto: t, Codigo: "E" + c}}
	if a := strings.TrimLeft(area, "0"); a != "" {
		d.Cond.Punto = "Área " + a
	}
	if q == "3" {
		d.Que = "cierra"
		d.Cond.Codigo = "R" + c
	}
	if cl == cAviso {
		d.Que = "aviso"
	}
	return d
}

// códigos SIA de incendio, calor, agua, rociadores, gas y del propio sistema: letra de lo que pasa → qué es
var gruSIA = map[string]string{"F": "incendio", "K": "temperatura", "S": "rociadores", "W": "flujo de agua", "G": "gas"}
var parSIA = map[string][3]string{ // código → clase, texto, código que lo abrió ('' = él mismo lo abre)
	"AT": {cFalla, "Sin corriente eléctrica"}, "AR": {cFalla, "Sin corriente eléctrica", "AT"}, "YT": {cFalla, "Batería baja"}, "YR": {cFalla, "Batería baja", "YT"}, "YM": {cFalla, "Batería ausente"},
	"YC": {cFalla, "Falla de comunicación de la central"}, "YK": {cFalla, "Falla de comunicación de la central", "YC"}, "YP": {cFalla, "Falla de la fuente"}, "YQ": {cFalla, "Falla de la fuente", "YP"}, "YA": {cFalla, "Falla de sirena"}, "YH": {cFalla, "Falla de sirena", "YA"},
	"ET": {cFalla, "Falla de un módulo"}, "ER": {cFalla, "Falla de un módulo", "ET"}, "TA": {cFalla, "Sabotaje"}, "TR": {cFalla, "Sabotaje", "TA"}, "TS": {cSup, "Modo prueba"}, "TE": {cSup, "Modo prueba", "TS"},
}

func deSIA(s string) ([]dichoInc, bool) {
	out, area := []dichoInc{}, ""
	if s != "" && (s[0] == 'N' || s[0] == 'O') {
		s = s[1:]
	}
	if i := strings.IndexByte(s, ']'); i >= 0 {
		s = s[:i]
	}
	nota := "" // nombre de la zona: FA005*'Depósito'NM o FA005^Depósito^
	if i := strings.IndexAny(s, "*^"); i >= 0 {
		nota = strings.TrimSpace(strings.Trim(strings.TrimSuffix(s[i+1:], "NM"), "'^ "))
		s = s[:i]
	}
	for _, b := range strings.Split(s, "/") {
		for { // modificadores en minúscula: ri = área, ti/da/id/pi = hora, fecha, usuario, módulo
			if len(b) >= 3 && b[0] >= 'a' && b[0] <= 'z' && b[1] >= 'a' && b[1] <= 'z' {
				j := 2
				for j < len(b) && !(b[j] >= 'A' && b[j] <= 'Z' && (j+1 < len(b) && b[j+1] >= 'A' && b[j+1] <= 'Z')) && !(b[j] >= 'a' && b[j] <= 'z') {
					j++
				}
				if b[:2] == "ri" {
					area = strings.TrimLeft(b[2:j], "0")
				}
				b = b[j:]
				continue
			}
			break
		}
		if b == "" {
			continue
		}
		p := reSIA.FindStringSubmatch(b)
		if p == nil {
			continue
		}
		c, z := p[1], strings.TrimLeft(p[2], "0")
		d := dichoInc{Que: "aviso", Cond: CondInc{Clase: cAviso, Zona: z, Texto: "Aviso " + c, Codigo: c}}
		abrio := c
		if x, hay := parSIA[c]; hay {
			d.Cond.Clase, d.Cond.Texto, d.Que = x[0], x[1], "abre"
			if x[2] != "" {
				abrio, d.Que = x[2], "cierra"
			}
		} else if n := gruSIA[c[:1]]; n != "" {
			g := c[:1]
			switch c[1] {
			case 'A':
				d.Cond.Clase, d.Cond.Texto, d.Que = cAlarma, "Alarma de "+n, "abre"
			case 'H', 'R': // H restauró la alarma; R, la zona entera
				d.Cond.Clase, d.Cond.Texto, d.Que, abrio = cAlarma, "Alarma de "+n, "cierra", g+"A"
			case 'T':
				d.Cond.Clase, d.Cond.Texto, d.Que = cFalla, "Falla de "+n, "abre"
			case 'J':
				d.Cond.Clase, d.Cond.Texto, d.Que, abrio = cFalla, "Falla de "+n, "cierra", g+"T"
			case 'S':
				d.Cond.Clase, d.Cond.Texto, d.Que = cSup, "Supervisión de "+n, "abre"
			case 'V':
				d.Cond.Clase, d.Cond.Texto, d.Que, abrio = cSup, "Supervisión de "+n, "cierra", g+"S"
			case 'B':
				d.Cond.Clase, d.Cond.Texto, d.Que = cSup, "Zona anulada", "abre"
			case 'U':
				d.Cond.Clase, d.Cond.Texto, d.Que, abrio = cSup, "Zona anulada", "cierra", g+"B"
			case 'X':
				d.Cond.Texto = "Prueba de " + n
			}
		} else if c == "RP" || c == "RX" {
			d.Cond.Texto = "Prueba periódica"
		}
		if nota != "" {
			d.Cond.Texto += " · " + txtInc(nota, 60)
		}
		if area != "" {
			d.Cond.Punto = "Área " + area
		}
		d.Cond.K = "s" + abrio + "." + area + "." + z
		out = append(out, d)
	}
	return out, len(out) > 0
}

func txtInc(s string, n int) string { // lo que manda la central se guarda como texto simple
	r := []rune(strings.Map(func(c rune) rune {
		if c < 32 || c == 127 || c == 0xFFFD {
			return -1
		}
		return c
	}, strings.ToValidUTF8(s, "")))
	return string(r[:min(n, len(r))])
}
