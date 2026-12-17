// Pruebas de lo que no depende de la pantalla ni de Network: resultado, textos, vencido, árbitro, paquete ICMP, guardado y ping real.
// Corre con Swift para Linux o Mac: ver probar.sh
import Foundation

var bien = 0, mal = 0
func igual<T: Equatable>(_ a: T, _ b: T, _ que: String) {
    if a == b { bien += 1 } else { mal += 1; print("FALLA \(que): \(a) ≠ \(b)") }
}

let uy = TimeZone(identifier: "America/Montevideo")!
let base = Date(timeIntervalSince1970: 1_797_496_800)   // 2026-12-17 05:40 en Montevideo (UTC-3)

// direcciones
igual(numero("192.168.1.10"), 0xC0A8_010A, "numero")
igual(numero("192.168.1"), nil, "numero corto")
igual(numero("192.168.1.256"), nil, "numero grande")
igual(numero("192.168..1"), nil, "numero vacío")
igual(texto(0xC0A8_010A), "192.168.1.10", "texto")
let casa = [Interfaz(ip: numero("192.168.1.34")!, mascara: 0xFFFF_FF00)]
igual(enLaRed("192.168.1.1", casa), true, "en la red")
igual(enLaRed("192.168.2.1", casa), false, "otra red")
igual(enLaRed("10.0.0.1", []), false, "sin wifi")
igual(enLaRed("hola", casa), false, "ip mala")

// textos
igual(textoMs(0.4), "<1 ms", "ms <1")
igual(textoMs(12.4), "12 ms", "ms 12")
igual(textoMs(999.4), "999 ms", "ms 999")
igual(textoMs(1234), "1,2 s", "ms 1,2 s")
igual(textoEstado(nil), "Sin probar", "sin probar")
igual(textoEstado(Resultado(estado: .caido, fecha: base)), "Sin respuesta", "caído")
igual(textoEstado(Resultado(estado: .sinPermiso, fecha: base)), "Sin permiso", "permiso")
igual(textoEstado(Resultado(estado: .otraRed, fecha: base)), "Otra red", "otra red")
igual(textoCompleto(Resultado(estado: .enLinea, ms: 12, via: .ping, fecha: base)), "12 ms · ping", "completo ping")
igual(textoCompleto(Resultado(estado: .enLinea, ms: 8.2, via: .puerto(80), fecha: base)), "8 ms · puerto 80", "completo puerto")
igual(textoCompleto(Resultado(estado: .caido, fecha: base)), "Sin respuesta", "completo caído")
igual(horaCorta(base, zona: uy), "05:40", "hora")
igual(textoProbado(base, ahora: base.addingTimeInterval(3600), zona: uy), "Probado 05:40", "probado hoy")
igual(textoProbado(base, ahora: base.addingTimeInterval(86_400), zona: uy), "Probado 17/12", "probado ayer")

// vencido
let r = Resultado(estado: .enLinea, ms: 3, via: .ping, fecha: base)
igual(r.vencido(base.addingTimeInterval(29 * 60)), false, "vigente")
igual(r.vencido(base.addingTimeInterval(31 * 60)), true, "vencido")

// guardado ida y vuelta
let json = try! JSONEncoder().encode(["192.168.1.1": r, "192.168.1.2": Resultado(estado: .enLinea, ms: 9, via: .puerto(554), fecha: base)])
let vuelta = try! JSONDecoder().decode([String: Resultado].self, from: json)
igual(vuelta["192.168.1.2"]?.via, .puerto(554), "codable puerto")
igual(vuelta["192.168.1.1"], r, "codable ping")

// el árbitro
var a = Arbitro(puertos: 5)
a.ping(4.5)
igual(a.final, .responde(4.5, .ping), "gana el ping")
a = Arbitro(puertos: 5)
igual(a.puerto(80, 7), .esperarGracia, "puerto primero pide gracia")
a.ping(9)
igual(a.final, .responde(9, .ping), "el ping llega en la gracia")
a = Arbitro(puertos: 5)
a.puerto(443, 7); a.finGracia()
igual(a.final, .responde(7, .puerto(443)), "sin ping, gana el puerto")
a = Arbitro(puertos: 2)
a.ping(nil); igual(a.final, nil, "sin ping espera puertos")
igual(a.puerto(80, 6), .nada, "sin ping no pide gracia")
igual(a.final, .responde(6, .puerto(80)), "ping imposible: puerto")
a = Arbitro(puertos: 2)
a.ping(nil); a.puerto(80, nil); a.puerto(443, nil)
igual(a.final, .caido, "nadie contesta")
a = Arbitro(puertos: 2)
a.ping(nil); a.puerto(80, nil, denegado: true); a.puerto(443, nil, denegado: true)
igual(a.final, .sinPermiso, "sin permiso")
a = Arbitro(puertos: 5)
a.limite()
igual(a.final, .caido, "límite sin nada")
a = Arbitro(puertos: 5)
a.ping(3); a.limite(); a.puerto(80, 1)
igual(a.final, .responde(3, .ping), "la primera decisión queda")
igual(Arbitro.resultado(.responde(3, .ping), base), r, "resultado")

