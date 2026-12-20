// La tabla de vecinos de esta compu (ARP): la MAC de cada IP de la red y, donde el sistema lo dice, si la confirmó hace
// poco. 1.7.2 (Christian 20/12: «falta que aparezca el celular iPhone conectado»): un iPhone o un Android con la pantalla
// bloqueada no contesta el ping ni tiene puertos abiertos, pero sí contesta ARP (si no, no tendría red). Después del
// recorrido, cada IP de la red recorrida que esté en esta tabla con una MAC válida es un equipo, aunque no haya contestado
// nada más («responde solo a nivel de red»).
//
// Para no mostrar equipos que ya se fueron (la tabla guarda MAC de antes: la Mac hasta 20 minutos), se toma solo lo que el
// sistema confirmó durante este escaneo:
//   - Linux (`ip -4 neigh`) y Windows (`Get-NetNeighbor`, sin permisos de administrador): el estado del vecino. REACHABLE,
//     DELAY y PROBE sirven (el recorrido le mandó paquetes a todas las IP, así que el sistema lo volvió a confirmar); STALE
//     sirve solo si no estaba antes del escaneo; INCOMPLETE, FAILED, Unreachable y las fijas (PERMANENT, static) no.
//   - Mac (`arp -anl`): «Expire(I)» dice cuánto falta para que venza lo último que se recibió de ese equipo; vigente
//     sirve, vencido sirve solo si no estaba antes del escaneo. Si el sistema no lo dice (`arp -an`), lo mismo: solo lo
//     que apareció durante el escaneo.
//   - En todos: una IP que contestó Bonjour (mDNS) está, aunque su entrada sea vieja.
//   - Una MAC que aparece en dos o más IP no suma (un router o un AP con proxy ARP contesta por todos).
package main

import (
	"bufio"
	"context"
	"net"
	"regexp"
	"runtime"
	"strings"
	"sync"
	"time"
)

// vecino: la MAC de una IP en la tabla del sistema y qué tan reciente es
type vecino struct {
	MAC    string
	Estado byte // 'r': confirmado hace poco · 's': vencido o sin confirmar (STALE) · 0: el sistema no lo dice
}

var (
	reVecIP   = regexp.MustCompile(`(?:^|[\s(])(\d{1,3}(?:\.\d{1,3}){3})(?:[\s)]|$)`)
	reVecMAC  = regexp.MustCompile(`(?:^|\s)([0-9A-Fa-f]{1,2}(?:[:-][0-9A-Fa-f]{1,2}){5})(?:\s|$)`)
	reVecNo   = regexp.MustCompile(`(?i)\b(incomplete|failed|unreachable|noarp|permanent|static|est[áa]tico|estatico|no v[áa]lido|invalid)\b|\(incomplete\)`)
	reVecSi   = regexp.MustCompile(`(?i)\b(reachable|delay|probe)\b`)
	reVecViej = regexp.MustCompile(`(?i)\bstale\b`)
	reExpira  = regexp.MustCompile(`^\s*\d{1,3}(?:\.\d{1,3}){3}\s+\S+\s+(\S+)\s+(\S+)\s`) // arp -anl: IP, MAC, Expire(O), Expire(I)
	reDura    = regexp.MustCompile(`^(\d+[hms])+$`)
	reSepMAC  = regexp.MustCompile(`[:-]`)
)

// macVecino: la MAC escrita como siempre (AA:BB:…), o "" si no es la de un equipo (difusión, multicast, ceros)
func macVecino(m string) string {
	ps := reSepMAC.Split(m, -1)
	if len(ps) != 6 {
		return ""
	}
	for i := range ps {
		if len(ps[i]) == 1 {
			ps[i] = "0" + ps[i]
		}
	}
	m = strings.ToUpper(strings.Join(ps, ":"))
	if m == "00:00:00:00:00:00" || m == "FF:FF:FF:FF:FF:FF" || strings.ContainsRune("13579BDF", rune(m[1])) { // el bit de multicast
		return ""
	}
	return m
}

