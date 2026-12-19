// SNMP de solo lectura, sin librerías de afuera: v1, v2c y v3 (USM, RFC 3414, 3826 y 7860).
// Solo GET, GETNEXT y GETBULK: Ondi Scanner nunca cambia nada en un equipo (no hay SET en este archivo).
// La comunidad y las claves viven en memoria mientras se usan; no se escriben en registros ni viajan a ningún lado
// (ver cofre.go para el «Recordar en esta compu», que las guarda cifradas).
package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/des"
	"crypto/hmac"
	"crypto/md5"
	"crypto/rand"
	"crypto/sha1"
	"crypto/sha256"
	"crypto/sha512"
	"encoding/binary"
	"errors"
	"fmt"
	"hash"
	"net"
	"strconv"
	"strings"
	"sync"
	"time"
)

// SNMPCfg: lo que escribe el técnico. Se recibe de la pantalla y nunca se devuelve ni se guarda en claro.
type SNMPCfg struct {
	Version   string `json:"version"` // "1", "2c" o "3"
	Comunidad string `json:"comunidad"`
	Usuario   string `json:"usuario"`
	Auth      string `json:"auth"` // "", MD5, SHA, SHA224, SHA256, SHA384, SHA512
	AuthClave string `json:"authClave"`
	Priv      string `json:"priv"` // "", DES, AES (AES-128)
	PrivClave string `json:"privClave"`
}

func (c SNMPCfg) valida() error {
	switch c.Version {
	case "1", "2c":
		if c.Comunidad == "" {
			return errors.New("falta la comunidad SNMP")
		}
	case "3":
		if c.Usuario == "" {
			return errors.New("falta el usuario SNMPv3")
		}
		if c.Auth != "" && hashDe(c.Auth) == nil {
			return errors.New("autenticación SNMPv3 desconocida")
		}
		if c.Auth != "" && len(c.AuthClave) < 8 || c.Priv != "" && len(c.PrivClave) < 8 {
			return errors.New("las claves SNMPv3 tienen al menos 8 caracteres")
		}
		if c.Priv != "" && (c.Auth == "" || c.Priv != "DES" && c.Priv != "AES") {
			return errors.New("el cifrado SNMPv3 necesita autenticación y es DES o AES")
		}
	default:
		return errors.New("versión SNMP desconocida")
	}
	return nil
}

// ----- BER (lo justo para SNMP) -----

func tlv(t byte, v []byte) []byte {
	n := len(v)
	switch {
	case n < 0x80:
		return append([]byte{t, byte(n)}, v...)
	case n < 0x100:
		return append([]byte{t, 0x81, byte(n)}, v...)
	}
	return append([]byte{t, 0x82, byte(n >> 8), byte(n)}, v...)
}

func berInt(n int64) []byte {
	b := []byte{byte(n)}
	for x := n >> 8; !(x == 0 && b[0]&0x80 == 0) && !(x == -1 && b[0]&0x80 != 0); x >>= 8 {
		b = append([]byte{byte(x)}, b...)
	}
	return tlv(2, b)
}

func seq(t byte, partes ...[]byte) []byte { return tlv(t, bytes.Join(partes, nil)) }

func parseOID(s string) []uint32 {
	var o []uint32
	for _, p := range strings.Split(strings.Trim(s, "."), ".") {
		n, _ := strconv.ParseUint(p, 10, 32)
		o = append(o, uint32(n))
	}
	return o
}

func berOID(o []uint32) []byte {
	b := []byte{byte(o[0]*40 + o[1])}
	for _, x := range o[2:] {
		var t []byte
		for t = []byte{byte(x & 0x7f)}; x >= 0x80; t = append([]byte{byte(x&0x7f) | 0x80}, t...) {
			x >>= 7
		}
		b = append(b, t...)
	}
	return tlv(6, b)
}

func leerTLV(b []byte) (t byte, v, resto []byte, err error) {
	if len(b) < 2 {
		return 0, nil, nil, errors.New("BER corto")
	}
	t, n, i := b[0], int(b[1]), 2
	if n&0x80 != 0 {
		k := n & 0x7f
		if k == 0 || k > 3 || len(b) < 2+k {
			return 0, nil, nil, errors.New("BER: largo inválido")
		}
		n = 0
		for _, x := range b[2 : 2+k] {
			n = n<<8 | int(x)
		}
		i += k
	}
	if len(b) < i+n {
		return 0, nil, nil, errors.New("BER cortado")
	}
	return t, b[i : i+n], b[i+n:], nil
}

