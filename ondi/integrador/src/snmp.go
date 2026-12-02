package main

// SNMP v2c, escrito a mano (sin dependencias): alcanza con GetBulk para recorrer tablas y Get para valores sueltos.
// Solo lee. La comunidad viene de Ondi en la configuración y no se guarda en disco.

import (
	"errors"
	"fmt"
	"math/rand"
	"net"
	"strconv"
	"strings"
	"time"
)

type OID []uint32

func parseOID(s string) OID {
	var o OID
	for _, p := range strings.Split(strings.Trim(s, "."), ".") {
		n, _ := strconv.ParseUint(p, 10, 32)
		o = append(o, uint32(n))
	}
	return o
}

func (o OID) String() string {
	b := make([]string, len(o))
	for i, n := range o {
		b[i] = strconv.FormatUint(uint64(n), 10)
	}
	return strings.Join(b, ".")
}

func (o OID) dentroDe(base OID) bool {
	if len(o) <= len(base) {
		return false
	}
	for i := range base {
		if o[i] != base[i] {
			return false
		}
	}
	return true
}

func cmpOID(a, b OID) int {
	for i := 0; i < len(a) && i < len(b); i++ {
		if a[i] != b[i] {
			if a[i] < b[i] {
				return -1
			}
			return 1
		}
	}
	return len(a) - len(b)
}

// lo que devuelve el equipo: número, texto/bytes u OID
type Valor struct {
	Tipo  byte
	Num   uint64
	Bytes []byte
	OID   OID
}

func (v Valor) Texto() string {
	if v.Tipo == 0x04 {
		return strings.TrimRight(strings.ToValidUTF8(string(v.Bytes), ""), "\x00 \r\n")
	}
	if v.Tipo == 0x06 {
		return v.OID.String()
	}
	if v.Tipo == 0x40 && len(v.Bytes) == 4 {
		return net.IP(v.Bytes).String()
	}
	return strconv.FormatUint(v.Num, 10)
}

func (v Valor) vacio() bool { return v.Tipo == 0x05 || v.Tipo >= 0x80 }

type VB struct {
	OID OID
	Val Valor
}

/* ---------- BER ---------- */

func berLen(n int) []byte {
	if n < 0x80 {
		return []byte{byte(n)}
	}
	var b []byte
	for n > 0 {
		b = append([]byte{byte(n)}, b...)
		n >>= 8
	}
	return append([]byte{0x80 | byte(len(b))}, b...)
}

func tlv(t byte, v []byte) []byte { return append(append([]byte{t}, berLen(len(v))...), v...) }

func berInt(n int64) []byte {
	b := []byte{byte(n)}
	for x := n >> 8; !(x == 0 && b[0]&0x80 == 0) && !(x == -1 && b[0]&0x80 != 0); x >>= 8 {
		b = append([]byte{byte(x)}, b...)
	}
	return tlv(0x02, b)
}

func berUint(t byte, n uint64) []byte { // Counter, Gauge, TimeTicks, Counter64: sin signo
	b := []byte{byte(n)}
	for x := n >> 8; x > 0; x >>= 8 {
		b = append([]byte{byte(x)}, b...)
	}
	if b[0]&0x80 != 0 {
		b = append([]byte{0}, b...)
	}
	return tlv(t, b)
}

func berOID(o OID) []byte {
	if len(o) < 2 {
		o = OID{1, 3}
	}
	b := []byte{byte(o[0]*40 + o[1])}
	for _, n := range o[2:] {
		var t []byte
		t = append(t, byte(n&0x7f))
		for n >>= 7; n > 0; n >>= 7 {
			t = append([]byte{byte(n&0x7f) | 0x80}, t...)
		}
		b = append(b, t...)
	}
	return tlv(0x06, b)
}

type lector struct {
	b []byte
	i int
}

var errBER = errors.New("respuesta SNMP mal formada")

