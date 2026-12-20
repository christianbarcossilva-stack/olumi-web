package main

import (
	"net"
	"runtime"
	"strings"
	"testing"
	"time"
)

// las tablas ARP como las escriben los sistemas (MAC inventadas)
func TestLeerARP(t *testing.T) {
	casos := []struct {
		nom, out string
		quiere   map[string]string // IP → MAC+estado («r», «s» o «-»)
	}{
		{"mac arp -an", `? (192.168.1.1) at a0:b5:3c:1:2:3 on en0 ifscope [ethernet]
? (192.168.1.23) at (incomplete) on en0 ifscope [ethernet]
? (192.168.1.40) at 6a:1f:2:aa:bb:cc on en0 ifscope [ethernet]
? (192.168.1.255) at ff:ff:ff:ff:ff:ff on en0 ifscope [ethernet]
? (224.0.0.251) at 1:0:5e:0:0:fb on en0 ifscope permanent [ethernet]
? (192.168.1.10) at 3c:22:fb:1:2:3 on en0 ifscope permanent [ethernet]
`, map[string]string{"192.168.1.1": "A0:B5:3C:01:02:03-", "192.168.1.40": "6A:1F:02:AA:BB:CC-"}},
		{"mac arp -anl", `Neighbor                Linklayer Address Expire(O) Expire(I)    Netif Refs Prbs
192.168.1.1             a0:b5:3c:1:2:3    19m57s    19m57s         en0    1
192.168.1.40            6a:1f:2:aa:bb:cc  18m2s     expired        en0    1
192.168.1.41            6a:1f:2:aa:bb:cd  (none)    (none)         en0
192.168.1.23            (incomplete)      expired   expired        en0    1    3
`, map[string]string{"192.168.1.1": "A0:B5:3C:01:02:03r", "192.168.1.40": "6A:1F:02:AA:BB:CCs", "192.168.1.41": "6A:1F:02:AA:BB:CDs"}},
		{"linux ip neigh", `192.168.1.1 dev wlan0 lladdr a0:b5:3c:01:02:03 REACHABLE
192.168.1.23 dev wlan0 FAILED
192.168.1.24 dev wlan0  INCOMPLETE
192.168.1.40 dev wlan0 lladdr 6a:1f:02:aa:bb:cc DELAY
192.168.1.41 dev wlan0 lladdr 6a:1f:02:aa:bb:cd STALE
192.168.1.42 dev wlan0 lladdr 6a:1f:02:aa:bb:ce PROBE
192.168.1.50 dev wlan0 lladdr 00:11:22:33:44:55 PERMANENT
`, map[string]string{"192.168.1.1": "A0:B5:3C:01:02:03r", "192.168.1.40": "6A:1F:02:AA:BB:CCr", "192.168.1.41": "6A:1F:02:AA:BB:CDs", "192.168.1.42": "6A:1F:02:AA:BB:CEr"}},
		{"windows arp -a (inglés)", `
Interface: 192.168.1.10 --- 0x11
  Internet Address      Physical Address      Type
  192.168.1.1           a0-b5-3c-01-02-03     dynamic
  192.168.1.40          6a-1f-02-aa-bb-cc     dynamic
  192.168.1.255         ff-ff-ff-ff-ff-ff     static
  224.0.0.22            01-00-5e-00-00-16     static
  239.255.255.250       01-00-5e-7f-ff-fa     static
`, map[string]string{"192.168.1.1": "A0:B5:3C:01:02:03-", "192.168.1.40": "6A:1F:02:AA:BB:CC-"}},
		{"windows arp -a (español)", `
Interfaz: 192.168.1.10 --- 0x11
  Dirección de Internet          Dirección física      Tipo
  192.168.1.1           a0-b5-3c-01-02-03     dinámico
  192.168.1.40          6a-1f-02-aa-bb-cc     dinámico
  192.168.1.200         00-00-00-00-00-00     no válido
  192.168.1.255         ff-ff-ff-ff-ff-ff     estático
`, map[string]string{"192.168.1.1": "A0:B5:3C:01:02:03-", "192.168.1.40": "6A:1F:02:AA:BB:CC-"}},
		{"windows Get-NetNeighbor", `192.168.1.1 A0-B5-3C-01-02-03 Reachable
192.168.1.40 6A-1F-02-AA-BB-CC Stale
192.168.1.41 6A-1F-02-AA-BB-CD Probe
192.168.1.23 00-00-00-00-00-00 Unreachable
192.168.1.24  Incomplete
192.168.1.255 FF-FF-FF-FF-FF-FF Permanent
`, map[string]string{"192.168.1.1": "A0:B5:3C:01:02:03r", "192.168.1.40": "6A:1F:02:AA:BB:CCs", "192.168.1.41": "6A:1F:02:AA:BB:CDr"}},
	}
	for _, c := range casos {
		got := leerARP(c.out)
		if len(got) != len(c.quiere) {
			t.Errorf("%s: %d vecinos, quería %d: %v", c.nom, len(got), len(c.quiere), got)
		}
		for ip, q := range c.quiere {
			v, ok := got[ip]
			e := "-"
			if v.Estado != 0 {
				e = string(v.Estado)
			}
			if !ok || v.MAC+e != q {
				t.Errorf("%s: %s = %q%s, quería %s", c.nom, ip, v.MAC, e, q)
			}
		}
	}
}

