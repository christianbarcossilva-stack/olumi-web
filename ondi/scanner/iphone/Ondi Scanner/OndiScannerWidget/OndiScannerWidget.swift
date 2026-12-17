import SwiftUI
import WidgetKit

// El widget de Ondi Scanner: los equipos fijados en la app, cada uno con su punto, sus milisegundos y cómo respondió.
// El botón «Ping» los prueba en el momento sin abrir la app. Sin el botón, iOS lo actualiza cuando quiere (cada 15 minutos o más).
// Solo prueba los equipos de la red en la que está el teléfono.

struct Entrada: TimelineEntry {
    let date: Date
    let equipos: [EquipoFijo]
    let resultados: [String: Resultado]

    static func actual(_ d: Date = Date()) -> Entrada { Entrada(date: d, equipos: Fijados.lista(), resultados: Fijados.resultados()) }
}

struct Proveedor: TimelineProvider {
    func placeholder(in context: Context) -> Entrada { .ejemplo }

    func getSnapshot(in context: Context, completion: @escaping (Entrada) -> Void) {
        // en la galería de widgets se ven equipos inventados
        completion(context.isPreview ? .ejemplo : .actual())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<Entrada>) -> Void) {
        Task {
            let l = Fijados.lista()
            if !l.isEmpty && Fijados.hayQueProbar(l, Fijados.resultados()) { await Fijados.probar() }
            let e = Entrada.actual()
            var entradas = [e]
            // si iOS tarda en volver a pedirlo, a los 30 minutos los puntos se apagan solos
            if let u = Fijados.ultimaPrueba(e.equipos, e.resultados) {
                entradas.append(Entrada(date: u.addingTimeInterval(Resultado.vigencia + 1), equipos: e.equipos, resultados: e.resultados))
            }
            completion(Timeline(entries: entradas, policy: .after(Date().addingTimeInterval(15 * 60))))
        }
    }
}

struct WidgetScanner: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "OndiScannerPing", provider: Proveedor()) { VistaScanner(e: $0) }
            .configurationDisplayName("Ping de Ondi Scanner")
            .description("Tus equipos de la red: en línea o sin respuesta, con sus milisegundos. Tocá Ping para probarlos ya.")
            .supportedFamilies([.systemSmall, .systemMedium])
    }
}

@main
struct OndiScannerWidgets: WidgetBundle {
    var body: some Widget {
        WidgetScanner()
        if #available(iOS 18.0, *) { ControlPing() }
    }
}

// MARK: - vistas

struct VistaScanner: View {
    @Environment(\.widgetFamily) private var familia
    let e: Entrada

    private var lista: [EquipoFijo] { Array(e.equipos.prefix(familia == .systemMedium ? Fijados.maximo : Fijados.enChico)) }
    /// el chico es un solo toque: abre la ficha si hay un equipo, o la lista «En el widget»
    private var enlace: URL { lista.count == 1 ? lista[0].enlace : URL(string: "ondiscanner://widget")! }

    var body: some View {
        Group {
            if lista.isEmpty { Vacio() }
            else if familia == .systemMedium { Mediano(lista: lista, e: e) }
            else { Chico(lista: lista, e: e) }
        }
        .widgetURL(enlace)
        .containerBackground(for: .widget) { EstiloScanner.fondo }
    }
}

/// el logo: el radar de Ondi en grafito con el punto aguamarina (el ícono de la app)
private struct Logo: View {
    var body: some View {
        Image("logo-scanner").resizable().frame(width: 18, height: 18)
            .clipShape(RoundedRectangle(cornerRadius: 5, style: .continuous))
            .accessibilityLabel("Ondi Scanner")
    }
}

private struct BotonPing: View {
    var body: some View {
        Button(intent: PingIntent()) {
            HStack(spacing: 4) {
                Icono(nombre: "a-ping", tam: 12)
                Text("Ping").font(.system(size: 12, weight: .semibold))
            }
            .foregroundStyle(EstiloScanner.sobreAgua)
            .padding(.horizontal, 10)
            .frame(height: 24)
            .background(Capsule().fill(EstiloScanner.agua))
        }
        .buttonStyle(.plain)
        .widgetAccentable()
        .accessibilityLabel("Hacer ping a los equipos")
    }
}

/// «Probado 05:40»; si falta el permiso de red local, eso
private struct Pie: View {
    let lista: [EquipoFijo]
    let e: Entrada
    var body: some View {
        let rs = lista.compactMap { e.resultados[$0.ip] }
        Group {
            if rs.contains(where: { $0.estado == .sinPermiso }) { Text("Falta el permiso") }
            else if let u = Fijados.ultimaPrueba(lista, e.resultados) { Text(textoProbado(u, ahora: e.date)) }
            else { Text("Tocá Ping") }
        }
        .font(.system(size: 10, weight: .medium))
        .foregroundStyle(EstiloScanner.tenue)
        .lineLimit(1)
        .invalidatableContent()
    }
}

