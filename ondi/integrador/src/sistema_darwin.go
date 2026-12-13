//go:build darwin

package main

// Mac: queda como servicio del sistema (LaunchDaemon). Arranca con la Mac aunque nadie inicie sesión, se reinicia
// solo si se cae y corre como «nobody» (en Mac el ping no necesita permisos de administrador). Registro en /Library/Logs.

import (
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

const (
	etiqueta = "uy.unitytech.ondi-integrador"
	unidad   = "/Library/LaunchDaemons/" + etiqueta + ".plist"
	destino  = "/usr/local/bin/ondi-integrador"
	datosMac = "/Library/Application Support/Ondi Integrador"
	registro = "/Library/Logs/ondi-integrador.log"
)

func cmdOculto(n string, a ...string) *exec.Cmd { return exec.Command(n, a...) }
func argsPing(ip string) []string               { return []string{"-c", "1", "-W", "1500", ip} }
func esAdmin() bool                             { return os.Geteuid() == 0 }

func soNombre() string {
	if b, err := exec.Command("sw_vers", "-productVersion").Output(); err == nil {
		return "macOS " + strings.TrimSpace(string(b))
	}
	return "macOS"
}

func dirDatos() string {
	d := os.Getenv("ONDI_DATOS")
	if d == "" {
		if esAdmin() {
			d = datosMac
		} else {
			c, _ := os.UserConfigDir()
			d = filepath.Join(c, "Ondi Integrador")
		}
	}
	os.MkdirAll(d, 0o750)
	return d
}

// lo que guarda «sudo ondi-integrador enlazar» tiene que poder leerlo el servicio, que corre como nobody
func aDueno(p string) {
	if esAdmin() && filepath.Dir(p) == datosMac {
		exec.Command("chown", "nobody:", p).Run()
	}
}

func instalado() bool { _, err := os.Stat(unidad); return err == nil }

// plistServicio arma la definición del servicio (aparte, para poder probarla sin ser administrador)
func plistServicio(bin, datos, log string) string {
	x := func(s string) string {
		return strings.NewReplacer("&", "&amp;", "<", "&lt;", ">", "&gt;").Replace(s)
	}
	return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>Label</key><string>` + etiqueta + `</string>
	<key>ProgramArguments</key><array><string>` + x(bin) + `</string><string>correr</string></array>
	<key>EnvironmentVariables</key><dict><key>ONDI_DATOS</key><string>` + x(datos) + `</string></dict>
	<key>UserName</key><string>nobody</string>
	<key>RunAtLoad</key><true/>
	<key>KeepAlive</key><true/>
	<key>ThrottleInterval</key><integer>10</integer>
	<key>ProcessType</key><string>Background</string>
	<key>StandardOutPath</key><string>` + x(log) + `</string>
	<key>StandardErrorPath</key><string>` + x(log) + `</string>
</dict>
</plist>
`
}

func instalar() error {
	if !esAdmin() {
		return errors.New("hay que correrlo con sudo")
	}
	yo, _ := os.Executable()
	if yo != destino {
		b, err := os.ReadFile(yo)
		if err != nil {
			return err
		}
		os.MkdirAll(filepath.Dir(destino), 0o755)
		if err := os.WriteFile(destino+".nuevo", b, 0o755); err != nil {
			return err
		}
		if err := os.Rename(destino+".nuevo", destino); err != nil {
			return err
		}
	}
	// lo bajado de internet queda marcado: sin esto, macOS no deja arrancar el servicio
	exec.Command("xattr", "-d", "com.apple.quarantine", destino).Run()
	os.MkdirAll(datosMac, 0o750)
	exec.Command("chown", "-R", "nobody:", datosMac).Run()
	f, _ := os.OpenFile(registro, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
	if f != nil {
		f.Close()
	}
	exec.Command("chown", "nobody:", registro).Run()
	if err := os.WriteFile(unidad, []byte(plistServicio(destino, datosMac, registro)), 0o644); err != nil {
		return err
	}
	exec.Command("chown", "root:wheel", unidad).Run()
	exec.Command("launchctl", "bootout", "system/"+etiqueta).Run() // si ya estaba, se vuelve a cargar con lo nuevo
	if out, err := exec.Command("launchctl", "bootstrap", "system", unidad).CombinedOutput(); err != nil {
		return errors.New(strings.TrimSpace(string(out)))
	}
	exec.Command("launchctl", "enable", "system/"+etiqueta).Run()
	return nil
}

func desinstalar() error {
	if !esAdmin() {
		return errors.New("hay que correrlo con sudo")
	}
	exec.Command("launchctl", "bootout", "system/"+etiqueta).Run()
	os.Remove(unidad)
	os.Remove(destino)
	return nil
}
