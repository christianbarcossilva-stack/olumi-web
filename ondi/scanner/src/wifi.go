package main

import (
	"sort"
	"strings"
	"sync"
	"time"
)

// Una red (un access point, BSSID) tal como la oye esta compu.
// Lo que no se sabe no va (omitempty): la página no tiene que inventar nada.
type RedWifi struct {
	SSID  string `json:"ssid"`
	BSSID string `json:"bssid"`
	RSSI  int    `json:"rssi"`  // dBm
	Canal int    `json:"canal"` // canal principal (el de 20 MHz)
	Banda string `json:"banda"` // "2.4", "5" o "6"
	Ruido int    `json:"ruido,omitempty"`
	Frec  int    `json:"frec,omitempty"`  // MHz del canal principal
	Ancho int    `json:"ancho,omitempty"` // MHz que usa el access point (20, 40, 80, 160, 320)
	Gen   int    `json:"gen,omitempty"`   // generación de wifi: 4 (n), 5 (ac), 6 (ax), 7 (be)
	// cuántos milisegundos antes de la lectura se oyó esta red (Windows guarda las redes del último escaneo)
	Edad     *int `json:"edad,omitempty"`
	Uso      *int `json:"uso,omitempty"`      // % del tiempo que el canal está ocupado, según el access point (BSS Load)
	Clientes *int `json:"clientes,omitempty"` // equipos conectados a ese access point, según él mismo (BSS Load)
	Tasa     int  `json:"tasa,omitempty"`     // Mbps del enlace (solo la red conectada)
	Aprox    bool `json:"aprox,omitempty"`    // la señal vino en % y se pasó a dBm: no es exacta
	// los elementos del beacon tal cual (la app de Mac los manda en base64); se traducen en completar() y no salen
	IEs []byte `json:"ies,omitempty"`
}

type Lectura struct {
	Fuente    string    `json:"fuente"`
	Exacto    bool      `json:"exacto"`
	Actual    *RedWifi  `json:"actual"`
	Redes     []RedWifi `json:"redes"`
	Seq       int64     `json:"seq"`
	T         float64   `json:"t"` // segundos (Unix) del momento de la lectura
	V         string    `json:"v"`
	Adaptador string    `json:"adaptador,omitempty"` // la placa de wifi con la que se lee
	// "ubicacion": el sistema no deja ver las redes sin permiso de ubicación (Windows 11 24H2, Mac sin Localización)
	// "oculto": el sistema da las redes pero sin nombre ni MAC aunque haya permiso (pasa en macOS 15.1 o más nuevo)
	Permiso string `json:"permiso,omitempty"`
}

// la banda según la frecuencia (MHz) o, si no se sabe, según el canal
func bandaDe(mhz, canal int) string {
	switch {
	case mhz >= 2400 && mhz < 2500:
		return "2.4"
	case mhz >= 4900 && mhz < 5925:
		return "5"
	case mhz >= 5925 && mhz <= 7125:
		return "6"
	case mhz > 0 && mhz < 3000:
		return "2.4"
	case mhz > 0:
		return "5"
	case canal > 0 && canal <= 14:
		return "2.4"
	case canal > 0:
		return "5"
	}
	return ""
}

// el número de canal a partir de la frecuencia del canal principal (MHz)
func canalDe(mhz int) int {
	switch {
	case mhz == 2484: // canal 14 (Japón)
		return 14
	case mhz >= 2412 && mhz < 2484:
		return (mhz - 2407) / 5
	case mhz == 5935: // 6 GHz, canal 2
		return 2
	case mhz >= 5950 && mhz <= 7125:
		return (mhz - 5950) / 5
	case mhz >= 4910 && mhz <= 4980: // 4,9 GHz (seguridad pública)
		return (mhz - 4000) / 5
	case mhz >= 5000 && mhz < 5925:
		return (mhz - 5000) / 5
	}
	return 0
}

// la frecuencia (MHz) del canal principal, cuando solo se sabe el canal y la banda
func frecDe(canal int, banda string) int {
	switch {
	case canal <= 0:
		return 0
	case banda == "2.4" || (banda == "" && canal <= 14):
		if canal == 14 {
			return 2484
		}
		return 2407 + 5*canal
	case banda == "6":
		if canal == 2 {
			return 5935
		}
		return 5950 + 5*canal
	}
	return 5000 + 5*canal
}

func intp(v int) *int { return &v }

