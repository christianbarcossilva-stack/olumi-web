// El escaneo, hecho con lo que Apple deja en el iPhone:
//   - la red del teléfono (getifaddrs, la placa en0: wifi);
//   - quién responde: se prueba conectar a unos puertos comunes; si el equipo atiende o rechaza, está;
//   - los servicios de los que responden (la misma lista que Ondi Scanner de la compu);
//   - el título de su página web (HTTP sin cifrar, leído a mano: no pasa por URLSession);
//   - el nombre por DNS inverso.
// Lo que el iPhone NO deja: la MAC y el fabricante (tabla ARP) y la señal del wifi. El ping está en Compartido (Icmp.swift).
// Y los equipos fijados en el widget: se eligen acá y se guardan en el grupo compartido (Compartido/Fijados.swift).
import Foundation
import Network
import Darwin
import SwiftUI
import WidgetKit

struct Equipo: Identifiable, Hashable {
    var id: String { ip }
    let ip: String
    var nombre: String = ""
    var web: String = ""
    var puertos: [Int] = []
    var ms: Double? = nil
    var tipo: String = "otro"
}

let PUERTOS = [80, 443, 554, 8000, 37777, 22, 23, 8080, 8291, 8443, 5000, 5001, 9000, 3389, 445, 139, 1883, 9100, 631, 21, 5900, 7547, 62078]
let PRIMEROS = [80, 443, 554, 445, 22, 8000, 62078]   // con estos alcanza para saber si el equipo está
let QUE: [Int: String] = [80: "web", 443: "web segura", 554: "video RTSP", 8000: "Hikvision", 37777: "Dahua", 22: "SSH", 23: "Telnet", 8080: "web", 8291: "Winbox (MikroTik)", 8443: "web segura",
                          5000: "web (NAS)", 5001: "web segura (NAS)", 9000: "web", 3389: "escritorio remoto", 445: "carpetas compartidas", 139: "NetBIOS", 1883: "MQTT", 9100: "impresión", 631: "impresión (IPP)",
                          21: "FTP", 5900: "VNC", 7547: "gestión del proveedor (TR-069)", 62078: "iPhone o iPad"]

let TIPN: [String: String] = ["camara": "Cámara o grabador", "router": "Router", "ap": "Access point", "switch": "Switch", "impresora": "Impresora", "pc": "Computadora", "nas": "Almacenamiento (NAS)", "iot": "Equipo IoT", "movil": "Celular o tablet", "otro": "Otro"]
let TIPP: [String: String] = ["camara": "Cámaras", "router": "Routers", "ap": "Access points", "switch": "Switches", "impresora": "Impresoras", "pc": "Compus", "nas": "NAS", "iot": "IoT", "movil": "Celulares", "otro": "Otros"]
let ORDEN_TIPOS = ["camara", "router", "ap", "switch", "impresora", "pc", "nas", "iot", "movil", "otro"]

// la red wifi del teléfono: su IP y la red a recorrer (una red grande se recorre de a /24, la del teléfono)
struct MiRed { let ip: String; let red: String; let desde: UInt32; let hasta: UInt32 }

func miRed() -> MiRed? {
    var lista: UnsafeMutablePointer<ifaddrs>?
    guard getifaddrs(&lista) == 0, let primero = lista else { return nil }
    defer { freeifaddrs(lista) }
    var p: UnsafeMutablePointer<ifaddrs>? = primero
    while let a = p {
        defer { p = a.pointee.ifa_next }
        guard let sa = a.pointee.ifa_addr, sa.pointee.sa_family == UInt8(AF_INET), let mk = a.pointee.ifa_netmask else { continue }
        let nombre = String(cString: a.pointee.ifa_name)
        guard nombre == "en0" else { continue }
        let ip = sa.withMemoryRebound(to: sockaddr_in.self, capacity: 1) { UInt32(bigEndian: $0.pointee.sin_addr.s_addr) }
        var masc = mk.withMemoryRebound(to: sockaddr_in.self, capacity: 1) { UInt32(bigEndian: $0.pointee.sin_addr.s_addr) }
        if masc.nonzeroBitCount < 22 { masc = 0xFFFF_FF00 }
        let red = ip & masc, bc = red | ~masc
        guard bc > red + 1 else { continue }
        return MiRed(ip: texto(ip), red: texto(red) + "/" + String(masc.nonzeroBitCount), desde: red + 1, hasta: bc - 1)
    }
    return nil
}

