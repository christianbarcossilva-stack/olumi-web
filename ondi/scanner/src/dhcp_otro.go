//go:build !linux && !darwin && !windows

package main

import "syscall"

func reusarPuerto(_, _ string, _ syscall.RawConn) error { return nil }
