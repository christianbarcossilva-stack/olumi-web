// El informe para el cliente: una página lista para «Guardar como PDF», con el logo y los datos de la instaladora,
// el resumen, lo que cambió desde la última vez y la lista de equipos. Al pie: «Hecho con Ondi Scanner».
// Se abre en el navegador de la compu (o del teléfono) con una clave que dura 30 minutos.
package main

import (
	"encoding/json"
	"fmt"
	"html"
	"net/http"
	"sort"
	"strings"
	"sync"
	"time"
)

var informes struct {
	sync.Mutex
	m map[string]informePedido
}

type informePedido struct {
	Cliente string
	Vence   time.Time
}

func nuevoInforme(cliente string) string {
	informes.Lock()
	defer informes.Unlock()
	if informes.m == nil {
		informes.m = map[string]informePedido{}
	}
	for k, v := range informes.m {
		if time.Now().After(v.Vence) {
			delete(informes.m, k)
		}
	}
	k := azarHex(12)
	informes.m[k] = informePedido{Cliente: strings.TrimSpace(cliente), Vence: time.Now().Add(30 * time.Minute)}
	return k
}

func informeHTTP(w http.ResponseWriter, r *http.Request) {
	informes.Lock()
	p, ok := informes.m[r.URL.Query().Get("k")]
	informes.Unlock()
	if !ok || time.Now().After(p.Vence) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.WriteHeader(403)
		fmt.Fprintf(w, `<!doctype html><meta charset="utf-8"><title>Ondi Scanner</title><p style="font:16px system-ui;padding:24px">%s</p>`, T("Este informe venció. Armalo de nuevo desde Ondi Scanner."))
		return
	}
	ultimo.Lock()
	R := ultimo.Resultado
	ultimo.Unlock()
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.Write([]byte(armarInforme(R, leerMarca(), p.Cliente)))
}

var tipoNom = map[string]string{"camara": "Cámara o grabador", "router": "Router", "ap": "Access point", "switch": "Switch", "impresora": "Impresora", "pc": "Computadora", "nas": "Almacenamiento (NAS)", "iot": "Equipo IoT", "movil": "Celular o tablet", "otro": "Otro"}
var tipoPlural = map[string]string{"camara": "Cámaras y grabadores", "router": "Routers", "ap": "Access points", "switch": "Switches", "impresora": "Impresoras", "pc": "Computadoras", "nas": "NAS", "iot": "IoT", "movil": "Celulares", "otro": "Otros"}
var ordenTipos = []string{"camara", "router", "switch", "ap", "nas", "pc", "impresora", "iot", "movil", "otro"}

func fechaLarga(s string) string {
	t, err := time.Parse(time.RFC3339, s)
	if err != nil {
		return s
	}
	if idiomaActual() != "es" { // en los otros idiomas, la fecha como en todo el mundo (año-mes-día) y la hora en 24 h
		return t.Format("2006-01-02 15:04")
	}
	m := []string{"enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"}
	return fmt.Sprintf("%d de %s de %d, %02d:%02d", t.Day(), m[t.Month()-1], t.Year(), t.Hour(), t.Minute())
}

