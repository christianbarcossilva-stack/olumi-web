package main

import (
	"os"
	"sync"
	"time"
)

// Linux: nmcli lista lo último que escaneó NetworkManager (sin esperar); cada 8 segundos se le pide un escaneo
// nuevo en segundo plano. La red conectada se lee en dBm reales de /proc/net/wireless.
const pausaWifi = time.Second

var (
	escaneoNM   time.Time
	escaneoNMmu sync.Mutex
)

func leerWifi() *Lectura {
	escaneoNMmu.Lock()
	if time.Since(escaneoNM) > 8*time.Second {
		escaneoNM = time.Now()
		go salida(cmdOculto("nmcli", "dev", "wifi", "rescan"), 15*time.Second)
	}
	escaneoNMmu.Unlock()
	out, _ := salida(cmdOculto("nmcli", "-t", "-f", "IN-USE,SSID,BSSID,SIGNAL,CHAN,FREQ", "dev", "wifi", "list", "--rescan", "no"), 10*time.Second)
	l := &Lectura{Fuente: "Linux (nmcli)", Exacto: false}
	l.Redes, l.Actual = leerNmcli(out)
	if b, err := os.ReadFile("/proc/net/wireless"); err == nil {
		if intf, rssi, ruido, ok := leerProcWireless(string(b)); ok {
			l.Adaptador = intf
			if l.Actual == nil {
				l.Actual = &RedWifi{}
			}
			l.Actual.RSSI, l.Actual.Ruido, l.Actual.Aprox = rssi, ruido, false
			l.Actual.Edad = intp(0)
		}
	}
	return l
}
