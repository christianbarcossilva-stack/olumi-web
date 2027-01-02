package main

// Centrales de incendio: SOLO LECTURA. El integrador escucha lo que la central avisa (SIA DC-09) o lee sus contactos y
// registros (Modbus TCP, funciones 1 a 4). Nunca silencia, rearma ni escribe nada. No reemplaza a la central, a la sirena
// ni a una receptora de alarmas habilitada. Regla de oro: si no se sabe cómo está, se dice; nunca se da por normal.

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"log"
	"net"
	"os"
	"sort"
	"strings"
	"sync"
	"time"
)

// clases de aviso, de la más grave a la menos grave
const (
	cAlarma = "alarma"
	cFalla  = "falla"
	cSup    = "supervision"
	cAviso  = "aviso" // queda en el historial, no cambia el estado
)

type PuntoInc struct {
	FC     int    `json:"fc"` // 1 bobinas · 2 entradas · 3 registros · 4 registros de entrada
	Dir    int    `json:"dir"`
	Bit    int    `json:"bit"` // solo en registros: -1 = todo el registro distinto de cero
	Clase  string `json:"clase"`
	Zona   string `json:"zona"`
	Texto  string `json:"texto"`
	Activo int    `json:"activo"` // 1: avisa con 1 (contacto que cierra) · 0: avisa con 0 (contacto que abre: así un cable cortado también avisa)
}

type CentralInc struct {
	ID     string     `json:"id"`
	Nombre string     `json:"nombre"`
	Via    string     `json:"via"` // contactos · modbus · dc09
	IP     string     `json:"ip"`
	Puerto int        `json:"puerto"`
	Unidad int        `json:"unidad"`
	Perfil string     `json:"perfil"` // modbus: '' = mapa a mano · notifier = pasarela MODBUS-GW
	Lazos  int        `json:"lazos"`
	Puntos []PuntoInc `json:"puntos"`
	Cuenta string     `json:"cuenta"`
	Clave  string     `json:"clave,omitempty"` // AES de DC-09: solo en memoria
	Cifra  bool       `json:"cifra"`           // tiene clave cargada: si llega sin cifrar, se rechaza
	Cada   int        `json:"cada"`            // segundos: cada cuánto lee (Modbus) o tiene que dar señales de vida (DC-09)
	Limpia string     `json:"limpia"`          // lo anterior a esta hora ya se revisó en la central (solo limpia la pantalla de Ondi)
}

type ConfInc struct {
	Puerto    int          `json:"puerto"` // donde escucha DC-09; se abre solo si alguna central lo usa
	Centrales []CentralInc `json:"centrales"`
}

// algo que está activo ahora en la central
type CondInc struct {
	K      string `json:"k"`
	Clase  string `json:"clase"`
	Zona   string `json:"zona,omitempty"`
	Punto  string `json:"punto,omitempty"`
	Texto  string `json:"texto"`
	Codigo string `json:"codigo,omitempty"`
	Desde  string `json:"desde"`
}

type EventoInc struct {
	UID     string `json:"uid"`
	Central string `json:"central"`
	At      string `json:"at"`
	Que     string `json:"que"` // abre · cierra · aviso · sin_comunicacion · comunica · limpia
	Clase   string `json:"clase"`
	Zona    string `json:"zona,omitempty"`
	Punto   string `json:"punto,omitempty"`
	Texto   string `json:"texto"`
	Codigo  string `json:"codigo,omitempty"`
}

type estadoInc struct {
	Com   string             `json:"com"` // '' nunca habló · si · no
	Desde string             `json:"desde,omitempty"`
	Visto time.Time          `json:"visto"`
	Error string             `json:"error,omitempty"`
	Conds map[string]CondInc `json:"conds"`
	fallo int
}

type gestorInc struct {
	mu      sync.Mutex
	cfg     ConfInc
	est     map[string]*estadoInc
	cola    []EventoInc
	token   string
	avisa   chan struct{}
	baja    map[string]chan struct{} // lectores Modbus en marcha
	firma   map[string]string
	escucha *oidoDC09
	ajenas  map[string]string // cuentas que llaman y no están cargadas: ayuda a configurar
}

func nuevoGestorInc() *gestorInc {
	g := &gestorInc{est: map[string]*estadoInc{}, avisa: make(chan struct{}, 1), baja: map[string]chan struct{}{}, firma: map[string]string{}, ajenas: map[string]string{}}
	var d struct {
		Cfg  ConfInc
		Est  map[string]*estadoInc
		Cola []EventoInc
	}
	if b, err := os.ReadFile(archivo("incendio.json")); err == nil && json.Unmarshal(b, &d) == nil && d.Est != nil {
		g.est, g.cola = d.Est, d.Cola
		for _, e := range g.est {
			if e.Conds == nil {
				e.Conds = map[string]CondInc{}
			}
		}
		g.poner("", d.Cfg) // sin internet al arrancar: sigue con lo último (las claves no se guardan)
	}
	return g
}

