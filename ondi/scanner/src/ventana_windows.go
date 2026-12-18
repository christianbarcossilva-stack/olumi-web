//go:build windows

package main

// La ventana propia de Windows: una ventana del sistema con WebView2 adentro (el motor de Edge que viene con Windows 10
// y 11), con el nombre y el ícono del programa en la barra de tareas y sin abrir el navegador.
// Sin cgo ni DLL de más: se busca el WebView2 instalado en el registro y se le habla por COM, como hace WebView2Loader.dll
// (la forma de encontrarlo sigue a OpenWebView2Loader y go-webview2 de Wails, licencias MIT e ISC; acá no se copia código).
// Si no hay WebView2, sistema_windows.go abre la pantalla en Edge en modo app o en el navegador, como antes.

import (
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"unsafe"
)

func init() { runtime.LockOSThread() } // las ventanas y WebView2 viven en el hilo principal

var (
	u32, k32, o32, dwm                                 = syscall.NewLazyDLL("user32.dll"), syscall.NewLazyDLL("kernel32.dll"), syscall.NewLazyDLL("ole32.dll"), syscall.NewLazyDLL("dwmapi.dll")
	pGetMessage, pTranslate, pDispatch, pDefWindowProc = u32.NewProc("GetMessageW"), u32.NewProc("TranslateMessage"), u32.NewProc("DispatchMessageW"), u32.NewProc("DefWindowProcW")
)

// uintptrescapes: los punteros que se pasan como número quedan vivos y en su lugar durante la llamada
//
//go:uintptrescapes
func w32(d *syscall.LazyDLL, f string, a ...uintptr) uintptr {
	r, _, _ := d.NewProc(f).Call(a...)
	return r
}

var textos [][]uint16 // los textos que se le pasan a Windows quedan guardados (son pocos y cortos)

func u16(s string) uintptr {
	p, _ := syscall.UTF16FromString(s)
	textos = append(textos, p)
	return uintptr(unsafe.Pointer(&p[0]))
}

// com llama al método i de un objeto COM (el primer campo del objeto es su tabla de métodos) y devuelve su HRESULT
// (32 bits: lo de arriba del registro no vale)
//
//go:uintptrescapes
func com(obj uintptr, i int, a ...uintptr) uint32 {
	vt := *(*uintptr)(unsafe.Pointer(obj))
	r, _, _ := syscall.SyscallN(*(*uintptr)(unsafe.Pointer(vt + uintptr(i)*unsafe.Sizeof(vt))), append([]uintptr{obj}, a...)...)
	return uint32(r)
}

// el texto que devuelve WebView2 (se libera acá)
func texto16(p uintptr) string {
	if p == 0 {
		return ""
	}
	var u []uint16
	for i := uintptr(0); ; i += 2 {
		c := *(*uint16)(unsafe.Pointer(p + i))
		if c == 0 {
			break
		}
		u = append(u, c)
	}
	w32(o32, "CoTaskMemFree", p)
	return syscall.UTF16ToString(u)
}

// Los avisos de WebView2 (entorno listo, controlador listo, navegación…) son objetos COM con un solo método, Invoke.
type manejador struct {
	vt *[4]uintptr
	fn func(a, b uintptr) uintptr
}

var (
	vtMan = [4]uintptr{
		syscall.NewCallback(func(this, iid, ppv uintptr) uintptr { *(*uintptr)(unsafe.Pointer(ppv)) = this; return 0 }),
		syscall.NewCallback(func(this uintptr) uintptr { return 1 }),
		syscall.NewCallback(func(this uintptr) uintptr { return 1 }),
		syscall.NewCallback(func(this, a, b uintptr) uintptr {
			if m := vivos[this]; m != nil {
				return m.fn(a, b)
			}
			return 0
		}),
	}
	vivos = map[uintptr]*manejador{} // así el recolector de Go no los borra mientras WebView2 los usa
)

func nuevoManejador(fn func(a, b uintptr) uintptr) uintptr {
	m := &manejador{&vtMan, fn}
	p := uintptr(unsafe.Pointer(m))
	vivos[p] = m
	return p
}

type rect struct{ l, t, r, b int32 }

type vent struct {
	hwnd, ctrl, wv uintptr
	url            string
}

var (
	ventanas         = map[uintptr]*vent{}
	entorno, hwndPri uintptr
	fallo, oscuro    bool
	nativa           atomic.Bool
	pendientes       struct {
		sync.Mutex
		urls []string
	}
	nombreProg = "Ondi Scanner"
)