func (r *lector) leer() (byte, []byte, error) {
	if r.i+2 > len(r.b) {
		return 0, nil, errBER
	}
	t, l := r.b[r.i], int(r.b[r.i+1])
	r.i += 2
	if l&0x80 != 0 {
		n := l & 0x7f
		if n == 0 || n > 4 || r.i+n > len(r.b) {
			return 0, nil, errBER
		}
		l = 0
		for k := 0; k < n; k++ {
			l = l<<8 | int(r.b[r.i+k])
		}
		r.i += n
	}
	if l < 0 || r.i+l > len(r.b) {
		return 0, nil, errBER
	}
	v := r.b[r.i : r.i+l]
	r.i += l
	return t, v, nil
}

func decOID(b []byte) OID {
	if len(b) == 0 {
		return nil
	}
	o := OID{uint32(b[0]) / 40, uint32(b[0]) % 40}
	var n uint32
	for _, c := range b[1:] {
		n = n<<7 | uint32(c&0x7f)
		if c&0x80 == 0 {
			o = append(o, n)
			n = 0
		}
	}
	return o
}

func decUint(b []byte) (n uint64) {
	for _, c := range b {
		n = n<<8 | uint64(c)
	}
	return
}

func decInt(b []byte) int64 {
	if len(b) == 0 {
		return 0
	}
	n := int64(int8(b[0]))
	for _, c := range b[1:] {
		n = n<<8 | int64(c)
	}
	return n
}

/* ---------- mensajes ---------- */

const (
	pduGet     = 0xA0
	pduGetNext = 0xA1
	pduResp    = 0xA2
	pduBulk    = 0xA5
)

func armarPDU(comunidad string, tipo byte, id int32, a, b int, oids []OID, vals []Valor) []byte {
	var vbs []byte
	for k, o := range oids {
		v := []byte{0x05, 0}
		if vals != nil {
			v = codVal(vals[k])
		}
		vbs = append(vbs, tlv(0x30, append(berOID(o), v...))...)
	}
	pdu := append(append(append(berInt(int64(id)), berInt(int64(a))...), berInt(int64(b))...), tlv(0x30, vbs)...)
	return tlv(0x30, append(append(berInt(1), tlv(0x04, []byte(comunidad))...), tlv(tipo, pdu)...))
}

func codVal(v Valor) []byte {
	switch v.Tipo {
	case 0x02:
		return berInt(int64(v.Num))
	case 0x04, 0x40, 0x44:
		return tlv(v.Tipo, v.Bytes)
	case 0x06:
		return berOID(v.OID)
	case 0x41, 0x42, 0x43, 0x46:
		return berUint(v.Tipo, v.Num)
	}
	return []byte{v.Tipo, 0}
}

type mensaje struct {
	comunidad string
	tipo      byte
	id        int32
	a, b      int // estado y error (respuesta) · no repetidores y repeticiones (GetBulk)
	vbs       []VB
}

func leerMensaje(raw []byte) (m mensaje, err error) {
	r := &lector{b: raw}
	t, v, err := r.leer()
	if err != nil || t != 0x30 {
		return m, errBER
	}
	r = &lector{b: v}
	if t, _, err = r.leer(); err != nil || t != 0x02 {
		return m, errBER
	}
	if t, v, err = r.leer(); err != nil || t != 0x04 {
		return m, errBER
	}
	m.comunidad = string(v)
	if m.tipo, v, err = r.leer(); err != nil {
		return m, errBER
	}
	p := &lector{b: v}
	var ints [3]int64
	for k := range ints {
		if t, v, err = p.leer(); err != nil || t != 0x02 {
			return m, errBER
		}
		ints[k] = decInt(v)
	}
	m.id, m.a, m.b = int32(ints[0]), int(ints[1]), int(ints[2])
	if t, v, err = p.leer(); err != nil || t != 0x30 {
		return m, errBER
	}
	l := &lector{b: v}
	for l.i < len(l.b) {
		_, vb, err := l.leer()
		if err != nil {
			return m, errBER
		}
		q := &lector{b: vb}
		t, o, err := q.leer()
		if err != nil || t != 0x06 {
			return m, errBER
		}
		t, val, err := q.leer()
		if err != nil {
			return m, errBER
		}
		x := VB{OID: decOID(o), Val: Valor{Tipo: t}}
		switch t {
		case 0x02:
			x.Val.Num = uint64(decInt(val))
		case 0x41, 0x42, 0x43, 0x46, 0x47:
			x.Val.Num = decUint(val)
		case 0x06:
			x.Val.OID = decOID(val)
		default:
			x.Val.Bytes = append([]byte(nil), val...)
		}
		m.vbs = append(m.vbs, x)
	}
	return m, nil
}

