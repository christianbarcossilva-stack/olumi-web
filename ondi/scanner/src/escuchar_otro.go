//go:build !linux && !darwin

package main

import "time"

// Windows: sin Npcap (no viene instalado y Ondi Scanner no instala nada) no hay cómo leer paquetes crudos
func capturar(placa string, hasta time.Time, cortar <-chan struct{}, f func([]byte) bool) error {
	return errNoSePuede{"En Windows no se puede escuchar al switch sin instalar un programa de captura (Npcap), y Ondi Scanner no instala nada. Alcanza con leer los switches por SNMP: dice lo mismo y más."}
}