func uidInc() string  { b := make([]byte, 12); rand.Read(b); return hex.EncodeToString(b) }
func horaInc() string { return time.Now().UTC().Format("2006-01-02T15:04:05.000Z") }

// se llama con g.mu tomado. Primero al disco y después a la red: un corte de luz no pierde un aviso
func (g *gestorInc) guardar() error {
	c := g.cfg
	c.Centrales = append([]CentralInc(nil), c.Centrales...)
	for i := range c.Centrales {
		c.Centrales[i].Clave = ""
	}
	return guardar("incendio.json", map[string]any{"Cfg": c, "Est": g.est, "Cola": g.cola})
}

func (g *gestorInc) de(id string) *estadoInc {
	e := g.est[id]
	if e == nil {
		e = &estadoInc{Conds: map[string]CondInc{}}
		g.est[id] = e
	}
	return e
}

func (g *gestorInc) anota(ev EventoInc) {
	ev.UID = uidInc()
	if ev.At == "" {
		ev.At = horaInc()
	}
	g.cola = append(g.cola, ev)
	if n := len(g.cola); n > 5000 { // sin internet muchos días: se cae lo viejo que no sea alarma
		k := g.cola[:0]
		for i, x := range g.cola {
			if x.Clase == cAlarma || i >= n-4000 {
				k = append(k, x)
			}
		}
		g.cola = k
	}
	log.Printf("Incendio · %s · %s %s %s", ev.Central, ev.Que, ev.Clase, ev.Texto)
	g.ya()
}

func (g *gestorInc) ya() {
	select {
	case g.avisa <- struct{}{}:
	default:
	}
}

// la central habló (o se pudo leer)
func (g *gestorInc) habla(id string) {
	e := g.de(id)
	e.Visto, e.Error, e.fallo = time.Now(), "", 0
	if e.Com == "no" {
		g.anota(EventoInc{Central: id, Que: "comunica", Clase: cFalla, Texto: "Volvió la comunicación con la central"})
	}
	if e.Com != "si" {
		e.Com, e.Desde = "si", horaInc()
		g.ya()
	}
}

func (g *gestorInc) calla(id, por string) {
	e := g.de(id)
	e.Error = por
	if e.Com != "no" {
		e.Com, e.Desde = "no", horaInc()
		g.anota(EventoInc{Central: id, Que: "sin_comunicacion", Clase: cFalla, Texto: "Sin comunicación con la central: " + por})
	}
}

func (g *gestorInc) abre(id string, c CondInc) {
	e := g.de(id)
	if v, hay := e.Conds[c.K]; hay && v.Clase == c.Clase {
		return
	}
	if c.Desde == "" {
		c.Desde = horaInc()
	}
	e.Conds[c.K] = c
	g.anota(EventoInc{Central: id, At: c.Desde, Que: "abre", Clase: c.Clase, Zona: c.Zona, Punto: c.Punto, Texto: c.Texto, Codigo: c.Codigo})
}

func (g *gestorInc) cierra(id, k string) bool {
	e := g.de(id)
	c, hay := e.Conds[k]
	if hay {
		delete(e.Conds, k)
		g.anota(EventoInc{Central: id, Que: "cierra", Clase: c.Clase, Zona: c.Zona, Punto: c.Punto, Texto: c.Texto, Codigo: c.Codigo})
	}
	return hay
}

// lectura completa (Modbus): lo que no está en la foto nueva, se cerró
func (g *gestorInc) foto(id string, hay []CondInc) {
	e, v := g.de(id), map[string]bool{}
	for _, c := range hay {
		v[c.K] = true
		g.abre(id, c)
	}
	ks := []string{}
	for k := range e.Conds {
		if !v[k] {
			ks = append(ks, k)
		}
	}
	sort.Strings(ks)
	for _, k := range ks {
		g.cierra(id, k)
	}
}

// cómo está: la alarma manda siempre, aunque después se corte la comunicación
func (e *estadoInc) como() string {
	h := map[string]bool{}
	for _, c := range e.Conds {
		h[c.Clase] = true
	}
	switch {
	case h[cAlarma]:
		return cAlarma
	case e.Com == "no":
		return "sin_comunicacion"
	case e.Com == "":
		return "sin_datos"
	case h[cFalla]:
		return cFalla
	case h[cSup]:
		return cSup
	}
	return "normal"
}

