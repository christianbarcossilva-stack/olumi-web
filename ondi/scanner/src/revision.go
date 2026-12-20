// La revisión de la obra (1.7, Christian 19/12): seguridad y problemas de red típicos, SOLO LECTURA.
// Nunca inicia sesión en un equipo, nunca prueba contraseñas (ni las de fábrica) y nunca cambia nada: solo mira lo que el
// equipo anuncia o contesta sin credenciales (eso otro sería la versión Pro, que Christian pidió no hacer).
//   - por equipo: sin activar, fallas conocidas por modelo y fecha de firmware (datos/seguridad.json, con su fuente),
//     firmware viejo, Telnet/FTP, video RTSP y ONVIF que contestan sin clave, página sin HTTPS, UPnP prendido, puertos
//     abiertos a internet por UPnP del router, IP repetida (también según el router y el historial del lugar), otra red,
//     IP de fábrica, máscara distinta y el enlace del switch (velocidad, dúplex y errores de CRC, si se leyó por SNMP).
//   - de la red: cuántos servidores DHCP contestan (dhcp.go), la puerta de enlace, el DNS y el UPnP del router.
//
// Cada aviso va con un código y sus datos; los textos están en avisoTxt (título, por qué y qué hacer) y se traducen
// en la pantalla y en el informe con el mismo diccionario.
package main

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

//go:embed datos/seguridad.json
var seguridadJSON []byte

type Aviso struct {
	ID string            `json:"id"`
	N  string            `json:"n"` // r: crítico (rojo), a: para revisar (amarillo)
	P  map[string]string `json:"p,omitempty"`
}

type Chequeo struct {
	ID string            `json:"id"` // el texto en avisoTxt
	E  string            `json:"e"`  // ok, ojo, mal, nose (no se pudo revisar)
	P  map[string]string `json:"p,omitempty"`
}

type Revision struct {
	Red      []Chequeo `json:"red"`
	Rojo     int       `json:"rojo"`
	Amarillo int       `json:"amarillo"`
	Verde    int       `json:"verde"`
}

