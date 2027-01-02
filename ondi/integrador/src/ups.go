package main

// Energía: cómo está cada UPS y cuándo se corta la luz. SOLO LECTURA: nunca se le escribe nada a la UPS.
// Por SNMP v2c se usa la tabla estándar (UPS-MIB, RFC 1628) y, si la UPS no la tiene, la de APC (PowerNet). Las que no
// tienen placa de red se miran con un contacto seco en un módulo de entradas Modbus, el mismo de las centrales de incendio.
// La luz que se corta suele llevarse internet: cada corte se guarda en el disco y se cuenta al volver.

import (
	"encoding/json"
	"fmt"
	"log"
	"os"
	"sync"
	"time"
)

type ConfUPS struct {
	Via    string `json:"via"` // snmp o contacto
	Puerto int    `json:"puerto,omitempty"`
	Unidad int    `json:"unidad,omitempty"`
	FC     int    `json:"fc,omitempty"`
	Dir    int    `json:"dir,omitempty"`
	Corte  int    `json:"corte"` // cuánto vale la entrada cuando NO hay luz
}

// lo que dice la UPS. Lo que no informa va vacío, no en cero
type LecturaUPS struct {
	ID      string   `json:"id"`
	OK      bool     `json:"ok"`
	Error   string   `json:"error,omitempty"`
	Estado  string   `json:"estado,omitempty"` // linea · bateria · baja (en batería y por agotarse) · aviso
	Texto   string   `json:"texto,omitempty"`  // qué pasa, si es aviso
	Modelo  string   `json:"modelo,omitempty"`
	Carga   *float64 `json:"carga,omitempty"`   // % de batería
	Minutos *float64 `json:"minutos,omitempty"` // que le quedan
	Salida  *float64 `json:"salida,omitempty"`  // % de lo que aguanta
	Entrada *float64 `json:"entrada,omitempty"` // V
	Desde   string   `json:"desde,omitempty"`   // desde cuándo está así
}

// un corte ya terminado que Ondi todavía no sabe
type CorteUPS struct {
	ID    string `json:"id"`
	Desde string `json:"desde"`
	Hasta string `json:"hasta"`
}

const (
	oUPS = "1.3.6.1.2.1.33.1."
	oAPC = "1.3.6.1.4.1.318.1.1.1."
)

