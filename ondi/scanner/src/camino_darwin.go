package main

import (
	"strconv"
	"time"
)

// Mac: el traceroute del sistema, de a un salto (ya trae el permiso que hace falta)
func sondaTTL(dest string, ttl int) eco {
	n := strconv.Itoa(ttl)
	out, _ := salida(cmdOculto("/usr/sbin/traceroute", "-I", "-n", "-q", "1", "-w", "1", "-f", n, "-m", n, dest), 3*time.Second)
	return leerTraceroute(out, dest)
}
