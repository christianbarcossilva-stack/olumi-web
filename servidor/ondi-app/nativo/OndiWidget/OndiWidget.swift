import SwiftUI
import WidgetKit

// El widget de Ondi: equipos en línea y caídos, alertas abiertas y cámaras sin señal de un cliente (o de todos) y la hora en que se leyó.
// Lee el resumen que deja la app en el grupo compartido; no se conecta a la red (ver el LEEME: por qué así).

struct Entrada: TimelineEntry {
    let date: Date
    let resumen: OndiResumen?
    let clienteId: String?
    var viejo = false          // pasó más de una hora desde que la app leyó los datos
}

struct Proveedor: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> Entrada { Entrada(date: .now, resumen: .ejemplo, clienteId: nil) }

    func snapshot(for configuration: ElegirCliente, in context: Context) async -> Entrada {
        // en la galería de widgets se ven datos inventados, nunca los de un cliente
        context.isPreview ? placeholder(in: context) : entrada(configuration, .now)
    }

    func timeline(for configuration: ElegirCliente, in context: Context) async -> Timeline<Entrada> {
        let ahora = Date.now, e = entrada(configuration, ahora)
        guard let r = e.resumen, !e.viejo else { return Timeline(entries: [e], policy: .never) }
        // a la hora de leído se marca como desactualizado; la app lo redibuja cada vez que lee datos nuevos
        let vence = r.fecha.addingTimeInterval(3600)
        return Timeline(entries: [e, Entrada(date: vence, resumen: r, clienteId: e.clienteId, viejo: true)], policy: .never)
    }

    private func entrada(_ c: ElegirCliente, _ d: Date) -> Entrada {
        let r = OndiResumen.leer()
        return Entrada(date: d, resumen: r, clienteId: c.cliente?.id, viejo: r.map { d.timeIntervalSince($0.fecha) > 3600 } ?? false)
    }
}

struct OndiWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "OndiWidget", intent: ElegirCliente.self, provider: Proveedor()) { OndiWidgetVista(e: $0) }
            .configurationDisplayName("Ondi")
            .description("Equipos en línea y caídos, alertas abiertas y cámaras sin señal de un cliente o de todos.")
            .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

@main
struct OndiWidgets: WidgetBundle {
    var body: some Widget { OndiWidget() }
}

// MARK: - vistas

struct OndiWidgetVista: View {
    @Environment(\.widgetFamily) private var familia
    let e: Entrada

    private var c: OndiResumen.Cuenta? { e.resumen?.cuenta(e.clienteId) }
    private var enlace: URL {
        guard let id = c?.sitioId, let s = id.addingPercentEncoding(withAllowedCharacters: .alphanumerics) else { return URL(string: "ondi://panel")! }
        return URL(string: "ondi://sitio/" + s)!
    }
    private var pantallaInicio: Bool { familia == .systemSmall || familia == .systemMedium }

    var body: some View {
        Group {
            if let c, let r = e.resumen {
                switch familia {
                case .systemMedium: Mediano(c: c, r: r, viejo: e.viejo)
                case .accessoryCircular: Circular(c: c)
                case .accessoryRectangular: Rectangular(c: c)
                case .accessoryInline: Linea(c: c)
                default: Chico(c: c, r: r, viejo: e.viejo)
                }
            } else {
                Vacio(chico: pantallaInicio)
            }
        }
        .widgetURL(enlace)
        .containerBackground(for: .widget) {
            if pantallaInicio {
                ZStack(alignment: .top) { Estilo.fondo; Cinta().frame(height: 3) }
            } else {
                Color.clear
            }
        }
    }
}

private func n(_ v: Int?) -> String { v.map { $0.formatted() } ?? "—" }

