package main

import (
	"encoding/binary"
	"net"
	"syscall"
	"time"
	"unsafe"
)

// Windows: IcmpSendEcho (iphlpapi.dll), lo mismo que usan ping y tracert; no pide administrador
var (
	iphlp      = syscall.NewLazyDLL("iphlpapi.dll")
	icmpCrear  = iphlp.NewProc("IcmpCreateFile")
	icmpCerrar = iphlp.NewProc("IcmpCloseHandle")
	icmpEco    = iphlp.NewProc("IcmpSendEcho")
)

type ipOpciones struct {
	TTL, TOS, Flags, Largo byte
	Datos                  uintptr
}

func sondaTTL(dest string, ttl int) eco {
	d := net.ParseIP(dest).To4()
	h, _, _ := icmpCrear.Call()
	if d == nil || h == 0 || h == ^uintptr(0) {
		return eco{}
	}
	defer icmpCerrar.Call(h)
	datos, resp, op := make([]byte, 32), make([]byte, 512), ipOpciones{TTL: byte(ttl)}
	t0 := time.Now()
	n, _, _ := icmpEco.Call(h, uintptr(binary.LittleEndian.Uint32(d)), uintptr(unsafe.Pointer(&datos[0])), uintptr(len(datos)), uintptr(unsafe.Pointer(&op)), uintptr(unsafe.Pointer(&resp[0])), uintptr(len(resp)), 1000)
	ms := float64(time.Since(t0).Microseconds()) / 1000
	if n == 0 {
		return eco{}
	}
	estado, rtt := binary.LittleEndian.Uint32(resp[4:]), float64(binary.LittleEndian.Uint32(resp[8:]))
	if rtt > 0 {
		ms = rtt
	}
	ip := net.IPv4(resp[0], resp[1], resp[2], resp[3]).String()
	corta := estado == 11002 || estado == 11003 // no hay camino (a la red o al equipo), dicho por ese router; 11013: se acabaron los saltos
	return eco{IP: ip, Ms: ms, Llego: estado == 0, OK: estado == 0 || estado == 11013 || corta && !misIPs()[ip], Corta: corta}
}
