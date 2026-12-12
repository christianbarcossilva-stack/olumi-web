package main

// Cómo vienen en memoria las estructuras de la API de wifi de Windows (wlanapi.h). Está aparte y sin nada de
// Windows para poder probarlo en cualquier compu (wifi_test.go) con bytes armados a mano.

import (
	"encoding/binary"
	"strings"
	"time"
	"unicode/utf16"
	"unicode/utf8"
)

const (
	tamBSS      = 360 // WLAN_BSS_ENTRY
	tamInterfaz = 532 // WLAN_INTERFACE_INFO: GUID (16) + descripción (256 WCHAR) + estado (4)
	tamConexion = 588 // WLAN_CONNECTION_ATTRIBUTES hasta ulTxRate inclusive
)

func le16(b []byte) uint16 { return binary.LittleEndian.Uint16(b) }
func le32(b []byte) uint32 { return binary.LittleEndian.Uint32(b) }
func le64(b []byte) uint64 { return binary.LittleEndian.Uint64(b) }

func hexMAC(b []byte) string {
	const h = "0123456789ABCDEF"
	s := make([]byte, 0, 17)
	for i, x := range b {
		if i > 0 {
			s = append(s, ':')
		}
		s = append(s, h[x>>4], h[x&15])
	}
	return string(s)
}

// el nombre de la red: sin ceros de relleno y siempre en UTF-8 válido (si no, el JSON lo rompe)
func textoSSID(b []byte) string {
	todoCero := true
	for _, x := range b {
		if x != 0 {
			todoCero = false
			break
		}
	}
	if todoCero {
		return "" // red oculta
	}
	s := string(b)
	if !utf8.ValidString(s) {
		s = strings.ToValidUTF8(s, "?")
	}
	return s
}

// ullHostTimestamp: la hora del sistema (en 100 ns desde 1601) en que la placa oyó el beacon o la respuesta.
// Si no da una hora creíble (algunos controladores no la ponen) se deja sin edad.
func edadFiletime(ft uint64, ahora time.Time) (int, bool) {
	const desde1601 = 116444736000000000
	if ft <= desde1601 {
		return 0, false
	}
	t := time.Unix(0, int64(ft-desde1601)*100)
	d := ahora.Sub(t)
	if d < -2*time.Second || d > 10*time.Minute {
		return 0, false
	}
	if d < 0 {
		d = 0
	}
	return int(d / time.Millisecond), true
}

// WLAN_BSS_LIST: dwTotalSize, dwNumberOfItems y después cada WLAN_BSS_ENTRY:
//
//	0 DOT11_SSID (largo 4 + 32) · 36 uPhyId · 40 dot11Bssid (6) · 48 tipo · 52 PHY · 56 lRssi (dBm) · 60 calidad ·
//	64 bInRegDomain · 66 beacon · 72 ullTimestamp · 80 ullHostTimestamp · 88 capacidades · 92 ulChCenterFrequency (kHz) ·
//	96 WLAN_RATE_SET (256) · 352 ulIeOffset · 356 ulIeSize   (los elementos van después, desde el comienzo de la entrada)
func leerListaBSS(b []byte, ahora time.Time) []RedWifi {
	if len(b) < 8 {
		return nil
	}
	total := int(le32(b[0:4]))
	if total < 8 || total > len(b) {
		total = len(b)
	}
	n := int(le32(b[4:8]))
	out := make([]RedWifi, 0, min(n, 256))
	for i := 0; i < n && i < 1024; i++ {
		o := 8 + i*tamBSS
		if o+tamBSS > total {
			break
		}
		e := b[o : o+tamBSS]
		sl := int(le32(e[0:4]))
		if sl > 32 {
			sl = 32
		}
		mhz := int(le32(e[92:96])) / 1000
		r := RedWifi{SSID: textoSSID(e[4 : 4+sl]), BSSID: hexMAC(e[40:46]), RSSI: int(int32(le32(e[56:60]))), Frec: mhz, Canal: canalDe(mhz)}
		r.Banda = bandaDe(mhz, r.Canal)
		if ed, ok := edadFiletime(le64(e[80:88]), ahora); ok {
			r.Edad = intp(ed)
		}
		ieO, ieN := int(le32(e[352:356])), int(le32(e[356:360]))
		if ieO >= tamBSS && ieN > 0 && o+ieO+ieN <= total {
			leerIEs(b[o+ieO:o+ieO+ieN], &r)
		}
		out = append(out, r)
	}
	return out
}

type interfaz struct {
	guid   [16]byte
	desc   string
	estado uint32 // 1 = conectada
}

// WLAN_INTERFACE_INFO_LIST: dwNumberOfItems, dwIndex y cada WLAN_INTERFACE_INFO
func leerInterfaces(b []byte) []interfaz {
	if len(b) < 8 {
		return nil
	}
	n := int(le32(b[0:4]))
	var out []interfaz
	for i := 0; i < n && i < 16; i++ {
		o := 8 + i*tamInterfaz
		if o+tamInterfaz > len(b) {
			break
		}
		var f interfaz
		copy(f.guid[:], b[o:o+16])
		u := make([]uint16, 0, 256)
		for k := 0; k < 256; k++ {
			c := le16(b[o+16+2*k:])
			if c == 0 {
				break
			}
			u = append(u, c)
		}
		f.desc = strings.TrimSpace(string(utf16.Decode(u)))
		f.estado = le32(b[o+528 : o+532])
		out = append(out, f)
	}
	return out
}

// la placa con la que se mide: la que está conectada; si ninguna, la primera
func elegirInterfaz(L []interfaz) (interfaz, bool) {
	for _, f := range L {
		if f.estado == 1 {
			return f, true
		}
	}
	if len(L) > 0 {
		return L[0], true
	}
	return interfaz{}, false
}

// WLAN_CONNECTION_ATTRIBUTES (opcode current_connection):
//
//	0 isState · 4 modo · 8 perfil (256 WCHAR) · 520 DOT11_SSID · 556 tipo · 560 BSSID (6) · 568 PHY · 572 índice ·
//	576 calidad (0-100) · 580 ulRxRate (kbps) · 584 ulTxRate (kbps)
func leerConexion(c []byte) (RedWifi, bool) {
	if len(c) < tamConexion || le32(c[0:4]) != 1 {
		return RedWifi{}, false
	}
	sl := int(le32(c[520:524]))
	if sl > 32 {
		sl = 32
	}
	a := RedWifi{SSID: textoSSID(c[524 : 524+sl]), BSSID: hexMAC(c[560:566])}
	switch le32(c[568:572]) { // DOT11_PHY_TYPE
	case 7:
		a.Gen = 4
	case 8:
		a.Gen = 5
	case 10:
		a.Gen = 6
	case 11:
		a.Gen = 7
	}
	a.Tasa = int(le32(c[580:584])) / 1000 // la que recibe la compu (bajada)
	return a, true
}
