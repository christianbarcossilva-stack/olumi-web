package main

import (
	"regexp"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
	"unsafe"
)

// Windows: la API nativa de wifi (wlanapi.dll). Da cada access point con su señal en dBm reales, la hora en que
// se oyó cada uno (para ubicar bien las lecturas al caminar) y los elementos del beacon (ancho, generación, carga).
// Desde Windows 11 24H2, sin permiso de ubicación WlanScan, WlanGetNetworkBssList y la conexión actual
// devuelven ERROR_ACCESS_DENIED (5): se avisa con permiso «ubicacion». La señal de la red conectada se sigue leyendo.
var (
	wlan     = syscall.NewLazyDLL("wlanapi.dll")
	pOpen    = wlan.NewProc("WlanOpenHandle")
	pEnum    = wlan.NewProc("WlanEnumInterfaces")
	pScan    = wlan.NewProc("WlanScan")
	pBss     = wlan.NewProc("WlanGetNetworkBssList")
	pQuery   = wlan.NewProc("WlanQueryInterface")
	pFree    = wlan.NewProc("WlanFreeMemory")
	wlanH    uintptr
	wlanOnce sync.Once
	// el último pedido de escaneo: Windows tarda de 2 a 4 segundos en recorrer todos los canales y los
	// controladores no aceptan uno nuevo antes de terminar, así que se pide cada 4 s y entre medio se lee la lista
	ultimoEscaneo time.Time
)

const (
	pausaWifi       = 500 * time.Millisecond
	errAccesoNegado = 5
	opConexion      = 7          // wlan_intf_opcode_current_connection
	opRSSI          = 0x10000102 // wlan_intf_opcode_rssi
)

func bytesDe(p unsafe.Pointer, n int) []byte { return unsafe.Slice((*byte)(p), n) }

func leerWifi() *Lectura {
	if l := wifiAPI(); l != nil {
		return l
	}
	return wifiNetsh()
}

func wifiAPI() (l *Lectura) {
	defer func() {
		if recover() != nil {
			l = nil
		}
	}()
	if pOpen.Find() != nil {
		return nil
	}
	wlanOnce.Do(func() {
		var ver uint32
		var h uintptr
		if r, _, _ := pOpen.Call(2, 0, uintptr(unsafe.Pointer(&ver)), uintptr(unsafe.Pointer(&h))); r == 0 {
			wlanH = h
		}
	})
	if wlanH == 0 {
		return nil
	}
	var lista unsafe.Pointer
	if r, _, _ := pEnum.Call(wlanH, 0, uintptr(unsafe.Pointer(&lista))); r != 0 || lista == nil {
		return nil
	}
	n := min(int(le32(bytesDe(lista, 4))), 16)
	ifs := leerInterfaces(bytesDe(lista, 8+n*tamInterfaz))
	pFree.Call(uintptr(lista))
	it, ok := elegirInterfaz(ifs)
	if !ok {
		return nil
	}
	guid := it.guid
	g := uintptr(unsafe.Pointer(&guid[0]))
	ahora := time.Now()
	l = &Lectura{Fuente: "Windows", Exacto: true, Redes: []RedWifi{}, Adaptador: it.desc, T: float64(ahora.UnixMilli()) / 1000}
	if time.Since(ultimoEscaneo) >= 4*time.Second {
		if r, _, _ := pScan.Call(wlanH, g, 0, 0, 0); r == errAccesoNegado {
			l.Permiso = "ubicacion"
		}
		ultimoEscaneo = ahora
	}
	var bss unsafe.Pointer
	r, _, _ := pBss.Call(wlanH, g, 0, 3, 0, 0, uintptr(unsafe.Pointer(&bss))) // dot11_BSS_type_any, sin filtro de seguridad
	if r == errAccesoNegado {
		l.Permiso = "ubicacion"
	}
	if r == 0 && bss != nil {
		total := int(le32(bytesDe(bss, 4)))
		if total >= 8 && total < 64<<20 {
			l.Redes = leerListaBSS(bytesDe(bss, total), ahora)
		}
		pFree.Call(uintptr(bss))
	}
	// la conexión actual: red, access point, generación y la velocidad del enlace
	var sz uint32
	var p unsafe.Pointer
	r, _, _ = pQuery.Call(wlanH, g, opConexion, 0, uintptr(unsafe.Pointer(&sz)), uintptr(unsafe.Pointer(&p)), 0)
	if r == errAccesoNegado {
		l.Permiso = "ubicacion"
	}
	if r == 0 && p != nil {
		if a, ok := leerConexion(bytesDe(p, int(sz))); ok {
			l.Actual = &a
		}
		pFree.Call(uintptr(p))
	}
	// la señal de la red conectada en este momento (no necesita permiso de ubicación)
	var q unsafe.Pointer
	if r, _, _ := pQuery.Call(wlanH, g, opRSSI, 0, uintptr(unsafe.Pointer(&sz)), uintptr(unsafe.Pointer(&q)), 0); r == 0 && q != nil {
		if v := int(int32(le32(bytesDe(q, 4)))); v < 0 && v > -120 {
			if l.Actual == nil {
				l.Actual = &RedWifi{}
			}
			l.Actual.RSSI = v
			l.Actual.Edad = intp(0)
		}
		pFree.Call(uintptr(q))
	}
	if l.Actual != nil && l.Actual.RSSI == 0 {
		for _, x := range l.Redes {
			if x.BSSID == l.Actual.BSSID {
				l.Actual.RSSI = x.RSSI
			}
		}
	}
	return l
}