/// «Leído 14:32»; «Desactualizado · 14:32» en amarillo si pasó más de una hora
private struct Pie: View {
    let r: OndiResumen
    let viejo: Bool
    var body: some View {
        HStack(spacing: 0) {
            if viejo { Circle().fill(Estilo.amarillo).frame(width: 5, height: 5).padding(.trailing, 3) }
            Text(viejo ? "Desactualizado · " : "Leído ")   // «Demostración» ya figura arriba, en el encabezado
            Text(r.fecha, style: .time)
        }
        .font(.system(size: 10, weight: .medium))
        .foregroundStyle(Estilo.tenue)
        .lineLimit(1)
    }
}

private struct Encabezado: View {
    let nombre: String
    var body: some View {
        HStack(spacing: 6) {
            Image("logo-ondi").resizable().frame(width: 16, height: 16).clipShape(RoundedRectangle(cornerRadius: 4, style: .continuous))
            Text(nombre).font(.system(size: 12, weight: .semibold)).foregroundStyle(Estilo.tinta).lineLimit(1)
            Spacer(minLength: 0)
        }
    }
}

/// un dato chico con su ícono: alertas abiertas, cámaras sin señal
private struct Dato: View {
    let icono: String
    let valor: Int?
    let color: Color
    var body: some View {
        HStack(spacing: 3) {
            Icono(nombre: icono, tam: 13).foregroundStyle((valor ?? 0) > 0 ? color : Estilo.tenue)
            Text(n(valor)).font(Estilo.numero(15)).foregroundStyle(Estilo.tinta)
        }
    }
}

private struct Chico: View {
    let c: OndiResumen.Cuenta
    let r: OndiResumen
    let viejo: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Encabezado(nombre: c.nombre)
            Spacer(minLength: 2)
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(n(c.enLinea)).font(Estilo.numero(38)).foregroundStyle(Estilo.tinta).minimumScaleFactor(0.6).lineLimit(1)
                Text("en línea").font(.system(size: 11, weight: .medium)).foregroundStyle(Estilo.tenue)
            }
            HStack(spacing: 4) {
                Boca(color: (c.caidos ?? 0) > 0 ? Estilo.rojo : Estilo.verde, tam: 14).foregroundStyle(Estilo.tenue)
                Text((c.caidos ?? 0) == 1 ? "1 caído" : "\(n(c.caidos)) caídos")
                    .font(.system(size: 12, weight: .semibold)).foregroundStyle((c.caidos ?? 0) > 0 ? Estilo.rojo : Estilo.tenue)
            }
            Spacer(minLength: 4)
            HStack(spacing: 12) {
                Dato(icono: "ic-campana", valor: c.alertas, color: Estilo.amarillo)
                Dato(icono: "ic-cctv", valor: c.camaras, color: Estilo.rojo)
            }
            Spacer(minLength: 4)
            Pie(r: r, viejo: viejo)
        }
    }
}

/// una medida de la grilla del mediano: número grande, qué es, y su color de estado
private struct Medida: View {
    let icono: String?
    let valor: Int?
    let texto: String
    let color: Color
    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            HStack(spacing: 4) {
                if let icono { Icono(nombre: icono, tam: 12).foregroundStyle((valor ?? 0) > 0 ? color : Estilo.tenue) }
                else { Boca(color: color, tam: 13).foregroundStyle(Estilo.tenue) }
                Text(texto).font(.system(size: 10, weight: .medium)).foregroundStyle(Estilo.tenue).lineLimit(1).minimumScaleFactor(0.8)
            }
            Text(n(valor)).font(Estilo.numero(24)).foregroundStyle(Estilo.tinta).lineLimit(1).minimumScaleFactor(0.6)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 8).padding(.vertical, 6)
        .background(RoundedRectangle(cornerRadius: 4, style: .continuous).fill(Estilo.tarjeta))
        .overlay(RoundedRectangle(cornerRadius: 4, style: .continuous).strokeBorder(Estilo.linea, lineWidth: 0.5))
    }
}