func berNum(v []byte) int64 {
	var n int64
	if len(v) > 0 && v[0]&0x80 != 0 {
		n = -1
	}
	for _, x := range v {
		n = n<<8 | int64(x)
	}
	return n
}

func oidDe(v []byte) []uint32 {
	if len(v) == 0 {
		return nil
	}
	o := []uint32{uint32(v[0]) / 40, uint32(v[0]) % 40}
	var x uint32
	for _, c := range v[1:] {
		x = x<<7 | uint32(c&0x7f)
		if c&0x80 == 0 {
			o, x = append(o, x), 0
		}
	}
	return o
}

func oidTxt(o []uint32) string {
	s := make([]string, len(o))
	for i, x := range o {
		s[i] = strconv.FormatUint(uint64(x), 10)
	}
	return strings.Join(s, ".")
}

func oidMenor(a, b []uint32) bool {
	for i := 0; i < len(a) && i < len(b); i++ {
		if a[i] != b[i] {
			return a[i] < b[i]
		}
	}
	return len(a) < len(b)
}

func dentro(o, raiz []uint32) bool {
	if len(o) <= len(raiz) {
		return false
	}
	for i := range raiz {
		if o[i] != raiz[i] {
			return false
		}
	}
	return true
}

// un valor de la respuesta
type vb struct {
	oid []uint32
	t   byte // 2 entero, 4 texto, 6 OID, 0x40 IP, 0x41/42/43/46 contadores, 0x80-0x82 «no hay»
	b   []byte
}

func (v vb) nada() bool { return v.t == 5 || v.t >= 0x80 }
func (v vb) num() int64 {
	if v.t == 2 {
		return berNum(v.b)
	}
	var n int64
	for _, x := range v.b {
		n = n<<8 | int64(x)
	}
	return n
}
func (v vb) idx(raiz []uint32) []uint32 { return v.oid[len(raiz):] }
func (v vb) txt() string {
	if v.t == 6 {
		return oidTxt(oidDe(v.b))
	}
	if v.t == 0x40 && len(v.b) == 4 {
		return net.IP(v.b).String()
	}
	s := strings.TrimRight(string(v.b), "\x00")
	for _, r := range s {
		if r < 0x20 && r != '\n' && r != '\r' && r != '\t' || r == 0xfffd {
			return fmt.Sprintf("%X", v.b)
		}
	}
	return strings.TrimSpace(s)
}

// ----- PDU -----

const (
	pGet     = 0xa0
	pNext    = 0xa1
	pResp    = 0xa2
	pBulk    = 0xa5
	pReporte = 0xa8
)

func armarPDU(tipo byte, id int32, x, y int, oids [][]uint32) []byte {
	var l []byte
	for _, o := range oids {
		l = append(l, seq(0x30, berOID(o), []byte{5, 0})...)
	}
	return seq(tipo, berInt(int64(id)), berInt(int64(x)), berInt(int64(y)), tlv(0x30, l))
}

func leerPDU(b []byte) (tipo byte, id int32, est int, vbs []vb, err error) {
	tipo, cuerpo, _, err := leerTLV(b)
	if err != nil {
		return
	}
	var v []byte
	var n [3]int64
	for i := range n {
		if _, v, cuerpo, err = leerTLV(cuerpo); err != nil {
			return
		}
		n[i] = berNum(v)
	}
	id, est = int32(n[0]), int(n[1])
	if _, v, _, err = leerTLV(cuerpo); err != nil {
		return
	}
	for len(v) > 0 {
		var par, o, val []byte
		var t byte
		if _, par, v, err = leerTLV(v); err != nil {
			return
		}
		if _, o, par, err = leerTLV(par); err != nil {
			return
		}
		if t, val, _, err = leerTLV(par); err != nil {
			return
		}
		vbs = append(vbs, vb{oidDe(o), t, val})
	}
	return
}

// ----- ritmo: SNMP nunca satura un equipo (hasta 50 pedidos por segundo en total) -----

var ritmo struct {
	sync.Mutex
	prox time.Time
}