// leerARP: lo que dicen `arp -a` (Windows en cualquier idioma, Mac, Linux), `arp -anl` (Mac), `ip neigh` (Linux) o
// Get-NetNeighbor (Windows, una línea «IP MAC Estado» por vecino)
func leerARP(out string) map[string]vecino {
	t := map[string]vecino{}
	sc := bufio.NewScanner(strings.NewReader(out))
	for sc.Scan() {
		ln := sc.Text()
		ip, mac := reVecIP.FindStringSubmatch(ln), reVecMAC.FindStringSubmatch(ln)
		if ip == nil || mac == nil || reVecNo.MatchString(ln) {
			continue
		}
		m := macVecino(mac[1])
		if m == "" || strings.HasPrefix(ip[1], "224.") || strings.HasPrefix(ip[1], "239.") || strings.HasSuffix(ip[1], ".255") {
			continue
		}
		v := vecino{MAC: m}
		switch {
		case reVecSi.MatchString(ln):
			v.Estado = 'r'
		case reVecViej.MatchString(ln):
			v.Estado = 's'
		default: // arp -anl (Mac): «19m58s» vigente; «expired» o «(none)», vencido
			if x := reExpira.FindStringSubmatch(ln); x != nil {
				v.Estado = 's'
				if reDura.MatchString(x[2]) {
					v.Estado = 'r'
				}
			}
		}
		t[ip[1]] = v
	}
	return t
}

// vecinosSistema: la tabla de esta compu. conEstado: pedirle al sistema si cada vecino está confirmado (Windows tarda un
// segundo más: PowerShell); sin eso, la tabla de siempre (rápida)
func vecinosSistema(conEstado bool) map[string]vecino {
	var cmds [][]string
	switch runtime.GOOS {
	case "linux":
		cmds = [][]string{{"ip", "-4", "neigh", "show"}, {"arp", "-an"}}
	case "darwin":
		if conEstado {
			cmds = append(cmds, []string{"arp", "-anl"})
		}
		cmds = append(cmds, []string{"arp", "-an"})
	case "windows":
		if conEstado {
			cmds = append(cmds, []string{"powershell", "-NoProfile", "-NonInteractive", "-Command",
				`Get-NetNeighbor -AddressFamily IPv4 -ErrorAction SilentlyContinue | ForEach-Object { "$($_.IPAddress) $($_.LinkLayerAddress) $($_.State)" }`})
		}
		cmds = append(cmds, []string{"arp", "-a"})
	default:
		cmds = [][]string{{"arp", "-an"}}
	}
	for _, c := range cmds {
		if out, _ := salida(cmdOculto(c[0], c[1:]...), 8*time.Second); strings.TrimSpace(out) != "" {
			if t := leerARP(out); len(t) > 0 || c[0] != "powershell" {
				return t
			}
		}
	}
	return map[string]vecino{}
}

// soloRed: las IP de la red recorrida que contestan solo a nivel de red, confirmadas en este escaneo (ver arriba).
// antes: la tabla de antes del recorrido · despues: la de ahora · mdns: las IP que contestaron Bonjour
func soloRed(antes, despues map[string]vecino, enRango, ya, mdns map[string]bool) map[string]string {
	cuantas := map[string]int{}
	for _, v := range despues {
		cuantas[v.MAC]++
	}
	out := map[string]string{}
	for ip, v := range despues {
		if !enRango[ip] || ya[ip] || cuantas[v.MAC] > 1 {
			continue
		}
		a, estaba := antes[ip]
		nuevo := !estaba || a.MAC != v.MAC
		if v.Estado == 'r' || nuevo || mdns[ip] {
			out[ip] = v.MAC
		}
	}
	return out
}

// soloRedEquipos: los equipos que no contestaron el ping ni los puertos pero sí ARP (confirmado en este escaneo) o Bonjour,
// con su nombre del DNS (el del router, que suele ser el del DHCP: «iPhone-de-Ana»)
func soloRedEquipos(antes, despues map[string]vecino, enRango, vistos, yo map[string]bool, bon map[string]*Bonjour, visto func(string)) []*Equipo {
	mdns := map[string]bool{}
	for ip := range bon {
		mdns[ip] = enRango[ip]
	}
	nuevos := soloRed(antes, despues, enRango, vistos, mdns)
	for ip := range mdns {
		if mdns[ip] && !vistos[ip] && nuevos[ip] == "" {
			nuevos[ip] = despues[ip].MAC
		}
	}
	var out []*Equipo
	var wg sync.WaitGroup
	var mu sync.Mutex
	for ip, mac := range nuevos {
		if yo[ip] {
			continue
		}
		e := &Equipo{IP: ip, MAC: mac, SoloRed: true}
		if mac != "" {
			e.Fuentes = []string{"vecino"}
		}
		out = append(out, e)
		visto(ip)
		wg.Add(1)
		go func(e *Equipo) {
			defer wg.Done()
			ctx, cancel := context.WithTimeout(context.Background(), 1200*time.Millisecond)
			defer cancel()
			if n, err := net.DefaultResolver.LookupAddr(ctx, e.IP); err == nil && len(n) > 0 {
				mu.Lock()
				ponerNombre(e, strings.TrimSuffix(n[0], "."))
				mu.Unlock()
			}
		}(e)
	}
	wg.Wait()
	return out
}
