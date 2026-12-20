// La puerta de enlace y el DNS de esta compu (1.7), para revisar que contesten. Sin nada que instalar: lo que dice el
// sistema (Linux: /proc/net/route y /etc/resolv.conf; Mac: route y scutil; Windows: route print e ipconfig /all).
package main

import (
	"crypto/rand"
	"encoding/binary"
	"encoding/hex"
	"net"
	"os"
	"regexp"
	"runtime"
	"strings"
	"time"
)

func puertaEnlace() string {
	switch runtime.GOOS {
	case "linux":
		b, _ := os.ReadFile("/proc/net/route")
		return rutaLinux(string(b))
	case "darwin":
		out, _ := salida(cmdOculto("route", "-n", "get", "default"), 4*time.Second)
		if m := regexp.MustCompile(`gateway:\s*([0-9.]+)`).FindStringSubmatch(out); m != nil {
			return m[1]
		}
	case "windows":
		out, _ := salida(cmdOculto("route", "print", "-4", "0.0.0.0"), 6*time.Second)
		return rutaWindows(out)
	}
	return ""
}

// /proc/net/route: «eth0 00000000 0101A8C0 0003 …» (destino 0 = por defecto; la IP en hexadecimal al revés)
func rutaLinux(t string) string {
	for _, ln := range strings.Split(t, "\n") {
		f := strings.Fields(ln)
		if len(f) < 3 || f[1] != "00000000" {
			continue
		}
		b, err := hex.DecodeString(f[2])
		if err != nil || len(b) != 4 || binary.LittleEndian.Uint32(b) == 0 {
			continue
		}
		return net.IPv4(b[3], b[2], b[1], b[0]).String()
	}
	return ""
}

// route print: «0.0.0.0  0.0.0.0  192.168.1.1  192.168.1.20  25»
func rutaWindows(t string) string {
	for _, ln := range strings.Split(t, "\n") {
		f := strings.Fields(ln)
		if len(f) >= 4 && f[0] == "0.0.0.0" && f[1] == "0.0.0.0" && net.ParseIP(f[2]).To4() != nil {
			return f[2]
		}
	}
	return ""
}

var reIPv4 = regexp.MustCompile(`\b(\d{1,3}(?:\.\d{1,3}){3})\b`)

func servidoresDNS() []string {
	var l []string
	switch runtime.GOOS {
	case "linux":
		b, _ := os.ReadFile("/etc/resolv.conf")
		l = dnsResolv(string(b))
		if todosLocales(l) { // systemd-resolved: el de verdad lo sabe resolvectl
			out, _ := salida(cmdOculto("resolvectl", "dns"), 4*time.Second)
			if x := reIPv4.FindAllString(out, -1); len(x) > 0 {
				l = x
			}
		}
	case "darwin":
		out, _ := salida(cmdOculto("scutil", "--dns"), 4*time.Second)
		for _, m := range regexp.MustCompile(`nameserver\[\d+\]\s*:\s*([0-9.]+)`).FindAllStringSubmatch(out, -1) {
			l = append(l, m[1])
		}
	case "windows":
		out, _ := salida(cmdOculto("ipconfig", "/all"), 8*time.Second)
		l = dnsIpconfig(out)
	}
	out, visto := []string{}, map[string]bool{}
	for _, s := range l {
		if ip := net.ParseIP(s).To4(); ip != nil && !visto[s] && len(out) < 3 {
			visto[s] = true
			out = append(out, s)
		}
	}
	return out
}

func todosLocales(l []string) bool {
	for _, s := range l {
		if !net.ParseIP(s).IsLoopback() {
			return false
		}
	}
	return len(l) > 0
}

func dnsResolv(t string) []string {
	var l []string
	for _, ln := range strings.Split(t, "\n") {
		if f := strings.Fields(ln); len(f) >= 2 && f[0] == "nameserver" {
			l = append(l, f[1])
		}
	}
	return l
}

// ipconfig /all (en cualquier idioma): la línea que dice «DNS» y termina en una IP, y las que siguen con solo una IP
func dnsIpconfig(t string) []string {
	var l []string
	dentro := false
	for _, ln := range strings.Split(t, "\n") {
		s := strings.TrimSpace(ln)
		switch {
		case strings.Contains(strings.ToUpper(ln), "DNS") && strings.Contains(ln, ":"):
			v := strings.TrimSpace(ln[strings.LastIndex(ln, ":")+1:])
			dentro = net.ParseIP(v).To4() != nil
			if dentro {
				l = append(l, v)
			}
		case dentro && net.ParseIP(s).To4() != nil:
			l = append(l, s)
		default:
			dentro = false
		}
	}
	return l
}

// consultaDNS: pregunta por example.com (el dominio de ejemplo de internet). Devuelve si contestó y si encontró el nombre.
func consultaDNS(srv string, espera time.Duration) (bool, bool) {
	if !strings.Contains(srv, ":") {
		srv = net.JoinHostPort(srv, "53")
	}
	c, err := net.DialTimeout("udp4", srv, espera)
	if err != nil {
		return false, false
	}
	defer c.Close()
	id := make([]byte, 2)
	rand.Read(id)
	q := append(id, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 7, 'e', 'x', 'a', 'm', 'p', 'l', 'e', 3, 'c', 'o', 'm', 0, 0, 1, 0, 1)
	c.SetDeadline(time.Now().Add(espera))
	if _, err := c.Write(q); err != nil {
		return false, false
	}
	b := make([]byte, 512)
	for {
		n, err := c.Read(b)
		if err != nil {
			return false, false
		}
		if n >= 12 && b[0] == id[0] && b[1] == id[1] && b[2]&0x80 != 0 {
			return true, b[3]&0x0f == 0 && binary.BigEndian.Uint16(b[6:8]) > 0
		}
	}
}
