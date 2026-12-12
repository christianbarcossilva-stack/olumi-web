package main

// Mac sin la app (solo el motor): system_profiler SPAirPortDataType -json.
// Da señal y ruido en dBm, canal, banda y ancho; desde macOS 14 no da la MAC de las otras redes,
// y sin Localización (macOS 15) cambia los nombres por «<redacted>».

import (
	"encoding/json"
	"regexp"
	"strconv"
	"strings"
)

var (
	reNumeros = regexp.MustCompile(`-?\d+`)
	reCanalSP = regexp.MustCompile(`^\s*(\d+)`)
	reAnchoSP = regexp.MustCompile(`(\d+)\s*MHz`)
)

func leerPerfil(out []byte) *Lectura {
	var d map[string][]struct {
		Ifs []struct {
			Nombre string           `json:"_name"`
			Act    map[string]any   `json:"spairport_current_network_information"`
			Otras  []map[string]any `json:"spairport_airport_other_local_wireless_networks"`
		} `json:"spairport_airport_interfaces"`
	}
	if json.Unmarshal(out, &d) != nil {
		return nil
	}
	oculto := false
	uno := func(x map[string]any) RedWifi {
		r := RedWifi{RSSI: -200}
		r.SSID, _ = x["_name"].(string)
		if strings.Contains(strings.ToLower(r.SSID), "redacted") {
			r.SSID, oculto = "", true
		}
		r.BSSID, _ = x["spairport_network_bssid"].(string)
		sn, _ := x["spairport_signal_noise"].(string)
		if n := reNumeros.FindAllString(sn, 2); len(n) > 0 {
			r.RSSI, _ = strconv.Atoi(n[0])
			if len(n) > 1 {
				r.Ruido, _ = strconv.Atoi(n[1])
			}
		}
		ch, _ := x["spairport_network_channel"].(string)
		if m := reCanalSP.FindStringSubmatch(ch); m != nil {
			r.Canal, _ = strconv.Atoi(m[1])
		}
		if m := reAnchoSP.FindStringSubmatch(ch); m != nil {
			r.Ancho, _ = strconv.Atoi(m[1])
		}
		switch {
		case strings.Contains(ch, "6GHz"):
			r.Banda = "6"
		case strings.Contains(ch, "5GHz"):
			r.Banda = "5"
		case strings.Contains(ch, "2GHz"):
			r.Banda = "2.4"
		default:
			r.Banda = bandaDe(0, r.Canal)
		}
		switch pm, _ := x["spairport_network_phymode"].(string); {
		case strings.Contains(pm, "be"):
			r.Gen = 7
		case strings.Contains(pm, "ax"):
			r.Gen = 6
		case strings.Contains(pm, "ac"):
			r.Gen = 5
		case strings.Contains(pm, "n"):
			r.Gen = 4
		}
		return r
	}
	l := &Lectura{Fuente: "Mac", Exacto: true, Redes: []RedWifi{}}
	for _, it := range d["SPAirPortDataType"] {
		for _, i := range it.Ifs {
			if i.Act == nil && len(i.Otras) == 0 {
				continue
			}
			if l.Adaptador == "" {
				l.Adaptador = i.Nombre
			}
			if i.Act != nil {
				if a := uno(i.Act); a.RSSI > -200 {
					a.Edad = intp(0)
					l.Actual = &a
					l.Redes = append(l.Redes, a)
				}
			}
			for _, o := range i.Otras {
				if r := uno(o); r.RSSI > -200 {
					l.Redes = append(l.Redes, r)
				}
			}
		}
	}
	if oculto {
		l.Permiso = "ubicacion"
	}
	return l
}
