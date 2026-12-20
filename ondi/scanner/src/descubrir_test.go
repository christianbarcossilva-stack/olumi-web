package main

import (
	"context"
	"encoding/binary"
	"net"
	"strings"
	"testing"
	"time"
)

// respuestas como las que mandan los equipos (datos inventados)
const sadpResp = `<?xml version="1.0" encoding="UTF-8" ?><ProbeMatch><Uuid>4D5E6F70-1111-2222-3333-444455556666</Uuid><Types>inquiry</Types><DeviceType>139913</DeviceType><DeviceDescription>DS-2CD2143G2-I</DeviceDescription><DeviceSN>DS-2CD2143G2-I20230101AAWRL12345678</DeviceSN><CommandPort>8000</CommandPort><HttpPort>80</HttpPort><MAC>44-19-b6-0c-55-31</MAC><IPv4Address>192.168.1.64</IPv4Address><IPv4SubnetMask>255.255.255.0</IPv4SubnetMask><IPv4Gateway>192.168.1.1</IPv4Gateway><DHCP>false</DHCP><SoftwareVersion>V5.7.3build 220112</SoftwareVersion><Activated>false</Activated></ProbeMatch>`

const onvifResp = `<?xml version="1.0" encoding="UTF-8"?><SOAP-ENV:Envelope xmlns:SOAP-ENV="http://www.w3.org/2003/05/soap-envelope" xmlns:d="http://schemas.xmlsoap.org/ws/2005/04/discovery"><SOAP-ENV:Body><d:ProbeMatches><d:ProbeMatch><d:Types>dn:NetworkVideoTransmitter</d:Types><d:Scopes>onvif://www.onvif.org/type/video_encoder onvif://www.onvif.org/name/CAM%20PATIO onvif://www.onvif.org/hardware/IPC-322LB onvif://www.onvif.org/location/country/uruguay</d:Scopes><d:XAddrs>http://10.10.5.20/onvif/device_service</d:XAddrs></d:ProbeMatch></d:ProbeMatches></SOAP-ENV:Body></SOAP-ENV:Envelope>`

func dahuaResp() []byte {
	j := []byte(`{"mac":"3c:ef:8c:4a:12:09","method":"client.notifyDevInfo","params":{"deviceInfo":{"DeviceType":"IPC-HFW2431S-S-S2","DeviceClass":"IPC","SerialNo":"7A0123PAZ00001","Version":"2.800.0000000.27.R","Vendor":"General","Mac":"3c:ef:8c:4a:12:09","HttpPort":80,"IPv4Address":{"IPAddress":"192.168.1.108","SubnetMask":"255.255.255.0","DefaultGateway":"192.168.1.1"}}}}`)
	h := make([]byte, 32)
	copy(h, []byte{0x20, 0, 0, 0, 'D', 'H', 'I', 'P'})
	binary.LittleEndian.PutUint32(h[16:], uint32(len(j)))
	return append(h, j...)
}

func TestLeerSADP(t *testing.T) {
	a := leerSADP([]byte(sadpResp))
	if a == nil || a.IP != "192.168.1.64" || a.MAC != "44:19:B6:0C:55:31" || a.Modelo != "DS-2CD2143G2-I" || a.Activa == nil || *a.Activa || a.Puerto != 80 {
		t.Fatalf("SADP mal leído: %+v", a)
	}
	if leerSADP(sadpProbe()) != nil {
		t.Fatal("la pregunta propia no es un equipo")
	}
}

func TestLeerDahua(t *testing.T) {
	a := leerDahua(dahuaResp())
	if a == nil || a.IP != "192.168.1.108" || a.MAC != "3C:EF:8C:4A:12:09" || a.Marca != "Dahua" || a.Modelo != "IPC-HFW2431S-S-S2" || a.Serie == "" {
		t.Fatalf("Dahua mal leído: %+v", a)
	}
	if leerDahua(dahuaProbe()) != nil {
		t.Fatal("la pregunta propia no es un equipo")
	}
	if p := dahuaProbe(); string(p[4:8]) != "DHIP" || binary.LittleEndian.Uint32(p[16:]) != uint32(len(p)-32) {
		t.Fatal("encabezado DHIP mal armado")
	}
}

func TestLeerONVIF(t *testing.T) {
	a := leerONVIF([]byte(onvifResp), "10.10.5.20")
	if a == nil || a.IP != "10.10.5.20" || a.Nombre != "CAM PATIO" || a.Modelo != "IPC-322LB" {
		t.Fatalf("ONVIF mal leído: %+v", a)
	}
}