func armarInforme(R Resultado, M Marca, cliente string) string {
	e := html.EscapeString
	if cliente == "" {
		cliente = R.Lugar
	}
	presentes, faltan := []Equipo{}, []Equipo{}
	cuenta := map[string]int{}
	for _, x := range R.Equipos {
		if x.Falta {
			faltan = append(faltan, x)
			continue
		}
		presentes = append(presentes, x)
		cuenta[x.Tipo]++
	}
	sort.SliceStable(presentes, func(i, j int) bool { return ipMenor(presentes[i].IP, presentes[j].IP) })
	var b strings.Builder
	l := idiomaActual()
	fmt.Fprintf(&b, `<!doctype html><html lang="%s" dir="%s"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="google" content="notranslate">`, l, dirDe(l))
	titulo := T("Relevamiento de red")
	if cliente != "" {
		titulo += " · " + cliente
	}
	fmt.Fprintf(&b, `<title>%s</title><style>
:root{--ink:#14171A;--muted:#59626A;--line:#D9DDE1;--acc:#0B5FFF;--soft:#eef6f9;--crit:#b42323;--warn:#8a5a00;--ok:#1d7a44}
*{box-sizing:border-box}body{margin:0;background:#fff;color:var(--ink);font:13px/1.45 "IBM Plex Sans",-apple-system,"Segoe UI",system-ui,sans-serif}
.hoja{max-width:1000px;margin:0 auto;padding:28px 32px 40px}
.barra{position:sticky;top:0;background:#fff;border-bottom:1px solid var(--line);padding:10px 32px;display:flex;gap:10px;justify-content:flex-end}
.barra button{font:600 14px system-ui;border:0;border-radius:8px;padding:9px 16px;background:var(--acc);color:#fff;cursor:pointer}
header{display:flex;justify-content:space-between;gap:20px;align-items:flex-start;border-bottom:2px solid var(--ink);padding-bottom:14px}
header img{max-height:64px;max-width:220px;object-fit:contain}
.de{text-align:right;color:var(--muted);font-size:12.5px}.de b{display:block;color:var(--ink);font-size:15px}
h1{font-size:24px;margin:18px 0 2px;letter-spacing:-.01em}h2{font-size:15px;margin:24px 0 8px;text-transform:none}
.sub{color:var(--muted);margin:0}
.res{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:14px}
.res div{border:1px solid var(--line);border-radius:8px;padding:8px 10px}.res b{display:block;font-size:20px}.res span{color:var(--muted);font-size:12px}
.av{border-left:4px solid var(--warn);background:#fff8e8;padding:8px 12px;margin:6px 0;border-radius:0 6px 6px 0}
.av.crit{border-color:var(--crit);background:#fdeeee}.av.ok{border-color:var(--ok);background:#eef8f1}
table{width:100%%;border-collapse:collapse;font-size:12px}th{text-align:left;color:var(--muted);font-weight:600;border-bottom:1px solid var(--ink);padding:6px 6px}
td{border-bottom:1px solid var(--line);padding:6px;vertical-align:top}.mono{font-family:"IBM Plex Mono",ui-monospace,Menlo,Consolas,monospace;font-size:11.5px;white-space:nowrap}
.et{display:inline-block;font-size:10.5px;font-weight:600;border-radius:4px;padding:0 5px;margin:1px 3px 1px 0;border:1px solid currentColor}
.et.n{color:var(--ok)}.et.r{color:var(--crit)}.et.a{color:var(--warn)}.et.o{color:var(--acc)}
.nota{color:var(--muted);font-style:italic}
.sem{display:inline-block;width:10px;height:10px;border-radius:2px;margin-inline-end:6px;vertical-align:-1px;background:var(--muted);-webkit-print-color-adjust:exact;print-color-adjust:exact}.sem.r{background:var(--crit)}.sem.a{background:#d99a1e}.sem.v{background:var(--ok)}
.semres{display:flex;flex-wrap:wrap;gap:6px 18px;margin:6px 0 4px;font-size:13.5px}.semres b{font-size:18px;margin-inline-start:4px}
.rv td:first-child{white-space:nowrap}.rv .q{color:var(--muted)}.rv ul{margin:0;padding-inline-start:16px}.rv li{margin:2px 0}.fte{font-family:"IBM Plex Mono",ui-monospace,Menlo,monospace;font-size:10.5px;color:var(--muted);word-break:break-all}
footer{margin-top:28px;padding-top:10px;border-top:1px solid var(--line);color:var(--muted);font-size:11.5px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
footer b{color:var(--ink)}
.vls{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px}.vls span{border:1px solid var(--line);border-left:6px solid var(--c);border-radius:4px;padding:3px 8px;font-size:12px}
h3{font-size:14px;margin:18px 0 2px}.fr{background:#0E1114;border-radius:6px;padding:8px 6px;margin:8px 0}.fr svg{display:block;width:100%%;height:auto}
@media print{.barra{display:none}.fr{-webkit-print-color-adjust:exact;print-color-adjust:exact}.hoja{padding:0}@page{margin:14mm}tr{break-inside:avoid}h2{break-after:avoid}}
[dir=rtl] th,[dir=rtl] .de{text-align:right}[dir=rtl] .de{text-align:left}[dir=rtl] .av{border-left:0;border-right:4px solid var(--warn);border-radius:6px 0 0 6px}[dir=rtl] .mono{direction:ltr;unicode-bidi:isolate}
</style>%s</head><body><div class="barra"><button onclick="print()">%s</button></div><div class="hoja">`, e(titulo), idiomaPagina(false), T("Guardar como PDF o imprimir"))
	b.WriteString(`<header><div>`)
	if M.Logo != "" {
		fmt.Fprintf(&b, `<img src="%s" alt="%s">`, e(M.Logo), e(M.Empresa))
	} else if M.Empresa != "" {
		fmt.Fprintf(&b, `<b style="font-size:20px">%s</b>`, e(M.Empresa))
	}
	b.WriteString(`</div><div class="de">`)
	if M.Empresa != "" {
		fmt.Fprintf(&b, `<b>%s</b>`, e(M.Empresa))
	}
	if M.Contacto != "" {
		fmt.Fprintf(&b, `%s<br>`, e(M.Contacto))
	}
	fmt.Fprintf(&b, `%s</div></header>`, e(fechaLarga(R.Fecha)))
	fmt.Fprintf(&b, `<h1>%s</h1>`, T("Relevamiento de red"))
	sub := []string{}
	if cliente != "" {
		sub = append(sub, cliente)
	}
	if R.Red != "" {
		sub = append(sub, T("red %s", R.Red))
	}
	fmt.Fprintf(&b, `<p class="sub">%s</p>`, e(strings.Join(sub, " · ")))

	fmt.Fprintf(&b, `<div class="res"><div><b>%d</b><span>%s</span></div>`, len(presentes), T("equipos que responden"))
	for _, t := range ordenTipos {
		if cuenta[t] > 0 {
			fmt.Fprintf(&b, `<div><b>%d</b><span>%s</span></div>`, cuenta[t], e(T(tipoPlural[t])))
		}
	}
	b.WriteString(`</div>`)

	// lo que hay que mirar
	C := R.Cambios
	avisos := []string{}
	if C != nil {
		if len(C.Repetidas) > 0 && R.Revision == nil {
			avisos = append(avisos, `<div class="av crit">`+T(`<b>IP repetida:</b> %s. Dos equipos con la misma dirección se pisan y alguno deja de andar.`, e(strings.Join(C.Repetidas, ", ")))+`</div>`)
		}
		if C.SinActiv > 0 && R.Revision == nil {
			avisos = append(avisos, `<div class="av">`+T(`<b>%d cámara(s) Hikvision sin activar:</b> todavía no tienen contraseña. Hay que activarlas antes de dejarlas en la red.`, C.SinActiv)+`</div>`)
		}
		if C.Otra > 0 && R.Revision == nil {
			avisos = append(avisos, `<div class="av">`+T(`<b>%d equipo(s) con una IP de otra red:</b> están conectados pero no se pueden usar hasta cambiarles la IP.`, C.Otra)+`</div>`)
		}
		if C.Antes != "" {
			if C.Nuevos+C.CambioIP+C.Faltan == 0 {
				avisos = append(avisos, `<div class="av ok">`+T(`Sin cambios desde el relevamiento del %s.`, e(fechaLarga(C.Antes)))+`</div>`)
			} else {
				avisos = append(avisos, `<div class="av">`+T(`Desde el relevamiento del %s: <b>%d nuevo(s)</b>, <b>%d que cambiaron de IP</b> y <b>%d que ya no responden</b>.`, e(fechaLarga(C.Antes)), C.Nuevos, C.CambioIP, C.Faltan)+`</div>`)
			}
		}
	}
	// Telnet o FTP abiertos: mandan la contraseña sin cifrar (desde la 1.7 va en la revisión)
	ins := []string{}
	for _, x := range R.Equipos {
		if len(inseguro(x)) > 0 && !x.Falta {
			ins = append(ins, x.IP)
		}
	}
	if len(ins) > 0 && R.Revision == nil {
		avisos = append(avisos, `<div class="av crit">`+T(`<b>%d equipo(s) con Telnet o FTP abierto:</b> %s. Mandan la contraseña sin cifrar: cualquiera en la red la puede leer. Apagá ese servicio en el equipo.`, len(ins), e(strings.Join(ins, ", ")))+`</div>`)
	}
	if len(avisos) > 0 {
		b.WriteString(`<h2>` + T("Para revisar") + `</h2>` + strings.Join(avisos, ""))
	}
	informeRevision(&b, R, e)
	informeDiag(&b, e)

	cabeza := fmt.Sprintf(`<table><thead><tr><th>IP</th><th>%s</th><th>%s</th><th>%s</th><th>MAC</th><th>%s</th></tr></thead><tbody>`, T("Nombre"), T("Qué es"), T("Marca y modelo"), T("Servicios"))
	fila := func(x Equipo) {
		et := ""
		if x.Nuevo {
			et += `<span class="et n">` + T("Nuevo") + `</span>`
		}
		if x.Antes != "" {
			et += `<span class="et a">` + T("Antes %s", e(x.Antes)) + `</span>`
		}
		if R.Revision != nil { // 1.7: lo de la revisión, con su color
			for _, a := range x.Avisos {
				et += `<span class="et ` + a.N + `">` + e(txtAviso(a.ID, a.P)[0]) + `</span>`
			}
		} else {
			if x.Repetida {
				et += `<span class="et r">` + T("IP repetida") + `</span>`
			}
			if x.Otra {
				et += `<span class="et o">` + T("Otra red") + `</span>`
			}
			if x.Activa != nil && !*x.Activa {
				et += `<span class="et a">` + T("Sin activar") + `</span>`
			}
			for _, t := range inseguro(x) {
				et += `<span class="et r">` + e(T(t)) + `</span>`
			}
		}
		nom := x.Nombre
		if nom == "" {
			nom = x.Web
		}
		mod := strings.TrimSpace(strings.Join([]string{fabT(x.Fab), x.Modelo}, " "))
		if x.ModeloID != "" {
			mod += " (" + x.ModeloID + ")"
		}
		que := T(tipoNom[x.Tipo])
		switch { // 1.7.2: el celular o la tablet, si se sabe; si no, «probable»
		case x.Tipo == "movil" && x.Prob && len(x.Puertos) > 0:
			que = T("Celular o compu")
		case x.Tipo == "movil" && x.Prob:
			que = T("Probablemente un celular")
		case x.Tipo == "movil" && reTablet.MatchString(x.Modelo+" "+x.ModeloID+" "+x.Nombre):
			que = T("Tablet")
		case x.Tipo == "movil":
			que = T("Celular")
		}
		sv := []string{}
		for _, p := range x.Puertos {
			q := ""
			if q = servicioCorto[p]; q == "" {
				q = fmt.Sprint(p)
			}
			sv = append(sv, T(q)+" "+fmt.Sprint(p))
		}
		if len(sv) == 0 && x.SoloRed && !x.Falta {
			sv = append(sv, T("Solo a nivel de red"))
		}
		fmt.Fprintf(&b, `<tr><td class="mono">%s%s</td><td><b>%s</b>%s%s</td><td>%s</td><td>%s%s</td><td class="mono">%s</td><td>%s</td></tr>`,
			func() string {
				if x.Sem != "" {
					return `<span class="sem ` + x.Sem + `"></span>`
				}
				return ""
			}(), e(x.IP), e(siVacio(nom, "—")), func() string {
				if et != "" {
					return "<br>" + et
				}
				return ""
			}(), func() string {
				if x.Nota != "" {
					return `<br><span class="nota">` + e(x.Nota) + `</span>`
				}
				return ""
			}(), e(que), e(siVacio(mod, "—")), func() string {
				if x.Serie != "" {
					return `<br><span class="mono" style="color:var(--muted)">S/N ` + e(x.Serie) + `</span>`
				}
				return ""
			}(), e(siVacio(x.MAC, "—")), e(siVacio(strings.Join(sv, ", "), "—")))
	}
	fmt.Fprintf(&b, `<h2>%s</h2>%s`, T("Equipos (%d)", len(presentes)), cabeza)
	for _, x := range presentes {
		fila(x)
	}
	b.WriteString(`</tbody></table>`)
	if len(faltan) > 0 {
		fmt.Fprintf(&b, `<h2>%s</h2>%s`, T("Ya no responden (%d)", len(faltan)), cabeza)
		for _, x := range faltan {
			fila(x)
		}
		b.WriteString(`</tbody></table>`)
	}
	informeRed(&b, R, e)
	fmt.Fprintf(&b, `<footer><span>%s · unitytech.uy/ondi/scanner</span><span>%s</span></footer></div>`, T("Hecho con <b>Ondi Scanner</b>, el escáner de red gratis de Ondi"), T("¿Querés que te avisen cuando un equipo se cae? <b>Ondi</b> los vigila todo el día."))
	b.WriteString(`<script>if(!/noimprimir/.test(location.hash))setTimeout(function(){try{print()}catch(e){}},600)</script></body></html>`)
	return b.String()
}