/* ---------- cliente ---------- */

type SNMP struct {
	IP, Comunidad string
	Timeout       time.Duration
	Reintentos    int
	Puerto        int
	conn          *net.UDPConn
	pedidos       int
	fallas        int // pedidos seguidos sin respuesta: a los dos se da por caído y no se le pregunta más en esta lectura
}

type errEstado int

func (e errEstado) Error() string {
	return fmt.Sprintf("el equipo respondió con error SNMP %d", int(e))
}

var puertoSNMP = 161 // las pruebas lo cambian por el del switch de mentira

var errSinRespuesta = errors.New("no responde por SNMP (¿comunidad correcta? ¿SNMP habilitado para la IP del integrador?)")

func (s *SNMP) abrir() error {
	if s.conn != nil {
		return nil
	}
	if s.Timeout == 0 {
		s.Timeout = 2 * time.Second
	}
	if s.Puerto == 0 {
		s.Puerto = puertoSNMP
	}
	ra, err := net.ResolveUDPAddr("udp", net.JoinHostPort(s.IP, fmt.Sprint(s.Puerto)))
	if err != nil {
		return err
	}
	s.conn, err = net.DialUDP("udp", nil, ra)
	return err
}

func (s *SNMP) Cerrar() {
	if s.conn != nil {
		s.conn.Close()
		s.conn = nil
	}
}

func (s *SNMP) pedir(tipo byte, a, b int, oids []OID) ([]VB, error) {
	if s.fallas >= 2 {
		return nil, errSinRespuesta
	}
	if err := s.abrir(); err != nil {
		return nil, err
	}
	id := rand.Int31()
	q := armarPDU(s.Comunidad, tipo, id, a, b, oids, nil)
	buf := make([]byte, 65535)
	for k := 0; k <= s.Reintentos; k++ {
		s.pedidos++
		if _, err := s.conn.Write(q); err != nil {
			return nil, err
		}
		fin := time.Now().Add(s.Timeout)
		for {
			s.conn.SetReadDeadline(fin)
			n, err := s.conn.Read(buf)
			if err != nil {
				break // se venció: reintenta
			}
			m, err := leerMensaje(buf[:n])
			if err != nil || m.id != id || m.tipo != pduResp {
				continue // una respuesta vieja o ajena
			}
			s.fallas = 0
			if m.a != 0 {
				return m.vbs, errEstado(m.a)
			}
			return m.vbs, nil
		}
	}
	s.fallas++
	return nil, errSinRespuesta
}

func (s *SNMP) Get(oids ...string) (map[string]Valor, error) {
	os := make([]OID, len(oids))
	for i, o := range oids {
		os[i] = parseOID(o)
	}
	vbs, err := s.pedir(pduGet, 0, 0, os)
	out := map[string]Valor{}
	for _, v := range vbs {
		if !v.Val.vacio() {
			out[v.OID.String()] = v.Val
		}
	}
	return out, err
}

// recorre una tabla (o rama) con GetBulk; tope de filas para no quedarse leyendo un equipo enorme
func (s *SNMP) Walk(base string, tope int) ([]VB, error) {
	b := parseOID(base)
	var out []VB
	cur := b
	rep := 25
	for len(out) < tope {
		vbs, err := s.pedir(pduBulk, 0, rep, []OID{cur})
		if e, ok := err.(errEstado); ok && e == 1 && rep > 1 { // «tooBig»: la respuesta no le entra en un paquete; se le pide de a menos
			rep /= 2
			continue
		}
		if err != nil {
			return out, err
		}
		if len(vbs) == 0 {
			return out, nil
		}
		for _, v := range vbs {
			if !v.OID.dentroDe(b) || v.Val.Tipo == 0x82 {
				return out, nil
			}
			if cmpOID(v.OID, cur) <= 0 { // el equipo no avanza: cortamos para no girar en falso
				return out, nil
			}
			cur = v.OID
			if !v.Val.vacio() {
				out = append(out, v)
			}
		}
	}
	return out, nil
}
