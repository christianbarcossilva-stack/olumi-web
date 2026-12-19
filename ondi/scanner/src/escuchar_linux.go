package main

import (
	"errors"
	"net"
	"os"
	"syscall"
	"time"
	"unsafe"
)

func htons(x uint16) uint16 { return x<<8 | x>>8 }

// Linux: un socket de paquetes en la placa, anotado a las direcciones de LLDP y CDP (necesita permiso de captura)
func capturar(placa string, hasta time.Time, cortar <-chan struct{}, f func([]byte) bool) error {
	ifi, err := net.InterfaceByName(placa)
	if err != nil {
		return err
	}
	fd, err := syscall.Socket(syscall.AF_PACKET, syscall.SOCK_RAW, int(htons(syscall.ETH_P_ALL)))
	if errors.Is(err, syscall.EPERM) || errors.Is(err, syscall.EACCES) {
		exe, _ := os.Executable()
		return errNoSePuede{"En Linux, escuchar al switch necesita permiso de captura. Abrí una terminal y escribí: sudo setcap cap_net_raw+ep \"" + exe + "\" (una sola vez). Sin eso, alcanza con leer los switches por SNMP."}
	}
	if err != nil {
		return err
	}
	defer syscall.Close(fd)
	if err := syscall.Bind(fd, &syscall.SockaddrLinklayer{Protocol: htons(syscall.ETH_P_ALL), Ifindex: ifi.Index}); err != nil {
		return err
	}
	for _, m := range [][]byte{macLLDP, macCDP} { // struct packet_mreq; PACKET_ADD_MEMBERSHIP (1), PACKET_MR_MULTICAST (0)
		mr := struct {
			ifindex    int32
			tipo, alen uint16
			dir        [8]byte
		}{ifindex: int32(ifi.Index), alen: 6}
		copy(mr.dir[:], m)
		syscall.Syscall6(syscall.SYS_SETSOCKOPT, uintptr(fd), syscall.SOL_PACKET, 1, uintptr(unsafe.Pointer(&mr)), unsafe.Sizeof(mr), 0)
	}
	tv := syscall.Timeval{Sec: 1}
	syscall.SetsockoptTimeval(fd, syscall.SOL_SOCKET, syscall.SO_RCVTIMEO, &tv)
	buf := make([]byte, 9000)
	for time.Now().Before(hasta) {
		select {
		case <-cortar:
			return nil
		default:
		}
		n, _, err := syscall.Recvfrom(fd, buf, 0)
		if err != nil || n < 14 {
			continue
		}
		if f(buf[:n]) {
			return nil
		}
	}
	return nil
}
