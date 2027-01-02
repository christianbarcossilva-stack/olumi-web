package main

import (
	"encoding/binary"
	"net"
	"syscall"
	"time"
)

// Linux: un ping común (o, si el sistema no lo deja sin permisos, un paquete UDP como tracepath) con límite de saltos. El
// router donde se acaba avisa y el sistema deja el aviso en la cola de errores del socket (IP_RECVERR): no hace falta root.
func sondaTTL(dest string, ttl int) eco {
	d := net.ParseIP(dest).To4()
	if d == nil {
		return eco{}
	}
	icmp := true
	fd, err := syscall.Socket(syscall.AF_INET, syscall.SOCK_DGRAM, syscall.IPPROTO_ICMP)
	if err != nil {
		icmp = false
		if fd, err = syscall.Socket(syscall.AF_INET, syscall.SOCK_DGRAM, syscall.IPPROTO_UDP); err != nil {
			return eco{}
		}
	}
	defer syscall.Close(fd)
	syscall.SetsockoptInt(fd, syscall.IPPROTO_IP, syscall.IP_TTL, ttl)
	syscall.SetsockoptInt(fd, syscall.IPPROTO_IP, syscall.IP_RECVERR, 1)
	sa := &syscall.SockaddrInet4{Port: 33434 + ttl, Addr: [4]byte(d)}
	p := make([]byte, 40)
	if icmp {
		sa.Port = 0
		p[0], p[7] = 8, byte(ttl) // pedido de eco; el sistema pone el identificador y la suma
	}
	t0 := time.Now()
	if syscall.Sendto(fd, p, 0, sa) != nil {
		return eco{}
	}
	b, oob := make([]byte, 512), make([]byte, 512)
	for time.Since(t0) < time.Second {
		ms := float64(time.Since(t0).Microseconds()) / 1000
		if _, n, _, _, err := syscall.Recvmsg(fd, b, oob, syscall.MSG_ERRQUEUE|syscall.MSG_DONTWAIT); err == nil {
			C, _ := syscall.ParseSocketControlMessage(oob[:n])
			for _, c := range C { // sock_extended_err (16 bytes) y la dirección del que avisó
				if c.Header.Level != syscall.IPPROTO_IP || c.Header.Type != syscall.IP_RECVERR || len(c.Data) < 24 || c.Data[4] != 2 || binary.NativeEndian.Uint16(c.Data[16:]) != syscall.AF_INET {
					continue
				}
				ip := net.IP(c.Data[20:24]).String()
				corta := c.Data[5] == 3 && ip != dest // 3: no hay camino; 11: se acabaron los saltos
				return eco{IP: ip, Ms: ms, Llego: ip == dest, OK: c.Data[5] == 11 || ip == dest || corta && !misIPs()[ip], Corta: corta}
			}
			return eco{}
		}
		if n, _, err := syscall.Recvfrom(fd, b, syscall.MSG_DONTWAIT); err == nil && n > 0 {
			return eco{IP: dest, Ms: ms, Llego: true, OK: true}
		}
		time.Sleep(200 * time.Microsecond)
	}
	return eco{}
}