// título, por qué y qué hacer. {x}: los datos del aviso. Lo junta i18n/extraer.js para traducirlo.
var avisoTxt = map[string][3]string{
	"sinactivar":      {"Sin activar", "Todavía no tiene contraseña: cualquiera en la red puede activarla y quedarse con ella.", "Activala con una contraseña fuerte (SADP, ConfigTool o su página) antes de dejarla en la red."},
	"cve":             {"Vulnerabilidad crítica", "{cve}: {r} Su firmware ({v}) es de antes del arreglo.", "Actualizá el firmware a la última versión de la marca."},
	"cve_nose":        {"Revisar el firmware", "Su modelo puede estar en la lista de {cve} ({r}), pero el equipo no dice la fecha de su firmware.", "Mirá la versión en su página y actualizala si es de antes de {f}."},
	"viejo":           {"Firmware viejo", "Su firmware ({v}) es de {a}: suele tener fallas que ya se arreglaron.", "Actualizalo a la última versión de la marca."},
	"telnet":          {"Telnet abierto", "Telnet manda la contraseña sin cifrar: cualquiera en la red la puede leer.", "Apagá Telnet en el equipo."},
	"ftp":             {"FTP abierto", "FTP manda la contraseña sin cifrar: cualquiera en la red la puede leer.", "Apagalo si no se usa."},
	"rtsp":            {"Video sin contraseña", "Cualquiera en la red puede ver su video (RTSP) sin usuario ni clave.", "Prendé la autenticación de RTSP en el equipo."},
	"onvif":           {"ONVIF sin contraseña", "Contesta sus datos por ONVIF sin pedir usuario ni clave.", "Prendé la autenticación de ONVIF en el equipo."},
	"http":            {"Página sin cifrar", "Su página de configuración es solo HTTP: la contraseña viaja sin cifrar.", "Prendé HTTPS en el equipo y entrá por https://."},
	"upnp":            {"UPnP prendido", "Puede abrir puertos del router hacia internet por su cuenta.", "Apagá UPnP en el equipo."},
	"internet":        {"Abierto a internet", "El router manda el puerto {ext} de internet al {pi} de este equipo.", "Si no hace falta, borrá esa regla en el router; si hace falta, entrá por una VPN."},
	"repetida":        {"IP repetida", "Otro equipo tiene {ip}: se pisan y alguno deja de andar.", "Cambiale la IP a uno de los dos."},
	"repetida_router": {"IP repetida", "El router ve {ip} con otra MAC ({mac}): hay dos equipos con la misma IP.", "Cambiale la IP a uno de los dos."},
	"macdistinta":     {"Cambió la MAC", "En el escaneo anterior esta IP la tenía otro equipo ({mac}).", "Si no se cambió el equipo, puede haber dos con la misma IP: revisalo."},
	"otra":            {"Otra red", "Tiene {ip} y esta compu no está en esa red: así no se puede usar.", "Cambiale la IP con la herramienta de la marca o poné la compu en esa red."},
	"fabrica_otra":    {"IP de fábrica", "Tiene {ip}, la IP de fábrica de {m}: nunca se configuró para esta red.", "Ponele una IP de esta red ({red}) con la herramienta de la marca."},
	"fabrica":         {"IP de fábrica", "Sigue con {ip}, la IP de fábrica de {m}: si conectás otro igual, van a chocar.", "Ponele una IP propia de la obra."},
	"mascara":         {"Máscara distinta", "Tiene máscara {m} y la red usa {r}: puede no ver a algunos equipos.", "Corregí la máscara en el equipo."},
	"vel10":           {"Enlace a 10 Mb/s", "Su boca ({p}) negoció 10 Mb/s: casi siempre es un cable o una ficha mal armada.", "Rehacé las fichas o probá otro cable y otra boca."},
	"vel100":          {"Enlace a 100 Mb/s", "Su boca ({p}) negoció 100 Mb/s en un equipo de 1000: suele ser un par cortado o una ficha mal armada.", "Probá el cable con un tester (los 4 pares) y rehacé las fichas."},
	"half":            {"Medio dúplex", "Su boca ({p}) está en medio dúplex: hay choques y se pierde velocidad. Suele ser una punta forzada a mano y la otra en automático.", "Poné las dos puntas en automático."},
	"crc":             {"Errores en el cable", "Su boca ({p}) lleva {n} errores de CRC: cable o fichas dañados, o interferencia.", "Revisá el cable y las fichas; si sigue, cambiá de boca."},
	// la red
	"dhcp_uno":      {"Un servidor DHCP", "Contestó {s}.", ""},
	"dhcp_varios":   {"Hay {n} servidores DHCP", "Contestaron {s}. Los equipos reciben IP de uno o del otro y se cortan.", "Dejá uno solo: suele ser un router o un AP de más con el DHCP prendido."},
	"dhcp_ninguno":  {"Ningún servidor DHCP", "Nadie contestó el pedido de IP: la red es de IP fijas o el DHCP no anda.", "Si los equipos tienen que tomar IP solos, revisá el router."},
	"dhcp_nose":     {"DHCP sin revisar", "No se pudo usar el puerto de DHCP de esta compu: lo tiene el sistema o hace falta abrir Ondi Scanner como administrador.", ""},
	"gw_ok":         {"Puerta de enlace", "{ip} responde.", ""},
	"gw_mal":        {"La puerta de enlace no responde", "{ip} no contesta: los equipos no van a salir a internet ni a las otras redes.", "Revisá el router y el cable hasta él."},
	"gw_nose":       {"Sin puerta de enlace", "Esta compu no tiene ruta por defecto: no se pudo revisar.", ""},
	"dns_ok":        {"DNS", "{s} responde y encuentra nombres de internet.", ""},
	"dns_ojo":       {"DNS sin internet", "{s} responde, pero no encuentra nombres de internet.", "Revisá la salida a internet del router."},
	"dns_mal":       {"El DNS no responde", "{s} no contesta: los equipos no van a encontrar nada por nombre (nube, P2P, correo de alarmas).", "Poné un DNS que ande en el router o en el DHCP."},
	"dns_nose":      {"DNS sin revisar", "No se encontró el DNS de esta compu.", ""},
	"upnp_abiertos": {"Puertos abiertos a internet: {n}", "El router ({ip}) tiene reglas UPnP que mandan puertos de internet a equipos de adentro.", "Borrá las que no hacen falta y apagá UPnP en el router."},
	"upnp_prendido": {"UPnP prendido en el router", "El router ({ip}) deja que cualquier equipo abra puertos hacia internet. Ahora no hay ninguno abierto.", "Apagalo si no se usa."},
	"upnp_no":       {"UPnP", "Ningún router ofrece UPnP en esta red.", ""},
	"enl_ok":        {"Enlaces", "Las bocas leídas de los switches están bien.", ""},
	"enl_mal":       {"Enlaces con problemas: {n}", "Bocas a menos velocidad, en medio dúplex o con errores: {s}.", "Revisá esos cables y fichas."},
	"enl_nose":      {"Enlaces sin revisar", "Para ver la velocidad y los errores de cada boca, leé los switches (Switches y VLAN).", ""},
}

