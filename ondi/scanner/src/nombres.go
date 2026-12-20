// Los textos que mandan los equipos (UPnP, ONVIF, SADP, Dahua, SNMP, LLDP/CDP, NetBIOS, el título de su página) y el nombre
// que se muestra de cada uno. 1.7.1: un router ZTE mandaba su modelo como «&#70;&#54;…» y el nombre genérico «UPNP IGD».
package main

import (
	"html"
	"regexp"
	"strings"
	"unicode"
)

// limpio: el texto de un equipo decodificado una sola vez, acá, donde se lee: entidades HTML/XML con nombre y numéricas,
// también doble-escapadas («&amp;#70;» → «F»); sin caracteres de control y con los espacios juntos. La pantalla, el
// informe y el CSV lo siguen escapando al mostrarlo: esto es texto, nunca HTML.
func limpio(s string) string {
	for i := 0; i < 3 && strings.Contains(s, "&"); i++ {
		d := html.UnescapeString(s)
		if d == s {
			break
		}
		s = d
	}
	return strings.Join(strings.Fields(strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || r == unicode.ReplacementChar {
			return ' '
		}
		return r
	}, s)), " ")
}

// nombres que no dicen qué equipo es: los tipos de UPnP («UPnP IGD», «InternetGatewayDevice», «WANDevice»), el encabezado
// SERVER («Linux/3.14 UPnP/1.0 MiniUPnPd/2.1»), el de systemd («_gateway») y los de fábrica sin nada propio
var reGenerico = regexp.MustCompile(`(?i)^(upnp[ _-]?)?(igd|internet ?gateway ?device|wan ?(ip |ppp )?(connection ?)?device|lan ?device|root ?device|upnp( ?device)?|basic ?device|device|router|wireless ?router|home ?gateway|gateway|_gateway|localhost|unknown|default|none|\(none\)|ipc|ip ?camera|network ?camera)([ :_-]?v?\d+(\.\d+)*)?$|upnp/\d|^urn:|^linux[ /]`)

func generico(s string) bool {
	return strings.TrimSpace(s) == "" || reGenerico.MatchString(strings.TrimSpace(s))
}

// ponerNombre: el nombre que gana es el primero útil; uno genérico o el armado por el programa lo reemplaza cualquiera útil
func ponerNombre(e *Equipo, n string) {
	if n = limpio(n); n == "" || n == e.Nombre {
		return
	}
	if e.Nombre == "" || (!generico(n) && (generico(e.Nombre) || e.Nombre == nombreArmado(e))) {
		e.Nombre = n
	}
}

// nombrar: al final, si no quedó un nombre útil, un router se llama «Router <Marca> <Modelo>» (o «Router»); a los demás se
// les saca el genérico si hay modelo o página, que dicen más
func nombrar(e *Equipo) {
	if !generico(e.Nombre) || e.Yo {
		return
	}
	switch {
	case e.Tipo == "router":
		e.Nombre = nombreArmado(e)
	case e.Modelo != "" || e.Web != "":
		e.Nombre = ""
	}
}

func nombreArmado(e *Equipo) string {
	if e.Tipo != "router" {
		return ""
	}
	m, mo := marcaCorta(e.Fab), e.Modelo
	if generico(mo) {
		mo = ""
	}
	if m != "" && strings.Contains(strings.ToLower(mo), strings.ToLower(m)) {
		m = ""
	}
	return strings.Join(noVacios(T(tipoNom["router"]), m, mo), " ")
}

// la marca corta para el nombre: la conocida que aparece en el fabricante («zte corporation» → «ZTE»), o el fabricante sin
// «Co., Ltd.», «Inc.» y parecidos; nada si es una MAC privada o si queda muy largo
var marcasRed = strings.Fields("ZTE Huawei TP-Link MikroTik Ubiquiti Sagemcom Technicolor Vantiva Nokia FiberHome Zyxel Netgear ASUS D-Link Cisco Arris Askey MitraStar Tenda Mercusys Xiaomi Linksys Sercomm Calix Alcatel Intelbras Ruijie Grandstream Cudy Totolink Motorola Fortinet DrayTek Teltonika Juniper Aruba Cambium Starlink")
var reMarcaRed = regexp.MustCompile(`(?i)\b(` + strings.Join(marcasRed, "|") + `)`)
var reSufijo = regexp.MustCompile(`(?i)([ ,.]+(co|corp|corporation|inc|incorporated|ltd|limited|llc|gmbh|ag|s\.?a|s\.?a\.?s|technologies|technology|tech|communications?|electronics?|networks?|international))+[ ,.]*$`)

func marcaCorta(f string) string {
	if f == "" || strings.Contains(strings.ToLower(f), "privada") {
		return ""
	}
	if x := reMarcaRed.FindString(f); x != "" {
		for _, m := range marcasRed {
			if strings.EqualFold(m, x) {
				return m
			}
		}
	}
	if f = strings.TrimSpace(reSufijo.ReplaceAllString(f, "")); len([]rune(f)) > 20 {
		return ""
	}
	return f
}

// arreglarViejo: un escaneo guardado antes de la 1.7.1 se ve con los textos decodificados y el nombre útil
func arreglarViejo(e *Equipo) {
	e.Modelo, e.Fab, e.Web, e.Servidor, e.Serie, e.Version = limpio(e.Modelo), limpio(e.Fab), limpio(e.Web), limpio(e.Servidor), limpio(e.Serie), limpio(e.Version)
	if generico(e.Modelo) {
		e.Modelo = ""
	}
	n := e.Nombre
	e.Nombre = ""
	ponerNombre(e, n)
	nombrar(e)
}