func esperarTurno() {
	ritmo.Lock()
	ahora := time.Now()
	if ritmo.prox.Before(ahora) {
		ritmo.prox = ahora
	}
	t := ritmo.prox
	ritmo.prox = t.Add(20 * time.Millisecond)
	ritmo.Unlock()
	time.Sleep(time.Until(t))
}

// ----- el agente (un equipo) -----

type agente struct {
	ip       string
	cfg      SNMPCfg
	contexto string // SNMPv3: «vlan-20» en Cisco para la tabla de MAC de cada VLAN
	c        *net.UDPConn
	id       int32
	espera   time.Duration
	reint    int
	// v3
	motor         []byte
	boots, tiempo int32
	t0            time.Time
	ka, kp        []byte
	hh            func() hash.Hash
	alen          int
	sal           uint64
}

var puertoSNMP = 161 // las pruebas lo cambian por el del switch falso

func nuevoAgente(ip string, cfg SNMPCfg) (*agente, error) {
	if net.ParseIP(ip) == nil {
		return nil, errors.New("IP inválida")
	}
	c, err := net.DialUDP("udp", nil, &net.UDPAddr{IP: net.ParseIP(ip), Port: puertoSNMP})
	if err != nil {
		return nil, err
	}
	var r [4]byte
	rand.Read(r[:])
	return &agente{ip: ip, cfg: cfg, c: c, id: int32(binary.BigEndian.Uint32(r[:]) & 0x3fffffff), espera: 1500 * time.Millisecond, reint: 1, sal: binary.BigEndian.Uint64(append(r[:], r[:]...))}, nil
}

func (a *agente) cerrar() { a.c.Close() }

var errNoContesta, errV1NoHay = errors.New("no contesta"), errors.New("no existe")

// un pedido con su respuesta (y los reintentos)
func (a *agente) pedir(tipo byte, x, y int, oids ...[]uint32) ([]vb, error) {
	if a.cfg.Version == "3" && a.motor == nil {
		if err := a.descubrir(); err != nil {
			return nil, err
		}
	}
	buf, resinc := make([]byte, 65536), 0
	for i := 0; i <= a.reint; i++ {
		a.id++
		var msg []byte
		switch a.cfg.Version {
		case "3":
			msg = a.armarV3(armarPDU(tipo, a.id, x, y, oids), a.id)
		default:
			ver := int64(1)
			if a.cfg.Version == "1" {
				ver = 0
			}
			msg = seq(0x30, berInt(ver), tlv(4, []byte(a.cfg.Comunidad)), armarPDU(tipo, a.id, x, y, oids))
		}
		esperarTurno()
		if _, err := a.c.Write(msg); err != nil {
			return nil, err
		}
		fin := time.Now().Add(a.espera)
		for {
			a.c.SetReadDeadline(fin)
			n, err := a.c.Read(buf)
			if err != nil {
				break // tiempo: se reintenta
			}
			t, id, est, vbs, err := a.leer(buf[:n])
			if err == errResinc { // SNMPv3 fuera de la ventana de tiempo: se repite con el reloj del equipo
				if resinc++; resinc > 2 {
					return nil, errors.New("SNMPv3: el reloj del equipo no coincide")
				}
				i--
				break
			}
			if err != nil {
				return nil, err
			}
			if id != a.id || t != pResp {
				continue // una respuesta vieja
			}
			if est != 0 {
				if est == 2 && a.cfg.Version == "1" { // v1: noSuchName = no existe (o se terminó la tabla)
					return nil, errV1NoHay
				}
				return nil, fmt.Errorf("el equipo contestó error %d", est)
			}
			return vbs, nil
		}
	}
	return nil, errNoContesta
}

func (a *agente) leer(b []byte) (byte, int32, int, []vb, error) {
	_, cuerpo, _, err := leerTLV(b)
	if err != nil {
		return 0, 0, 0, nil, err
	}
	_, v, cuerpo, err := leerTLV(cuerpo)
	if err != nil {
		return 0, 0, 0, nil, err
	}
	if berNum(v) == 3 {
		return a.leerV3(b)
	}
	if _, _, cuerpo, err = leerTLV(cuerpo); err != nil { // la comunidad
		return 0, 0, 0, nil, err
	}
	return leerPDU(cuerpo)
}