var reMarca = regexp.MustCompile(`\{(\w+)\}`)

// el texto de un aviso o chequeo en el idioma elegido (para el informe y la Terminal): título, por qué y qué hacer
func txtAviso(id string, p map[string]string) [3]string {
	var out [3]string
	for i, s := range avisoTxt[id] {
		if s != "" {
			out[i] = reMarca.ReplaceAllStringFunc(T(s), func(m string) string {
				k := m[1 : len(m)-1]
				if v, ok := p[k]; ok {
					if k == "r" {
						return T(v)
					}
					return v
				}
				return m
			})
		}
	}
	return out
}

// ----- la base de fallas conocidas (datos/seguridad.json) -----

type rango struct {
	Modelos string `json:"modelos"`
	Desde   string `json:"desde"`
	Hasta   string `json:"hasta"`
	re      *regexp.Regexp
}

type falla struct {
	CVE      []string `json:"cve"`
	Marca    string   `json:"marca"`
	Gravedad string   `json:"gravedad"`
	CVSS     float64  `json:"cvss"`
	Afecta   []rango  `json:"afecta"`
	Resumen  string   `json:"resumen"`
	Fuentes  []string `json:"fuentes"`
}

var baseSeg = sync.OnceValue(func() (b struct {
	Fabrica []struct{ Marca, IP string } `json:"fabrica"`
	Fallas  []falla                      `json:"fallas"`
}) {
	if err := json.Unmarshal(seguridadJSON, &b); err != nil {
		panic("datos/seguridad.json: " + err.Error())
	}
	for i := range b.Fallas {
		for j := range b.Fallas[i].Afecta {
			b.Fallas[i].Afecta[j].re = regexp.MustCompile("(?i)" + b.Fallas[i].Afecta[j].Modelos)
		}
	}
	return
})

var (
	reFechaISO = regexp.MustCompile(`(20\d\d)[-./](\d\d)[-./](\d\d)`)
	reBuild8   = regexp.MustCompile(`(?i)build\s*:?\s*(20\d{6})`)
	reBuild6   = regexp.MustCompile(`(?i)build\s*:?\s*(\d{6})(?:\D|$)`)
)

// la fecha del firmware como AAAAMMDD (0 si el texto no la dice): «V5.5.800build 210628», «2.800.0000000.25.R, Build Date: 2021-06-02»
func fechaFirmware(v string) int {
	if m := reFechaISO.FindStringSubmatch(v); m != nil {
		n, _ := strconv.Atoi(m[1] + m[2] + m[3])
		return n
	}
	if m := reBuild8.FindStringSubmatch(v); m != nil {
		n, _ := strconv.Atoi(m[1])
		return n
	}
	if m := reBuild6.FindStringSubmatch(v); m != nil {
		n, _ := strconv.Atoi(m[1])
		if mm, dd := n/100%100, n%100; mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31 {
			return 20000000 + n
		}
	}
	return 0
}

func fechaNum(s string) int { n, _ := strconv.Atoi(strings.ReplaceAll(s, "-", "")); return n }

// la marca del equipo, en minúsculas, por lo que se sabe de él (fabricante de la MAC, lo que anunció, su página)
func marcaEq(e *Equipo) string {
	t := strings.ToLower(e.Fab + " " + e.Web + " " + e.Servidor)
	for _, m := range []string{"hikvision", "dahua", "intelbras", "uniview", "hanwha", "axis", "ubiquiti", "mikrotik", "tp-link"} {
		if strings.Contains(t, m) {
			return m
		}
	}
	if strings.Contains(t, "samsung techwin") || strings.Contains(t, "wisenet") {
		return "hanwha"
	}
	return ""
}

// ----- lo que se pregunta a cada cámara, sin clave -----

var puertoRTSP = "554" // las pruebas lo cambian

// RTSP: si el video contesta un DESCRIBE sin usuario ni clave (un 401 es lo que tiene que pasar)
func rtspAbierto(ip, marca string) bool {
	rutas := []string{"/"}
	switch marca {
	case "hikvision":
		rutas = []string{"/Streaming/Channels/101", "/"}
	case "dahua", "intelbras":
		rutas = []string{"/cam/realmonitor?channel=1&subtype=0", "/"}
	}
	for _, ru := range rutas {
		c, err := net.DialTimeout("tcp", net.JoinHostPort(ip, puertoRTSP), 1200*time.Millisecond)
		if err != nil {
			return false
		}
		c.SetDeadline(time.Now().Add(1500 * time.Millisecond))
		fmt.Fprintf(c, "DESCRIBE rtsp://%s:554%s RTSP/1.0\r\nCSeq: 2\r\nAccept: application/sdp\r\nUser-Agent: Ondi Scanner\r\n\r\n", ip, ru)
		b, _ := io.ReadAll(io.LimitReader(c, 4096))
		c.Close()
		x := string(b)
		switch {
		case strings.HasPrefix(x, "RTSP/1.0 200") && (strings.Contains(x, "application/sdp") || strings.Contains(x, "m=video")):
			return true
		case strings.HasPrefix(x, "RTSP/1.0 401"), strings.HasPrefix(x, "RTSP/1.0 403"):
			return false
		}
	}
	return false
}

