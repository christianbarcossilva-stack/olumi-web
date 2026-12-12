package main

// Los «elementos de información» que cada access point manda en sus beacons (IEEE 802.11-2020, 9.4.2).
// De ahí salen el ancho de canal que usa, la generación de wifi y cuánta carga tiene, igual en Windows y en Mac.
// Solo se lee lo que está; lo que no viene queda sin poner.

const (
	ieBSSLoad = 11  // BSS Load: equipos conectados y uso del canal
	ieHTCap   = 45  // 802.11n
	ieHTOp    = 61  // 802.11n: canal secundario (40 MHz)
	ieVHTCap  = 191 // 802.11ac
	ieVHTOp   = 192 // 802.11ac: 80 / 160 MHz
	ieExt     = 255 // elementos con extensión:
	extHECap  = 35  //   802.11ax
	extHEOp   = 36  //   802.11ax: en 6 GHz trae el ancho
	extEHTOp  = 106 //   802.11be: hasta 320 MHz
	extEHTCap = 108 //   802.11be
)

// leerIEs completa ancho, generación, uso del canal y clientes de una red a partir de sus elementos
func leerIEs(b []byte, r *RedWifi) {
	ancho, gen := 20, 0
	var htAncho, vhtAncho, he6Ancho, ehtAncho int
	for i := 0; i+2 <= len(b); {
		id, n := int(b[i]), int(b[i+1])
		if i+2+n > len(b) {
			break
		}
		d := b[i+2 : i+2+n]
		i += 2 + n
		switch id {
		case ieBSSLoad:
			if len(d) >= 3 {
				r.Clientes = intp(int(d[0]) | int(d[1])<<8)
				r.Uso = intp((int(d[2])*100 + 127) / 255)
			}
		case ieHTCap:
			gen = max(gen, 4)
		case ieHTOp:
			gen = max(gen, 4)
			if len(d) >= 2 {
				off, anchoOK := d[1]&3, d[1]&4 != 0
				if anchoOK && (off == 1 || off == 3) {
					htAncho = 40
				}
			}
		case ieVHTCap:
			gen = max(gen, 5)
		case ieVHTOp:
			gen = max(gen, 5)
			if len(d) >= 3 {
				vhtAncho = anchoVHT(d[0], d[1], d[2])
			}
		case ieExt:
			if len(d) < 1 {
				continue
			}
			e := d[1:]
			switch int(d[0]) {
			case extHECap:
				gen = max(gen, 6)
			case extHEOp:
				gen = max(gen, 6)
				he6Ancho = ancho6GHz(e)
			case extEHTCap:
				gen = max(gen, 7)
			case extEHTOp:
				gen = max(gen, 7)
				if len(e) >= 6 && e[0]&1 != 0 { // «EHT Operation Information» presente
					switch e[5] & 7 {
					case 1:
						ehtAncho = 40
					case 2:
						ehtAncho = 80
					case 3:
						ehtAncho = 160
					case 4:
						ehtAncho = 320
					default:
						ehtAncho = 20
					}
				}
			}
		}
	}
	// en 2,4 GHz manda el elemento de 802.11n (algunos equipos anuncian 802.11ac igual, pero no se usa)
	if htAncho > ancho {
		ancho = htAncho
	}
	if r.Banda != "2.4" && vhtAncho > ancho {
		ancho = vhtAncho
	}
	if he6Ancho > 0 {
		ancho = he6Ancho
	}
	if ehtAncho > ancho {
		ancho = ehtAncho
	}
	// si el sistema ya dijo el ancho (CoreWLAN lo da), manda el sistema
	if r.Ancho == 0 && (gen > 0 || htAncho > 0) {
		r.Ancho = ancho
	}
	if gen > r.Gen {
		r.Gen = gen
	}
}

// VHT Operation: 0 = 20/40 (lo dice el de 802.11n), 1 = 80, 160 u 80+80 según los centros, 2 = 160, 3 = 80+80
func anchoVHT(w, c0, c1 byte) int {
	switch w {
	case 1:
		if c1 == 0 {
			return 80
		}
		if d := int(c1) - int(c0); d == 8 || d == -8 {
			return 160
		}
		return 160 // 80+80: para la cuenta de canales ocupa lo mismo que 160
	case 2, 3:
		return 160
	}
	return 0
}

// HE Operation (sin el byte de extensión): parámetros (3), color (1), MCS básicos (2) y después, si están,
// la información de VHT (3), el co-hosted BSS (1) y la de 6 GHz (5), donde viene el ancho del canal.
func ancho6GHz(e []byte) int {
	if len(e) < 6 {
		return 0
	}
	p := int(e[0]) | int(e[1])<<8 | int(e[2])<<16
	o := 6
	if p&(1<<14) != 0 {
		o += 3
	}
	if p&(1<<15) != 0 {
		o++
	}
	if p&(1<<17) == 0 || o+5 > len(e) {
		return 0
	}
	switch e[o+1] & 3 {
	case 1:
		return 40
	case 2:
		return 80
	case 3:
		return 160
	}
	return 20
}
