// Ping continuo (1.6.1, Christian 18/12: «o tirarle ping»): a uno o a varios equipos a la vez, uno por segundo, con el
// ping del sistema (no pide permisos de administrador en Windows, Mac ni Linux). La pantalla pregunta cada segundo por
// los que quiere ver; el que nadie pide en 5 segundos se para solo. Guarda los últimos 120 tiempos de cada uno.
package main

import (
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"
)

const (
	pingMax      = 64  // equipos a la vez
	pingGuarda   = 120 // tiempos que se guardan de cada uno
	pingDevuelve = 60  // los que van a la pantalla (el gráfico)
)

type pinger struct {
	IP       string    `json:"ip"`
	N        int       `json:"n"`        // enviados
	Perdidos int       `json:"perdidos"` // sin respuesta
	Ult      []float64 `json:"ult"`      // los últimos tiempos en ms (-1: no contestó)
	Min      float64   `json:"min"`
	Max      float64   `json:"max"`
	Prom     float64   `json:"prom"`
	TTL      int       `json:"ttl,omitempty"`
	suma     float64
	ok       int
	pedido   time.Time
	todos    []float64
}

var pings = struct {
	sync.Mutex
	m map[string]*pinger
}{m: map[string]*pinger{}}

var reTTL = regexp.MustCompile(`(?i)ttl[=:]\s*(\d+)`)

// un ping: (contestó, ms, TTL)
func pingTTL(ip string) (bool, *float64, int) {
	t0 := time.Now()
	out, err := salida(cmdOculto("ping", argsPing(ip)...), 3*time.Second)
	if err != nil || !strings.Contains(strings.ToUpper(out), "TTL=") {
		return false, nil, 0
	}
	ms := float64(time.Since(t0).Microseconds()) / 1000
	if m := reMS.FindStringSubmatch(out); m != nil {
		fmt.Sscanf(strings.Replace(m[1], ",", ".", 1), "%g", &ms)
	} else if strings.Contains(out, "<1") { // Windows: «tiempo<1m»
		ms = 0.5
	}
	ttl := 0
	if m := reTTL.FindStringSubmatch(out); m != nil {
		fmt.Sscanf(m[1], "%d", &ttl)
	}
	return true, &ms, ttl
}

func (p *pinger) correr() {
	for {
		pings.Lock()
		if time.Since(p.pedido) > 5*time.Second {
			delete(pings.m, p.IP)
			pings.Unlock()
			return
		}
		pings.Unlock()
		t0 := time.Now()
		ok, ms, ttl := pingTTL(p.IP)
		pings.Lock()
		v := -1.0
		p.N++
		if ok {
			v = *ms
			if p.ok == 0 || v < p.Min {
				p.Min = v
			}
			if v > p.Max {
				p.Max = v
			}
			p.ok++
			p.suma += v
			p.Prom = p.suma / float64(p.ok)
			p.TTL = ttl
		} else {
			p.Perdidos++
		}
		p.todos = append(p.todos, v)
		if len(p.todos) > pingGuarda {
			p.todos = p.todos[len(p.todos)-pingGuarda:]
		}
		pings.Unlock()
		if d := time.Second - time.Since(t0); d > 0 {
			time.Sleep(d)
		}
	}
}

// POST {"ips": [...], "reiniciar": [...]} → el estado de cada uno. Los que no vienen en «ips» se paran solos.
func pingHTTP(w http.ResponseWriter, r *http.Request) {
	var d struct {
		IPs       []string `json:"ips"`
		Reiniciar []string `json:"reiniciar"`
	}
	json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16)).Decode(&d)
	if len(d.IPs) > pingMax {
		d.IPs = d.IPs[:pingMax]
	}
	re := map[string]bool{}
	for _, ip := range d.Reiniciar {
		re[ip] = true
	}
	out := map[string]pinger{}
	pings.Lock()
	defer pings.Unlock()
	for _, ip := range d.IPs {
		if x := net.ParseIP(ip); x == nil || x.To4() == nil {
			continue
		}
		p := pings.m[ip]
		if p != nil && re[ip] {
			p.N, p.Perdidos, p.Min, p.Max, p.Prom, p.suma, p.ok, p.todos = 0, 0, 0, 0, 0, 0, 0, nil
		}
		if p == nil {
			p = &pinger{IP: ip}
			pings.m[ip] = p
			p.pedido = time.Now()
			go p.correr()
		}
		p.pedido = time.Now()
		c := *p
		c.Ult = append([]float64(nil), p.todos[max(0, len(p.todos)-pingDevuelve):]...)
		out[ip] = c
	}
	jsonW(w, out, 200)
}