const onvifInfo = `<?xml version="1.0" encoding="UTF-8"?><s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope"><s:Body><GetDeviceInformation xmlns="http://www.onvif.org/ver10/device/wsdl"/></s:Body></s:Envelope>`

// ONVIF: si contesta GetDeviceInformation sin clave (lo normal es que la pida). Si contesta, trae la versión de firmware.
func onvifAbierto(ip string, puerto int) (bool, map[string]string) {
	r, err := webCli.Post(fmt.Sprintf("http://%s:%d/onvif/device_service", ip, puerto), `application/soap+xml; charset=utf-8; action="http://www.onvif.org/ver10/device/wsdl/GetDeviceInformation"`, strings.NewReader(onvifInfo))
	if err != nil {
		return false, nil
	}
	b, _ := io.ReadAll(io.LimitReader(r.Body, 16<<10))
	r.Body.Close()
	x := string(b)
	if r.StatusCode != 200 || !strings.Contains(x, "GetDeviceInformationResponse") {
		return false, nil
	}
	return true, map[string]string{"marca": etiqueta(x, "Manufacturer"), "modelo": etiqueta(x, "Model"), "version": etiqueta(x, "FirmwareVersion"), "serie": etiqueta(x, "SerialNumber")}
}

// sondear: las preguntas sin clave a las cámaras de esta red (en paralelo, unos segundos)
func sondear(lista []*Equipo) {
	sem := make(chan struct{}, 32)
	var wg sync.WaitGroup
	for _, e := range lista {
		if e.Falta || e.Otra || e.Yo || e.Tipo != "camara" {
			continue
		}
		wg.Add(1)
		sem <- struct{}{}
		go func(e *Equipo) {
			defer func() { <-sem; wg.Done() }()
			if tiene(e.Puertos, 554) {
				e.rtsp = rtspAbierto(e.IP, marcaEq(e))
			}
			for _, p := range []int{80, 8080} {
				if !tiene(e.Puertos, p) {
					continue
				}
				if ok, d := onvifAbierto(e.IP, p); ok {
					e.onvif = true
					if e.Version == "" {
						e.Version = d["version"]
					}
					if e.Modelo == "" {
						e.Modelo = d["modelo"]
					}
					if e.Serie == "" {
						e.Serie = d["serie"]
					}
					if (e.Fab == "" || strings.Contains(strings.ToLower(e.Fab), "privada")) && d["marca"] != "" {
						e.Fab = d["marca"]
					}
				}
				break
			}
		}(e)
	}
	wg.Wait()
}

// ----- la revisión de cada equipo -----

type datosRed struct {
	prevMAC map[string]string // IP → MAC del escaneo anterior del lugar
	igd     []Mapeo
	redes   []Red
	arpRt   map[string]string // IP → MAC según el router (SNMP)
	propias map[string]bool   // las MAC del router y los switches (pueden contestar por otros: proxy ARP)
	ahora   time.Time
	local   func(string) bool // ¿la IP es de una red de esta compu? (enMisRedes; las pruebas lo cambian)
}

