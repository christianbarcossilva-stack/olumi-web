// Ondi Integrador (Unity Tech): corre en una máquina virtual del cliente, revisa los equipos que la instaladora
// cargó en Ondi (ping o puerto) y reporta su estado. Solo sale por HTTPS (443) hacia Ondi: no recibe órdenes,
// no guarda contraseñas y no abre puertos, salvo que se cargue una central de incendio que avisa por DC-09
// (ahí escucha en un puerto, solo para la red del cliente). La configuración vive en Ondi; acá queda solo el token de enlace.
//
//	ondi-integrador                 primera vez: pide el código, se enlaza, se instala y arranca
//	ondi-integrador enlazar CODIGO  se enlaza con el código que da Ondi (Cliente → Integraciones)
//	ondi-integrador instalar        queda corriendo siempre (Windows: tarea del sistema · Mac: launchd · Linux: systemd)
//	ondi-integrador desinstalar     lo saca del arranque (el enlace queda, se da de baja desde Ondi)
//	ondi-integrador estado          enlace, último reporte y reportes guardados sin internet
//	ondi-integrador correr          lo que corre el servicio
//	ondi-integrador snmp IP COMUNIDAD  prueba la lectura de un switch (puertos, vecinos, MAC) y la muestra
//	ondi-integrador ups IP COMUNIDAD  prueba la lectura de una UPS y la muestra
//	ondi-integrador incendio IP[:PUERTO] [UNIDAD] [notifier | FUNCION DIRECCION CANTIDAD]  lee una central o un módulo de contactos y lo muestra
package main

import (
	"bufio"
	"fmt"
	"net"
	"os"
	"strconv"
	"strings"
)

const VERSION = "1.5.0"

func main() {
	arg := func(i int) string {
		if len(os.Args) > i {
			return os.Args[i]
		}
		return ""
	}
	var err error
	switch strings.TrimLeft(arg(1), "-") {
	case "correr":
		correr()
	case "enlazar":
		err = enlazar(arg(2))
	case "instalar":
		err = instalar()
	case "desinstalar":
		err = desinstalar()
	case "estado":
		estado()
	case "snmp":
		err = probarSNMP(arg(2), arg(3))
	case "ups":
		err = probarUPS(arg(2), arg(3))
	case "incendio":
		err = probarIncendio(os.Args[2:])
	case "version":
		fmt.Println("Ondi Integrador", VERSION)
	case "":
		err = guiado()
	default:
		fmt.Println("Comandos: enlazar CODIGO · instalar · desinstalar · estado · snmp IP COMUNIDAD · ups IP COMUNIDAD · incendio IP · version")
		os.Exit(2)
	}
	if err != nil {
		fmt.Println("No se pudo:", err)
		if arg(1) == "" {
			esperarEnter()
		}
		os.Exit(1)
	}
}

// doble clic: pide el código, se enlaza, se instala y arranca
func guiado() error {
	fmt.Printf("Ondi Integrador %s · Unity Tech\n\n", VERSION)
	if c := leerConf(); c.Token != "" {
		fmt.Printf("Ya está enlazado con %s.\n\n", c.Cliente)
		estado()
		esperarEnter()
		return nil
	}
	if !esAdmin() {
		return fmt.Errorf("hay que abrirlo como administrador (Windows: clic derecho → Ejecutar como administrador · Mac: «Instalar Integrador» · Linux: sudo)")
	}
	fmt.Print("Código de Ondi (Cliente → Integraciones → Conectar el integrador): ")
	cod, _ := bufio.NewReader(os.Stdin).ReadString('\n')
	if err := enlazar(cod); err != nil {
		return err
	}
	if err := instalar(); err != nil {
		return err
	}
	fmt.Println("\nListo: queda revisando los equipos y reporta a Ondi cada minuto. Se puede cerrar esta ventana.")
	esperarEnter()
	return nil
}

func esperarEnter() {
	fmt.Print("\nTocá Enter para cerrar.")
	bufio.NewReader(os.Stdin).ReadString('\n')
}

// para el técnico: muestra lo que Ondi va a ver de ese switch, sin mandar nada
func probarSNMP(ip, com string) error {
	if ip == "" || com == "" {
		return fmt.Errorf("uso: ondi-integrador snmp IP COMUNIDAD")
	}
	r := leerSwitch(Equipo{ID: "prueba", IP: ip}, com)
	if !r.OK {
		return fmt.Errorf("%s", r.Error)
	}
	fmt.Printf("%s · %s\n%s\n\n", r.Sys["nombre"], ip, r.Sys["descr"])
	n := 0
	for _, p := range r.Puertos {
		if !p.Fisico {
			continue
		}
		n++
		est := "abajo"
		if p.Op == 1 {
			est = fmt.Sprintf("arriba %d Mb/s", p.Vel)
		} else if p.Adm == 2 {
			est = "apagado"
		}
		x := ""
		for _, v := range p.Vec {
			x += " · vecino " + v.Nombre + " (" + v.Puerto + ")"
		}
		if p.NMacs > 0 {
			x += fmt.Sprintf(" · %d MAC", p.NMacs)
		}
		fmt.Printf("%-12s %-22s %s%s\n", p.Nombre, est, p.Alias, x)
	}
	fmt.Printf("\n%d puertos físicos · %d MAC con IP (ARP) · %d pedidos en %d ms\n", n, len(r.ARP), r.Pedidos, r.MS)
	return nil
}

// para el técnico: lo que lee de la central o del módulo de contactos. Solo lectura
func probarIncendio(a []string) error {
	if len(a) == 0 {
		return fmt.Errorf("uso: ondi-integrador incendio IP[:PUERTO] [UNIDAD] [notifier | FUNCION DIRECCION CANTIDAD]")
	}
	num := func(i, d int) int {
		if i < len(a) {
			if n, err := strconv.Atoi(a[i]); err == nil {
				return n
			}
		}
		return d
	}
	ip, puerto := a[0], 502
	if h, p, err := net.SplitHostPort(a[0]); err == nil {
		ip = h
		puerto, _ = strconv.Atoi(p)
	}
	m, err := abrirModbus(ip, puerto, num(1, 1))
	if err != nil {
		return err
	}
	defer m.c.Close()
	if len(a) > 2 && a[2] == "notifier" {
		L, err := leerNotifier(m, num(3, 1))
		for _, c := range L {
			fmt.Printf("%-12s %-8s %s\n", c.Clase, c.Punto, c.Texto)
		}
		if err == nil {
			fmt.Printf("\n%d cosas activas\n", len(L))
		}
		return err
	}
	fc, dir, n := num(2, 2), num(3, 0), num(4, 8)
	v, err := m.leer(fc, dir, n)
	if err != nil {
		return err
	}
	for i, x := range v {
		fmt.Printf("Entrada %d: %d\n", dir+i, x)
	}
	return nil
}
