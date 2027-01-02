//go:build simulador

package main

// Simulador de centrales de incendio para probar sin equipos (no va en los programas que se bajan):
//   go run -tags simulador . simular contactos [PUERTO]      módulo de 8 entradas; se escribe «3 1» o «3 0» para mover la entrada 3
//   go run -tags simulador . simular notifier [PUERTO]       pasarela MODBUS-GW; «L1D005 alarma|falla|supervision|normal», «panel 1», «central 0»
//   go run -tags simulador . simular dc09 IP:PUERTO CUENTA [CLAVE]   una central que avisa; «E110 01 005», «R110 01 005», «FA005», «vida»

import (
	"bufio"
	"encoding/binary"
	"fmt"
	"io"
	"net"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"
)

func init() {
	if len(os.Args) > 2 && os.Args[1] == "simular" {
		simular(os.Args[2:])
		os.Exit(0)
	}
}

type simModbus struct {
	mu   sync.Mutex
	l    net.Listener
	reg  map[[2]int]uint16 // función, dirección → valor
	fin  map[int]int       // función → cuántas direcciones existen
	exc  byte              // contesta siempre con esta excepción
	raro int               // pedidos que no son de lectura: tiene que dar 0 siempre
	cs   []net.Conn
}

func nuevoSimModbus(dir string, fin map[int]int) *simModbus {
	l, err := net.Listen("tcp", dir)
	if err != nil {
		panic(err)
	}
	s := &simModbus{l: l, reg: map[[2]int]uint16{}, fin: fin}
	go func() {
		for {
			c, err := l.Accept()
			if err != nil {
				return
			}
			s.mu.Lock()
			s.cs = append(s.cs, c)
			s.mu.Unlock()
			go s.atiende(c)
		}
	}()
	return s
}

func (s *simModbus) pon(fc, dir int, v uint16) {
	s.mu.Lock()
	s.reg[[2]int{fc, dir}] = v
	s.mu.Unlock()
}
func (s *simModbus) cortar() {
	s.l.Close()
	s.mu.Lock()
	for _, c := range s.cs {
		c.Close()
	}
	s.mu.Unlock()
}

func (s *simModbus) atiende(c net.Conn) {
	defer c.Close()
	q := make([]byte, 12)
	for {
		if _, err := io.ReadFull(c, q); err != nil {
			return
		}
		fc, dir, n := int(q[7]), int(binary.BigEndian.Uint16(q[8:])), int(binary.BigEndian.Uint16(q[10:]))
		s.mu.Lock()
		e := s.exc
		if fc < 1 || fc > 4 {
			s.raro++
			e = 1
		} else if e == 0 && dir+n > s.fin[fc] {
			e = 2
		}
		var d []byte
		if e != 0 {
			d = []byte{byte(fc) | 0x80, e}
		} else if fc <= 2 {
			d = append([]byte{byte(fc), byte((n + 7) / 8)}, make([]byte, (n+7)/8)...)
			for i := 0; i < n; i++ {
				d[2+i/8] |= byte(s.reg[[2]int{fc, dir + i}]&1) << (i % 8)
			}
		} else {
			d = []byte{byte(fc), byte(n * 2)}
			for i := 0; i < n; i++ {
				d = binary.BigEndian.AppendUint16(d, s.reg[[2]int{fc, dir + i}])
			}
		}
		s.mu.Unlock()
		h := append([]byte{}, q[:4]...)
		h = binary.BigEndian.AppendUint16(h, uint16(len(d)+1))
		c.Write(append(append(h, q[6]), d...))
	}
}

func nuevoSimNotifier(dir string) *simModbus {
	s := nuevoSimModbus(dir, map[int]int{3: 9300, 4: 5200})
	for i := 0; i < 4000; i++ {
		s.reg[[2]int{3, i}] = 0x00ff
	}
	for i := 0; i < 40; i++ { // 40 detectores y 10 módulos en el lazo 1, habilitados y sin novedad
		s.reg[[2]int{3, i}] = 1 << 10
		if i < 10 {
			s.reg[[2]int{3, 200 + i}] = 1 << 10
		}
	}
	s.reg[[2]int{4, 5118}] = 1
	return s
}

