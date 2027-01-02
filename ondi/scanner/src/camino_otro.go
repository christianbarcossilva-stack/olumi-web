//go:build !windows && !linux && !darwin

package main

func sondaTTL(dest string, ttl int) eco { return eco{} }