func revisarEquipo(e *Equipo, d *datosRed) {
	e.Avisos = nil
	if e.Falta {
		e.Sem = ""
		return
	}
	av := func(id, n string, p ...string) {
		m := map[string]string{}
		for i := 0; i+1 < len(p); i += 2 {
			m[p[i]] = p[i+1]
		}
		if len(m) == 0 {
			m = nil
		}
		e.Avisos = append(e.Avisos, Aviso{ID: id, N: n, P: m})
	}
	marca := marcaEq(e)
	// seguridad
	if e.Activa != nil && !*e.Activa {
		av("sinactivar", "r")
	}
	f, conCVE := fechaFirmware(e.Version), false
	mod := strings.ToUpper(strings.TrimSpace(e.Modelo))
	for _, x := range baseSeg().Fallas {
		if mod == "" || x.Marca != marca && !(x.Marca == "dahua" && marca == "intelbras") {
			continue
		}
		for _, r := range x.Afecta {
			if !r.re.MatchString(mod) {
				continue
			}
			n := "a"
			if x.Gravedad == "critica" {
				n = "r"
			}
			cve := strings.Join(x.CVE, ", ")
			if f == 0 {
				t, _ := time.Parse("2006-01-02", r.Hasta)
				av("cve_nose", "a", "cve", cve, "r", x.Resumen, "f", t.AddDate(0, 0, 1).Format("2006-01-02"))
			} else if (r.Desde == "" || f >= fechaNum(r.Desde)) && f <= fechaNum(r.Hasta) {
				av("cve", n, "cve", cve, "r", x.Resumen, "v", e.Version, "cvss", fmt.Sprint(x.CVSS), "fuente", x.Fuentes[0])
				conCVE = true
			}
			break
		}
	}
	if !conCVE && f > 0 && e.Tipo == "camara" && strconv.Itoa(f) < d.ahora.AddDate(-4, 0, 0).Format("20060102") {
		av("viejo", "a", "v", e.Version, "a", strconv.Itoa(f/10000))
	}
	if tiene(e.Puertos, 23) {
		av("telnet", "r")
	}
	if tiene(e.Puertos, 21) {
		av("ftp", "a")
	}
	if e.rtsp {
		av("rtsp", "r")
	}
	if e.onvif {
		av("onvif", "a")
	}
	if e.Tipo == "camara" && !e.Otra && (tiene(e.Puertos, 80) || tiene(e.Puertos, 8080)) && !tiene(e.Puertos, 443) && !tiene(e.Puertos, 8443) {
		av("http", "a")
	}
	if e.Tipo == "camara" {
		for _, f := range e.Fuentes {
			if f == "ssdp" {
				av("upnp", "a")
				break
			}
		}
	}
	for i, m := range d.igd {
		if m.IP == e.IP && i < 64 {
			av("internet", "r", "ext", fmt.Sprintf("%d/%s", m.Ext, m.Proto), "pi", fmt.Sprintf("%d (%s)", m.Int, siVacio(nombrePuerto(m.Int), m.Proto)))
		}
	}
	// la red
	if e.Repetida {
		av("repetida", "r", "ip", e.IP)
	} else if m := d.arpRt[e.IP]; m != "" && e.MAC != "" && m != e.MAC && !d.propias[m] && !e.Yo && d.local(e.IP) && !rotada(m, e.MAC) {
		e.Repetida = true
		av("repetida_router", "r", "ip", e.IP, "mac", m)
	} else if m := d.prevMAC[e.IP]; m != "" && e.MAC != "" && m != e.MAC && !e.Yo && !rotada(m, e.MAC) {
		av("macdistinta", "a", "mac", m)
	}
	fab := ""
	for _, x := range baseSeg().Fabrica {
		if x.IP == e.IP && strings.Contains(strings.ToLower(e.Fab+" "+marca), strings.ToLower(x.Marca)) {
			fab = x.Marca
			break
		}
	}
	mia := ""
	for _, r := range d.redes {
		if r.Activa || mia == "" {
			mia = r.Red
		}
	}
	switch {
	case e.Otra && fab != "":
		av("fabrica_otra", "a", "ip", e.IP, "m", fab, "red", mia)
	case e.Otra:
		ip := e.IP
		if e.Mascara != "" {
			ip += " / " + e.Mascara
		}
		av("otra", "a", "ip", ip)
	case fab != "":
		av("fabrica", "a", "ip", e.IP, "m", fab)
	}
	if e.Mascara != "" && !e.Otra && !e.Yo {
		x := net.ParseIP(e.IP)
		for _, r := range d.redes {
			_, n, err := net.ParseCIDR(r.IP + "/" + strconv.Itoa(r.Prefijo))
			if err == nil && n.Contains(x) && r.Mascara != "" && r.Mascara != e.Mascara {
				av("mascara", "a", "m", e.Mascara, "r", r.Mascara)
				break
			}
		}
	}
	e.Avisos = append(e.Avisos, avisosEnlace(e)...)
	semaforo(e)
}

// rotada (1.7.2): dos MAC privadas en la misma IP son, casi siempre, el mismo celular que cambió su «Dirección privada de
// Wi-Fi» (iOS rotativa, Android aleatoria) y el router o el escaneo anterior todavía tienen la vieja: no es una IP repetida
func rotada(a, b string) bool { return macPrivada(a) && macPrivada(b) }

func semaforo(e *Equipo) {
	e.Sem = "v"
	for _, a := range e.Avisos {
		if a.N == "r" {
			e.Sem = "r"
			return
		}
		e.Sem = "a"
	}
}