// qué IP suman como «responde solo a nivel de red»
func TestSoloRed(t *testing.T) {
	antes := map[string]vecino{"10.0.0.5": {MAC: "6A:00:00:00:00:05"}, "10.0.0.6": {MAC: "6A:00:00:00:00:06"}, "10.0.0.7": {MAC: "6A:00:00:00:00:07"}}
	despues := map[string]vecino{
		"10.0.0.5":  {MAC: "6A:00:00:00:00:05", Estado: 'r'}, // estaba y el sistema lo confirmó: sí
		"10.0.0.6":  {MAC: "6A:00:00:00:00:06", Estado: 's'}, // estaba y está vencido: no (es de antes)
		"10.0.0.7":  {MAC: "6A:00:00:00:00:07"},              // estaba, sin estado: no, salvo que conteste Bonjour
		"10.0.0.8":  {MAC: "6A:00:00:00:00:08"},              // apareció durante el escaneo: sí
		"10.0.0.9":  {MAC: "6A:00:00:00:00:09", Estado: 'r'}, // ya contestó al ping: no se repite
		"10.0.0.20": {MAC: "00:11:22:33:44:55", Estado: 'r'}, // proxy ARP: la misma MAC en dos IP
		"10.0.0.21": {MAC: "00:11:22:33:44:55", Estado: 'r'},
		"10.9.0.1":  {MAC: "6A:00:00:00:09:01", Estado: 'r'}, // fuera de lo recorrido
	}
	rango := map[string]bool{}
	for ip := range despues {
		if strings.HasPrefix(ip, "10.0.0.") {
			rango[ip] = true
		}
	}
	got := soloRed(antes, despues, rango, map[string]bool{"10.0.0.9": true}, map[string]bool{})
	if len(got) != 2 || got["10.0.0.5"] == "" || got["10.0.0.8"] == "" {
		t.Errorf("solo a nivel de red: %v", got)
	}
	if got = soloRed(antes, despues, rango, nil, map[string]bool{"10.0.0.7": true}); got["10.0.0.7"] == "" {
		t.Errorf("con Bonjour tiene que estar 10.0.0.7: %v", got)
	}
}

// lo que escribe de verdad este sistema (en los runners de Mac, Windows y Linux): se anota para ver el formato
func TestVecinosSistema(t *testing.T) {
	if gw := ipSalida(); gw != "" { // algo de tráfico para que la tabla tenga a la puerta de enlace
		c, err := net.DialTimeout("tcp", gw[:strings.LastIndex(gw, ".")]+".1:80", 400*time.Millisecond)
		if err == nil {
			c.Close()
		}
	}
	var cmds [][]string
	switch runtime.GOOS {
	case "darwin":
		cmds = [][]string{{"arp", "-anl"}, {"arp", "-an"}}
	case "windows":
		cmds = [][]string{{"arp", "-a"}, {"powershell", "-NoProfile", "-NonInteractive", "-Command", `Get-NetNeighbor -AddressFamily IPv4 -ErrorAction SilentlyContinue | ForEach-Object { "$($_.IPAddress) $($_.LinkLayerAddress) $($_.State)" }`}}
	default:
		cmds = [][]string{{"ip", "-4", "neigh", "show"}, {"arp", "-an"}}
	}
	for _, c := range cmds {
		out, err := salida(cmdOculto(c[0], c[1:]...), 10*time.Second)
		if len(out) > 3000 {
			out = out[:3000]
		}
		t.Logf("%s (%v):\n%s", strings.Join(c[:2], " "), err, out)
	}
	t0 := time.Now()
	v := vecinosSistema(true)
	t.Logf("vecinosSistema(true): %d en %v: %v", len(v), time.Since(t0).Round(time.Millisecond), v)
}
