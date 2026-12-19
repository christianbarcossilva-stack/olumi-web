//go:build !windows

package main

// en la Mac y Linux la llave queda en un archivo que solo este usuario puede leer (0600)
func proteger(b []byte) ([]byte, error)    { return b, nil }
func desproteger(b []byte) ([]byte, error) { return b, nil }
