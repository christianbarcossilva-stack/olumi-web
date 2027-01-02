package main

// Modbus TCP de lectura. A propósito no existe ninguna función de escritura (5, 6, 15, 16): el pedido se rechaza antes de salir.

import (
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"net"
	"sort"
	"strconv"
	"time"
)

type modbusTCP struct {
	c  net.Conn
	id uint16
	u  byte
}

type errModbus byte

func (e errModbus) Error() string {
	m := map[errModbus]string{1: "no acepta esa función", 2: "esa dirección no existe", 3: "pedido inválido", 4: "falla interna del equipo", 6: "el equipo está ocupado", 10: "la pasarela no tiene configurada esa central (número de unidad)", 11: "la central no le contesta a la pasarela"}[e]
	if m == "" {
		m = "error " + strconv.Itoa(int(e))
	}
	return m
}

func abrirModbus(ip string, puerto, unidad int) (*modbusTCP, error) {
	if puerto <= 0 {
		puerto = 502
	}
	c, err := net.DialTimeout("tcp", net.JoinHostPort(ip, strconv.Itoa(puerto)), 4*time.Second)
	if err != nil {
		return nil, errors.New("no atiende en " + net.JoinHostPort(ip, strconv.Itoa(puerto)))
	}
	return &modbusTCP{c: c, u: byte(unidad)}, nil
}

// lee n valores; en bobinas y entradas cada valor es 0 o 1
func (m *modbusTCP) leer(fc, dir, n int) ([]uint16, error) {
	if fc < 1 || fc > 4 || dir < 0 || n < 1 || dir+n > 65536 || n > 125 {
		return nil, errors.New("pedido de lectura inválido")
	}
	m.id++
	q := make([]byte, 12)
	binary.BigEndian.PutUint16(q, m.id)
	q[5], q[6], q[7] = 6, m.u, byte(fc)
	binary.BigEndian.PutUint16(q[8:], uint16(dir))
	binary.BigEndian.PutUint16(q[10:], uint16(n))
	m.c.SetDeadline(time.Now().Add(4 * time.Second))
	if _, err := m.c.Write(q); err != nil {
		return nil, errors.New("se cortó la conexión")
	}
	h := make([]byte, 8)
	if _, err := io.ReadFull(m.c, h); err != nil {
		return nil, errors.New("no contestó a tiempo")
	}
	l := int(binary.BigEndian.Uint16(h[4:])) - 2
	if binary.BigEndian.Uint16(h) != m.id || h[2] != 0 || h[3] != 0 || h[6] != m.u || l < 1 || l > 252 {
		return nil, errors.New("contestó algo que no es Modbus")
	}
	b := make([]byte, l)
	if _, err := io.ReadFull(m.c, b); err != nil {
		return nil, errors.New("contestó a medias")
	}
	if h[7] == byte(fc)|0x80 {
		return nil, errModbus(b[0])
	}
	bytes := n * 2
	if fc <= 2 {
		bytes = (n + 7) / 8
	}
	if h[7] != byte(fc) || int(b[0]) != bytes || len(b) != bytes+1 {
		return nil, errors.New("contestó algo que no se pidió")
	}
	out := make([]uint16, n)
	for i := range out {
		if fc <= 2 {
			out[i] = uint16(b[1+i/8]>>(i%8)) & 1
		} else {
			out[i] = binary.BigEndian.Uint16(b[1+i*2:])
		}
	}
	return out, nil
}

// contactos y mapa a mano: lee de a tramos y dice qué está activo
func leerPuntos(m *modbusTCP, P []PuntoInc) ([]CondInc, error) {
	if len(P) == 0 {
		return nil, errors.New("no tiene cargada ninguna entrada para leer")
	}
	L := append([]PuntoInc(nil), P...)
	sort.SliceStable(L, func(i, j int) bool { return L[i].FC < L[j].FC || L[i].FC == L[j].FC && L[i].Dir < L[j].Dir })
	out := []CondInc{}
	for i := 0; i < len(L); {
		j := i // tramo: misma función, sin huecos (un hueco puede no existir en el equipo)
		for j+1 < len(L) && L[j+1].FC == L[i].FC && L[j+1].Dir <= L[j].Dir+1 && L[j+1].Dir-L[i].Dir < 100 {
			j++
		}
		v, err := m.leer(L[i].FC, L[i].Dir, L[j].Dir-L[i].Dir+1)
		if err != nil {
			return nil, err
		}
		for _, p := range L[i : j+1] {
			x, on := v[p.Dir-L[i].Dir], false
			if p.FC <= 2 || p.Bit < 0 || p.Bit > 15 {
				on = x != 0
			} else {
				on = x>>p.Bit&1 == 1
			}
			if on == (p.Activo != 0) && (p.Clase == cAlarma || p.Clase == cFalla || p.Clase == cSup) {
				t := p.Texto
				if t == "" {
					t = map[string]string{cAlarma: "Alarma de incendio", cFalla: "Falla", cSup: "Supervisión"}[p.Clase]
				}
				out = append(out, CondInc{K: fmt.Sprintf("p%d.%d.%d", p.FC, p.Dir, p.Bit), Clase: p.Clase, Zona: p.Zona, Punto: "Entrada " + strconv.Itoa(p.Dir), Texto: t})
			}
		}
		i = j + 1
	}
	return out, nil
}