private struct Fila: View {
    let f: EquipoFijo
    let r: Resultado?
    let ahora: Date
    var conIcono = false
    var body: some View {
        HStack(spacing: 7) {
            if conIcono { Icono(nombre: icono(tipo: f.tipo), tam: 15).foregroundStyle(EstiloScanner.tenue) }
            VStack(alignment: .leading, spacing: 0) {
                Text(f.titulo).font(.system(size: 12, weight: .semibold)).foregroundStyle(EstiloScanner.tinta)
                Text(textoCompleto(r)).font(.system(size: 10, weight: .medium)).foregroundStyle(EstiloScanner.tenue)
                    .invalidatableContent()
            }
            .lineLimit(1)
            .minimumScaleFactor(0.85)
            Spacer(minLength: 0)
            Punto(r: r, ahora: ahora, tam: 9).widgetAccentable()
        }
        .accessibilityElement(children: .combine)
    }
}

private struct Chico: View {
    let lista: [EquipoFijo]
    let e: Entrada
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack { Logo(); Spacer(minLength: 4); BotonPing() }
            Spacer(minLength: 4)
            VStack(alignment: .leading, spacing: 5) {
                ForEach(lista) { f in Fila(f: f, r: e.resultados[f.ip], ahora: e.date) }
            }
            Spacer(minLength: 4)
            Pie(lista: lista, e: e)
        }
    }
}

private struct Mediano: View {
    let lista: [EquipoFijo]
    let e: Entrada
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 6) {
                Logo()
                Text("Ondi Scanner").font(.system(size: 12, weight: .semibold)).foregroundStyle(EstiloScanner.tinta).lineLimit(1)
                Spacer(minLength: 4)
                Pie(lista: lista, e: e)
                BotonPing()
            }
            Spacer(minLength: 6)
            Grid(alignment: .leading, horizontalSpacing: 14, verticalSpacing: 6) {
                ForEach(0..<((lista.count + 1) / 2), id: \.self) { i in
                    GridRow {
                        celda(lista[2 * i])
                        if 2 * i + 1 < lista.count { celda(lista[2 * i + 1]) } else { Color.clear.gridCellUnsizedAxes([.horizontal, .vertical]) }
                    }
                }
            }
            Spacer(minLength: 0)
        }
    }

    private func celda(_ f: EquipoFijo) -> some View {
        Link(destination: f.enlace) { Fila(f: f, r: e.resultados[f.ip], ahora: e.date, conIcono: true) }
            .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct Vacio: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Logo()
            Spacer(minLength: 0)
            Text("Sin equipos").font(.system(size: 13, weight: .semibold)).foregroundStyle(EstiloScanner.tinta)
            Text("Abrí la ficha de un equipo en Ondi Scanner y tocá «Fijar en el widget».")
                .font(.system(size: 11)).foregroundStyle(EstiloScanner.tenue).fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

// MARK: - equipos inventados (galería y vistas previas)

extension Entrada {
    static var ejemplo: Entrada {
        let ahora = Date()
        let eq = [
            EquipoFijo(ip: "192.168.1.1", titulo: "Router", tipo: "router"),
            EquipoFijo(ip: "192.168.1.20", titulo: "Grabador", tipo: "camara"),
            EquipoFijo(ip: "192.168.1.2", titulo: "Switch del rack", tipo: "switch"),
            EquipoFijo(ip: "192.168.1.64", titulo: "Cámara .64", tipo: "camara"),
            EquipoFijo(ip: "192.168.1.3", titulo: "Access point", tipo: "ap"),
            EquipoFijo(ip: "192.168.1.30", titulo: "Impresora .30", tipo: "impresora"),
        ]
        let r: [String: Resultado] = [
            "192.168.1.1": Resultado(estado: .enLinea, ms: 2, via: .ping, fecha: ahora),
            "192.168.1.20": Resultado(estado: .enLinea, ms: 6, via: .puerto(554), fecha: ahora),
            "192.168.1.2": Resultado(estado: .caido, fecha: ahora),
            "192.168.1.64": Resultado(estado: .enLinea, ms: 11, via: .ping, fecha: ahora),
            "192.168.1.3": Resultado(estado: .enLinea, ms: 4, via: .puerto(443), fecha: ahora),
        ]
        return Entrada(date: ahora, equipos: eq, resultados: r)
    }
}

#Preview("Chico", as: .systemSmall) { WidgetScanner() } timeline: {
    Entrada.ejemplo
    Entrada(date: .now, equipos: Array(Entrada.ejemplo.equipos.prefix(1)), resultados: [:])
    Entrada(date: .now, equipos: [], resultados: [:])
}

#Preview("Mediano", as: .systemMedium) { WidgetScanner() } timeline: {
    Entrada.ejemplo
    Entrada(date: .now, equipos: Array(Entrada.ejemplo.equipos.prefix(2)), resultados: Entrada.ejemplo.resultados)
}