// get de varios OID: devuelve los que existen, por su texto
func (a *agente) get(oids ...string) (map[string]vb, error) {
	var l [][]uint32
	for _, o := range oids {
		l = append(l, parseOID(o))
	}
	vbs, err := a.pedir(pGet, 0, 0, l...)
	if err == errV1NoHay && len(oids) > 1 { // v1 corta todo si falta uno: de a uno
		out := map[string]vb{}
		for _, o := range oids {
			m, e := a.get(o)
			if e != nil {
				return nil, e
			}
			for k, v := range m {
				out[k] = v
			}
		}
		return out, nil
	}
	if err == errV1NoHay {
		return map[string]vb{}, nil
	}
	if err != nil {
		return nil, err
	}
	out := map[string]vb{}
	for _, v := range vbs {
		if !v.nada() {
			out[oidTxt(v.oid)] = v
		}
	}
	return out, nil
}

// recorre una tabla (GETBULK; GETNEXT en v1), hasta max valores
func (a *agente) recorrer(raizTxt string, max int, f func(vb)) error {
	raiz := parseOID(raizTxt)
	ult, n := raiz, 0
	for n < max {
		var vbs []vb
		var err error
		if a.cfg.Version == "1" {
			vbs, err = a.pedir(pNext, 0, 0, ult)
		} else {
			vbs, err = a.pedir(pBulk, 0, 25, ult)
		}
		if err == errV1NoHay || err == nil && len(vbs) == 0 {
			return nil
		}
		if err != nil {
			return err
		}
		for _, v := range vbs {
			if v.t == 0x82 || !dentro(v.oid, raiz) || !oidMenor(ult, v.oid) {
				return nil
			}
			ult = v.oid
			if !v.nada() {
				f(v)
				n++
			}
		}
	}
	return nil
}

// ----- SNMPv3 (USM) -----

func hashDe(n string) func() hash.Hash {
	return map[string]func() hash.Hash{"MD5": md5.New, "SHA": sha1.New, "SHA224": sha256.New224, "SHA256": sha256.New, "SHA384": sha512.New384, "SHA512": sha512.New}[strings.ToUpper(n)]
}

// largo de la firma (HMAC-96 para MD5 y SHA-1; RFC 7860 para SHA-2)
var largoFirma = map[string]int{"MD5": 12, "SHA": 12, "SHA224": 16, "SHA256": 24, "SHA384": 32, "SHA512": 48}

// la clave del técnico pasada a la clave de este equipo (RFC 3414, A.2)
func claveLocal(h func() hash.Hash, clave string, motor []byte) []byte {
	d, p, buf := h(), []byte(clave), make([]byte, 64)
	for n := 0; n < 1048576; n += 64 {
		for i := range buf {
			buf[i] = p[(n+i)%len(p)]
		}
		d.Write(buf)
	}
	ku := d.Sum(nil)
	d = h()
	d.Write(ku)
	d.Write(motor)
	d.Write(ku)
	return d.Sum(nil)
}

var errResinc = errors.New("resincronizar")

// pregunta el identificador del equipo y su reloj (sin usuario: el equipo contesta con un reporte)
func (a *agente) descubrir() error {
	a.motor = []byte{}
	vacio := seq(0x30, tlv(4, nil), berInt(0), berInt(0), tlv(4, nil), tlv(4, nil), tlv(4, nil))
	buf := make([]byte, 65536)
	for i := 0; i <= a.reint; i++ {
		a.id++
		pdu := seq(0x30, tlv(4, nil), tlv(4, nil), armarPDU(pGet, a.id, 0, 0, nil))
		msg := seq(0x30, berInt(3), seq(0x30, berInt(int64(a.id)), berInt(65507), tlv(4, []byte{4}), berInt(3)), tlv(4, vacio), pdu)
		esperarTurno()
		a.c.Write(msg)
		a.c.SetReadDeadline(time.Now().Add(a.espera))
		n, err := a.c.Read(buf)
		if err != nil {
			continue
		}
		sp, err := secParams(buf[:n])
		if err != nil || len(sp.motor) == 0 {
			continue
		}
		a.motor, a.boots, a.tiempo, a.t0 = sp.motor, sp.boots, sp.tiempo, time.Now()
		if a.cfg.Auth != "" {
			a.hh, a.alen = hashDe(a.cfg.Auth), largoFirma[strings.ToUpper(a.cfg.Auth)]
			a.ka = claveLocal(a.hh, a.cfg.AuthClave, a.motor)
			if a.cfg.Priv != "" {
				a.kp = claveLocal(a.hh, a.cfg.PrivClave, a.motor)
			}
		}
		return nil
	}
	a.motor = nil
	return errNoContesta
}

