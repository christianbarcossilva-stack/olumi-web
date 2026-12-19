//go:build !linux && !darwin && !windows

package main

func idiomaSO() string                        { return "" }
func wifiPlacas(_ []string) map[string]string { return map[string]string{} }