const wmNueva = 0x8001 // WM_APP + 1: abrir las ventanas pedidas desde otro hilo (el informe)

// dónde está el WebView2 instalado (el de todo el equipo o el del usuario); "" si no hay
func webview2DLL() string {
	for _, raiz := range []syscall.Handle{syscall.HKEY_LOCAL_MACHINE, syscall.HKEY_CURRENT_USER} {
		var k syscall.Handle
		if syscall.RegOpenKeyEx(raiz, syscall.StringToUTF16Ptr(`Software\Microsoft\EdgeUpdate\ClientState\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}`), 0, syscall.KEY_READ|0x0200, &k) != nil {
			continue
		}
		b := make([]uint16, 1024)
		n := uint32(len(b) * 2)
		err := syscall.RegQueryValueEx(k, syscall.StringToUTF16Ptr("EBWebView"), nil, nil, (*byte)(unsafe.Pointer(&b[0])), &n)
		syscall.RegCloseKey(k)
		if err != nil {
			continue
		}
		if d := filepath.Join(syscall.UTF16ToString(b), "EBWebView", "x64", "EmbeddedBrowserWebView.dll"); fileExiste(d) {
			return d
		}
	}
	return ""
}

func fileExiste(p string) bool { _, err := os.Stat(p); return err == nil }

// ¿Windows está en modo oscuro? (para la barra de título y el fondo antes de que cargue la pantalla)
func modoOscuro() bool {
	var k syscall.Handle
	if syscall.RegOpenKeyEx(syscall.HKEY_CURRENT_USER, syscall.StringToUTF16Ptr(`Software\Microsoft\Windows\CurrentVersion\Themes\Personalize`), 0, syscall.KEY_READ, &k) != nil {
		return false
	}
	defer syscall.RegCloseKey(k)
	var v, n uint32 = 1, 4
	syscall.RegQueryValueEx(k, syscall.StringToUTF16Ptr("AppsUseLightTheme"), nil, nil, (*byte)(unsafe.Pointer(&v)), &n)
	return v == 0
}

// Muestra la pantalla en su propia ventana y espera a que se cierre. false si no hay WebView2 (o no arrancó): ahí la
// pantalla va en Edge o en el navegador.
func ventanaPropia(u string) bool {
	ruta := webview2DLL()
	if ruta == "" {
		return false
	}
	dll, err := syscall.LoadDLL(ruta)
	if err != nil {
		return false
	}
	crear, err := dll.FindProc("CreateWebViewEnvironmentWithOptionsInternal")
	if err != nil {
		return false
	}
	w32(o32, "OleInitialize", 0)
	nombreProg = nombrePuerta(u)
	oscuro = modoOscuro()
	inst := w32(k32, "GetModuleHandleW", 0)
	fondo := uint32(0xf4f1ee) // el fondo de la pantalla (#eef1f4 / #101419) en BGR, así no hay un destello blanco
	if oscuro {
		fondo = 0x191410
	}
	clase := struct {
		tam, estilo                                       uint32
		proc                                              uintptr
		extra1, extra2                                    int32
		inst, icono, cursor, fondo, menu, nombre, iconoCh uintptr
	}{80, 3, syscall.NewCallback(procVentana), 0, 0, inst,
		w32(u32, "LoadImageW", inst, 1, 1, 0, 0, 0x8040), w32(u32, "LoadCursorW", 0, 32512), w32(syscall.NewLazyDLL("gdi32.dll"), "CreateSolidBrush", uintptr(fondo)), 0, u16("OndiScanner"),
		w32(u32, "LoadImageW", inst, 1, 1, w32(u32, "GetSystemMetrics", 49), w32(u32, "GetSystemMetrics", 50), 0x8000)}
	w32(u32, "RegisterClassExW", uintptr(unsafe.Pointer(&clase)))
	hwndPri = crearVentana(u)
	cache, _ := os.UserCacheDir() // %LOCALAPPDATA%: los datos de WebView2 no quedan al lado del .exe
	listo := nuevoManejador(func(hr, env uintptr) uintptr {
		iid := [16]byte{0x5e, 0x75, 0x6d, 0xb9, 0x19, 0x03, 0x92, 0x4e, 0xa2, 0x96, 0x23, 0x43, 0x6f, 0x46, 0xa1, 0xfc} // ICoreWebView2Environment
		if uint32(hr) != 0 || env == 0 || com(env, 0, uintptr(unsafe.Pointer(&iid[0])), uintptr(unsafe.Pointer(&entorno))) != 0 {
			fallar()
			return 0
		}
		for _, v := range ventanas {
			controlador(v)
		}
		return 0
	})
	if r, _, _ := crear.Call(1, 0, u16(filepath.Join(cache, "OndiScanner", "WebView2")), 0, listo); uint32(r) != 0 {
		fallar()
	}
	nativa.Store(true)
	ventanaAbierta.Store(true)
	var m struct {
		hwnd uintptr
		msg  uint32
		w, l uintptr
		t    uint32
		x, y int32
		p    uint32
	}
	for {
		if r, _, _ := pGetMessage.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0); int32(r) <= 0 {
			break
		}
		pTranslate.Call(uintptr(unsafe.Pointer(&m)))
		pDispatch.Call(uintptr(unsafe.Pointer(&m)))
	}
	nativa.Store(false)
	ventanaAbierta.Store(false)
	if !fallo {
		propia.Store(true)
	}
	return !fallo
}