private struct Mediano: View {
    let c: OndiResumen.Cuenta
    let r: OndiResumen
    let viejo: Bool
    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 0) {
                Encabezado(nombre: c.nombre)
                Spacer(minLength: 4)
                Text(c.enOrden ? "Todo en orden" : (c.caidos ?? 0) > 0 ? "Hay equipos caídos" : "Revisá las alertas")
                    .font(.system(size: 15, weight: .semibold)).foregroundStyle(c.enOrden ? Estilo.verde : (c.caidos ?? 0) > 0 ? Estilo.rojo : Estilo.tinta)
                    .lineLimit(2).minimumScaleFactor(0.8)
                Text(r.empresa).font(.system(size: 11)).foregroundStyle(Estilo.tenue).lineLimit(1)
                Spacer(minLength: 4)
                Pie(r: r, viejo: viejo)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Grid(horizontalSpacing: 6, verticalSpacing: 6) {
                GridRow {
                    Medida(icono: nil, valor: c.enLinea, texto: "En línea", color: Estilo.verde)
                    Medida(icono: nil, valor: c.caidos, texto: "Caídos", color: (c.caidos ?? 0) > 0 ? Estilo.rojo : Estilo.verde)
                }
                GridRow {
                    Link(destination: URL(string: "ondi://alertas")!) { Medida(icono: "ic-campana", valor: c.alertas, texto: "Alertas", color: Estilo.amarillo) }
                    Medida(icono: "ic-cctv", valor: c.camaras, texto: "Sin señal", color: Estilo.rojo)
                }
            }
            .frame(width: 176)
        }
    }
}

private struct Circular: View {
    let c: OndiResumen.Cuenta
    var body: some View {
        ZStack {
            AccessoryWidgetBackground()
            VStack(spacing: 0) {
                Icono(nombre: "ic-radar", tam: 12).widgetAccentable()
                Text(n(c.caidos)).font(Estilo.numero(20)).minimumScaleFactor(0.5)
                Text("caídos").font(.system(size: 8, weight: .medium))
            }
        }
    }
}

private struct Rectangular: View {
    let c: OndiResumen.Cuenta
    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            HStack(spacing: 4) { Icono(nombre: "ic-radar", tam: 11).widgetAccentable(); Text(c.nombre).font(.system(size: 12, weight: .semibold)).lineLimit(1) }
            Text("\(n(c.enLinea)) en línea · \(n(c.caidos)) caídos").font(.system(size: 12)).lineLimit(1).minimumScaleFactor(0.8)
            Text("\(n(c.alertas)) alertas · \(n(c.camaras)) cám. sin señal").font(.system(size: 12)).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct Linea: View {
    let c: OndiResumen.Cuenta
    var body: some View {
        Text(c.enOrden ? "Ondi: todo en orden" : "Ondi: \(n(c.caidos)) caídos · \(n(c.alertas)) alertas")
    }
}

private struct Vacio: View {
    let chico: Bool
    var body: some View {
        if chico {
            VStack(alignment: .leading, spacing: 6) {
                Encabezado(nombre: "Ondi")
                Spacer(minLength: 0)
                Text("Abrí Ondi y entrá a tu cuenta para ver tu red acá.").font(.system(size: 12, weight: .medium)).foregroundStyle(Estilo.tinta)
                Text("O mirá la demostración.").font(.system(size: 11)).foregroundStyle(Estilo.tenue)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            Text("Abrí Ondi").font(.system(size: 12, weight: .semibold))
        }
    }
}

// MARK: - vistas previas (datos inventados)

#Preview("Chico", as: .systemSmall) { OndiWidget() } timeline: {
    Entrada(date: .now, resumen: .ejemplo, clienteId: "ej-1")
    Entrada(date: .now, resumen: .ejemplo, clienteId: "ej-2", viejo: true)
    Entrada(date: .now, resumen: nil, clienteId: nil)
}

#Preview("Mediano", as: .systemMedium) { OndiWidget() } timeline: {
    Entrada(date: .now, resumen: .ejemplo, clienteId: nil)
    Entrada(date: .now, resumen: .ejemplo, clienteId: "ej-2")
}

#Preview("Bloqueada", as: .accessoryRectangular) { OndiWidget() } timeline: {
    Entrada(date: .now, resumen: .ejemplo, clienteId: nil)
}