func leerUPS(e Equipo, comunidad string) (r LecturaUPS) {
	r.ID = e.ID
	mal := func(err error) LecturaUPS { r.Error = err.Error(); return r }
	if e.UPS != nil && e.UPS.Via == "contacto" {
		m, err := abrirModbus(e.IP, e.UPS.Puerto, e.UPS.Unidad)
		if err != nil {
			return mal(err)
		}
		defer m.c.Close()
		fc := e.UPS.FC
		if fc == 0 {
			fc = 2
		}
		v, err := m.leer(fc, e.UPS.Dir, 1)
		if err != nil {
			return mal(err)
		}
		r.OK, r.Estado = true, "linea"
		if (v[0] != 0) == (e.UPS.Corte != 0) {
			r.Estado = "bateria"
		}
		return r
	}
	if comunidad == "" {
		return mal(fmt.Errorf("falta la comunidad SNMP del cliente"))
	}
	s := &SNMP{IP: e.IP, Comunidad: comunidad, Reintentos: 1}
	defer s.Cerrar()
	num := func(V map[string]Valor, o string, div, max float64) *float64 {
		v, hay := V[o]
		if x := float64(int64(v.Num)) / div; hay && x >= 0 && x <= max {
			return &x
		}
		return nil
	}
	sal, bat, pct, min := oUPS+"4.1.0", oUPS+"2.1.0", oUPS+"2.4.0", oUPS+"2.3.0"
	V, err := s.Get(sal, bat, pct, min, oUPS+"1.2.0", oUPS+"3.3.1.3.1", oUPS+"4.4.1.5.1", oUPS+"2.2.0")
	if err == errSinRespuesta {
		return mal(err)
	}
	var enBat, baja, falla bool
	if f, hay := V[sal]; hay {
		r.Modelo, r.Carga, r.Minutos = V[oUPS+"1.2.0"].Texto(), num(V, pct, 1, 100), num(V, min, 1, 1e5)
		r.Entrada, r.Salida = num(V, oUPS+"3.3.1.3.1", 1, 1000), num(V, oUPS+"4.4.1.5.1", 1, 300)
		b := V[bat].Num
		enBat, baja = f.Num == 5, b == 3 || b == 4
		switch f.Num {
		case 2:
			r.Texto = "La salida está apagada"
		case 4:
			r.Texto = "En bypass: si se corta la luz, no protege"
		case 1:
			r.Texto = "La UPS no dice cómo está"
		}
	} else {
		sal, bat = oAPC+"4.1.1.0", oAPC+"2.1.1.0"
		V, err = s.Get(sal, bat, oAPC+"1.1.1.0", oAPC+"2.2.1.0", oAPC+"2.2.3.0", oAPC+"3.2.1.0", oAPC+"4.2.3.0")
		if err == errSinRespuesta {
			return mal(err)
		}
		f, hay := V[sal]
		if !hay {
			return mal(fmt.Errorf("contesta por SNMP, pero no como una UPS (ni la tabla estándar ni la de APC)"))
		}
		r.Modelo, r.Carga, r.Minutos = V[oAPC+"1.1.1.0"].Texto(), num(V, oAPC+"2.2.1.0", 1, 100), num(V, oAPC+"2.2.3.0", 6000, 1e5)
		r.Entrada, r.Salida = num(V, oAPC+"3.2.1.0", 1, 1000), num(V, oAPC+"4.2.3.0", 1, 300)
		b := V[bat].Num
		enBat, baja, falla = f.Num == 3, b == 3, b == 4
		switch f.Num {
		case 6, 9, 10:
			r.Texto = "En bypass: si se corta la luz, no protege"
		case 5, 7, 8, 11:
			r.Texto = "La salida está apagada"
		case 1:
			r.Texto = "La UPS no dice cómo está"
		}
	}
	r.OK = true
	switch {
	case enBat && (baja || r.Carga != nil && *r.Carga <= 20):
		r.Estado = "baja"
	case enBat:
		r.Estado = "bateria"
	case r.Texto != "":
		r.Estado = "aviso"
	case falla:
		r.Estado, r.Texto = "aviso", "La batería está en falla"
	case baja:
		r.Estado, r.Texto = "aviso", "Batería baja: se está recargando o hay que cambiarla"
	default:
		r.Estado = "linea"
	}
	if enBat {
		r.Texto = ""
	}
	return r
}

type vigiaUPS struct {
	mu     sync.Mutex
	token  string
	com    string
	eqs    []Equipo
	est    map[string]LecturaUPS // lo último confirmado de cada una
	duda   map[string]string     // una lectura distinta: se confirma con la siguiente (una prueba de batería dura segundos)
	corte  map[string]string     // cortes en curso: desde cuándo
	cortes []CorteUPS            // terminados y todavía sin contar
	visto  string                // lo último que Ondi recibió bien
}

func nuevoVigiaUPS() *vigiaUPS {
	v := &vigiaUPS{est: map[string]LecturaUPS{}, duda: map[string]string{}, corte: map[string]string{}}
	var g struct {
		Corte  map[string]string
		Cortes []CorteUPS
	}
	if b, err := os.ReadFile(archivo("ups.json")); err == nil && json.Unmarshal(b, &g) == nil {
		if g.Corte != nil {
			v.corte = g.Corte
		}
		v.cortes = g.Cortes
	}
	return v
}

func (v *vigiaUPS) guardar() {
	guardar("ups.json", map[string]any{"corte": v.corte, "cortes": v.cortes})
}

func (v *vigiaUPS) poner(token string, eqs []Equipo, cfg *ConfSNMP) {
	v.mu.Lock()
	defer v.mu.Unlock()
	v.token, v.com, v.eqs = token, "", nil
	if cfg != nil {
		v.com = cfg.Comunidad
	}
	for _, e := range eqs {
		if e.UPS != nil && e.IP != "" {
			v.eqs = append(v.eqs, e)
		}
	}
}

func sinLuz(e string) bool { return e == "bateria" || e == "baja" }

