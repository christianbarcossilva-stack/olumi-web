package main

import "testing"

// una puerta por herramienta: el nombre con el que se bajó el programa decide qué se abre
func TestPuerta(t *testing.T) {
	todas := func(string) bool { return true }
	casos := map[string]string{
		`C:\Users\ana\Downloads\OndiScanner.exe`:                            "/",
		`C:\Users\ana\Downloads\OndiCamaras.exe`:                            "/ondi/herr/camaras/",
		`C:\Users\ana\Downloads\OndiCamaras (1).exe`:                        "/ondi/herr/camaras/",
		`C:\Users\ana\Downloads\OndiWifi.exe`:                               "/ondi/herr/wifi/",
		"/Applications/Ondi Cámaras.app/Contents/MacOS/ondi-scanner":       "/ondi/herr/camaras/",
		"/Applications/Ondi Ca\u0301maras.app/Contents/MacOS/ondi-scanner": "/ondi/herr/camaras/", // la Mac guarda la «á» descompuesta
		"/Applications/Ondi Wi-Fi.app/Contents/MacOS/ondi-scanner":         "/ondi/herr/wifi/",
		"/Applications/Ondi Scanner.app/Contents/MacOS/ondi-scanner":       "/",
		"/home/ana/camaras/ondi-scanner":                                    "/", // la carpeta no cuenta, solo el nombre
	}
	for ruta, quiero := range casos {
		if got := puertaDe(ruta, todas); got != quiero {
			t.Errorf("%q → %q, quería %q", ruta, got, quiero)
		}
	}
	if got := puertaDe(`C:\OndiCamaras.exe`, func(string) bool { return false }); got != "/" {
		t.Errorf("sin la herramienta adentro tiene que abrir el escáner, abrió %q", got)
	}
}