// el enlace de su boca, si se leyó el switch por SNMP: velocidad, dúplex y errores
func avisosEnlace(e *Equipo) []Aviso {
	var l []Aviso
	if e.EnlVel == 0 || e.Falta {
		return l
	}
	p := map[string]string{"p": strings.TrimSpace(e.Switch + " " + e.Puerto)}
	switch {
	case e.EnlVel == 10:
		l = append(l, Aviso{ID: "vel10", N: "a", P: p})
	case e.EnlVel == 100 && (e.Tipo == "ap" || e.Tipo == "nas" || e.Tipo == "pc" || e.Tipo == "switch" || e.Tipo == "router"):
		l = append(l, Aviso{ID: "vel100", N: "a", P: p})
	}
	if e.EnlDuplex == "half" {
		l = append(l, Aviso{ID: "half", N: "a", P: p})
	}
	if e.EnlErr >= 100 {
		l = append(l, Aviso{ID: "crc", N: "a", P: map[string]string{"p": p["p"], "n": strconv.FormatInt(e.EnlErr, 10)}})
	}
	return l
}

var deEnlace = map[string]bool{"vel10": true, "vel100": true, "half": true, "crc": true}

// después de leer los switches (Switches y VLAN): los avisos de los enlaces y los semáforos, de nuevo
func (R *Resultado) reEnlaces() {
	lista := punteros(R.Equipos)
	if R.Revision == nil { // un escaneo de antes de la 1.7: la revisión entera con lo que se sabe (sin preguntarle nada a nadie)
		d, rv := datosDe(R.Topologia), &Revision{}
		for _, e := range lista {
			revisarEquipo(e, d)
			rv.contar(e)
		}
		rv.Red, R.Revision = []Chequeo{chequeoEnlaces(lista, R.Topologia)}, rv
		return
	}
	rv := R.Revision
	rv.Rojo, rv.Amarillo, rv.Verde = 0, 0, 0
	for _, e := range lista {
		if e.Falta {
			continue
		}
		l := []Aviso{}
		for _, a := range e.Avisos {
			if !deEnlace[a.ID] {
				l = append(l, a)
			}
		}
		e.Avisos = append(l, avisosEnlace(e)...)
		semaforo(e)
		rv.contar(e)
	}
	for i, c := range rv.Red {
		if strings.HasPrefix(c.ID, "enl_") {
			rv.Red[i] = chequeoEnlaces(lista, R.Topologia)
		}
	}
}

func (rv *Revision) contar(e *Equipo) {
	switch e.Sem {
	case "r":
		rv.Rojo++
	case "a":
		rv.Amarillo++
	case "v":
		rv.Verde++
	}
}

var nombresPuerto = map[int]string{80: "HTTP", 443: "HTTPS", 554: "RTSP", 8000: "SDK Hikvision", 37777: "SDK Dahua", 22: "SSH", 23: "Telnet", 21: "FTP", 3389: "RDP", 5000: "HTTP", 8080: "HTTP", 8443: "HTTPS", 9000: "HTTP", 8291: "Winbox", 5900: "VNC"}

func nombrePuerto(p int) string { return nombresPuerto[p] }

// ----- la revisión de la red (DHCP, puerta de enlace, DNS): corre mientras se escanea -----

type redRevisada struct {
	dhcp    []ServDHCP
	dhcpErr error
	gw      string
	gwOK    bool
	dns     []string
	dnsOK   []bool // responde
	dnsRes  []bool // encuentra nombres de internet
}

func revisarRedLocal() *redRevisada {
	r := &redRevisada{}
	var wg sync.WaitGroup
	wg.Add(3)
	go func() { defer wg.Done(); r.dhcp, r.dhcpErr = pedirDHCP(3 * time.Second) }()
	go func() {
		defer wg.Done()
		if r.gw = puertaEnlace(); r.gw != "" {
			if ok, _ := ping1(r.gw); ok {
				r.gwOK = true
				return
			}
			for _, p := range []int{80, 443, 53, 22} {
				if _, esta := tcp(r.gw, p, 700*time.Millisecond); esta {
					r.gwOK = true
					return
				}
			}
		}
	}()
	go func() {
		defer wg.Done()
		r.dns = servidoresDNS()
		r.dnsOK, r.dnsRes = make([]bool, len(r.dns)), make([]bool, len(r.dns))
		var w sync.WaitGroup
		for i, s := range r.dns {
			w.Add(1)
			go func(i int, s string) { defer w.Done(); r.dnsOK[i], r.dnsRes[i] = consultaDNS(s, 2*time.Second) }(i, s)
		}
		w.Wait()
	}()
	wg.Wait()
	return r
}