// WebView2 no arrancó: se cierran las ventanas y la pantalla va en Edge o en el navegador
func fallar() {
	fallo = true
	for h := range ventanas {
		w32(u32, "DestroyWindow", h)
	}
}

func nombrePuerta(u string) string {
	switch {
	case strings.Contains(u, "/herr/camaras/"):
		return "Ondi Cámaras"
	case strings.Contains(u, "/herr/wifi/"):
		return "Ondi Wifi"
	}
	return "Ondi Scanner"
}

func crearVentana(u string) uintptr {
	dpi := w32(u32, "GetDpiForSystem")
	if dpi == 0 {
		dpi = 96
	}
	sw, sh := int(w32(u32, "GetSystemMetrics", 16)), int(w32(u32, "GetSystemMetrics", 17)) // el área libre de la pantalla
	w, h := min(1280*int(dpi)/96, sw*94/100), min(820*int(dpi)/96, sh*94/100)
	x, y := (sw-w)/2+len(ventanas)*32*int(dpi)/96, (sh-h)/2+len(ventanas)*32*int(dpi)/96
	hwnd := w32(u32, "CreateWindowExW", 0, u16("OndiScanner"), u16(nombreProg), 0x00CF0000, uintptr(x), uintptr(y), uintptr(w), uintptr(h), 0, 0, w32(k32, "GetModuleHandleW", 0), 0)
	if hwnd == 0 {
		return 0
	}
	if oscuro {
		si := int32(1)
		w32(dwm, "DwmSetWindowAttribute", hwnd, 20, uintptr(unsafe.Pointer(&si)), 4)
	}
	v := &vent{hwnd: hwnd, url: u}
	ventanas[hwnd] = v
	w32(u32, "ShowWindow", hwnd, 1)
	w32(u32, "SetForegroundWindow", hwnd)
	if entorno != 0 {
		controlador(v)
	}
	return hwnd
}

func ajustar(v *vent) {
	var r rect
	w32(u32, "GetClientRect", v.hwnd, uintptr(unsafe.Pointer(&r)))
	com(v.ctrl, 6, uintptr(unsafe.Pointer(&r))) // put_Bounds
}

func local(u string) bool {
	return !strings.HasPrefix(u, "http") || strings.HasPrefix(u, "http://127.0.0.1:") || strings.HasPrefix(u, "http://localhost:")
}