// «192.168.1.0/24», «192.168.1.10-50» o una IP sola
func rango(_ t: String) -> (UInt32, UInt32)? {
    let s = t.trimmingCharacters(in: .whitespaces)
    if let barra = s.firstIndex(of: "/"), let base = numero(String(s[..<barra])), let bits = Int(s[s.index(after: barra)...]), bits >= 20, bits <= 32 {
        let m: UInt32 = bits == 32 ? 0xFFFF_FFFF : ~(UInt32(0xFFFF_FFFF) >> UInt32(bits)), r = base & m, bc = r | ~m
        return bits >= 31 ? (r, bc) : (r + 1, bc - 1)
    }
    if let guion = s.firstIndex(of: "-"), let a = numero(String(s[..<guion])) {
        let resto = String(s[s.index(after: guion)...])
        if let b = numero(resto) { return a <= b ? (a, b) : nil }
        if let fin = UInt32(resto), fin < 256 { let b = (a & 0xFFFF_FF00) | fin; return a <= b ? (a, b) : nil }
    }
    if let a = numero(s) { return (a, a) }
    return nil
}

enum Toque { case abierto(Double), rechazado(Double), nada }

// lo que va llegando de la página web: en una caja, porque Network avisa desde otro hilo
final class Caja: @unchecked Sendable { var datos = Data() }

// probar un puerto: conecta, rechaza (el equipo está pero no atiende ahí) o no contesta
func tocar(_ ip: String, _ puerto: Int, espera: Double = 0.8) async -> Toque {
    await withCheckedContinuation { (k: CheckedContinuation<Toque, Never>) in
        let op = NWProtocolTCP.Options()
        op.connectionTimeout = Int(ceil(espera))
        op.noDelay = true
        let par = NWParameters(tls: nil, tcp: op)
        par.prohibitedInterfaceTypes = [.cellular]
        let c = NWConnection(host: NWEndpoint.Host(ip), port: NWEndpoint.Port(rawValue: UInt16(puerto))!, using: par)
        let una = Corte(), t0 = Date()
        func fin(_ r: Toque) { if una.cortar() { c.cancel(); k.resume(returning: r) } }
        c.stateUpdateHandler = { e in
            let ms = Date().timeIntervalSince(t0) * 1000
            switch e {
            case .ready: fin(.abierto(ms))
            case .waiting(let err), .failed(let err):
                if case .posix(let cod) = err, cod == .ECONNREFUSED { fin(.rechazado(ms)) } else { fin(.nada) }
            default: break
            }
        }
        c.start(queue: .global(qos: .userInitiated))
        DispatchQueue.global().asyncAfter(deadline: .now() + espera) { fin(.nada) }
    }
}

// el <title> de la página del equipo (HTTP sin cifrar, a mano)
func tituloWeb(_ ip: String, _ puerto: Int) async -> String {
    await withCheckedContinuation { (k: CheckedContinuation<String, Never>) in
        let c = NWConnection(host: NWEndpoint.Host(ip), port: NWEndpoint.Port(rawValue: UInt16(puerto))!, using: .tcp)
        let una = Corte(), caja = Caja()
        func fin() {
            guard una.cortar() else { return }
            c.cancel()
            let s = String(decoding: caja.datos, as: UTF8.self)
            var t = ""
            if let a = s.range(of: "<title", options: .caseInsensitive), let b = s.range(of: ">", range: a.upperBound..<s.endIndex), let z = s.range(of: "</title", options: .caseInsensitive, range: b.upperBound..<s.endIndex) {
                t = String(s[b.upperBound..<z.lowerBound]).trimmingCharacters(in: .whitespacesAndNewlines)
            } else if let sv = s.components(separatedBy: "\r\n").first(where: { $0.lowercased().hasPrefix("server:") }) {
                t = String(sv.dropFirst(7)).trimmingCharacters(in: .whitespaces)
            }
            k.resume(returning: String(t.replacingOccurrences(of: "\n", with: " ").prefix(80)))
        }
        func leer() {
            c.receive(minimumIncompleteLength: 1, maximumLength: 16384) { d, _, terminado, err in
                if let d = d { caja.datos.append(d) }
                if terminado || err != nil || caja.datos.count > 32768 { fin() } else { leer() }
            }
        }
        c.stateUpdateHandler = { e in
            switch e {
            case .ready:
                let pedido = "GET / HTTP/1.0\r\nHost: \(ip)\r\nUser-Agent: OndiScanner-iOS\r\nAccept: text/html\r\nConnection: close\r\n\r\n"
                c.send(content: pedido.data(using: .utf8), completion: .contentProcessed { _ in leer() })
            case .failed, .waiting: fin()
            default: break
            }
        }
        c.start(queue: .global(qos: .utility))
        DispatchQueue.global().asyncAfter(deadline: .now() + 2.5) { fin() }
    }
}

// nombre por DNS inverso (lo que el router conoce de ese equipo). getnameinfo espera la respuesta: se hace en otro hilo
func nombreDNS(_ ip: String) async -> String {
    await withCheckedContinuation { (k: CheckedContinuation<String, Never>) in
        DispatchQueue.global(qos: .utility).async { k.resume(returning: nombreDNSYa(ip)) }
    }
}

