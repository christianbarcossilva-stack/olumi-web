// «Recordar en esta compu»: la clave SNMP de cada lugar queda guardada cifrada (AES-256-GCM) en la carpeta del programa.
// La llave: en Windows la protege Windows (DPAPI, solo este usuario de esta compu, ver cofre_windows.go); en la Mac y en
// Linux es un archivo que solo este usuario puede leer. La pantalla nunca recibe la clave de vuelta: solo si hay una.
package main

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"sync"
)

var cofreMu sync.Mutex

func llave() ([]byte, error) {
	f := filepath.Join(dirConf(), "snmp.llave")
	if b, err := os.ReadFile(f); err == nil {
		if k, err := desproteger(b); err == nil && len(k) == 32 {
			return k, nil
		}
	}
	k := make([]byte, 32)
	rand.Read(k)
	b, err := proteger(k)
	if err != nil {
		return nil, err
	}
	return k, os.WriteFile(f, b, 0o600)
}

func archivoCofre() string { return filepath.Join(dirConf(), "snmp.cofre") }

func leerCofre() map[string][]byte {
	m := map[string][]byte{}
	if b, err := os.ReadFile(archivoCofre()); err == nil {
		json.Unmarshal(b, &m)
	}
	return m
}

func guardarClave(lugar string, c SNMPCfg) error {
	cofreMu.Lock()
	defer cofreMu.Unlock()
	k, err := llave()
	if err != nil {
		return err
	}
	g, _ := cipher.NewGCM(must(aes.NewCipher(k)))
	n := make([]byte, g.NonceSize())
	rand.Read(n)
	claro, _ := json.Marshal(c)
	m := leerCofre()
	m[lugar] = g.Seal(n, n, claro, []byte(lugar))
	b, _ := json.Marshal(m)
	return os.WriteFile(archivoCofre(), b, 0o600)
}

func leerClave(lugar string) (SNMPCfg, error) {
	cofreMu.Lock()
	defer cofreMu.Unlock()
	var c SNMPCfg
	x, ok := leerCofre()[lugar]
	if !ok {
		return c, errors.New("no hay")
	}
	k, err := llave()
	if err != nil {
		return c, err
	}
	g, _ := cipher.NewGCM(must(aes.NewCipher(k)))
	if len(x) < g.NonceSize() {
		return c, errors.New("dañada")
	}
	claro, err := g.Open(nil, x[:g.NonceSize()], x[g.NonceSize():], []byte(lugar))
	if err != nil {
		return c, err
	}
	return c, json.Unmarshal(claro, &c)
}

func olvidarClave(lugar string) {
	cofreMu.Lock()
	defer cofreMu.Unlock()
	m := leerCofre()
	delete(m, lugar)
	b, _ := json.Marshal(m)
	os.WriteFile(archivoCofre(), b, 0o600)
}

// lo que la pantalla puede saber de la clave guardada: que hay una y de qué tipo, nunca la clave
func infoClave(lugar string) map[string]any {
	c, err := leerClave(lugar)
	if err != nil {
		return map[string]any{"hay": false}
	}
	return map[string]any{"hay": true, "version": c.Version, "usuario": c.Usuario, "auth": c.Auth, "priv": c.Priv}
}

// GET ?lugar=: si hay una clave guardada (sin la clave); POST {lugar, olvidar}: la borra
func claveHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodPost {
		var d struct {
			Lugar   string
			Olvidar bool
		}
		json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<10)).Decode(&d)
		if d.Olvidar {
			olvidarClave(d.Lugar)
		}
		jsonW(w, infoClave(d.Lugar), 200)
		return
	}
	jsonW(w, infoClave(r.URL.Query().Get("lugar")), 200)
}

func must(b cipher.Block, err error) cipher.Block {
	if err != nil {
		panic(err)
	}
	return b
}
