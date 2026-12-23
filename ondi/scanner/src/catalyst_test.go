package main

import (
	"bufio"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"
)

// 1.9.1 · un Cisco Catalyst muestra una tabla por VLAN y, en ella, solo las bocas con enlace: igual hay que ver las 28 bocas,
// quién está en cada una, cuál se apaga y dónde está la notebook, aunque nada esté en la VLAN 1
func TestCatalyst(t *testing.T) {
	py := filepath.Join("..", "..", "..", "servidor", "pruebas", "scanner", "switch-falso.py")
	if exec.Command("python3", "-c", "import cryptography").Run() != nil {
		t.Skip("falta python3 con cryptography")
	}
	if l, err := net.ListenPacket("udp", "127.0.0.5:0"); err != nil {
		t.Skip("este sistema no tiene 127.0.0.5")
	} else {
		l.Close()
	}
	puertoSNMP = 16165
	defer func() { puertoSNMP = 161 }()
	cmd := exec.Command("python3", py, "90", "--catalyst", "--puerto", "16165", "--control", "16197")
	out, _ := cmd.StdoutPipe()
	cmd.Stderr = os.Stderr
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer cmd.Process.Kill()
	if l, _ := bufio.NewReader(out).ReadString('\n'); !strings.Contains(l, "listo") {
		t.Fatal("el switch falso no arrancó")
	}
	orden := func(s string) {
		c, err := net.Dial("udp", "127.0.0.1:16197")
		if err != nil {
			t.Fatal(err)
		}
		defer c.Close()
		c.Write([]byte(s))
		c.SetReadDeadline(time.Now().Add(2 * time.Second))
		if _, err := c.Read(make([]byte, 10)); err != nil {
			t.Fatal("el control no contestó: ", err)
		}
	}
	const ip = "127.0.0.5"
	for _, cfg := range []SNMPCfg{{Version: "2c", Comunidad: "ondi-prueba"}, {Version: "3", Usuario: "tecnico", Auth: "SHA", AuthClave: "clave-auth-1", Priv: "AES", PrivClave: "clave-priv-1"}, {Version: "1", Comunidad: "ondi-prueba"}} {
		t0 := time.Now()
		d, err := leerDispositivo(ip, cfg, true)
		if err != nil || d.Rol != "switch" || d.Marca != "Cisco" {
			t.Fatalf("v%s: %+v %v", cfg.Version, d, err)
		}
		t.Logf("v%s: leído en %v", cfg.Version, time.Since(t0).Round(10*time.Millisecond))
		if len(d.Puertos) != 28 {
			t.Fatalf("v%s: tenía que ver 28 bocas y ve %d", cfg.Version, len(d.Puertos))
		}
		for i, p := range d.Puertos {
			if p.N != i+1 || p.If != 10101+i || p.Lag || p.Fibra {
				t.Fatalf("v%s: boca %d: %+v", cfg.Version, i+1, p)
			}
		}
		b := func(n int) Puerto { return d.Puertos[n-1] }
		if p := b(5); p.Nombre != "Gi1/0/5" || p.Alias != "Cam Garita" || p.PVID != 20 || p.Estado != "arriba" || p.PoE != "da" || len(p.MACs) != 1 || p.MACs["44:19:B6:55:00:05"] != 20 {
			t.Errorf("v%s: boca 5 %+v", cfg.Version, p)
		}
		if p := b(1); p.MACs["3C:52:82:55:00:01"] != 10 || p.PoE != "busca" {
			t.Errorf("v%s: boca 1 %+v", cfg.Version, p)
		}
		if p := b(3); p.Estado != "abajo" || p.PVID != 10 || len(p.MACs) != 0 { // sin cable: no figura en la tabla de ninguna VLAN
			t.Errorf("v%s: boca 3 %+v", cfg.Version, p)
		}
		if p := b(25); len(p.Tag) != 4 || p.MACs["44:19:B6:20:00:09"] != 20 || p.Vecino == nil || p.Vecino.Nombre != "SW-CORE" || !p.Vecino.Switch {
			t.Errorf("v%s: boca 25 %+v", cfg.Version, p)
		}
		if len(d.VLANs) != 4 {
			t.Errorf("v%s: VLAN %+v", cfg.Version, d.VLANs)
		}

		var mu sync.Mutex
		var ev []map[string]any
		cortar, listo := make(chan struct{}), make(chan struct{})
		go func() {
			mirarBocas(cortar, []string{ip}, cfg, func(v any) {
				mu.Lock()
				defer mu.Unlock()
				if m := v.(map[string]any); m["t"] != "pulso" {
					ev = append(ev, m)
				}
			})
			close(listo)
		}()
		espera := func(tipo string, n int) map[string]any {
			t.Helper()
			for t0 := time.Now(); time.Since(t0) < 9*time.Second; time.Sleep(20 * time.Millisecond) {
				mu.Lock()
				for i, e := range ev {
					if e["t"] == tipo && (n == 0 || e["if"] == n) {
						ev = append(ev[:i:i], ev[i+1:]...)
						mu.Unlock()
						return e
					}
				}
				mu.Unlock()
			}
			mu.Lock()
			t.Fatalf("v%s: no llegó «%s» de %d: %v", cfg.Version, tipo, n, ev)
			return nil
		}
		if e := espera("sw", 0); len(e["ifs"].([]int)) != 28 || len(e["arriba"].([]int)) != 6 {
			t.Errorf("v%s: mira %v", cfg.Version, e)
		}
		orden("cat 5 0") // en la VLAN 20
		espera("cae", 10105)
		orden("cat 5 1")
		espera("vuelve", 10105)
		orden("cat 8 1") // no tenía nada enchufado cuando se empezó a mirar
		espera("vuelve", 10108)
		orden("cat 8 0")
		espera("cae", 10108)
		close(cortar)
		<-listo
	}
	// desde la pared, en la VLAN 30
	const yo = "02:AA:BB:CC:DD:02"
	orden("cat 13 1")
	orden("cat 13 mac " + yo)
	cfg := SNMPCfg{Version: "2c", Comunidad: "ondi-prueba"}
	if l, mal := dondeAca([]string{ip}, cfg, map[string]bool{yo: true}, leerRed(nil, []string{ip}, cfg, func(any) {})); len(l) != 1 || l[0].Enlace || l[0].MACs != 1 || l[0].If != 10113 || l[0].Nombre != "Gi1/0/13" || l[0].N != 13 {
		t.Errorf("dónde está la notebook: %+v %v", l, mal)
	}
	// sin nada con enlace en la VLAN 1, sigue siendo un switch
	orden("cat 25 0")
	if d, err := leerDispositivo(ip, cfg, true); err != nil || d.Rol != "switch" || len(d.Puertos) != 28 {
		t.Errorf("con la VLAN 1 vacía: %+v %v", d, err)
	}
}