func nombreDNSYa(_ ip: String) -> String {
    var sa = sockaddr_in()
    sa.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
    sa.sin_family = sa_family_t(AF_INET)
    guard inet_pton(AF_INET, ip, &sa.sin_addr) == 1 else { return "" }
    var host = [CChar](repeating: 0, count: Int(NI_MAXHOST))
    let r = withUnsafePointer(to: &sa) { p in
        p.withMemoryRebound(to: sockaddr.self, capacity: 1) { getnameinfo($0, socklen_t(MemoryLayout<sockaddr_in>.size), &host, socklen_t(host.count), nil, 0, NI_NAMEREQD) }
    }
    guard r == 0 else { return "" }
    var n = String(cString: host)
    for f in [".local", ".lan", ".home", ".localdomain"] where n.lowercased().hasSuffix(f) { n = String(n.dropLast(f.count)) }
    return n == ip ? "" : n
}

func tipoDe(_ e: Equipo, yo: String) -> String {
    let t = (e.web + " " + e.nombre).lowercased()
    func P(_ p: Int) -> Bool { e.puertos.contains(p) }
    func T(_ xs: String...) -> Bool { xs.contains { t.contains($0) } }
    if e.ip == yo { return "movil" }
    if P(8291) || T("mikrotik", "routeros") { return "router" }
    if P(37777) || P(554) || P(8000) || T("hikvision", "dahua", "nvr", "dvr", "camera", "cámara", "app-webs") { return "camara" }
    if P(9100) || P(631) || T("printer", "impresora", "epson", "brother", "hewlett", "laserjet", "kyocera", "ricoh") { return "impresora" }
    if T("unifi", "ubiquiti", "omada", "access point", "ruckus", "aruba") { return "ap" }
    if T("switch") { return "switch" }
    if T("synology", "qnap", "diskstation") || (P(5000) && P(5001)) { return "nas" }
    if P(62078) || T("iphone", "ipad", "android") { return "movil" }
    if P(3389) || P(445) || P(139) { return "pc" }
    if T("espressif", "sonoff", "tuya") || P(1883) { return "iot" }
    if P(7547) || T("router", "gateway", "huawei", "zte", "sagemcom", "technicolor", "tp-link") { return "router" }
    return "otro"
}

@MainActor
final class Escaner: ObservableObject {
    @Published var equipos: [Equipo] = []
    @Published var total = 0
    @Published var hechos = 0
    @Published var corriendo = false
    @Published var aviso = ""
    @Published var red = ""
    @Published var yo = ""
    @Published var fijados = Fijados.lista()            // los del widget, en su orden
    @Published var resultados = Fijados.resultados()    // su último ping
    @Published var probando = false
    private var tarea: Task<Void, Never>?

    init() { leerRed() }

    func leerRed() {
        if let r = miRed() { yo = r.ip; if red.isEmpty { red = r.red }; aviso = "" }
        else { aviso = "El teléfono no está conectado a una red wifi." }
    }

    func parar() { tarea?.cancel(); tarea = nil; corriendo = false }

    func escanear(servicios: Bool) {
        if corriendo { parar(); return }
        guard let rg = rango(red) else { aviso = "Esa red no se entiende. Probá con 192.168.1.0/24."; return }
        let (a, b) = rg
        guard b - a < 1024 else { aviso = "Desde el teléfono se recorren hasta 1024 direcciones. Achicá la red."; return }
        equipos = []; hechos = 0; total = Int(b - a + 1); aviso = ""; corriendo = true
        let yo = self.yo, inicio = Date()
        tarea = Task {
            await withTaskGroup(of: Equipo?.self) { g in
                var proximo = a
                // de a 48 equipos a la vez: cuando termina uno, entra el siguiente
                while proximo <= b && proximo - a < 48 {
                    let ip = texto(proximo); proximo += 1
                    g.addTask { await Escaner.explorar(ip, servicios: servicios, yo: yo) }
                }
                while let r = await g.next() {
                    if Task.isCancelled { g.cancelAll(); break }
                    self.hechos += 1
                    if let e = r { self.equipos.append(e); self.equipos.sort { (numero($0.ip) ?? 0) < (numero($1.ip) ?? 0) } }
                    if proximo <= b {
                        let ip = texto(proximo); proximo += 1
                        g.addTask { await Escaner.explorar(ip, servicios: servicios, yo: yo) }
                    }
                }
            }
            if !Task.isCancelled {
                let s = Date().timeIntervalSince(inicio)
                self.aviso = self.equipos.count <= 1
                    ? "No apareció ningún equipo. Si el teléfono preguntó por la red local, tocá Permitir y escaneá de nuevo (también se activa en Ajustes → Privacidad → Red local)."
                    : "\(self.equipos.count) equipos en \(String(format: "%.1f", s).replacingOccurrences(of: ".", with: ",")) s"
            }
            self.corriendo = false
        }
    }