// pone WebView2 adentro de la ventana y carga la pantalla
func controlador(v *vent) {
	com(entorno, 3, v.hwnd, nuevoManejador(func(hr, c uintptr) uintptr {
		if ventanas[v.hwnd] != v {
			return 0
		}
		if uint32(hr) != 0 || c == 0 {
			if v.hwnd == hwndPri {
				fallar()
			} else {
				w32(u32, "DestroyWindow", v.hwnd)
			}
			return 0
		}
		com(c, 1) // AddRef: queda guardado
		v.ctrl = c
		iid := [16]byte{0x3e, 0x90, 0x79, 0xc9, 0xca, 0xd4, 0x28, 0x42, 0x92, 0xeb, 0x47, 0xee, 0x3f, 0xa9, 0x6e, 0xab} // ICoreWebView2Controller2
		var c2 uintptr
		if com(c, 0, uintptr(unsafe.Pointer(&iid[0])), uintptr(unsafe.Pointer(&c2))) == 0 && c2 != 0 {
			col := uintptr(0xff | 0xee<<8 | 0xf1<<16 | 0xf4<<24) // A, R, G, B
			if oscuro {
				col = 0xff | 0x10<<8 | 0x14<<16 | 0x19<<24
			}
			com(c2, 27, col) // put_DefaultBackgroundColor
			com(c2, 2)
		}
		com(c, 25, uintptr(unsafe.Pointer(&v.wv))) // get_CoreWebView2
		var s uintptr
		if com(v.wv, 3, uintptr(unsafe.Pointer(&s))) == 0 && s != 0 { // get_Settings
			com(s, 10, 0) // sin barra de estado abajo
			com(s, 12, 0) // sin herramientas de desarrollo
			com(s, 2)
		}
		var tok int64
		// lo que no es la pantalla del programa (la página de un equipo, Ondi) se abre en el navegador
		com(v.wv, 7, nuevoManejador(func(_, args uintptr) uintptr { // NavigationStarting
			var p uintptr
			com(args, 3, uintptr(unsafe.Pointer(&p)))
			if u := texto16(p); !local(u) {
				com(args, 8, 1) // put_Cancel
				abrirURL(u)
			}
			return 0
		}), uintptr(unsafe.Pointer(&tok)))
		// ventanas nuevas: las del programa (el informe) en otra ventana propia; lo de afuera, en el navegador
		com(v.wv, 44, nuevoManejador(func(_, args uintptr) uintptr { // NewWindowRequested
			var p uintptr
			com(args, 3, uintptr(unsafe.Pointer(&p)))
			com(args, 6, 1) // put_Handled
			if u := texto16(p); local(u) && strings.HasPrefix(u, "http") {
				crearVentana(u)
			} else if u != "" {
				abrirURL(u)
			}
			return 0
		}), uintptr(unsafe.Pointer(&tok)))
		com(v.wv, 46, nuevoManejador(func(wv, _ uintptr) uintptr { // DocumentTitleChanged: el título de la página en la barra
			var p uintptr
			com(wv, 48, uintptr(unsafe.Pointer(&p)))
			if t := texto16(p); t != "" && !strings.HasPrefix(t, "127.0.0.1") {
				w32(u32, "SetWindowTextW", v.hwnd, u16(t))
			}
			return 0
		}), uintptr(unsafe.Pointer(&tok)))
		ajustar(v)
		com(v.wv, 5, u16(v.url)) // Navigate
		com(c, 12, 0)            // MoveFocus: el teclado va a la pantalla
		return 0
	}))
}

func procVentana(hwnd, msg, wp, lp uintptr) uintptr {
	v := ventanas[hwnd]
	switch msg {
	case 0x0005: // WM_SIZE
		if v != nil && v.ctrl != 0 {
			ajustar(v)
		}
	case 0x0007: // WM_SETFOCUS
		if v != nil && v.ctrl != 0 {
			com(v.ctrl, 12, 0)
		}
	case 0x0024: // WM_GETMINMAXINFO: no más chica que 720 × 480
		dpi := int32(w32(u32, "GetDpiForWindow", hwnd))
		if dpi == 0 {
			dpi = 96
		}
		mm := (*[10]int32)(unsafe.Pointer(lp))
		mm[6], mm[7] = 720*dpi/96, 480*dpi/96
		return 0
	case 0x02E0: // WM_DPICHANGED: el tamaño que propone Windows para la otra pantalla
		r := (*rect)(unsafe.Pointer(lp))
		w32(u32, "SetWindowPos", hwnd, 0, uintptr(r.l), uintptr(r.t), uintptr(r.r-r.l), uintptr(r.b-r.t), 0x14)
		return 0
	case wmNueva:
		pendientes.Lock()
		l := pendientes.urls
		pendientes.urls = nil
		pendientes.Unlock()
		for _, u := range l {
			crearVentana(u)
		}
		return 0
	case 0x0002: // WM_DESTROY
		if v != nil {
			if v.ctrl != 0 {
				com(v.ctrl, 24) // Close
				com(v.ctrl, 2)
			}
			delete(ventanas, hwnd)
		}
		if hwnd == hwndPri { // la ventana principal cierra el programa con sus otras ventanas
			nativa.Store(false)
			for h := range ventanas {
				w32(u32, "DestroyWindow", h)
			}
		}
		if len(ventanas) == 0 {
			w32(u32, "PostQuitMessage", 0)
		}
		return 0
	}
	r, _, _ := pDefWindowProc.Call(hwnd, msg, wp, lp)
	return r
}

// otra ventana del programa (el informe), pedida desde otro hilo; false si la ventana propia no está abierta
func otraVentana(u string) bool {
	if !nativa.Load() {
		return false
	}
	pendientes.Lock()
	pendientes.urls = append(pendientes.urls, u)
	pendientes.Unlock()
	return w32(u32, "PostMessageW", hwndPri, wmNueva, 0, 0) != 0
}
