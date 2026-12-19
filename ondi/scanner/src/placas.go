package main

import "strings"

// «netsh wlan show interfaces» → placa de wifi → nombre de la red (lo usa Windows; acá para probarlo en cualquier sistema)
func leerNetshPlacas(out string, nombres []string) map[string]string {
	m, actual := map[string]string{}, ""
	for _, ln := range strings.Split(out, "\n") {
		k, v, ok := strings.Cut(ln, ":")
		if !ok {
			continue
		}
		k, v = strings.TrimSpace(k), strings.TrimSpace(v)
		for _, n := range nombres {
			if v == n {
				actual = n
				if _, ya := m[n]; !ya {
					m[n] = ""
				}
			}
		}
		if k == "SSID" && actual != "" {
			m[actual] = v
		}
	}
	return m
}
