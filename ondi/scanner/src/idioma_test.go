package main

import (
	"encoding/json"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"testing"
)

func TestIdiomaDe(t *testing.T) {
	for in, want := range map[string]string{"es_UY.UTF-8": "es", "pt-BR": "pt", "pt_PT": "pt", "zh-Hant-TW": "zh-CN", "zh_CN.UTF-8": "zh-CN", "en-US": "en", "de_DE@euro": "de", "ar-SA": "ar", "in-ID": "id", "id_ID": "id", "nl-NL": "en", "C": "", "": "", "ja": "ja", "ko-KR": "ko", "vi": "vi", "tr_TR": "tr", "pl": "pl", "hi_IN": "hi", "ru-RU": "ru", "it_IT": "it", "fr-CA": "fr"} {
		if got := idiomaDe(in); got != want {
			t.Errorf("idiomaDe(%q) = %q, quería %q", in, got, want)
		}
	}
}

// la elección se guarda y se usa; T traduce con el diccionario y con %d/%s
func TestIdiomaElegidoYT(t *testing.T) {
	d := t.TempDir()
	t.Setenv("HOME", d)
	t.Setenv("XDG_CONFIG_HOME", d)
	t.Setenv("AppData", d)
	os.WriteFile(filepath.Join(dirConf(), "idioma.txt"), []byte("xx"), 0o644)
	if idiomaElegido() != "" {
		t.Fatal("un idioma que no es de la lista no vale")
	}
	os.WriteFile(filepath.Join(dirConf(), "idioma.txt"), []byte("en"), 0o644)
	if idiomaActual() != "en" {
		t.Fatal("no toma el elegido")
	}
	if _, err := fs.Stat(uiFS, "ui/i18n/en.json"); err != nil {
		t.Skip("sin diccionarios armados")
	}
	if got := T("Equipos (%d)", 3); got == "Equipos (3)" || !strings.Contains(got, "3") {
		t.Errorf("T no tradujo: %q", got)
	}
	if !strings.Contains(idiomaPagina(true), `idioma:"en"`) || !strings.Contains(idiomaPagina(true), "elegir:false") {
		t.Error("la página no lleva el idioma elegido")
	}
}

// cada diccionario: las mismas marcas que el español ({x}, %d, %s, <b>…) y ninguna clave sin traducción
func TestDiccionarios(t *testing.T) {
	es, err := os.ReadFile("../i18n/es.txt")
	if err != nil {
		t.Skip("sin es.txt")
	}
	claves := []string{}
	for _, l := range strings.Split(strings.TrimSpace(string(es)), "\n") { // en Windows git puede bajarlo con \r\n
		claves = append(claves, strings.TrimRight(strings.SplitN(l, "|", 2)[1], "\r"))
	}
	marcas := regexp.MustCompile(`\{\w+\}|%[ds]|</?\w+[^>]*>`)
	for _, l := range IDIOMAS[1:] {
		b, err := fs.ReadFile(uiFS, "ui/i18n/"+l+".json")
		if err != nil {
			t.Errorf("falta el diccionario %s", l)
			continue
		}
		var d struct{ T map[string]string }
		if err := json.Unmarshal(b, &d); err != nil {
			t.Errorf("%s: %v", l, err)
			continue
		}
		for _, k := range claves {
			v, ok := d.T[k]
			if !ok || strings.TrimSpace(v) == "" {
				t.Errorf("%s: falta «%s»", l, k)
				continue
			}
			a, b := marcas.FindAllString(k, -1), marcas.FindAllString(v, -1)
			if strings.Join(ordenar(a), " ") != strings.Join(ordenar(b), " ") {
				t.Errorf("%s: «%s» → «%s»: marcas distintas %v %v", l, k, v, a, b)
			}
		}
	}
}

func ordenar(l []string) []string {
	for i := range l {
		for j := i + 1; j < len(l); j++ {
			if l[j] < l[i] {
				l[i], l[j] = l[j], l[i]
			}
		}
	}
	return l
}

func TestNetshPlacas(t *testing.T) {
	sal := "\r\nHay 1 interfaz en el sistema:\r\n\r\n    Nombre                 : Wi-Fi\r\n    Descripción            : Intel(R) Wi-Fi 6 AX201 160MHz\r\n    GUID                   : 1b2c\r\n    Dirección física       : 4c:44:aa:bb:cc:dd\r\n    Estado                 : conectado\r\n    SSID                   : Oficina 5G\r\n    BSSID                  : 9c:05:d6:aa:bb:cc\r\n"
	m := leerNetshPlacas(sal, []string{"Ethernet", "Wi-Fi"})
	if s, ok := m["Wi-Fi"]; !ok || s != "Oficina 5G" {
		t.Fatalf("netsh: %v", m)
	}
	if _, ok := m["Ethernet"]; ok {
		t.Fatal("el cable no es wifi")
	}
}

// el ping del sistema contesta sin permisos de administrador (en los runners de Mac, Windows y Linux)
func TestPingLocal(t *testing.T) {
	if _, err := exec.LookPath("ping"); err != nil {
		t.Skip("este sistema no tiene ping")
	}
	ok, ms, ttl := pingTTL("127.0.0.1")
	if !ok || ms == nil || *ms < 0 || *ms > 1000 {
		t.Fatalf("ping a 127.0.0.1 en %s: %v %v", runtime.GOOS, ok, ms)
	}
	t.Logf("ping %s: %.2f ms, TTL %d", runtime.GOOS, *ms, ttl)
	if ok, _, _ := pingTTL("192.0.2.1"); ok { // TEST-NET-1: nadie contesta
		t.Fatal("192.0.2.1 no debería contestar")
	}
}

// las redes: la de salida primero, con su máscara de verdad
func TestMisRedes(t *testing.T) {
	R := misRedes()
	for i, r := range R {
		if r.Prefijo < 1 || r.Prefijo > 32 || r.Mascara == "" {
			t.Errorf("red sin máscara: %+v", r)
		}
		if r.Activa && i != 0 {
			t.Errorf("la red activa no va primero: %+v", R)
		}
		if r.Prefijo < 22 && r.Entera == "" {
			t.Errorf("red grande sin la entera: %+v", r)
		}
	}
	t.Logf("redes: %+v", R)
}