// la lista de chequeos de la red, con los nombres de los equipos que se conocen
func (r *redRevisada) chequeos(lista []*Equipo, igdIP string, igdOK bool, igd []Mapeo, tp *Topologia) []Chequeo {
	nom := func(ip string) string {
		for _, e := range lista {
			if e.IP == ip && !e.Falta {
				if n := siVacio(e.Nombre, siVacio(e.Modelo, e.Fab)); n != "" {
					return ip + " (" + corto(n, 28) + ")"
				}
			}
		}
		return ip
	}
	out := []Chequeo{}
	c := func(id, e string, p ...string) {
		m := map[string]string{}
		for i := 0; i+1 < len(p); i += 2 {
			m[p[i]] = p[i+1]
		}
		out = append(out, Chequeo{ID: id, E: e, P: m})
	}
	if r != nil {
		switch {
		case r.dhcpErr != nil:
			c("dhcp_nose", "nose")
		case len(r.dhcp) == 0:
			c("dhcp_ninguno", "ojo")
		default:
			l := []string{}
			for _, s := range r.dhcp {
				l = append(l, nom(s.ID))
			}
			if len(l) == 1 {
				c("dhcp_uno", "ok", "s", l[0])
			} else {
				c("dhcp_varios", "mal", "n", strconv.Itoa(len(l)), "s", strings.Join(l, ", "))
			}
		}
		switch {
		case r.gw == "":
			c("gw_nose", "nose")
		case r.gwOK:
			c("gw_ok", "ok", "ip", nom(r.gw))
		default:
			c("gw_mal", "mal", "ip", r.gw)
		}
		ok, res, todos := []string{}, false, strings.Join(r.dns, ", ")
		for i, s := range r.dns {
			if r.dnsOK[i] {
				ok = append(ok, s)
				res = res || r.dnsRes[i]
			}
		}
		switch {
		case len(r.dns) == 0:
			c("dns_nose", "nose")
		case len(ok) == 0:
			c("dns_mal", "mal", "s", todos)
		case !res:
			c("dns_ojo", "ojo", "s", strings.Join(ok, ", "))
		default:
			c("dns_ok", "ok", "s", strings.Join(ok, ", "))
		}
	}
	switch {
	case len(igd) > 0:
		c("upnp_abiertos", "mal", "n", strconv.Itoa(len(igd)), "ip", nom(igdIP))
	case igdOK:
		c("upnp_prendido", "ojo", "ip", nom(igdIP))
	default:
		c("upnp_no", "ok")
	}
	return append(out, chequeoEnlaces(lista, tp))
}

// los enlaces: los de los equipos de la lista y los que hay entre switches
func chequeoEnlaces(lista []*Equipo, tp *Topologia) Chequeo {
	if tp == nil || len(tp.Equipos) == 0 {
		return Chequeo{ID: "enl_nose", E: "nose"}
	}
	mal := []string{}
	for _, e := range lista {
		for _, a := range e.Avisos {
			if deEnlace[a.ID] {
				mal = append(mal, a.P["p"])
				break
			}
		}
	}
	for _, d := range tp.Equipos {
		for _, p := range d.Puertos {
			if p.Estado == "arriba" && p.Vecino != nil && p.Vecino.Switch && (p.Vel > 0 && p.Vel < 1000 || p.Duplex == "half" || p.Err >= 100) {
				mal = append(mal, nombreDisp(d)+" "+p.Nombre)
			}
		}
	}
	if len(mal) == 0 {
		return Chequeo{ID: "enl_ok", E: "ok"}
	}
	sort.Strings(mal)
	n := len(mal)
	if n > 6 {
		mal = append(mal[:6], "…")
	}
	return Chequeo{ID: "enl_mal", E: "mal", P: map[string]string{"n": strconv.Itoa(n), "s": strings.Join(mal, ", ")}}
}

// ----- UPnP del router (IGD): las reglas de puertos abiertos hacia internet, solo leerlas -----

type Mapeo struct {
	Ext   int    `json:"ext"`
	Proto string `json:"proto"`
	IP    string `json:"ip"`
	Int   int    `json:"int"`
	Desc  string `json:"desc,omitempty"`
}