// de las interfaces de un Cisco IOS, cuáles son bocas y en qué orden
func TestBocasIOS(t *testing.T) {
	n, tp := map[string]vb{}, map[string]vb{}
	pon := func(i, s string, tipo byte) { n[i], tp[i] = vb{t: 4, b: []byte(s)}, vb{t: 2, b: []byte{tipo}} }
	// 9300: administración, módulo de arriba anotado en tres velocidades, puerto de aplicaciones y enlace juntado
	for i, s := range map[string]string{"1": "Gi0/0", "9": "Gi1/0/1", "10": "Gi1/0/2", "33": "Gi1/1/1", "34": "Gi1/1/2", "37": "Te1/1/1", "38": "Te1/1/2", "39": "Te1/1/3", "45": "Fo1/1/1", "47": "Twe1/1/1", "49": "Ap1/0/1"} {
		pon(i, s, 6)
	}
	pon("60", "Po1", 53)
	pon("61", "Vl10", 53)
	pon("62", "StackPort1", 53)
	estado := map[string]vb{"38": {t: 2, b: []byte{1}}}
	var l []string
	for _, i := range bocasIOS(n, tp, estado) {
		l = append(l, n[strconv.Itoa(i)].txt())
	}
	if s := strings.Join(l, " "); s != "Gi1/0/1 Gi1/0/2 Gi1/1/1 Te1/1/2 Te1/1/3 Po1" {
		t.Error(s)
	}
	// 2960 con 24 bocas a 100 y dos gigabit que repiten el número: son bocas distintas
	n, tp = map[string]vb{}, map[string]vb{}
	pon("10001", "Fa0/1", 6)
	pon("10002", "Fa0/2", 6)
	pon("10101", "Gi0/1", 6)
	if l := bocasIOS(n, tp, nil); len(l) != 3 || l[2] != 10101 {
		t.Error(l)
	}
}