// el nombre corto de cada servicio (los mismos que la pantalla, visual.js)
var servicioCorto = map[int]string{80: "HTTP", 8080: "HTTP", 9000: "HTTP", 5000: "HTTP", 443: "HTTPS", 8443: "HTTPS", 5001: "HTTPS", 554: "RTSP", 22: "SSH", 3389: "RDP", 445: "SMB", 139: "NetBIOS",
	8000: "SDK Hikvision", 37777: "SDK Dahua", 8291: "Winbox", 9100: "Impresión", 631: "IPP", 1883: "MQTT", 23: "Telnet", 21: "FTP", 5900: "VNC", 7547: "TR-069"}

func siVacio(s, d string) string {
	if strings.TrimSpace(s) == "" {
		return d
	}
	return s
}

// la parte de switches y VLAN (si se leyeron): las VLAN, el frente de cada switch (lo dibuja visual.js) y sus bocas en uso
func informeRed(b *strings.Builder, R Resultado, e func(string) string) {
	t := R.Topologia
	if t == nil || len(t.Equipos) == 0 {
		return
	}
	porMAC, cuenta := map[string]Equipo{}, map[int]int{}
	for _, x := range R.Equipos {
		if !x.Falta {
			if x.MAC != "" {
				porMAC[x.MAC] = x
			}
			cuenta[x.VLAN]++
		}
	}
	b.WriteString(`<h2>` + T("Switches y VLAN") + `</h2><div class="vls">`)
	nv := 0
	for _, v := range t.VLANs { // los mismos colores que en la pantalla (visual.js, colorVLAN): la VLAN 1 en gris
		c := "#8D979F"
		if v.ID != 1 {
			c = []string{"#0B5FFF", "#FF7A1A", "#18A957", "#8A5A3C", "#E5383B", "#F7C600", "#7A4FE0", "#F58FB6", "#19C6C1"}[nv%9]
			nv++
		}
		fmt.Fprintf(b, `<span style="--c:%s"><b>VLAN %d</b> %s %s · %s</span>`, c, v.ID, e(v.Nombre), e(v.Red), T("%d equipos", cuenta[v.ID]))
	}
	b.WriteString(`</div>`)
	for _, d := range t.Equipos {
		if d.Rol != "switch" {
			continue
		}
		fmt.Fprintf(b, `<h3>%s</h3><p class="sub">%s</p><div class="fr" data-ip="%s"></div><table><thead><tr><th>%s</th><th>%s</th><th>%s</th><th>VLAN</th><th>PoE</th><th>%s</th></tr></thead><tbody>`,
			e(siVacio(d.Nombre, d.IP)), e(strings.Join(noVacios(d.Marca, d.Modelo, d.IP, d.Serie), " · ")), e(d.IP), T("Boca"), T("Nombre"), T("Velocidad"), T("Enchufado"))
		for _, p := range d.Puertos {
			if p.Lag || p.Estado != "arriba" {
				continue
			}
			var en []string
			if p.Vecino != nil {
				en = append(en, p.Vecino.Por+": "+p.Vecino.Nombre)
			} else {
				for m := range p.MACs {
					if x, ok := porMAC[m]; ok {
						en = append(en, x.IP+" "+siVacio(x.Nombre, siVacio(x.Modelo, x.Tipo)))
					}
				}
				sort.Strings(en)
			}
			vl := ""
			if p.PVID > 0 {
				vl = fmt.Sprint(p.PVID)
			}
			if len(p.Tag) > 0 {
				vl += " (" + T("etiquetadas %s", strings.Trim(fmt.Sprint(p.Tag), "[]")) + ")"
			}
			fmt.Fprintf(b, `<tr><td class="mono">%d · %s</td><td>%s</td><td>%d Mb/s</td><td>%s</td><td>%s</td><td>%s</td></tr>`, p.N, e(p.Nombre), e(p.Alias), p.Vel, e(vl), T(map[string]string{"da": "Sí", "falla": "Falla"}[p.PoE]), e(strings.Join(en, ", ")))
		}
		b.WriteString(`</tbody></table>`)
	}
	for _, d := range t.Equipos {
		if d.Rol == "router" {
			fmt.Fprintf(b, `<h3>%s</h3><p class="sub">%s</p><table><thead><tr><th>%s</th><th>VLAN</th><th>%s</th><th>%s</th></tr></thead><tbody>`, e(siVacio(d.Nombre, d.IP)), e(strings.Join(noVacios(d.Marca, d.Modelo, d.Descr, d.IP), " · ")), T("Red"), T("Puerta de enlace"), T("Interfaz"))
			for _, r := range d.Redes {
				fmt.Fprintf(b, `<tr><td class="mono">%s</td><td>%s</td><td class="mono">%s</td><td>%s</td></tr>`, e(r.Red), e(map[bool]string{true: fmt.Sprint(r.VLAN)}[r.VLAN > 0]), e(r.IP), e(r.If))
			}
			b.WriteString(`</tbody></table>`)
		}
	}
	j, _ := json.Marshal(t) // json.Marshal escapa < y >: no se puede cerrar el script desde los datos
	fmt.Fprintf(b, `<script src="/traducir.js"></script><script src="/ondi/herr/escaneo/visual.js"></script><script>(function(){var T=%s;if(!window.OndiVisual)return;var m=new Map();document.querySelectorAll('.fr').forEach(function(f){var d=T.equipos.filter(function(x){return x.ip===f.dataset.ip})[0];if(d)f.innerHTML=OndiVisual.frente(d,{vlans:T.vlans,equipos:m})})})()</script>`, j)
}