type sec struct {
	motor          []byte
	boots, tiempo  int32
	usuario, firma []byte
	priv           []byte
	flags          byte
	datos          []byte // el scopedPDU (o lo cifrado)
	cifrado        bool
}

func secParams(b []byte) (s sec, err error) {
	var v, g, sp []byte
	if _, v, _, err = leerTLV(b); err != nil {
		return
	}
	if _, _, v, err = leerTLV(v); err != nil { // versión
		return
	}
	if _, g, v, err = leerTLV(v); err != nil { // msgGlobalData
		return
	}
	var x []byte
	for i := 0; i < 3; i++ {
		if _, x, g, err = leerTLV(g); err != nil {
			return
		}
	}
	if len(x) == 1 {
		s.flags = x[0]
	}
	if _, sp, v, err = leerTLV(v); err != nil {
		return
	}
	var t byte
	if t, s.datos, _, err = leerTLV(v); err != nil {
		return
	}
	s.cifrado = t == 4
	if _, sp, _, err = leerTLV(sp); err != nil {
		return
	}
	campos := make([][]byte, 6)
	for i := range campos {
		if _, campos[i], sp, err = leerTLV(sp); err != nil {
			return
		}
	}
	s.motor, s.boots, s.tiempo, s.usuario, s.firma, s.priv = campos[0], int32(berNum(campos[1])), int32(berNum(campos[2])), campos[3], campos[4], campos[5]
	return
}

func (a *agente) armarV3(pdu []byte, msgID int32) []byte {
	flags := byte(4)
	if a.ka != nil {
		flags |= 1
	}
	if a.kp != nil {
		flags |= 2
	}
	boots, tiempo := a.boots, a.tiempo+int32(time.Since(a.t0)/time.Second)
	datos, privP := seq(0x30, tlv(4, a.motor), tlv(4, []byte(a.contexto)), pdu), []byte{}
	if a.kp != nil {
		datos, privP = a.cifrar(datos, boots, tiempo)
		datos = tlv(4, datos)
	}
	marca := []byte{}
	if a.ka != nil {
		marca = make([]byte, a.alen)
		rand.Read(marca)
	}
	sp := seq(0x30, tlv(4, a.motor), berInt(int64(boots)), berInt(int64(tiempo)), tlv(4, []byte(a.cfg.Usuario)), tlv(4, marca), tlv(4, privP))
	msg := seq(0x30, berInt(3), seq(0x30, berInt(int64(msgID)), berInt(65507), tlv(4, []byte{flags}), berInt(3)), tlv(4, sp), datos)
	if a.ka != nil {
		i := bytes.Index(msg, marca)
		copy(msg[i:], make([]byte, a.alen))
		m := hmac.New(a.hh, a.ka)
		m.Write(msg)
		copy(msg[i:], m.Sum(nil)[:a.alen])
	}
	return msg
}

func (a *agente) cifrar(d []byte, boots, tiempo int32) ([]byte, []byte) {
	a.sal++
	if a.cfg.Priv == "DES" {
		sal := make([]byte, 8)
		binary.BigEndian.PutUint32(sal, uint32(boots))
		binary.BigEndian.PutUint32(sal[4:], uint32(a.sal))
		iv := make([]byte, 8)
		for i := range iv {
			iv[i] = a.kp[8+i] ^ sal[i]
		}
		if r := len(d) % 8; r != 0 {
			d = append(d, make([]byte, 8-r)...)
		}
		b, _ := des.NewCipher(a.kp[:8])
		out := make([]byte, len(d))
		cipher.NewCBCEncrypter(b, iv).CryptBlocks(out, d)
		return out, sal
	}
	sal := make([]byte, 8)
	binary.BigEndian.PutUint64(sal, a.sal)
	iv := make([]byte, 16)
	binary.BigEndian.PutUint32(iv, uint32(boots))
	binary.BigEndian.PutUint32(iv[4:], uint32(tiempo))
	copy(iv[8:], sal)
	b, _ := aes.NewCipher(a.kp[:16])
	out := make([]byte, len(d))
	cipher.NewCFBEncrypter(b, iv).XORKeyStream(out, d)
	return out, sal
}