// La deja igual venga de donde venga (Windows, Mac, Linux): MAC en mayúsculas, banda y canal con su frecuencia,
// los elementos del beacon traducidos, la red conectada también en la lista y las redes de la más fuerte a la más débil.
func completar(l *Lectura, ahora time.Time) {
	if l.Redes == nil {
		l.Redes = []RedWifi{}
	}
	arreglar := func(r *RedWifi) {
		r.BSSID = strings.ToUpper(strings.ReplaceAll(r.BSSID, "-", ":"))
		if r.Frec == 0 {
			r.Frec = frecDe(r.Canal, r.Banda)
		}
		if r.Canal == 0 && r.Frec > 0 {
			r.Canal = canalDe(r.Frec)
		}
		if b := bandaDe(r.Frec, r.Canal); r.Banda == "" || (r.Frec > 0 && b != r.Banda) {
			r.Banda = b
		}
		if len(r.IEs) > 0 {
			leerIEs(r.IEs, r)
			r.IEs = nil
		}
	}
	for i := range l.Redes {
		arreglar(&l.Redes[i])
	}
	if a := l.Actual; a != nil {
		arreglar(a)
		// lo que el escaneo sabe de la red conectada (ancho, generación, carga) y que la conexión no dice
		for _, r := range l.Redes {
			if a.BSSID != "" && r.BSSID == a.BSSID {
				if a.Canal == 0 {
					a.Canal, a.Banda, a.Frec = r.Canal, r.Banda, r.Frec
				}
				if a.Ancho == 0 {
					a.Ancho = r.Ancho
				}
				if a.Gen == 0 {
					a.Gen = r.Gen
				}
				if a.Uso == nil {
					a.Uso, a.Clientes = r.Uso, r.Clientes
				}
				if a.SSID == "" {
					a.SSID = r.SSID
				}
			}
		}
		ya := a.BSSID == ""
		for _, r := range l.Redes {
			if r.BSSID == a.BSSID {
				ya = true
			}
		}
		if !ya && a.RSSI != 0 {
			c := *a
			c.Tasa = 0
			if c.Edad == nil {
				c.Edad = intp(0)
			}
			l.Redes = append(l.Redes, c)
		}
	}
	sort.SliceStable(l.Redes, func(i, j int) bool { return l.Redes[i].RSSI > l.Redes[j].RSSI })
	// el sistema dio redes pero sin nombre ni MAC: las esconde (macOS 15.1 o más nuevo, aunque haya Localización)
	if l.Permiso == "" && len(l.Redes) > 0 {
		todas := true
		for _, r := range l.Redes {
			if r.BSSID != "" || r.SSID != "" {
				todas = false
				break
			}
		}
		if todas {
			l.Permiso = "oculto"
		}
	}
	if l.T == 0 {
		l.T = float64(ahora.UnixMilli()) / 1000
	}
	exacto := true
	for _, r := range l.Redes {
		if r.Aprox {
			exacto = false
		}
	}
	if l.Actual != nil && l.Actual.Aprox {
		exacto = false
	}
	if !exacto {
		l.Exacto = false
	}
}

// mientras Ondi web pide la señal (caminando el lugar) se lee el wifi sin parar y se guarda la última lectura
type Muestreo struct {
	mu     sync.Mutex
	ult    *Lectura
	seq    int64
	pedido time.Time
	activo bool
}

var muestreo = &Muestreo{}

func (m *Muestreo) leer() *Lectura {
	m.mu.Lock()
	m.pedido = time.Now()
	if !m.activo {
		m.activo = true
		go m.bucle()
	}
	m.mu.Unlock()
	for t0 := time.Now(); time.Since(t0) < 30*time.Second; time.Sleep(100 * time.Millisecond) {
		m.mu.Lock()
		u := m.ult
		m.mu.Unlock()
		if u != nil {
			return u
		}
	}
	return &Lectura{Redes: []RedWifi{}}
}

// lee sin parar mientras alguien pida: cada pausaWifi (en Windows cada medio segundo, porque leer la lista es
// instantáneo y la señal de la red conectada se actualiza seguido; en la Mac cada escaneo tarda lo suyo)
func (m *Muestreo) bucle() {
	for {
		m.mu.Lock()
		if time.Since(m.pedido) > 45*time.Second {
			m.activo = false
			m.mu.Unlock()
			return
		}
		m.mu.Unlock()
		t0 := time.Now()
		l := leerWifi()
		if l != nil {
			completar(l, time.Now())
			m.mu.Lock()
			m.seq++
			l.Seq, l.V = m.seq, VERSION
			m.ult = l
			m.mu.Unlock()
		}
		if d := pausaWifi - time.Since(t0); d > 0 {
			time.Sleep(d)
		}
	}
}