// sin la API: lo que muestra netsh (la señal viene en %, se pasa a dBm como hace Windows)
func wifiNetsh() *Lectura {
	a, _ := salida(cmdOculto("netsh", "wlan", "show", "interfaces"), 5*time.Second)
	out, _ := salida(cmdOculto("netsh", "wlan", "show", "networks", "mode=bssid"), 6*time.Second)
	l := &Lectura{Fuente: "Windows (netsh)", Exacto: false, Redes: []RedWifi{}}
	if strings.Contains(strings.ToLower(out+a), "location") || strings.Contains(strings.ToLower(out+a), "ubicaci") {
		l.Permiso = "ubicacion"
	}
	ssid := ""
	reS, reB := regexp.MustCompile(`^SSID \d+\s*:\s*(.*)$`), regexp.MustCompile(`^BSSID \d+\s*:\s*(\S+)`)
	reSen, reCan := regexp.MustCompile(`(?i)(?:Signal|Se.al)\s*:\s*(\d+)%`), regexp.MustCompile(`(?i)(?:Channel|Canal)\s*:\s*(\d+)`)
	for _, ln := range strings.Split(out, "\n") {
		t := strings.TrimSpace(ln)
		if m := reS.FindStringSubmatch(t); m != nil {
			ssid = strings.TrimSpace(m[1])
			continue
		}
		if m := reB.FindStringSubmatch(t); m != nil {
			l.Redes = append(l.Redes, RedWifi{SSID: ssid, BSSID: strings.ToUpper(strings.ReplaceAll(m[1], "-", ":")), RSSI: -200, Aprox: true})
			continue
		}
		if len(l.Redes) == 0 {
			continue
		}
		c := &l.Redes[len(l.Redes)-1]
		if m := reSen.FindStringSubmatch(t); m != nil {
			v, _ := strconv.Atoi(m[1])
			c.RSSI = v/2 - 100
		}
		if m := reCan.FindStringSubmatch(t); m != nil {
			c.Canal, _ = strconv.Atoi(m[1])
			c.Banda = bandaDe(0, c.Canal)
		}
	}
	ok := l.Redes[:0]
	for _, r := range l.Redes {
		if r.RSSI > -200 {
			ok = append(ok, r)
		}
	}
	l.Redes = ok
	act := &RedWifi{Aprox: true}
	if m := regexp.MustCompile(`(?m)^\s*SSID\s*:\s*(.+)$`).FindStringSubmatch(a); m != nil {
		act.SSID = strings.TrimSpace(m[1])
	}
	if m := regexp.MustCompile(`BSSID\s*:\s*(\S+)`).FindStringSubmatch(a); m != nil {
		act.BSSID = strings.ToUpper(strings.ReplaceAll(m[1], "-", ":"))
	}
	if m := reSen.FindStringSubmatch(a); m != nil {
		v, _ := strconv.Atoi(m[1])
		act.RSSI = v/2 - 100
	}
	if m := reCan.FindStringSubmatch(a); m != nil {
		act.Canal, _ = strconv.Atoi(m[1])
		act.Banda = bandaDe(0, act.Canal)
	}
	if act.SSID != "" {
		l.Actual = act
	}
	return l
}
