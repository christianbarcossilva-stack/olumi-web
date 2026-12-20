// Celulares y tablets (1.7.2, Christian 20/12: «falta que aparezca el celular iPhone conectado, que los tome como equipos»).
// Un celular se reconoce, de lo más seguro a lo menos:
//  1. por Bonjour (mdns.go): el modelo (iPhone18,2 → «iPhone 17 Pro Max», con la tabla de datos/modelos.json) o el
//     servicio de sincronización de iOS (_apple-mobdev2);
//  2. por el nombre que da la red (DNS, NetBIOS, el del DHCP en el router): «iPhone», «iPad», «android-…», «Galaxy», «Pixel»…;
//  3. probable: una MAC privada (la «Dirección privada de Wi-Fi» de iOS y la aleatoria de Android) o de un fabricante de
//     celulares, sin ningún puerto abierto. Se dice «probable» y no se marca nada en rojo por no tener puertos.
//
// Las tablets van en el mismo tipo («movil»: celular o tablet), con su dibujo propio.
package main

import (
	_ "embed"
	"encoding/json"
	"regexp"
	"strings"
)

//go:embed datos/modelos.json
var modelosJSON []byte

var modelosApple = func() map[string]string {
	var d struct {
		Apple map[string]string `json:"apple"`
	}
	json.Unmarshal(modelosJSON, &d)
	return d.Apple
}()

// modeloComercial: «iPhone18,2» → «iPhone 17 Pro Max»; si no está en la tabla, el identificador tal cual
func modeloComercial(id string) string {
	if n := modelosApple[id]; n != "" {
		return n
	}
	return id
}

// macPrivada: la MAC la inventó el equipo (bit «localmente administrada»): la de los celulares y de algunas compus
func macPrivada(m string) bool {
	return len(m) > 1 && strings.ContainsRune("26AEae", rune(m[1]))
}

var (
	reModApple  = regexp.MustCompile(`^(iPhone|iPad|iPod|Mac|iMac|MacBook|MacBookAir|MacBookPro|Macmini|MacPro|AppleTV|AudioAccessory|Watch)\d+,\d+$`)
	reModMovil  = regexp.MustCompile(`^(iPhone|iPad|iPod)`)
	reModMac    = regexp.MustCompile(`^(Mac|iMac)`)
	reTablet    = regexp.MustCompile(`(?i)ipad|tablet|\btab\b|galaxy ?tab|lenovo ?tab|mediapad|matepad`) // como tablet() de visual.js
	reNomMovil  = regexp.MustCompile(`(?i)iphone|ipad|ipod|^android[-_]|\bgalaxy\b|\bpixel[ -]?\d|\bredmi\b|\bpoco[ -]?[a-z]?\d|\bmoto[ -]?[a-z]\d|\boneplus\b|\brealme\b|\bxiaomi[ -]?\d|\bhuawei[-_ ]?(p|mate|nova)\d`)
	reFabMovil  = regexp.MustCompile(`(?i)\b(apple|samsung|xiaomi|motorola|oppo|vivo mobile|oneplus|realme|huawei device|honor device|google)\b`)
	servMovilOS = map[string]bool{"_apple-mobdev2._tcp": true} // solo iOS y iPadOS lo anuncian
	// lo que anuncian otros equipos que no son celulares (con una MAC privada parecerían uno): televisores, parlantes,
	// Chromecast, HomeKit, impresoras
	servOtro = map[string]string{"_googlecast._tcp": "iot", "_androidtvremote2._tcp": "iot", "_airplay._tcp": "iot", "_raop._tcp": "iot", "_hap._tcp": "iot",
		"_homekit._tcp": "iot", "_matter._tcp": "iot", "_spotify-connect._tcp": "iot", "_amzn-wplay._tcp": "iot",
		"_printer._tcp": "impresora", "_ipp._tcp": "impresora", "_ipps._tcp": "impresora", "_pdl-datastream._tcp": "impresora"}
)

// aplicarBonjour: suma al equipo lo que dijo por Bonjour. El nombre que le puso el dueño gana (es el que reconoce el
// cliente: «iPhone de Christian»); si no hay, el de la red («Christians-iPhone»).
func aplicarBonjour(e *Equipo, b *Bonjour) {
	if b == nil {
		return
	}
	e.Fuentes = append(e.Fuentes, "mdns")
	e.Bonjour = b.Servicios
	if b.Nombre != "" && !e.Yo {
		e.Nombre = b.Nombre
	} else {
		ponerNombre(e, b.Host)
	}
	if b.Modelo != "" && !reModApple.MatchString(e.Modelo) {
		if c := modeloComercial(b.Modelo); c != b.Modelo {
			e.Modelo, e.ModeloID = c, b.Modelo
		} else if e.Modelo == "" {
			e.Modelo = b.Modelo
		}
	}
	if reModApple.MatchString(b.Modelo) && (e.Fab == "" || strings.Contains(strings.ToLower(e.Fab), "privada")) {
		e.Fab = "Apple"
	}
}

// esMovil: «movil» si es un celular o una tablet (prob: es lo más probable, sin datos firmes); «pc» si Bonjour dice que es
// una Mac; «iot» o «impresora» si anuncia servicios de esos equipos; "" si no se sabe
func esMovil(e *Equipo) (string, bool) {
	id := e.ModeloID
	if id == "" {
		id = e.Modelo
	}
	switch {
	case e.Yo:
		return "", false
	case reModMovil.MatchString(id) || reModMovil.MatchString(e.Modelo):
		return "movil", false
	case reModMac.MatchString(id):
		return "pc", false
	}
	for _, s := range e.Bonjour {
		if servMovilOS[s] {
			return "movil", false
		}
	}
	for _, s := range e.Bonjour {
		if t := servOtro[s]; t != "" && !reModApple.MatchString(id) {
			return t, false
		}
	}
	if reNomMovil.MatchString(e.Nombre) {
		return "movil", false
	}
	if len(e.Puertos) == 0 && e.Web == "" && (macPrivada(e.MAC) || e.SoloRed && reFabMovil.MatchString(e.Fab)) {
		return "movil", true
	}
	return "", false
}

// tipoFinal: el tipo de cada equipo, con los celulares (lo de tipoDe y los anuncios no se pisa salvo que sea genérico)
func tipoFinal(e *Equipo) {
	if e.Tipo == "" || e.Tipo == "otro" {
		e.Tipo = tipoDe(e)
	}
	e.Prob = false
	m, prob := esMovil(e)
	switch {
	case m == "movil" && (e.Tipo == "otro" || e.Tipo == "movil" || e.Tipo == "pc"): // «pc» sin puertos solo puede venir de la marca
		e.Tipo, e.Prob = "movil", prob
	case m != "" && m != "movil" && (e.Tipo == "otro" || e.Tipo == "movil"):
		e.Tipo = m
	case e.Tipo == "movil" && m == "": // MAC privada con puertos: puede ser una compu
		e.Prob = true
	}
}

// mismoCelular: un celular con MAC privada puede cambiarla (iOS «rotativa», Android aleatoria). Si no se encontró por la
// MAC en el escaneo anterior, es el mismo si las dos son privadas y tiene el mismo nombre útil o la misma IP.
func mismoCelular(e *Equipo, antes []Equipo) *Equipo {
	if !macPrivada(e.MAC) {
		return nil
	}
	for i := range antes {
		p := &antes[i]
		if p.MAC == e.MAC || !macPrivada(p.MAC) || p.Falta {
			continue
		}
		if p.IP == e.IP || !generico(e.Nombre) && e.Nombre == p.Nombre {
			return p
		}
	}
	return nil
}
