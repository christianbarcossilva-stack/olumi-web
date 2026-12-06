package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
)

func cmdOculto(n string, a ...string) *exec.Cmd {
	c := exec.Command(n, a...)
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	return c
}
func argsPing(ip string) []string { return []string{"-n", "1", "-w", "700", ip} }
func decodificar(b []byte) string { return string(b) }
func abrirURL(u string)           { cmdOculto("rundll32", "url.dll,FileProtocolHandler", u).Start() }
func abrirRDP(ip string)          { cmdOculto("mstsc", "/v:"+ip).Start() }

// la pantalla del programa en su propia ventana (Edge en modo app: sin pestañas ni barra de direcciones).
// Edge viene en todo Windows 10 y 11; si no está, se abre en el navegador de siempre.
func abrirVentana(u string) {
	for _, base := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LOCALAPPDATA")} {
		if base == "" {
			continue
		}
		e := filepath.Join(base, "Microsoft", "Edge", "Application", "msedge.exe")
		if _, err := os.Stat(e); err == nil {
			if exec.Command(e, "--app="+u, "--window-size=1280,820", "--no-first-run").Start() == nil {
				return
			}
		}
	}
	abrirURL(u)
}

// el programa es «de ventana» (no abre la consola negra): para el modo Terminal se pega a la consola
// desde la que lo llamaron, así se ve lo que escribe.
func consolaPadre() {
	k := syscall.NewLazyDLL("kernel32.dll")
	if r, _, _ := k.NewProc("AttachConsole").Call(uintptr(0xFFFFFFFF)); r == 0 {
		return
	}
	if f, err := os.OpenFile("CONOUT$", os.O_RDWR, 0); err == nil {
		os.Stdout, os.Stderr = f, f
	}
	fmt.Println()
}