// suma una lectura y dice si cambió algo que Ondi tenga que saber ya
func (v *vigiaUPS) anota(r LecturaUPS, t time.Time) bool {
	h, p := t.UTC().Format(time.RFC3339), v.est[r.ID]
	if !r.OK { // no contesta: no se sabe. Un corte en curso sigue abierto hasta volver a leerla
		r.Desde = h
		if p.ID != "" && !p.OK {
			r.Desde = p.Desde
		}
		delete(v.duda, r.ID)
		v.est[r.ID] = r
		return p.ID == "" || p.OK
	}
	if p.OK && r.Estado != p.Estado && v.duda[r.ID] != r.Estado {
		v.duda[r.ID] = r.Estado
		return false
	}
	delete(v.duda, r.ID)
	cambia := !p.OK || p.Estado != r.Estado
	r.Desde = p.Desde
	if cambia {
		r.Desde = h
	}
	if d := v.corte[r.ID]; sinLuz(r.Estado) && d == "" {
		v.corte[r.ID] = h
		v.guardar()
		log.Printf("UPS %s: se cortó la luz", r.ID)
	} else if !sinLuz(r.Estado) && d != "" {
		delete(v.corte, r.ID)
		if v.cortes = append(v.cortes, CorteUPS{r.ID, d, h}); len(v.cortes) > 500 {
			v.cortes = v.cortes[len(v.cortes)-500:]
		}
		v.guardar()
		log.Printf("UPS %s: volvió la luz", r.ID)
	}
	v.est[r.ID] = r
	return cambia
}

func (v *vigiaUPS) reporte() map[string]any {
	v.mu.Lock()
	defer v.mu.Unlock()
	L := []map[string]any{}
	for _, e := range v.eqs {
		if r := v.est[e.ID]; r.ID != "" {
			b, _ := json.Marshal(r)
			m := map[string]any{}
			json.Unmarshal(b, &m)
			m["corte"] = v.corte[e.ID]
			L = append(L, m)
		}
	}
	return map[string]any{"accion": "energia", "ups": L, "cortes": v.cortes}
}

func (v *vigiaUPS) correr() {
	var ultimo time.Time
	for ; ; time.Sleep(15 * time.Second) {
		v.mu.Lock()
		token, com, eqs := v.token, v.com, v.eqs
		v.mu.Unlock()
		if token == "" || len(eqs) == 0 {
			continue
		}
		out := make([]LecturaUPS, len(eqs))
		var wg sync.WaitGroup
		for i, e := range eqs {
			wg.Add(1)
			go func() { defer wg.Done(); out[i] = leerUPS(e, com) }()
		}
		wg.Wait()
		ya := false
		for _, r := range out {
			ya = v.anota(r, time.Now()) || ya
		}
		if !ya && len(v.cortes) == 0 && time.Since(ultimo) < time.Minute {
			continue
		}
		var r struct{ OK bool }
		if err := pedir(token, v.reporte(), &r); err != nil {
			log.Print("energía: ", err)
			ultimo = time.Time{}
			continue
		}
		ultimo = time.Now()
		if len(v.cortes) > 0 {
			v.cortes = nil
			v.guardar()
		}
	}
}

// para el técnico: lo que dice la UPS, sin mandar nada
func probarUPS(ip, com string) error {
	if ip == "" || com == "" {
		return fmt.Errorf("uso: ondi-integrador ups IP COMUNIDAD")
	}
	r := leerUPS(Equipo{IP: ip}, com)
	if !r.OK {
		return fmt.Errorf("%s", r.Error)
	}
	f := func(t, u string, x *float64) {
		if x != nil {
			fmt.Printf("%-18s %.0f %s\n", t, *x, u)
		}
	}
	fmt.Printf("%s\n%s %s\n", r.Modelo, map[string]string{"linea": "Con luz", "bateria": "En batería: no hay luz", "baja": "En batería y por agotarse", "aviso": "Con luz, para revisar:"}[r.Estado], r.Texto)
	f("Batería", "%", r.Carga)
	f("Le quedan", "min", r.Minutos)
	f("En uso", "%", r.Salida)
	f("Entrada", "V", r.Entrada)
	return nil
}