    nonisolated static func explorar(_ ip: String, servicios: Bool, yo: String) async -> Equipo? {
        var abiertos: [Int] = [], ms: Double? = nil, esta = ip == yo
        await withTaskGroup(of: (Int, Toque).self) { g in
            for p in PRIMEROS { g.addTask { (p, await tocar(ip, p)) } }
            for await (p, r) in g {
                switch r {
                case .abierto(let t): abiertos.append(p); esta = true; ms = min(ms ?? t, t)
                case .rechazado(let t): esta = true; ms = min(ms ?? t, t)
                case .nada: break
                }
            }
        }
        guard esta else { return nil }
        if servicios {
            await withTaskGroup(of: (Int, Toque).self) { g in
                for p in PUERTOS where !PRIMEROS.contains(p) { g.addTask { (p, await tocar(ip, p, espera: 1.0)) } }
                for await (p, r) in g { if case .abierto = r { abiertos.append(p) } }
            }
        }
        var e = Equipo(ip: ip)
        e.puertos = abiertos.sorted(); e.ms = ms
        e.nombre = await nombreDNS(ip)
        if let w = [80, 8080, 8000, 9000].first(where: { abiertos.contains($0) }) { e.web = await tituloWeb(ip, w) }
        e.tipo = tipoDe(e, yo: yo)
        return e
    }

    // MARK: el widget

    var lleno: Bool { fijados.count >= Fijados.maximo }
    func estaFijado(_ ip: String) -> Bool { fijados.contains { $0.ip == ip } }

    /// el equipo de la ficha: el del último escaneo o, si no está (se abrió desde el widget), el que quedó guardado
    func equipo(_ ip: String) -> Equipo? {
        if let e = equipos.first(where: { $0.ip == ip }) { return e }
        guard let f = fijados.first(where: { $0.ip == ip }) else { return nil }
        return Equipo(ip: f.ip, nombre: f.nombre, web: f.web, puertos: f.puertos, ms: nil, tipo: f.tipo)
    }

    func fijar(_ e: Equipo) {
        guard !estaFijado(e.ip), !lleno else { return }
        fijados.append(EquipoFijo(ip: e.ip, titulo: EquipoFijo.tituloCorto(ip: e.ip, tipo: e.tipo, nombre: e.nombre), tipo: e.tipo, nombre: e.nombre, web: e.web, puertos: e.puertos))
        guardar()
        Task { await probarFijados(solo: e.ip) }
    }

    func sacar(_ ip: String) { fijados.removeAll { $0.ip == ip }; guardar() }
    func sacar(_ i: IndexSet) { fijados.remove(atOffsets: i); guardar() }
    func mover(_ i: IndexSet, _ a: Int) { fijados.move(fromOffsets: i, toOffset: a); guardar() }

    func renombrar(_ ip: String, _ titulo: String) {
        let t = titulo.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let i = fijados.firstIndex(where: { $0.ip == ip }), fijados[i].titulo != t else { return }
        let f = fijados[i]
        fijados[i].titulo = t.isEmpty ? EquipoFijo.tituloCorto(ip: f.ip, tipo: f.tipo, nombre: f.nombre) : String(t.prefix(24))
        guardar()
    }

    /// lo que cambió el widget mientras la app no estaba a la vista
    func releer() { fijados = Fijados.lista(); resultados = Fijados.resultados() }

    func probarFijados(solo: String? = nil) async {
        probando = true
        await Fijados.probar(solo: solo)
        resultados = Fijados.resultados()
        probando = false
        avisarWidget()
    }

    private func guardar() {
        Fijados.guardar(fijados)
        resultados = Fijados.resultados()
        avisarWidget()
    }

    private func avisarWidget() {
        WidgetCenter.shared.reloadAllTimelines()
        if #available(iOS 18.0, *) { ControlCenter.shared.reloadAllControls() }
    }

    // la lista para Excel (separada por punto y coma, como la de la compu)
    func csv() -> String {
        var L = [["IP", "Nombre", "Qué es", "Página", "Servicios", "Respuesta (ms)"]]
        for r in equipos { L.append([r.ip, r.nombre, TIPN[r.tipo] ?? "Otro", r.web, r.puertos.map(String.init).joined(separator: " "), r.ms.map { String(Int($0.rounded())) } ?? ""]) }
        return "\u{FEFF}" + L.map { $0.map { "\"" + $0.replacingOccurrences(of: "\"", with: "\"\"") + "\"" }.joined(separator: ";") }.joined(separator: "\r\n")
    }
}