// Notifier por su pasarela MODBUS-GW (manual LS10015-000NF-E): cada punto es un registro; el byte alto dice el estado y el bajo el tipo.
// 200 registros de detectores y 200 de módulos por lazo desde 40001; zonas generales 46001; fallas del panel 35001; pasarela en línea 35119.
func leerNotifier(m *modbusTCP, lazos int) ([]CondInc, error) {
	if g, err := m.leer(4, 35119-30001, 1); err != nil {
		return nil, err
	} else if g[0]&1 == 0 {
		return nil, errors.New("la pasarela está prendida, pero la central no le contesta")
	}
	out := []CondInc{}
	for l := 1; l <= min(max(lazos, 1), 10); l++ {
		for b := 0; b < 4; b++ {
			v, err := m.leer(3, (l-1)*400+b*100, 100)
			if err != nil {
				return nil, err
			}
			for i, x := range v {
				n, q, ab := b%2*100+i+1, "Detector", "D"
				if b > 1 {
					q, ab = "Módulo", "M"
				}
				if n > 159 {
					continue
				}
				id := fmt.Sprintf("L%d%s%03d", l, ab, n)
				if cl, t := puntoNotifier(x); cl != "" {
					out = append(out, CondInc{K: id, Clase: cl, Punto: id, Texto: fmt.Sprintf("%s · %s %d del lazo %d", t, q, n, l), Codigo: fmt.Sprintf("%04X", x)})
				}
			}
		}
	}
	v, err := m.leer(4, 5000, 65) // 35000 es el total; 35001 a 35064, las fallas del panel
	if err != nil {
		return nil, err
	}
	for i, x := range v[1:] {
		for b := 0; b < 16; b++ {
			if x>>b&1 == 1 {
				t := "Falla del panel"
				if i == 0 {
					t = []string{"Falla a tierra", "Sin corriente eléctrica", "Batería", "Lazo 1 abierto", "Lazo 2 abierto", "Programa dañado", "Pantalla remota", "Falla de memoria", "Falla de memoria", "Falla de memoria", "Programa dañado", "Lazo 1 sin equipos", "Puerta del panel abierta", "Falla auxiliar", "Terminal", "Anunciador 1"}[b]
				}
				k := fmt.Sprintf("F%d.%d", 35001+i, b)
				out = append(out, CondInc{K: k, Clase: cFalla, Punto: "Panel", Texto: t, Codigo: k})
			}
		}
	}
	return out, nil
}

func puntoNotifier(x uint16) (string, string) {
	tipo := x & 0xff
	if tipo == 0xff || x == 0 { // no está programado, o nada que decir
		return "", ""
	}
	if x>>11&1 == 1 {
		switch tipo {
		case 0x10, 0xEA, 0xED:
			return cAlarma, "Alarma de incendio"
		case 0x14, 0xEE:
			return cAlarma, "Alarma de monóxido de carbono"
		case 0x05, 0x15, 0x11, 0x12, 0x13:
			return cAlarma, "Alarma"
		case 0x71, 0x72: // una sirena o una salida activada: no es un problema
		default:
			return cSup, "Supervisión"
		}
	}
	switch {
	case x>>13&1 == 1:
		return cFalla, "Falla"
	case x>>14&1 == 1:
		return cSup, "Prealarma"
	case x>>9&1 == 1:
		return cSup, "Anulado"
	}
	return "", ""
}

func leerModbus(x CentralInc, m *modbusTCP) ([]CondInc, error) {
	if x.Via == "modbus" && x.Perfil == "notifier" {
		return leerNotifier(m, x.Lazos)
	}
	return leerPuntos(m, x.Puntos)
}

// un lector por central: una lectura que falla se repite enseguida; a la tercera (o a los 15 segundos) es «sin comunicación»
func (g *gestorInc) lector(x CentralInc, fin chan struct{}) {
	var m *modbusTCP
	var bien time.Time
	cada := time.Duration(min(max(x.Cada, 1), 60)) * time.Second
	previo := map[string]bool{}
	for {
		var hay []CondInc
		var err error
		if m == nil {
			m, err = abrirModbus(x.IP, x.Puerto, x.Unidad)
		}
		if err == nil {
			hay, err = leerModbus(x, m)
		}
		g.mu.Lock()
		select {
		case <-fin: // cambió la configuración mientras leía: esta lectura ya no vale
			g.mu.Unlock()
			if m != nil {
				m.c.Close()
			}
			return
		default:
		}
		e := g.de(x.ID)
		if err != nil {
			if m != nil {
				m.c.Close()
				m = nil
			}
			if e.fallo++; e.fallo >= 3 || time.Since(bien) > 15*time.Second && !bien.IsZero() {
				g.calla(x.ID, err.Error())
			}
		} else {
			bien = time.Now()
			// un contacto que rebota no cuenta: lo nuevo se confirma con dos lecturas seguidas
			firme, ve := []CondInc{}, map[string]bool{}
			for _, c := range hay {
				ve[c.K] = true
				if _, ya := e.Conds[c.K]; ya || previo[c.K] {
					firme = append(firme, c)
				}
			}
			duda := len(firme) < len(hay)
			for k, c := range e.Conds {
				if !ve[k] && previo[k] { // recién soltó: se espera otra lectura
					firme, duda = append(firme, c), true
				}
			}
			previo = ve
			if e.Com == "" && duda { // la primera vez no se dice «normal» con algo sin confirmar
				e.fallo = 0
			} else {
				g.habla(x.ID)
			}
			n := len(g.cola)
			g.foto(x.ID, firme)
			if len(g.cola) != n {
				g.guardar()
			}
			if duda {
				cada = min(cada, time.Second)
			} else {
				cada = time.Duration(min(max(x.Cada, 1), 60)) * time.Second
			}
		}
		g.mu.Unlock()
		select {
		case <-fin:
			if m != nil {
				m.c.Close()
			}
			return
		case <-time.After(cada):
		}
	}
}