func (a *agente) descifrar(d []byte, s sec) ([]byte, error) {
	if len(s.priv) != 8 {
		return nil, errors.New("SNMPv3: respuesta cifrada inválida")
	}
	out := make([]byte, len(d))
	if a.cfg.Priv == "DES" {
		if len(d)%8 != 0 {
			return nil, errors.New("SNMPv3: respuesta cifrada inválida")
		}
		iv := make([]byte, 8)
		for i := range iv {
			iv[i] = a.kp[8+i] ^ s.priv[i]
		}
		b, _ := des.NewCipher(a.kp[:8])
		cipher.NewCBCDecrypter(b, iv).CryptBlocks(out, d)
		return out, nil
	}
	iv := make([]byte, 16)
	binary.BigEndian.PutUint32(iv, uint32(s.boots))
	binary.BigEndian.PutUint32(iv[4:], uint32(s.tiempo))
	copy(iv[8:], s.priv)
	b, _ := aes.NewCipher(a.kp[:16])
	cipher.NewCFBDecrypter(b, iv).XORKeyStream(out, d)
	return out, nil
}

// lo que avisa el equipo cuando algo de SNMPv3 no le gustó (usmStats)
var reportes = map[string]string{
	"1.3.6.1.6.3.15.1.1.1.0": "el equipo no acepta ese nivel de seguridad (probá con otra combinación de autenticación y cifrado)",
	"1.3.6.1.6.3.15.1.1.3.0": "el equipo no conoce ese usuario SNMPv3",
	"1.3.6.1.6.3.15.1.1.4.0": "el equipo no reconoce su propio identificador",
	"1.3.6.1.6.3.15.1.1.5.0": "la clave de autenticación (o el tipo, MD5/SHA) no es la del equipo",
	"1.3.6.1.6.3.15.1.1.6.0": "la clave de cifrado (o el tipo, DES/AES) no es la del equipo",
}

func (a *agente) leerV3(b []byte) (byte, int32, int, []vb, error) {
	s, err := secParams(b)
	if err != nil {
		return 0, 0, 0, nil, err
	}
	if s.flags&1 != 0 && a.ka != nil { // se comprueba la firma del equipo
		if len(s.firma) != a.alen {
			return 0, 0, 0, nil, errors.New("SNMPv3: firma inválida")
		}
		c := append([]byte{}, b...)
		i := bytes.Index(c, s.firma)
		copy(c[i:], make([]byte, a.alen))
		m := hmac.New(a.hh, a.ka)
		m.Write(c)
		if !hmac.Equal(m.Sum(nil)[:a.alen], s.firma) {
			return 0, 0, 0, nil, errors.New("SNMPv3: la respuesta no tiene la firma del equipo")
		}
	}
	datos := s.datos
	if s.cifrado {
		if a.kp == nil {
			return 0, 0, 0, nil, errors.New("SNMPv3: el equipo cifra y no hay clave de cifrado")
		}
		if datos, err = a.descifrar(datos, s); err != nil {
			return 0, 0, 0, nil, err
		}
		if _, datos, _, err = leerTLV(datos); err != nil {
			return 0, 0, 0, nil, errors.New("la clave de cifrado (o el tipo, DES/AES) no es la del equipo")
		}
	}
	// scopedPDU: contextEngineID, contextName, PDU
	for i := 0; i < 2; i++ {
		if _, _, datos, err = leerTLV(datos); err != nil {
			return 0, 0, 0, nil, err
		}
	}
	t, id, est, vbs, err := leerPDU(datos)
	if err != nil {
		return 0, 0, 0, nil, err
	}
	if t == pReporte {
		for _, x := range vbs {
			k := oidTxt(x.oid)
			if k == "1.3.6.1.6.3.15.1.1.2.0" { // notInTimeWindows: se toma el reloj del equipo
				a.boots, a.tiempo, a.t0 = s.boots, s.tiempo, time.Now()
				return 0, 0, 0, nil, errResinc
			}
			if m, ok := reportes[k]; ok {
				return 0, 0, 0, nil, errors.New(m)
			}
		}
		return 0, 0, 0, nil, errors.New("SNMPv3: el equipo rechazó el pedido")
	}
	if a.ka != nil && s.flags&1 == 0 {
		return 0, 0, 0, nil, errors.New("SNMPv3: la respuesta no vino firmada")
	}
	return t, id, est, vbs, nil
}