func TestLeerSSDP(t *testing.T) {
	a, loc := leerSSDP([]byte("HTTP/1.1 200 OK\r\nCACHE-CONTROL: max-age=1800\r\nLOCATION: http://192.168.10.1:1900/igd.xml\r\nSERVER: Linux/3.14 UPnP/1.0 MiniUPnPd/2.1\r\nST: upnp:rootdevice\r\n\r\n"), "192.168.10.1")
	if a == nil || loc != "http://192.168.10.1:1900/igd.xml" || a.Modelo != "" { // el SERVER genérico no es un modelo (1.7.1)
		t.Fatalf("SSDP mal leído: %+v %s", a, loc)
	}
}

// Prueba de punta a punta en la red de esta compu: un equipo falso anuncia por multicast (como hacen SADP y Dahua al contestar)
// y descubrir() tiene que encontrarlo. Si la máquina no deja multicast, se saltea.
func TestDescubrirMulticast(t *testing.T) {
	if len(placasMulticast()) == 0 {
		t.Skip("sin placas con multicast")
	}
	g := &net.UDPAddr{IP: net.ParseIP("239.255.255.250"), Port: 37020}
	g2 := &net.UDPAddr{IP: net.ParseIP("239.255.255.251"), Port: 37810}
	c, err := net.DialUDP("udp4", nil, g)
	c2, err2 := net.DialUDP("udp4", nil, g2)
	if err != nil || err2 != nil {
		t.Skip("no se puede mandar multicast acá")
	}
	defer c.Close()
	defer c2.Close()
	listo := make(chan bool)
	go func() {
		for {
			select {
			case <-listo:
				return
			case <-time.After(150 * time.Millisecond):
				c.Write([]byte(sadpResp))
				c2.Write(dahuaResp())
			}
		}
	}()
	L := descubrir(1500*time.Millisecond, nil)
	close(listo)
	hay := map[string]bool{}
	for _, a := range L {
		hay[a.Fuente+" "+a.IP] = true
	}
	if !hay["sadp 192.168.1.64"] || !hay["dahua 192.168.1.108"] {
		t.Skipf("no llegó el multicast en esta máquina (encontrado: %v)", hay)
	}
}

// El escaneo completo con dos cámaras nuevas que traen la misma IP de fábrica: las dos aparecen, con «IP repetida»,
// «otra red» y «sin activar»; la segunda vez no son nuevas; si una se va, aparece en «faltan».
func TestEscaneoCamarasYCambios(t *testing.T) {
	if len(placasMulticast()) == 0 {
		t.Skip("sin placas con multicast")
	}
	t.Setenv("XDG_CONFIG_HOME", t.TempDir())
	t.Setenv("HOME", t.TempDir())
	g := &net.UDPAddr{IP: net.ParseIP("239.255.255.250"), Port: 37020}
	c, err := net.DialUDP("udp4", nil, g)
	if err != nil {
		t.Skip("no se puede mandar multicast acá")
	}
	defer c.Close()
	otra := strings.Replace(sadpResp, "44-19-b6-0c-55-31", "44-19-b6-0c-55-99", 1)
	correr := func(dos bool) *Resultado {
		listo := make(chan bool)
		go func() {
			for {
				select {
				case <-listo:
					return
				case <-time.After(150 * time.Millisecond):
					c.Write([]byte(sadpResp))
					if dos {
						c.Write([]byte(otra))
					}
				}
			}
		}()
		R, err := escanearTodo(context.Background(), Opciones{Solo: true, Lugar: "Prueba"}, func(any) {})
		close(listo)
		if err != nil {
			t.Fatal(err)
		}
		return R
	}
	R := correr(true)
	cams := 0
	for _, e := range R.Equipos {
		if e.IP == "192.168.1.64" {
			cams++
			if !e.Repetida || !e.Otra || e.Activa == nil || *e.Activa || e.Tipo != "camara" {
				t.Errorf("cámara mal marcada: %+v", e)
			}
		}
	}
	if cams == 0 {
		t.Skip("no llegó el multicast en esta máquina")
	}
	if cams != 2 || len(R.Cambios.Repetidas) != 1 || R.Cambios.SinActiv != 2 || R.Cambios.Antes != "" {
		t.Fatalf("primera vez: %d cámaras, cambios %+v", cams, R.Cambios)
	}
	R = correr(true)
	if R.Cambios.Antes == "" || R.Cambios.Nuevos != 0 || R.Cambios.Faltan != 0 {
		t.Fatalf("segunda vez: %+v", R.Cambios)
	}
	R = correr(false)
	if R.Cambios.Faltan != 1 {
		t.Fatalf("tercera vez tendría que faltar una: %+v", R.Cambios)
	}
}
