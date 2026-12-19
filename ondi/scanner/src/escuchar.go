// «Escuchar al switch»: los switches administrables avisan cada 30 segundos (LLDP) o 60 (CDP, Cisco) por cada boca quiénes
// son, cómo se llama esa boca y en qué VLAN está. Ondi Scanner escucha ese aviso en la placa de red de esta compu y dice
// «Estás en la boca Gi1/0/12 de SW-CORE, VLAN 20». Solo escucha: no manda nada.
// Hace falta leer paquetes crudos: en Linux con permiso de captura, en la Mac con permiso de captura (el que da Wireshark
// con ChmodBPF) y en Windows con Npcap, que no viene instalado. Donde no se puede, la pantalla lo dice y alcanza con SNMP.
package main

import (
	"encoding/binary"
	"encoding/json"
	"errors"
	"net"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

var (
	macLLDP = []byte{0x01, 0x80, 0xc2, 0x00, 0x00, 0x0e}
	macCDP  = []byte{0x01, 0x00, 0x0c, 0xcc, 0xcc, 0xcc}
)

// errNoSePuede: este sistema no deja escuchar (el texto es para la pantalla)
type errNoSePuede struct{ motivo string }

func (e errNoSePuede) Error() string { return e.motivo }

func parsearTrama(f []byte) *Vecino {
	if len(f) < 22 {
		return nil
	}
	if et := binary.BigEndian.Uint16(f[12:]); et == 0x88cc {
		return parsearLLDP(f[14:])
	} else if et == 0x8100 && len(f) > 18 && binary.BigEndian.Uint16(f[16:]) == 0x88cc {
		return parsearLLDP(f[18:])
	}
	if string(f[:6]) == string(macCDP) && len(f) > 26 && string(f[14:22]) == "\xaa\xaa\x03\x00\x00\x0c\x20\x00" {
		return parsearCDP(f[26:])
	}
	return nil
}

func parsearLLDP(p []byte) *Vecino {
	v := &Vecino{Por: "LLDP"}
	var desc, pid string
	for len(p) >= 2 {
		h := binary.BigEndian.Uint16(p)
		t, n := h>>9, int(h&0x1ff)
		if len(p) < 2+n {
			break
		}
		x := p[2 : 2+n]
		p = p[2+n:]
		switch {
		case t == 0:
			p = nil
		case t == 1 && n > 1:
			if x[0] == 4 && n == 7 {
				v.Chasis = macTxt(x[1:])
			} else {
				v.Chasis = recorte(string(x[1:]), 60)
			}
		case t == 2 && n > 1:
			if x[0] == 3 && n == 7 {
				pid = macTxt(x[1:])
			} else {
				pid = recorte(string(x[1:]), 40)
			}
		case t == 4:
			desc = recorte(string(x), 60)
		case t == 5:
			v.Nombre = recorte(string(x), 60)
		case t == 6:
			v.Modelo = recorte(string(x), 120)
		case t == 7 && n >= 4:
			v.Switch = binary.BigEndian.Uint16(x[2:])&(0x04|0x10) != 0 // bridge o router
		case t == 8 && n >= 6 && x[1] == 1 && x[0] == 5:
			v.IP = net.IP(x[2:6]).String()
		case t == 127 && n >= 6 && string(x[:3]) == "\x00\x80\xc2":
			switch x[3] {
			case 1:
				v.VLAN = int(binary.BigEndian.Uint16(x[4:]))
			case 3:
				if n >= 7 && n >= 7+int(x[6]) {
					if v.VLANs == nil {
						v.VLANs = map[int]string{}
					}
					v.VLANs[int(binary.BigEndian.Uint16(x[4:]))] = recorte(string(x[7:7+int(x[6])]), 40)
				}
			}
		}
	}
	v.Puerto = pid
	if pid == "" || strings.Count(pid, ":") == 5 { // la boca dicha como MAC no le sirve a nadie: la descripción
		v.Puerto = desc
	} else if desc != "" && desc != pid {
		v.Puerto = pid + " · " + desc
	}
	if v.Nombre == "" && v.Chasis == "" {
		return nil
	}
	return v
}

func parsearCDP(p []byte) *Vecino {
	v := &Vecino{Por: "CDP"}
	for len(p) >= 4 {
		t, n := binary.BigEndian.Uint16(p), int(binary.BigEndian.Uint16(p[2:]))
		if n < 4 || len(p) < n {
			break
		}
		x := p[4:n]
		p = p[n:]
		switch t {
		case 1:
			v.Nombre = recorte(string(x), 60)
		case 2: // direcciones: cantidad (4), y cada una: tipo, largo, protocolo (0xcc = IP), largo, dirección
			if len(x) >= 13 && x[4] == 1 && x[6] == 0xcc && binary.BigEndian.Uint16(x[7:]) == 4 {
				v.IP = net.IP(x[9:13]).String()
			}
		case 3:
			v.Puerto = recorte(string(x), 40)
		case 4:
			if len(x) == 4 {
				v.Switch = binary.BigEndian.Uint32(x)&(0x01|0x08) != 0
			}
		case 6:
			v.Modelo = recorte(string(x), 80)
		case 10:
			if len(x) == 2 {
				v.VLAN = int(binary.BigEndian.Uint16(x))
			}
		}
	}
	if v.Nombre == "" {
		return nil
	}
	return v
}

// lo último que se escuchó (vale una hora)
var oido struct {
	sync.Mutex
	v *Vecino
	t time.Time
}
var escuchando atomic.Bool

func escuchado() *Vecino {
	oido.Lock()
	defer oido.Unlock()
	if oido.v == nil || time.Since(oido.t) > time.Hour {
		return nil
	}
	return oido.v
}

// la placa de la red de esta compu (la primera con IP, que es la que tiene la ruta)
func placaPrincipal() string {
	for _, r := range misRedes() {
		return r.Placa
	}
	return ""
}

func escucharHTTP(w http.ResponseWriter, r *http.Request) {
	placa := r.URL.Query().Get("placa")
	if placa == "" {
		placa = placaPrincipal()
	}
	if _, err := net.InterfaceByName(placa); err != nil {
		jsonW(w, map[string]string{"error": "No encontré la placa de red de esta compu."}, 400)
		return
	}
	if !escuchando.CompareAndSwap(false, true) {
		jsonW(w, map[string]string{"error": "Ya está escuchando."}, 409)
		return
	}
	defer escuchando.Store(false)
	fl, _ := w.(http.Flusher)
	w.Header().Set("Content-Type", "application/x-ndjson")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(200)
	emitir := func(v any) {
		b, _ := json.Marshal(v)
		w.Write(append(b, '\n'))
		if fl != nil {
			fl.Flush()
		}
	}
	emitir(map[string]any{"t": "inicio", "placa": placa, "seg": 65})
	var hallado *Vecino
	err := capturar(placa, time.Now().Add(65*time.Second), r.Context().Done(), func(f []byte) bool {
		hallado = parsearTrama(f)
		return hallado != nil
	})
	var ne errNoSePuede
	switch {
	case errors.As(err, &ne):
		emitir(map[string]any{"t": "no", "motivo": ne.motivo})
	case err != nil:
		emitir(map[string]any{"t": "no", "motivo": "No se pudo escuchar: " + err.Error()})
	case hallado == nil:
		emitir(map[string]any{"t": "nada"})
	default:
		hallado.Placa = placa
		oido.Lock()
		oido.v, oido.t = hallado, time.Now()
		oido.Unlock()
		ultimo.Lock()
		t := ultimo.Topologia
		if t == nil {
			t = &Topologia{Fecha: time.Now().Format(time.RFC3339)}
		}
		t.Escucha = hallado
		ultimo.Topologia = t
		ultimo.Unlock()
		guardarTopo(t)
		emitir(map[string]any{"t": "fin", "vecino": hallado})
	}
}
