package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// la descripción UPnP de un router de proveedor (ZTE F6201B), como la que leyó la 1.7.0 en una red real: nombre genérico,
// el modelo con entidades numéricas y, en el número de modelo, doble-escapadas. Serie y UDN inventados.
const igdZTE = `<?xml version="1.0"?>
<root xmlns="urn:schemas-upnp-org:device-1-0">
<specVersion><major>1</major><minor>0</minor></specVersion>
<device>
<deviceType>urn:schemas-upnp-org:device:InternetGatewayDevice:1</deviceType>
<friendlyName>UPNP IGD</friendlyName>
<manufacturer>&#90;&#84;&#69;</manufacturer>
<manufacturerURL>http://www.zte.com.cn/</manufacturerURL>
<modelDescription>UPnP IGD</modelDescription>
<modelName>&#70;&#54;&#50;&#48;&#49;&#66;</modelName>
<modelNumber>&amp;#70;&amp;#54;&amp;#50;&amp;#48;&amp;#49;&amp;#66;</modelNumber>
<serialNumber>ZTEPRUEBA0001</serialNumber>
<UDN>uuid:00000000-1111-2222-3333-444444444444</UDN>
<deviceList><device>
<deviceType>urn:schemas-upnp-org:device:WANDevice:1</deviceType>
<friendlyName>WANDevice</friendlyName>
<modelName>WANDevice</modelName>
</device></deviceList>
</device>
</root>`

func TestLimpio(t *testing.T) {
	for in, want := range map[string]string{
		"&#70;&#54;&#50;&#48;&#49;&#66;":                         "F6201B",
		"&amp;#70;&amp;#54;&amp;#50;&amp;#48;&amp;#49;&amp;#66;": "F6201B",
		"&#x46;6201B":                "F6201B",
		"AT&amp;T  Router\n":         "AT&T Router",
		"Cam&amp;amp;Patio":          "Cam&Patio",
		"&lt;b&gt;Oficina&lt;/b&gt;": "<b>Oficina</b>",
		"Sala\x00\x07 de\tmáquinas":  "Sala de máquinas",
		"Café &eacute; ñandú":        "Café é ñandú",
		"Juan & Cía":                 "Juan & Cía",
		"":                           "",
	} {
		if got := limpio(in); got != want {
			t.Errorf("limpio(%q) = %q, quería %q", in, got, want)
		}
	}
}

func TestGenerico(t *testing.T) {
	for _, n := range []string{"", "UPNP IGD", "UPnP IGD", "IGD", "InternetGatewayDevice", "InternetGatewayDevice:1", "WANDevice", "WANConnectionDevice", "Linux/3.14 UPnP/1.0 MiniUPnPd/2.1", "Linux Internet Gateway Device", "_gateway", "urn:schemas-upnp-org:device:InternetGatewayDevice:1", "Router", "IPC", "localhost"} {
		if !generico(n) {
			t.Errorf("%q tendría que ser genérico", n)
		}
	}
	for _, n := range []string{"Router ZTE F6201B", "RT-BORDE", "F6201B", "CAM PATIO", "Impresora oficina", "DS-2CD2143G2-I", "DESKTOP-4F2K", "Gateway Planta 2"} {
		if generico(n) {
			t.Errorf("%q no es genérico", n)
		}
	}
}

