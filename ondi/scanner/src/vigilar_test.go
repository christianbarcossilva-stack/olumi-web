package main

import (
	"bufio"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

// 1.9 · relevar la patchera: el switch falso prende y apaga bocas en marcha, y Ondi Scanner tiene que decir cuál fue
func TestMirarBocas(t *testing.T) {
	py := filepath.Join("..", "..", "..", "servidor", "pruebas", "scanner", "switch-falso.py")
	if exec.Command("python3", "-c", "import cryptography").Run() != nil {
		t.Skip("falta python3 con cryptography")
	}
	if l, err := net.ListenPacket("udp", "127.0.0.2:0"); err != nil {
		t.Skip("este sistema no tiene 127.0.0.2")
	} else {
		l.Close()
	}
	puertoSNMP = 16163
	defer func() { puertoSNMP = 161 }()
	cmd := exec.Command("python3", py, "60", "--puerto", "16163", "--control", "16199")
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
		c, err := net.Dial("udp", "127.0.0.1:16199")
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
	for _, cfg := range []SNMPCfg{{Version: "2c", Comunidad: "ondi-prueba"}, {Version: "3", Usuario: "tecnico", Auth: "SHA", AuthClave: "clave-auth-1", Priv: "AES", PrivClave: "clave-priv-1"}, {Version: "1", Comunidad: "ondi-prueba"}} {
		var mu sync.Mutex
		var ev []map[string]any
		cortar, listo := make(chan struct{}), make(chan struct{})
		go func() {
			mirarBocas(cortar, []string{"127.0.0.2", "127.0.0.4", "127.0.0.9"}, cfg, func(v any) {
				mu.Lock()
				defer mu.Unlock()
				if m := v.(map[string]any); m["t"] != "pulso" {
					ev = append(ev, m)
				}
			})
			close(listo)
		}()
		espera := func(tipo, ip string, n int) time.Duration {
			t.Helper()
			t0 := time.Now()
			for time.Since(t0) < 9*time.Second {
				mu.Lock()
				for i, e := range ev {
					if e["t"] == tipo && (ip == "" || e["ip"] == ip) && (n == 0 || e["if"] == n) {
						ev = append(ev[:i:i], ev[i+1:]...)
						mu.Unlock()
						return time.Since(t0)
					}
				}
				mu.Unlock()
				time.Sleep(20 * time.Millisecond)
			}
			mu.Lock()
			t.Fatalf("v%s: no llegó «%s» de %s boca %d: %v", cfg.Version, tipo, ip, n, ev)
			return 0
		}
		espera("sw", "127.0.0.2", 0)
		espera("sw", "127.0.0.4", 0)
		espera("mal", "127.0.0.9", 0)
		orden("core 9 0")
		d := espera("cae", "127.0.0.2", 9)
		orden("core 9 1")
		t.Logf("v%s: avisó que se apagó en %v y que volvió en %v", cfg.Version, d.Round(10*time.Millisecond), espera("vuelve", "127.0.0.2", 9).Round(10*time.Millisecond))
		if cfg.Version != "1" { // tan rápido que entre dos miradas no se la ve apagada: lo delata ifLastChange
			orden("piso2 3 0")
			orden("piso2 3 1")
			mu.Lock()
			visto := false
			for _, e := range ev {
				visto = visto || e["t"] == "cae" && e["if"] == 3
			}
			mu.Unlock()
			if !visto {
				espera("salto", "127.0.0.4", 3)
			}
			orden("core mudo 1")
			espera("mudo", "127.0.0.2", 0)
			orden("core mudo 0")
			espera("habla", "127.0.0.2", 0)
		}
		mu.Lock()
		if len(ev) != 0 {
			t.Errorf("v%s: avisos de más: %v", cfg.Version, ev)
		}
		mu.Unlock()
		close(cortar)
		select {
		case <-listo:
		case <-time.After(5 * time.Second):
			t.Error("no se detuvo al cerrar la página")
		}
	}
	// desde la pared: la notebook en la boca 5 de SW-PISO2 se ve también por la troncal de SW-CORE (boca 26)
	const yo = "02:AA:BB:CC:DD:01"
	orden("piso2 5 mac " + yo)
	orden("core 26 mac " + yo)
	cfg := SNMPCfg{Version: "2c", Comunidad: "ondi-prueba"}
	l, mal := dondeAca([]string{"127.0.0.2", "127.0.0.4", "127.0.0.9"}, cfg, map[string]bool{yo: true}, nil)
	if len(l) != 2 || l[0].Switch != "SW-PISO2" || l[0].If != 5 || l[0].N != 5 || l[0].Nombre != "1/0/5" || l[0].MACs != 1 || len(mal) != 1 {
		t.Errorf("dónde está la notebook: %+v %v", l, mal)
	}
	l, _ = dondeAca([]string{"127.0.0.2"}, cfg, map[string]bool{yo: true}, leerRed(nil, []string{"127.0.0.2"}, cfg, func(any) {}))
	if len(l) != 1 || !l[0].Enlace {
		t.Errorf("mirando solo SW-CORE tiene que decir que está detrás de un enlace: %+v", l)
	}
	if l, _ := dondeAca([]string{"127.0.0.2"}, cfg, map[string]bool{"02:00:00:00:00:99": true}, nil); len(l) != 0 {
		t.Errorf("una notebook que no está enchufada: %+v", l)
	}
	cmd.Process.Signal(os.Interrupt)
}
