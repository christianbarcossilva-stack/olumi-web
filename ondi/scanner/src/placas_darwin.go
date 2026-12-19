package main

import (
	"regexp"
	"strings"
	"time"
)

func idiomaSO() string {
	out, _ := salida(cmdOculto("defaults", "read", "-g", "AppleLanguages"), 3*time.Second)
	if m := regexp.MustCompile(`[A-Za-z]{2,3}(?:-[A-Za-z0-9]+)*`).FindString(out); m != "" {
		return m
	}
	out, _ = salida(cmdOculto("defaults", "read", "-g", "AppleLocale"), 3*time.Second)
	return strings.TrimSpace(out)
}

// la placa de wifi (en0 en las portátiles, en1 en algunas de escritorio) y su red. Desde macOS 14.4 el nombre de la red
// puede venir tapado («<redacted>») sin permiso de Localización: entonces no se muestra.
func wifiPlacas(_ []string) map[string]string {
	m := map[string]string{}
	hw, _ := salida(cmdOculto("networksetup", "-listallhardwareports"), 5*time.Second)
	for _, b := range strings.Split(hw, "\n\n") {
		if !regexp.MustCompile(`(?i)Hardware Port: (Wi-?Fi|AirPort)`).MatchString(b) {
			continue
		}
		if d := regexp.MustCompile(`Device: (\S+)`).FindStringSubmatch(b); d != nil {
			m[d[1]] = ssidMac(d[1])
		}
	}
	return m
}

func ssidMac(placa string) string {
	if l := wifiNativo(); l != nil && l.Actual != nil && l.Actual.SSID != "" { // la app, con su permiso de Localización
		return l.Actual.SSID
	}
	out, _ := salida(cmdOculto("ipconfig", "getsummary", placa), 4*time.Second)
	if s := regexp.MustCompile(`(?m)^\s+SSID : (.+)$`).FindStringSubmatch(out); s != nil && !strings.Contains(s[1], "redacted") {
		return strings.TrimSpace(s[1])
	}
	out, _ = salida(cmdOculto("networksetup", "-getairportnetwork", placa), 4*time.Second)
	if _, s, ok := strings.Cut(out, "Network: "); ok && !strings.Contains(s, "redacted") {
		return strings.TrimSpace(s)
	}
	return ""
}
