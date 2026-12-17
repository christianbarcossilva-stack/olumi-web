#!/bin/sh
# Pruebas de Ondi Scanner para iPhone que corren sin iPhone: la lógica del ping, el paquete ICMP y un ping real a 127.0.0.1.
# Uso, desde esta carpeta: sh probar.sh   (en Linux, para el ping real: sudo sysctl -w net.ipv4.ping_group_range="0 2147483647")
set -e
cd "$(dirname "$0")"
C="../Ondi Scanner/Compartido"
SWIFTC=${SWIFTC:-swiftc}
$SWIFTC -parse "../Ondi Scanner/App/"*.swift "$C/"*.swift "../Ondi Scanner/OndiScannerWidget/"*.swift
$SWIFTC -O "$C/Ping.swift" "$C/Icmp.swift" "$C/Fijados.swift" main.swift -o /tmp/pruebas-ondiscanner
/tmp/pruebas-ondiscanner
