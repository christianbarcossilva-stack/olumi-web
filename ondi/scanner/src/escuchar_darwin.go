package main

import (
	"encoding/binary"
	"errors"
	"fmt"
	"syscall"
	"time"
)

// Mac: BPF (/dev/bpf*). Por defecto solo lo abre el administrador; con Wireshark instalado (ChmodBPF) lo abre cualquiera
// del grupo access_bpf. Se escucha en modo promiscuo solo los 65 segundos, con un filtro que deja pasar LLDP y CDP.
func capturar(placa string, hasta time.Time, cortar <-chan struct{}, f func([]byte) bool) error {
	fd, err := -1, error(nil)
	for i := 0; i < 256 && fd < 0; i++ {
		fd, err = syscall.Open(fmt.Sprintf("/dev/bpf%d", i), syscall.O_RDONLY, 0)
		if errors.Is(err, syscall.EACCES) || errors.Is(err, syscall.EPERM) {
			return errNoSePuede{"En la Mac, escuchar al switch necesita permiso de captura de paquetes (el que deja Wireshark al instalar «ChmodBPF»). Sin eso, alcanza con leer los switches por SNMP."}
		}
	}
	if fd < 0 {
		return err
	}
	defer syscall.Close(fd)
	if _, err := syscall.SetBpfBuflen(fd, 65536); err != nil {
		return err
	}
	if err := syscall.SetBpfInterface(fd, placa); err != nil {
		return err
	}
	syscall.SetBpfImmediate(fd, 1)
	syscall.SetBpfPromisc(fd, 1)
	filtro := []syscall.BpfInsn{ // ethertype 0x88cc (LLDP) o destino 01:00:0c:cc:cc:cc (CDP)
		*syscall.BpfStmt(syscall.BPF_LD+syscall.BPF_H+syscall.BPF_ABS, 12),
		*syscall.BpfJump(syscall.BPF_JMP+syscall.BPF_JEQ+syscall.BPF_K, 0x88cc, 4, 0),
		*syscall.BpfStmt(syscall.BPF_LD+syscall.BPF_W+syscall.BPF_ABS, 0),
		*syscall.BpfJump(syscall.BPF_JMP+syscall.BPF_JEQ+syscall.BPF_K, 0x01000ccc, 0, 3),
		*syscall.BpfStmt(syscall.BPF_LD+syscall.BPF_H+syscall.BPF_ABS, 4),
		*syscall.BpfJump(syscall.BPF_JMP+syscall.BPF_JEQ+syscall.BPF_K, 0xcccc, 0, 1),
		*syscall.BpfStmt(syscall.BPF_RET+syscall.BPF_K, 65535),
		*syscall.BpfStmt(syscall.BPF_RET+syscall.BPF_K, 0),
	}
	if err := syscall.SetBpf(fd, filtro); err != nil {
		return err
	}
	tv := syscall.Timeval{Sec: 1}
	syscall.SetBpfTimeout(fd, &tv)
	buf := make([]byte, 65536)
	for time.Now().Before(hasta) {
		select {
		case <-cortar:
			return nil
		default:
		}
		n, err := syscall.Read(fd, buf)
		if err != nil || n <= 0 {
			continue
		}
		for p := buf[:n]; len(p) >= 18; { // bpf_hdr: tiempo (8), largo capturado (4), largo (4), largo de la cabecera (2)
			largo, hl := int(binary.LittleEndian.Uint32(p[8:])), int(binary.LittleEndian.Uint16(p[16:]))
			if hl+largo > len(p) {
				break
			}
			if f(p[hl : hl+largo]) {
				return nil
			}
			if a := (hl + largo + 3) &^ 3; a < len(p) {
				p = p[a:]
			} else {
				break
			}
		}
	}
	return nil
}