var (
	reServicio = regexp.MustCompile(`(?is)<service>(.*?)</service>`)
	igdCli     = &http.Client{Timeout: 2 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
)

// leerIGD: con la descripción UPnP del router, su servicio WANIPConnection (o WANPPPConnection) y las reglas una por una
func leerIGD(loc string) (bool, []Mapeo) {
	r, err := igdCli.Get(loc)
	if err != nil {
		return false, nil
	}
	b, _ := io.ReadAll(io.LimitReader(r.Body, 128<<10))
	r.Body.Close()
	x := string(b)
	base := r.Request.URL
	if u := etiqueta(x, "URLBase"); u != "" {
		if p, err := base.Parse(u); err == nil {
			base = p
		}
	}
	var tipo, ctrl string
	for _, m := range reServicio.FindAllStringSubmatch(x, -1) {
		if st := etiqueta(m[1], "serviceType"); strings.Contains(st, "WANIPConnection") || strings.Contains(st, "WANPPPConnection") {
			tipo, ctrl = st, etiqueta(m[1], "controlURL")
			break
		}
	}
	if tipo == "" {
		return false, nil
	}
	u, err := base.Parse(ctrl)
	if err != nil || u.Hostname() != base.Hostname() {
		return false, nil
	}
	var out []Mapeo
	for i := 0; i < 64; i++ {
		cuerpo := `<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:GetGenericPortMappingEntry xmlns:u="` + tipo + `"><NewPortMappingIndex>` + strconv.Itoa(i) + `</NewPortMappingIndex></u:GetGenericPortMappingEntry></s:Body></s:Envelope>`
		q, _ := http.NewRequest("POST", u.String(), strings.NewReader(cuerpo))
		q.Header.Set("Content-Type", `text/xml; charset="utf-8"`)
		q.Header.Set("SOAPAction", `"`+tipo+`#GetGenericPortMappingEntry"`)
		rr, err := igdCli.Do(q)
		if err != nil {
			break
		}
		bb, _ := io.ReadAll(io.LimitReader(rr.Body, 16<<10))
		rr.Body.Close()
		if rr.StatusCode != 200 {
			break
		}
		y := string(bb)
		if etiqueta(y, "NewEnabled") == "0" {
			continue
		}
		m := Mapeo{Proto: etiqueta(y, "NewProtocol"), IP: etiqueta(y, "NewInternalClient"), Desc: corto(etiqueta(y, "NewPortMappingDescription"), 40)}
		m.Ext, _ = strconv.Atoi(etiqueta(y, "NewExternalPort"))
		m.Int, _ = strconv.Atoi(etiqueta(y, "NewInternalPort"))
		if m.Ext > 0 && net.ParseIP(m.IP) != nil {
			out = append(out, m)
		}
	}
	return true, out
}

// lo que hace falta para revisar cada equipo: las redes de esta compu, la ARP del router y las MAC de los switches
func datosDe(tp *Topologia) *datosRed {
	d := &datosRed{prevMAC: map[string]string{}, redes: misRedes(), arpRt: map[string]string{}, propias: map[string]bool{}, ahora: time.Now(), local: enMisRedes}
	if tp != nil {
		d.arpRt = tp.ARP
		for _, x := range tp.Equipos {
			for _, m := range x.MAC {
				d.propias[m] = true
			}
		}
	}
	return d
}

// revisar: junta todo y le pone su semáforo a cada equipo
func revisar(lista []*Equipo, prev *Resultado, tp *Topologia, rl *redRevisada, anuncios []*Anuncio) *Revision {
	d := datosDe(tp)
	if prev != nil {
		ahora := map[string]string{} // MAC → IP de ahora: si la MAC vieja sigue en la red con otra IP, fue un cambio de IP, no un choque
		for _, e := range lista {
			if e.MAC != "" && !e.Falta {
				ahora[e.MAC] = e.IP
			}
		}
		for _, p := range prev.Equipos {
			if ip, ok := ahora[p.MAC]; p.MAC != "" && !p.Falta && (!ok || ip == p.IP) {
				d.prevMAC[p.IP] = p.MAC
			}
		}
	}
	igdIP, igdOK := "", false
	for _, a := range anuncios {
		if u, err := url.Parse(a.loc); err != nil || a.Tipo != "router" || u.Hostname() != a.IP || !net.ParseIP(a.IP).IsPrivate() {
			continue // solo la descripción que está en el mismo router que contestó, y solo en redes privadas
		}
		if ok, m := leerIGD(a.loc); ok {
			igdIP, igdOK = a.IP, true
			d.igd = append(d.igd, m...)
		}
	}
	sondear(lista)
	R := &Revision{}
	for _, e := range lista {
		revisarEquipo(e, d)
		R.contar(e)
	}
	R.Red = rl.chequeos(lista, igdIP, igdOK, d.igd, tp)
	return R
}
