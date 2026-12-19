package main

import (
	"os"
	"regexp"
	"strings"
	"time"
)

func idiomaSO() string { return "" } // Linux: las variables LANG y compañía (idiomaSistema)

// las placas de wifi (las que tienen /sys/class/net/<placa>/wireless) y su red: iwgetid, iw o NetworkManager
func wifiPlacas(nombres []string) map[string]string {
	m := map[string]string{}
	for _, n := range nombres {
		if _, err := os.Stat("/sys/class/net/" + n + "/wireless"); err != nil {
			if _, err := os.Stat("/sys/class/net/" + n + "/phy80211"); err != nil {
				continue
			}
		}
		s, _ := salida(cmdOculto("iwgetid", n, "-r"), 3*time.Second)
		if s = strings.TrimSpace(s); s == "" {
			out, _ := salida(cmdOculto("iw", "dev", n, "link"), 3*time.Second)
			if x := regexp.MustCompile(`(?m)^\s*SSID: (.+)$`).FindStringSubmatch(out); x != nil {
				s = strings.TrimSpace(x[1])
			}
		}
		if s == "" {
			out, _ := salida(cmdOculto("nmcli", "-t", "-g", "GENERAL.CONNECTION", "device", "show", n), 3*time.Second)
			s = strings.TrimSpace(out)
		}
		m[n] = s
	}
	return m
}
