package main

// Linux: NetworkManager (nmcli) da cada access point con la señal en % (se pasa a dBm como hace el propio
// NetworkManager: % = 2·(dBm + 100), así que satura en −50 dBm). La red conectada se lee además de
// /proc/net/wireless, que la da en dBm reales.

import (
	"regexp"
	"strconv"
	"strings"
)

var (
	reSepNmcli = regexp.MustCompile(`(^|[^\\]):`)
	reNoDigito = regexp.MustCompile(`\D`)
)

// salida de: nmcli -t -f IN-USE,SSID,BSSID,SIGNAL,CHAN,FREQ dev wifi list
func leerNmcli(out string) (redes []RedWifi, actual *RedWifi) {
	redes = []RedWifi{}
	for _, ln := range strings.Split(out, "\n") {
		ln = strings.TrimRight(ln, "\r")
		// los «:» de la MAC vienen escapados (\:)
		ln = reSepNmcli.ReplaceAllString(ln, "$1\x00")
		ln = reSepNmcli.ReplaceAllString(ln, "$1\x00") // dos pasadas: «::» seguidos (campos vacíos)
		p := strings.Split(strings.ReplaceAll(ln, `\:`, ":"), "\x00")
		if len(p) < 6 {
			continue
		}
		s, err := strconv.Atoi(strings.TrimSpace(p[3]))
		if err != nil {
			continue
		}
		c, _ := strconv.Atoi(strings.TrimSpace(p[4]))
		mhz, _ := strconv.Atoi(reNoDigito.ReplaceAllString(p[5], ""))
		r := RedWifi{SSID: p[1], BSSID: strings.ToUpper(p[2]), RSSI: s/2 - 100, Canal: c, Frec: mhz, Banda: bandaDe(mhz, c), Aprox: true}
		redes = append(redes, r)
		if strings.TrimSpace(p[0]) == "*" {
			a := r
			actual = &a
		}
	}
	return
}

// /proc/net/wireless: «wlp2s0: 0000   54.  -56.  -256 …» → interfaz, señal y ruido en dBm (−256 = sin dato)
func leerProcWireless(out string) (intf string, rssi, ruido int, ok bool) {
	for _, ln := range strings.Split(out, "\n") {
		i := strings.Index(ln, ":")
		if i < 0 {
			continue
		}
		f := strings.Fields(ln[i+1:])
		if len(f) < 4 {
			continue
		}
		nivel, err := strconv.ParseFloat(strings.TrimSuffix(f[2], "."), 64)
		if err != nil || nivel >= 0 || nivel < -120 {
			continue
		}
		intf, rssi, ok = strings.TrimSpace(ln[:i]), int(nivel), true
		if r, err := strconv.ParseFloat(strings.TrimSuffix(f[3], "."), 64); err == nil && r < 0 && r > -150 {
			ruido = int(r)
		}
		return
	}
	return
}
