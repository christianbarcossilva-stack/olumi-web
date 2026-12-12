package main

import "time"

// Mac: con la app (Ondi Scanner.app) el wifi lo lee CoreWLAN, con su permiso de Localización (ventana.go y
// mac/main.swift). Si el motor corre solo, system_profiler (más lento: tarda varios segundos por lectura).
const pausaWifi = time.Second

func leerWifi() *Lectura {
	if l := wifiNativo(); l != nil {
		return l
	}
	out, _ := salida(cmdOculto("system_profiler", "SPAirPortDataType", "-json"), 25*time.Second)
	return leerPerfil([]byte(out))
}
