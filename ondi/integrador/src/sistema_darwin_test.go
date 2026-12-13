//go:build darwin

package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// la definición del servicio tiene que ser un plist válido para macOS (plutil la revisa), aun con caracteres raros en las rutas
func TestPlistServicio(t *testing.T) {
	p := plistServicio("/usr/local/bin/ondi-integrador", "/Library/Application Support/Ondi & <Integrador>", "/Library/Logs/ondi-integrador.log")
	f := filepath.Join(t.TempDir(), "s.plist")
	if err := os.WriteFile(f, []byte(p), 0o644); err != nil {
		t.Fatal(err)
	}
	if out, err := exec.Command("plutil", "-lint", f).CombinedOutput(); err != nil {
		t.Fatalf("plist inválido: %s", out)
	}
	out, _ := exec.Command("plutil", "-extract", "EnvironmentVariables.ONDI_DATOS", "raw", f).Output()
	if strings.TrimSpace(string(out)) != "/Library/Application Support/Ondi & <Integrador>" {
		t.Fatalf("la carpeta de datos quedó mal: %q", out)
	}
}

func TestSoNombreMac(t *testing.T) {
	if n := soNombre(); !strings.HasPrefix(n, "macOS") {
		t.Fatalf("soNombre() = %q", n)
	}
}