func (g *gestorInc) poner(token string, c ConfInc) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if token != "" {
		g.token = token
	}
	if c.Puerto <= 0 || c.Puerto > 65535 {
		c.Puerto = 9999
	}
	g.cfg = c
	sigue, dc := map[string]bool{}, false
	for _, x := range c.Centrales {
		sigue[x.ID] = true
		e := g.de(x.ID)
		b, _ := json.Marshal(x)
		if f := g.firma[x.ID]; f != string(b) {
			if ch := g.baja[x.ID]; ch != nil {
				close(ch)
				delete(g.baja, x.ID)
			}
			g.firma[x.ID] = string(b)
			if x.Via != "dc09" {
				ch := make(chan struct{})
				g.baja[x.ID] = ch
				go g.lector(x, ch)
			}
		}
		if x.Via == "dc09" {
			dc = true
		}
		if t, err := time.Parse(time.RFC3339, x.Limpia); err == nil && x.Via == "dc09" {
			for k, v := range e.Conds {
				if d, err := time.Parse(time.RFC3339, v.Desde); err == nil && !d.After(t) {
					delete(e.Conds, k)
					g.anota(EventoInc{Central: x.ID, Que: "limpia", Clase: v.Clase, Zona: v.Zona, Punto: v.Punto, Texto: v.Texto, Codigo: v.Codigo})
				}
			}
		}
	}
	for id := range g.est {
		if !sigue[id] {
			if ch := g.baja[id]; ch != nil {
				close(ch)
				delete(g.baja, id)
			}
			delete(g.est, id)
			delete(g.firma, id)
		}
	}
	if g.escucha != nil && (!dc || g.escucha.puerto != c.Puerto) {
		g.escucha.cerrar()
		g.escucha = nil
	}
	if dc && g.escucha == nil {
		o, err := abrirDC09(g, c.Puerto)
		if err != nil {
			log.Printf("Incendio: no se pudo escuchar en el puerto %d: %v", c.Puerto, err)
			for _, x := range c.Centrales {
				if x.Via == "dc09" {
					g.calla(x.ID, "el integrador no pudo abrir el puerto para escucharla")
				}
			}
		} else {
			g.escucha = o
			log.Printf("Incendio: escucha avisos DC-09 en el puerto %d (solo red local)", o.puerto)
		}
	}
	g.guardar()
}

// DC-09: la central (o su comunicador) tiene que dar señales de vida; si no, es falla
func (g *gestorInc) vigilar() {
	g.mu.Lock()
	defer g.mu.Unlock()
	n := len(g.cola)
	for _, x := range g.cfg.Centrales {
		if x.Via != "dc09" {
			continue
		}
		e := g.de(x.ID)
		if e.Visto.IsZero() { // todavía no habló nunca: «sin datos», no normal
			continue
		}
		if cada := time.Duration(max(x.Cada, 30)) * time.Second; time.Since(e.Visto) > cada+cada/2 {
			g.calla(x.ID, "no da señales de vida desde las "+e.Visto.Format("15:04"))
		}
	}
	if len(g.cola) != n {
		g.guardar()
	}
}

func (g *gestorInc) reporte() (string, map[string]any, int) {
	g.mu.Lock()
	defer g.mu.Unlock()
	L := []map[string]any{}
	for _, x := range g.cfg.Centrales {
		e := g.de(x.ID)
		cs := make([]CondInc, 0, len(e.Conds))
		for _, c := range e.Conds {
			cs = append(cs, c)
		}
		peso := map[string]int{cAlarma: 0, cFalla: 1, cSup: 2}
		sort.Slice(cs, func(i, j int) bool {
			if peso[cs[i].Clase] != peso[cs[j].Clase] {
				return peso[cs[i].Clase] < peso[cs[j].Clase]
			}
			return cs[i].Desde < cs[j].Desde
		})
		if len(cs) > 300 {
			cs = cs[:300]
		}
		m := map[string]any{"id": x.ID, "estado": e.como(), "com": e.Com, "error": e.Error, "conds": cs}
		if !e.Visto.IsZero() {
			m["visto"] = e.Visto.UTC().Format(time.RFC3339)
		}
		L = append(L, m)
	}
	n := min(len(g.cola), 500)
	return g.token, map[string]any{"accion": "incendio", "centrales": L, "eventos": append([]EventoInc{}, g.cola[:n]...), "ajenas": g.ajenas}, n
}

func (g *gestorInc) correr() {
	lat, rep := time.NewTicker(10*time.Second), time.Time{}
	for {
		urge := false
		select {
		case <-g.avisa:
			urge = true
			time.Sleep(150 * time.Millisecond) // junta lo que llega de golpe
		case <-lat.C:
			g.vigilar()
		}
		g.mu.Lock()
		hay, pend := len(g.cfg.Centrales) > 0 && g.token != "", len(g.cola) > 0
		g.mu.Unlock()
		if !hay || !urge && !pend && time.Since(rep) < 55*time.Second {
			continue
		}
		t, c, n := g.reporte()
		var r struct{ OK bool }
		if err := pedir(t, c, &r); err != nil || !r.OK {
			log.Print("incendio: no se pudo reportar (queda guardado): ", err)
			continue
		}
		rep = time.Now()
		g.mu.Lock()
		g.cola = append([]EventoInc(nil), g.cola[min(n, len(g.cola)):]...)
		if len(g.cola) > 0 {
			g.ya()
		}
		g.guardar()
		g.mu.Unlock()
	}
}

// solo se atiende a la red del cliente
func redLocal(a net.Addr) bool {
	h, _, err := net.SplitHostPort(a.String())
	ip := net.ParseIP(strings.Split(h, "%")[0])
	return err == nil && ip != nil && (ip.IsPrivate() || ip.IsLoopback() || ip.IsLinkLocalUnicast())
}