// una central que avisa por DC-09
type simDC09 struct {
	c       net.Conn
	r       *bufio.Reader
	n       int
	cta, kk string
}

func (s *simDC09) marco(id, datos string, h time.Time) string {
	s.n = s.n%9999 + 1
	hora := h.UTC().Format("_15:04:05,01-02-2006")
	if s.kk != "" {
		c, err := cifrar(s.kk, datos+"]"+hora)
		if err != nil {
			panic(err)
		}
		return enmarcar(fmt.Sprintf(`"*%s"%04dR1L1#%s[%s`, id, s.n, s.cta, c))
	}
	return enmarcar(fmt.Sprintf(`"%s"%04dR1L1#%s[%s]%s`, id, s.n, s.cta, datos, hora))
}

func (s *simDC09) manda(m string) string {
	s.c.SetDeadline(time.Now().Add(2 * time.Second))
	io.WriteString(s.c, m)
	r, err := s.r.ReadString('\r')
	if err != nil {
		return ""
	}
	return r
}

func (s *simDC09) di(t string) string {
	switch {
	case t == "vida":
		return s.manda(s.marco("NULL", "", time.Now()))
	case len(t) > 3 && (t[0] == 'E' || t[0] == 'R') && t[1] >= '0' && t[1] <= '9':
		return s.manda(s.marco("ADM-CID", "#"+s.cta+"|"+map[byte]string{'E': "1", 'R': "3"}[t[0]]+t[1:], time.Now()))
	}
	return s.manda(s.marco("SIA-DCS", "#"+s.cta+"|N"+t, time.Now()))
}

func nuevoSimDC09(dir, cta, clave string) *simDC09 {
	c, err := net.DialTimeout("tcp", dir, 3*time.Second)
	if err != nil {
		panic(err)
	}
	return &simDC09{c: c, r: bufio.NewReader(c), cta: cta, kk: clave}
}

func simular(a []string) {
	arg := func(i int, d string) string {
		if len(a) > i {
			return a[i]
		}
		return d
	}
	in := bufio.NewScanner(os.Stdin)
	switch a[0] {
	case "contactos":
		s := nuevoSimModbus(":"+arg(1, "5020"), map[int]int{1: 16, 2: 16})
		s.pon(2, 1, 1) // relé de falla: cerrado mientras todo está bien
		fmt.Println("Módulo de contactos en", s.l.Addr(), "· entrada 0 alarma, 1 falla (cerrada = bien), 2 supervisión")
		for in.Scan() {
			var e, v int
			if n, _ := fmt.Sscan(in.Text(), &e, &v); n == 2 {
				s.pon(2, e, uint16(v))
			}
		}
	case "notifier":
		s := nuevoSimNotifier(":" + arg(1, "5021"))
		fmt.Println("Pasarela en", s.l.Addr())
		for in.Scan() {
			f := strings.Fields(in.Text())
			if len(f) < 2 {
				continue
			}
			n, _ := strconv.Atoi(f[1])
			if f[0] == "panel" {
				s.pon(4, 5001, uint16(n))
			} else if f[0] == "central" {
				s.pon(4, 5118, uint16(n))
			} else if len(f[0]) == 6 {
				p, _ := strconv.Atoi(f[0][3:])
				d := (int(f[0][1]-'1'))*400 + p - 1
				if f[0][2] == 'M' {
					d += 200
				}
				s.pon(3, d, map[string]uint16{"alarma": 1<<11 | 0x10, "supervision": 1<<11 | 0x40, "falla": 1 << 13}[f[1]]|1<<10)
			}
		}
	case "dc09":
		s := nuevoSimDC09(arg(1, "127.0.0.1:9999"), arg(2, "1234"), arg(3, ""))
		for in.Scan() {
			fmt.Printf("%q\n", s.di(strings.TrimSpace(in.Text())))
		}
	}
}