// el caso de la red real: la tarjeta del router decía «UPNP IGD» y el modelo «&#70;&#54;…»
func TestRouterZTE(t *testing.T) {
	sv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte(igdZTE)) }))
	defer sv.Close()
	a := &Anuncio{IP: "192.168.1.1", Fuente: "ssdp"}
	describirUPnP(a, sv.URL+"/igd.xml")
	if a.Modelo != "F6201B" || a.Marca != "ZTE" || a.Tipo != "router" || strings.Contains(a.Modelo+a.Marca+a.Nombre, "&") {
		t.Fatalf("descripción mal leída: %+v", a)
	}
	// como en escanearTodo: sin nombre por DNS ni NetBIOS, la marca de la descripción y el tipo
	e := &Equipo{IP: a.IP, Fab: a.Marca, Modelo: a.Modelo, Tipo: a.Tipo}
	ponerNombre(e, a.Nombre)
	nombrar(e)
	if want := T("Router") + " ZTE F6201B"; e.Nombre != want {
		t.Fatalf("nombre %q, quería %q", e.Nombre, want)
	}
	// con la MAC conocida el fabricante viene de la IEEE, largo: el nombre usa la marca corta
	e = &Equipo{IP: a.IP, Fab: "zte corporation", Modelo: a.Modelo, Tipo: "router"}
	ponerNombre(e, "UPNP IGD")
	nombrar(e)
	if want := T("Router") + " ZTE F6201B"; e.Nombre != want {
		t.Fatalf("con la IEEE: %q, quería %q", e.Nombre, want)
	}
	// el escaneo guardado por la 1.7.0, tal como quedó, se arregla al abrir el programa
	v := Equipo{IP: "192.168.1.1", Nombre: "UPNP IGD", Fab: "ZTE", Modelo: "&#70;&#54;&#50;&#48;&#49;&#66;", Tipo: "router"}
	arreglarViejo(&v)
	if want := T("Router") + " ZTE F6201B"; v.Nombre != want || v.Modelo != "F6201B" {
		t.Fatalf("escaneo viejo: %+v", v)
	}
}

func TestPrioridadNombre(t *testing.T) {
	R := T("Router")
	casos := []struct {
		que     string
		e       Equipo
		fuentes []string
		want    string
	}{
		{"sin marca ni modelo: Router", Equipo{Tipo: "router"}, []string{"UPnP IGD"}, R},
		{"la marca no se repite si ya está en el modelo", Equipo{Tipo: "router", Fab: "Huawei Technologies Co.,Ltd", Modelo: "Huawei HG8145V5"}, []string{"InternetGatewayDevice"}, R + " Huawei HG8145V5"},
		{"MAC privada: sin marca", Equipo{Tipo: "router", Fab: "MAC privada (celular o compu)", Modelo: "F6201B"}, nil, R + " F6201B"},
		{"«_gateway» (systemd) pierde con el de NetBIOS", Equipo{Tipo: "router"}, []string{"_gateway", "RT-OFICINA"}, "RT-OFICINA"},
		{"un genérico no le gana a uno útil", Equipo{Tipo: "router"}, []string{"rt-borde.lan", "UPNP IGD"}, "rt-borde.lan"},
		{"el primero útil gana", Equipo{Tipo: "camara"}, []string{"CAM-PATIO", "IPC-HFW2431S"}, "CAM-PATIO"},
		{"cámara con nombre genérico y modelo: se ve el modelo", Equipo{Tipo: "camara", Modelo: "DS-2CD2143G2-I"}, []string{"IPC"}, ""},
		{"genérico sin nada más: queda", Equipo{Tipo: "otro"}, []string{"Device"}, "Device"},
		{"aztech no es ZTE", Equipo{Tipo: "router", Fab: "Aztech Electronics", Modelo: "DSL5001EN"}, nil, R + " Aztech DSL5001EN"},
	}
	for _, c := range casos {
		e := c.e
		for _, f := range c.fuentes {
			ponerNombre(&e, f)
		}
		nombrar(&e)
		if e.Nombre != c.want {
			t.Errorf("%s: %q, quería %q", c.que, e.Nombre, c.want)
		}
	}
	// el SNMP (sysName) llega después y le gana al nombre armado
	e := &Equipo{Tipo: "router", Fab: "ZTE", Modelo: "F6201B"}
	nombrar(e)
	ponerNombre(e, "RT-BORDE")
	if e.Nombre != "RT-BORDE" {
		t.Fatalf("SNMP después del armado: %q", e.Nombre)
	}
}