// el paquete ICMP
let marca: [UInt8] = [1, 2, 3, 4, 5, 6, 7, 8]
let p = Icmp.eco(id: 0x1234, sec: 0x0102, marca: marca)
igual(p.count, 16, "largo")
igual(Icmp.suma(p), 0, "la suma de un paquete armado da 0")
igual(Icmp.suma([0x45, 0x00, 0x00, 0x73, 0x00, 0x00, 0x40, 0x00, 0x40, 0x11, 0x00, 0x00, 0xc0, 0xa8, 0x00, 0x01, 0xc0, 0xa8, 0x00, 0xc7]), 0xB861, "suma RFC (ejemplo de Wikipedia)")
var resp = p; resp[0] = 0; resp[2] = 0; resp[3] = 0
igual(Icmp.esRespuesta(resp, sec: 0x0102, marca: marca), true, "respuesta sin cabecera IP (Linux)")
let cab: [UInt8] = [0x45] + [UInt8](repeating: 0, count: 19)
igual(Icmp.esRespuesta(cab + resp, sec: 0x0102, marca: marca), true, "respuesta con cabecera IP (iPhone)")
igual(Icmp.esRespuesta(resp, sec: 0x0103, marca: marca), false, "otra secuencia")
igual(Icmp.esRespuesta(p, sec: 0x0102, marca: marca), false, "un pedido no es respuesta")
igual(Icmp.esRespuesta(Array(resp.prefix(10)), sec: 0x0102, marca: marca), false, "corto")

// equipos fijados
igual(EquipoFijo.tituloCorto(ip: "192.168.1.64", tipo: "camara", nombre: ""), "Cámara .64", "título cámara")
igual(EquipoFijo.tituloCorto(ip: "192.168.1.1", tipo: "router", nombre: "gateway"), "gateway", "título con nombre")
igual(EquipoFijo.tituloCorto(ip: "10.0.0.9", tipo: "raro", nombre: ""), "Equipo .9", "título otro")
let d = UserDefaults(suiteName: "pruebas.ondiscanner.\(getpid())")!
let ocho = (1...8).map { EquipoFijo(ip: "192.168.1.\($0)", titulo: "E\($0)") }
Fijados.guardar(ocho, d)
igual(Fijados.lista(d).count, 6, "máximo 6")
Fijados.anotar(["192.168.1.1": r, "192.168.1.8": r], d)
igual(Fijados.resultados(d).keys.sorted(), ["192.168.1.1"], "solo resultados de fijados")
Fijados.guardar(Array(ocho.dropFirst()), d)
igual(Fijados.resultados(d).isEmpty, true, "al sacar un equipo se va su resultado")
let l3 = Array(ocho.prefix(2))
igual(Fijados.hayQueProbar(l3, ["192.168.1.1": r], ahora: base), true, "falta uno")
igual(Fijados.hayQueProbar(l3, ["192.168.1.1": r, "192.168.1.2": r], ahora: base.addingTimeInterval(30)), false, "recién probados")
igual(Fijados.hayQueProbar(l3, ["192.168.1.1": r, "192.168.1.2": r], ahora: base.addingTimeInterval(90)), true, "pasó un minuto")
igual(Fijados.ultimaPrueba(l3, ["192.168.1.1": r, "192.168.1.2": Resultado(estado: .caido, fecha: base.addingTimeInterval(5))]), base.addingTimeInterval(5), "última prueba")

// ping de verdad (necesita permiso de ping sin privilegios: en Linux, net.ipv4.ping_group_range)
let t = Date()
if let ms = pingICMP("127.0.0.1", espera: 2) { igual(ms < 100, true, "ping a 127.0.0.1"); print("ping 127.0.0.1: \(textoMs(ms))") }
else { print("AVISO: este sistema no deja hacer ping sin privilegios (en Linux: ping_group_range)") }
let t2 = Date()
igual(pingICMP("198.51.100.1", espera: 0.6) == nil, true, "nadie en 198.51.100.1")   // dirección de documentación: nunca contesta
igual(Date().timeIntervalSince(t2) < 0.9, true, "respeta la espera")
let corte = Corte(); _ = corte.cortar()
igual(pingICMP("198.51.100.1", espera: 2, corte: corte) == nil, true, "cortado")
igual(Date().timeIntervalSince(t) < 2, true, "el cortado sale enseguida")
print("redes de esta máquina: " + redesDelTelefono().map { texto($0.ip) + "/" + String($0.mascara.nonzeroBitCount) }.joined(separator: ", "))

print("\(bien) de \(bien + mal) bien")
exit(mal == 0 ? 0 : 1)
