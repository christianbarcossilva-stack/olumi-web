package main

import (
	"syscall"
	"unsafe"
)

// la llave protegida por Windows (DPAPI): solo la puede abrir este usuario en esta compu
var (
	crypt32      = syscall.NewLazyDLL("crypt32.dll")
	pProteger    = crypt32.NewProc("CryptProtectData")
	pDesproteger = crypt32.NewProc("CryptUnprotectData")
	pLiberar     = syscall.NewLazyDLL("kernel32.dll").NewProc("LocalFree")
)

type dataBlob struct {
	n uint32
	p *byte
}

func dpapi(proc *syscall.LazyProc, b []byte) ([]byte, error) {
	if len(b) == 0 {
		return nil, syscall.EINVAL
	}
	in, out := dataBlob{uint32(len(b)), &b[0]}, dataBlob{}
	r, _, err := proc.Call(uintptr(unsafe.Pointer(&in)), 0, 0, 0, 0, 1, uintptr(unsafe.Pointer(&out))) // 1: sin preguntar nada en pantalla
	if r == 0 {
		return nil, err
	}
	defer pLiberar.Call(uintptr(unsafe.Pointer(out.p)))
	return append([]byte{}, unsafe.Slice(out.p, out.n)...), nil
}

func proteger(b []byte) ([]byte, error)    { return dpapi(pProteger, b) }
func desproteger(b []byte) ([]byte, error) { return dpapi(pDesproteger, b) }
