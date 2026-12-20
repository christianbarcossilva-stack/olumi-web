// ¿Cuántos servidores DHCP hay en la red? (1.7). Se manda un DHCPDISCOVER y un DHCPINFORM por broadcast y se anotan los
// que contestan, sin pedir nunca la IP ofrecida (no se manda DHCPREQUEST: ninguna IP queda tomada). Necesita el puerto 68
// de esta compu: en Linux hace falta ser administrador; en la Mac y en Windows depende de si el sistema lo tiene ocupado.
// Si no se puede, la revisión lo dice («DHCP sin revisar») y no inventa nada.
package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/binary"
	"fmt"
	"net"
	"time"
)

type ServDHCP struct {
	ID     string `json:"id"`               // la IP del servidor (opción 54, o de dónde vino)
	Router string `json:"router,omitempty"` // la puerta de enlace que da
	DNS    string `json:"dns,omitempty"`
	Masc   string `json:"masc,omitempty"`
}

// las pruebas los cambian (en Linux el 67 y el 68 piden ser administrador)
var dhcpCli, dhcpSrv, dhcpDestino = 68, 67, "255.255.255.255"

var galleta = []byte{99, 130, 83, 99}

func paqueteDHCP(tipo byte, xid uint32, mac net.HardwareAddr, ci net.IP) []byte {
	b := make([]byte, 240, 300)
	b[0], b[1], b[2] = 1, 1, 6
	binary.BigEndian.PutUint32(b[4:], xid)
	b[10] = 0x80 // que la respuesta venga por broadcast: esta compu ya tiene su IP y no hay que tocarla
	if ci != nil {
		copy(b[12:16], ci.To4())
	}
	copy(b[28:34], mac)
	copy(b[236:], galleta)
	b = append(b, 53, 1, tipo, 55, 4, 1, 3, 6, 54, 255)
	for len(b) < 300 {
		b = append(b, 0)
	}
	return b
}

func leerDHCP(b []byte, xid uint32, de string) (ServDHCP, bool) {
	s := ServDHCP{ID: de}
	if len(b) < 241 || b[0] != 2 || binary.BigEndian.Uint32(b[4:]) != xid || !bytes.Equal(b[236:240], galleta) {
		return s, false
	}
	tipo := byte(0)
	ips := func(v []byte) string {
		out := ""
		for i := 0; i+4 <= len(v); i += 4 {
			if out != "" {
				out += ", "
			}
			out += net.IP(v[i : i+4]).String()
		}
		return out
	}
	for i := 240; i < len(b); {
		o := b[i]
		if o == 255 {
			break
		}
		if o == 0 {
			i++
			continue
		}
		if i+1 >= len(b) || i+2+int(b[i+1]) > len(b) {
			break
		}
		v := b[i+2 : i+2+int(b[i+1])]
		switch o {
		case 53:
			if len(v) == 1 {
				tipo = v[0]
			}
		case 54:
			if len(v) == 4 {
				s.ID = net.IP(v).String()
			}
		case 3:
			s.Router = ips(v)
		case 6:
			s.DNS = ips(v)
		case 1:
			if len(v) == 4 {
				s.Masc = net.IP(v).String()
			}
		}
		i += 2 + len(v)
	}
	return s, tipo == 2 || tipo == 5 // OFFER o ACK
}

// la placa por donde sale esta compu: su IP y su MAC
func placaSalida() (net.IP, net.HardwareAddr) {
	sal := net.ParseIP(ipSalida())
	ifs, _ := net.Interfaces()
	for _, i := range ifs {
		addrs, _ := i.Addrs()
		for _, a := range addrs {
			if n, ok := a.(*net.IPNet); ok && sal != nil && n.IP.Equal(sal) && len(i.HardwareAddr) == 6 {
				return sal, i.HardwareAddr
			}
		}
	}
	for _, i := range ifs {
		if i.Flags&net.FlagUp != 0 && i.Flags&net.FlagLoopback == 0 && len(i.HardwareAddr) == 6 {
			return sal, i.HardwareAddr
		}
	}
	return sal, nil
}

func pedirDHCP(espera time.Duration) ([]ServDHCP, error) {
	lc := net.ListenConfig{Control: reusarPuerto}
	pc, err := lc.ListenPacket(context.Background(), "udp4", fmt.Sprintf("0.0.0.0:%d", dhcpCli))
	if err != nil {
		return nil, err
	}
	defer pc.Close()
	ip, mac := placaSalida()
	if mac == nil {
		return nil, fmt.Errorf("sin placa de red")
	}
	x := make([]byte, 4)
	rand.Read(x)
	xid := binary.BigEndian.Uint32(x)
	dst := &net.UDPAddr{IP: net.ParseIP(dhcpDestino), Port: dhcpSrv}
	for i := 0; i < 2; i++ {
		pc.WriteTo(paqueteDHCP(1, xid, mac, nil), dst) // DHCPDISCOVER
		if ip != nil {
			pc.WriteTo(paqueteDHCP(8, xid, mac, ip), dst) // DHCPINFORM: solo pide los datos de la red
		}
	}
	vistos, out := map[string]bool{}, []ServDHCP{}
	pc.SetReadDeadline(time.Now().Add(espera))
	buf := make([]byte, 1500)
	for {
		n, de, err := pc.ReadFrom(buf)
		if err != nil {
			break
		}
		h, _, _ := net.SplitHostPort(de.String())
		if s, ok := leerDHCP(buf[:n], xid, h); ok && !vistos[s.ID] {
			vistos[s.ID] = true
			out = append(out, s)
		}
	}
	return out, nil
}