func noVacios(l ...string) []string {
	out := []string{}
	for _, x := range l {
		if strings.TrimSpace(x) != "" {
			out = append(out, x)
		}
	}
	return out
}

// la revisión de la obra (1.7): el semáforo, la red y los equipos con algo para revisar, con qué hacer
func informeRevision(b *strings.Builder, R Resultado, e func(string) string) {
	rv := R.Revision
	if rv == nil {
		return
	}
	fmt.Fprintf(b, `<h2>%s</h2><div class="semres"><span><span class="sem r"></span>%s <b>%d</b></span><span><span class="sem a"></span>%s <b>%d</b></span><span><span class="sem v"></span>%s <b>%d</b></span></div><p class="sub">%s</p>`,
		T("Revisión de seguridad y de la red"), T("Crítico"), rv.Rojo, T("Para revisar"), rv.Amarillo, T("Bien"), rv.Verde,
		T("Solo lectura: Ondi Scanner no entra a los equipos ni prueba contraseñas. Mira lo que cada equipo anuncia o contesta sin clave."))
	color := map[string]string{"ok": "v", "ojo": "a", "mal": "r", "nose": ""}
	if len(rv.Red) > 0 {
		fmt.Fprintf(b, `<h3>%s</h3><table class="rv"><tbody>`, T("La red"))
		for _, c := range rv.Red {
			x := txtAviso(c.ID, c.P)
			q := ""
			if x[2] != "" {
				q = `<br><span class="q">` + e(x[2]) + `</span>`
			}
			fmt.Fprintf(b, `<tr><td><span class="sem %s"></span><b>%s</b></td><td>%s%s</td></tr>`, color[c.E], e(x[0]), e(x[1]), q)
		}
		b.WriteString(`</tbody></table>`)
	}
	l := []Equipo{}
	for _, x := range R.Equipos {
		if len(x.Avisos) > 0 && !x.Falta {
			l = append(l, x)
		}
	}
	if len(l) == 0 {
		return
	}
	sort.SliceStable(l, func(i, j int) bool { return l[i].Sem == "r" && l[j].Sem != "r" })
	fmt.Fprintf(b, `<h3>%s</h3><table class="rv"><thead><tr><th>IP</th><th>%s</th><th>%s</th></tr></thead><tbody>`, T("Equipos para revisar (%d)", len(l)), T("Equipo"), T("Qué pasa y qué hacer"))
	for _, x := range l {
		fmt.Fprintf(b, `<tr><td class="mono"><span class="sem %s"></span>%s</td><td><b>%s</b><br>%s</td><td><ul>`, x.Sem, e(x.IP), e(siVacio(x.Nombre, siVacio(x.Modelo, siVacio(x.Web, "—")))), e(strings.TrimSpace(fabT(x.Fab)+" "+x.Modelo+" "+x.Version)))
		for _, a := range x.Avisos {
			t := txtAviso(a.ID, a.P)
			fte := ""
			if a.P["fuente"] != "" {
				fte = `<br><span class="fte">` + e(a.P["fuente"]) + `</span>`
			}
			fmt.Fprintf(b, `<li><b>%s.</b> %s <span class="q">%s</span>%s</li>`, e(t[0]), e(t[1]), e(t[2]), fte)
		}
		b.WriteString(`</ul></td></tr>`)
	}
	b.WriteString(`</tbody></table>`)
}

// la marca, salvo la MAC privada, es un nombre y no se traduce
func fabT(s string) string {
	if strings.HasPrefix(s, "MAC privada") {
		return T("MAC privada (celular o compu)")
	}
	return s
}
