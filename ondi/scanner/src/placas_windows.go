package main

import (
	"syscall"
	"time"
	"unsafe"
)

// el idioma de Windows (el de los menús, no el formato regional)
func idiomaSO() string {
	k := syscall.NewLazyDLL("kernel32.dll")
	id, _, _ := k.NewProc("GetUserDefaultUILanguage").Call()
	b := make([]uint16, 85)
	if n, _, _ := k.NewProc("LCIDToLocaleName").Call(id, uintptr(unsafe.Pointer(&b[0])), 85, 0); n > 0 {
		return syscall.UTF16ToString(b)
	}
	return ""
}

// las placas de wifi y el nombre de la red a la que está conectada cada una: «netsh wlan show interfaces» (sus títulos
// vienen en el idioma de Windows, así que la placa se reconoce por el valor, que es su nombre; «SSID» es igual en todos)
func wifiPlacas(nombres []string) map[string]string {
	out, _ := salida(cmdOculto("netsh", "wlan", "show", "interfaces"), 6*time.Second)
	return leerNetshPlacas(out, nombres)
}
