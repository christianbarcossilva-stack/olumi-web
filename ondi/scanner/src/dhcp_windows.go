package main

import "syscall"

// en Windows no se comparte el puerto: si lo tiene el cliente DHCP del sistema, la revisión dice que no se pudo
func reusarPuerto(_, _ string, c syscall.RawConn) error {
	return c.Control(func(fd uintptr) {
		syscall.SetsockoptInt(syscall.Handle(fd), syscall.SOL_SOCKET, syscall.SO_BROADCAST, 1)
	})
}
