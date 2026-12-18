//go:build !windows

package main

import (
	"os/exec"
	"runtime"
)

func cmdOculto(n string, a ...string) *exec.Cmd { return exec.Command(n, a...) }
func argsPing(ip string) []string {
	if runtime.GOOS == "darwin" {
		return []string{"-c", "1", "-W", "700", ip}
	}
	return []string{"-c", "1", "-W", "1", ip}
}
func decodificar(b []byte) string { return string(b) }
func abrirURL(u string) {
	if runtime.GOOS == "darwin" {
		exec.Command("open", u).Start()
	} else {
		exec.Command("xdg-open", u).Start()
	}
}
func abrirRDP(ip string) {
	if runtime.GOOS == "darwin" {
		exec.Command("open", "rdp://full%20address=s:"+ip).Start()
	}
}

// En la Mac la ventana propia la da la app (mac/main.swift, ver ventana.go). En Linux, si hay Chrome, Chromium, Edge o
// Brave, la pantalla va en una ventana suya sin pestañas ni barra de direcciones (modo app); si no, en el navegador.
func ventanaPropia(u string) bool { return false }
func otraVentana(u string) bool   { return false }
func abrirVentana(u string) {
	if runtime.GOOS == "linux" {
		for _, n := range []string{"google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "microsoft-edge-stable", "brave-browser"} {
			if p, err := exec.LookPath(n); err == nil && exec.Command(p, "--app="+u, "--window-size=1280,820", "--class=OndiScanner").Start() == nil {
				return
			}
		}
	}
	abrirURL(u)
}

func consolaPadre() {}
