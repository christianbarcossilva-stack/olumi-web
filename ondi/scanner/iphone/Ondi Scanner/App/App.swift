// Ondi Scanner para iPhone y iPad: la pantalla.
import SwiftUI
import UIKit
import UniformTypeIdentifiers

@main
struct OndiScannerApp: App {
    var body: some Scene { WindowGroup { Inicio() } }
}

struct Inicio: View {
    @StateObject private var E = Escaner()
    @State private var filtro = ""
    @State private var busca = ""
    @State private var servicios = true
    @State private var elegido: Equipo?
    @State private var compartir = false
    @Environment(\.scenePhase) private var fase

    var lista: [Equipo] {
        let q = busca.lowercased()
        return E.equipos.filter { (filtro.isEmpty || $0.tipo == filtro) && (q.isEmpty || [$0.ip, $0.nombre, $0.web, TIPN[$0.tipo] ?? ""].joined(separator: " ").lowercased().contains(q)) }
    }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    TextField("192.168.1.0/24", text: $E.red)
                        .font(.system(.title3, design: .monospaced))
                        .keyboardType(.numbersAndPunctuation)
                        .autocorrectionDisabled()
                        .textInputAutocapitalization(.never)
                    Toggle("Buscar servicios", isOn: $servicios)
                    Button(action: { E.escanear(servicios: servicios) }) {
                        Label { Text(E.corriendo ? "Parar" : "Escanear") } icon: { Icono(nombre: E.corriendo ? "a-parar" : "a-buscar", tam: 18) }
                            .frame(maxWidth: .infinity).font(.headline)
                    }
                    .buttonStyle(.borderedProminent).tint(E.corriendo ? Color.red : Color.accentColor)
                    if E.corriendo { ProgressView(value: Double(E.hechos), total: Double(max(E.total, 1))) { Text("Recorriendo \(E.hechos) de \(E.total) direcciones…").font(.footnote) } }
                    if !E.aviso.isEmpty { Text(E.aviso).font(.footnote).foregroundStyle(.secondary) }
                } header: { Text("Red a recorrer") } footer: {
                    if !E.yo.isEmpty { Text("Este teléfono es \(E.yo).") }
                }
                if !E.fijados.isEmpty {
                    Section {
                        ForEach(E.fijados) { f in
                            Button { elegido = E.equipo(f.ip) } label: { FilaWidget(f: f, r: E.resultados[f.ip]) }.buttonStyle(.plain)
                        }
                        .onMove { E.mover($0, $1) }
                        .onDelete { E.sacar($0) }
                        Button { Task { await E.probarFijados() } } label: {
                            Label { Text(E.probando ? "Probando…" : "Hacer ping a todos") } icon: { Icono(nombre: "a-ping", tam: 18) }
                        }
                        .disabled(E.probando)
                    } header: {
                        HStack { Text("En el widget"); Spacer(); EditButton() }
                    } footer: {
                        if E.resultados.values.contains(where: { $0.estado == .sinPermiso }) {
                            Text("Falta el permiso de red local: activalo en Ajustes → Privacidad y seguridad → Red local → Ondi Scanner.")
                        } else {
                            Text("El widget chico muestra los 3 primeros y el mediano, hasta 6. Para ordenarlos, tocá Editar. Solo se prueban en la red en la que está el teléfono.")
                        }
                    }
                }
                if !E.equipos.isEmpty {
                    Section {
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 8) {
                                Chip(texto: "Todos", n: E.equipos.count, on: filtro.isEmpty) { filtro = "" }
                                ForEach(ORDEN_TIPOS, id: \.self) { k in
                                    let n = E.equipos.filter { $0.tipo == k }.count
                                    if n > 0 { Chip(texto: TIPP[k] ?? k, n: n, on: filtro == k) { filtro = filtro == k ? "" : k } }
                                }
                            }.padding(.vertical, 2)
                        }
                        .listRowInsets(EdgeInsets(top: 6, leading: 12, bottom: 6, trailing: 12))
                        ForEach(lista) { e in Button { elegido = e } label: { Fila(e: e) }.buttonStyle(.plain) }
                    } header: { Text("Equipos") }
                }
                Section {
                    Link(destination: URL(string: "https://unitytech.uy/ondi/?desde=scanner-ios")!) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("¿Se cayó una cámara a las 3 de la mañana?").font(.subheadline.weight(.semibold))
                            Text("Ondi vigila estos equipos todo el día, te avisa al momento y te muestra el sitio en una maqueta 3D.").font(.footnote).foregroundStyle(.secondary)
                        }
                    }
                } footer: {
                    Text("El iPhone no deja que las apps vean la MAC ni el fabricante de los equipos. Para eso, Ondi Scanner para Windows o Mac.")
                }
            }
            .searchable(text: $busca, prompt: "Buscar IP, nombre o tipo")
            .navigationTitle("Ondi Scanner")
            .toolbar {
                if !E.equipos.isEmpty {
                    ToolbarItem(placement: .primaryAction) {
                        ShareLink(item: ArchivoCSV(texto: E.csv()), preview: SharePreview("Lista de equipos")) { Icono(nombre: "a-compartir", tam: 20).accessibilityLabel("Compartir la lista") }
                    }
                }
            }
            .sheet(item: $elegido) { e in Ficha(e: e, E: E).presentationDetents([.medium, .large]) }
            .onChange(of: fase) { f in if f == .active { E.leerRed(); E.releer() } }
            // desde el widget: ondiscanner://equipo/192.168.1.1 abre su ficha; ondiscanner://widget, la lista «En el widget»
            .onOpenURL { u in
                guard u.scheme == "ondiscanner" else { return }
                E.releer()
                elegido = u.host == "equipo" ? E.equipo(u.lastPathComponent) : nil
            }
        }
    }
}

struct Chip: View {
    let texto: String, n: Int, on: Bool, accion: () -> Void
    var body: some View {
        Button(action: accion) {
            HStack(spacing: 4) { Text(texto); Text("\(n)").foregroundStyle(.secondary) }
                .font(.subheadline).padding(.horizontal, 12).padding(.vertical, 6)
                .background(Capsule().fill(on ? Color.accentColor.opacity(0.18) : Color(.secondarySystemBackground)))
                .overlay(Capsule().stroke(on ? Color.accentColor : Color(.separator), lineWidth: 1))
        }.buttonStyle(.plain)
    }
}

struct Fila: View {
    let e: Equipo
    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            Icono(nombre: icono(tipo: e.tipo)).foregroundStyle(Color.accentColor).frame(width: 26).padding(.top, 2)
            VStack(alignment: .leading, spacing: 3) {
                Text(e.nombre.isEmpty ? (e.web.isEmpty ? "—" : e.web) : e.nombre).font(.body.weight(.semibold)).lineLimit(1)
                Text(TIPN[e.tipo] ?? "Otro").font(.footnote).foregroundStyle(.secondary)
                if !e.puertos.isEmpty { Text(e.puertos.map { QUE[$0] ?? String($0) }.joined(separator: " · ")).font(.caption).foregroundStyle(.secondary).lineLimit(2) }
            }
            Spacer(minLength: 8)
            VStack(alignment: .trailing, spacing: 3) {
                Text(e.ip).font(.system(.subheadline, design: .monospaced))
                if let ms = e.ms { Text("\(Int(ms.rounded())) ms").font(.caption).foregroundStyle(.secondary) }
            }
        }.contentShape(Rectangle())
    }
}

struct Ficha: View {
    let e: Equipo
    @ObservedObject var E: Escaner
    @Environment(\.openURL) private var abrir
    @State private var copiado = ""
    @State private var titulo = ""
    @State private var ping: Resultado?
    @State private var probando = false
    var fijado: Bool { E.estaFijado(e.ip) }
    var resultado: Resultado? { fijado ? E.resultados[e.ip] : ping }
    var webs: [Int] { e.puertos.filter { [80, 443, 8080, 8443, 5000, 5001, 9000].contains($0) } }
    var body: some View {
        NavigationStack {
            List {
                Section {
                    LabeledContent("IP", value: e.ip)
                    LabeledContent("Qué es", value: TIPN[e.tipo] ?? "Otro")
                    if !e.nombre.isEmpty { LabeledContent("Nombre", value: e.nombre) }
                    if !e.web.isEmpty { LabeledContent("Página", value: e.web) }
                    LabeledContent("Servicios", value: e.puertos.isEmpty ? "—" : e.puertos.map { "\(QUE[$0] ?? "") (\($0))" }.joined(separator: ", "))
                    if let ms = e.ms { LabeledContent("Respuesta", value: "\(Int(ms.rounded())) ms") }
                }
                Section {
                    HStack(spacing: 10) {
                        Button(probando ? "Probando…" : "Hacer ping") { Task { await probar() } }.disabled(probando)
                        Spacer()
                        Punto(r: resultado, tam: 10)
                        Text(textoCompleto(resultado)).foregroundStyle(.secondary)
                    }
                    if fijado {
                        TextField("Nombre en el widget", text: $titulo).onSubmit { E.renombrar(e.ip, titulo) }
                        Button("Sacar del widget", role: .destructive) { E.sacar(e.ip) }
                    } else {
                        Button("Fijar en el widget") { E.fijar(e); titulo = E.fijados.last?.titulo ?? "" }.disabled(E.lleno)
                    }
                } header: { Text("Ping y widget") } footer: {
                    if !fijado && E.lleno { Text("El widget ya tiene 6 equipos. Sacá uno desde «En el widget».") }
                    else if let r = resultado, r.estado == .sinPermiso { Text("Falta el permiso de red local: activalo en Ajustes → Privacidad y seguridad → Red local.") }
                    else if let r = resultado { Text(textoProbado(r.fecha)) }
                }
                Section {
                    ForEach(webs, id: \.self) { p in
                        Button("Abrir página" + (webs.count > 1 ? " :\(p)" : "")) {
                            let esq = (p == 443 || p == 8443 || p == 5001) ? "https" : "http"
                            if let u = URL(string: "\(esq)://\(e.ip)" + ((p == 80 || p == 443) ? "" : ":\(p)") + "/") { abrir(u) }
                        }
                    }
                    Button("Copiar IP") { UIPasteboard.general.string = e.ip; copiado = "Copiado: " + e.ip }
                }
                if !copiado.isEmpty { Section { Text(copiado).foregroundStyle(.secondary) } }
            }
            .onAppear { titulo = E.fijados.first { $0.ip == e.ip }?.titulo ?? "" }
            .onDisappear { if fijado { E.renombrar(e.ip, titulo) } }
            .navigationTitle(e.nombre.isEmpty ? (TIPN[e.tipo] ?? "Equipo") : e.nombre)
            .navigationBarTitleDisplayMode(.inline)
        }
    }
}

extension Ficha {
    func probar() async {
        probando = true
        if fijado { await E.probarFijados(solo: e.ip) } else { ping = await Sonda.probar(e.ip) }
        probando = false
    }
}

/// un equipo de la lista «En el widget»: su ícono, su nombre y su IP, y el último ping
struct FilaWidget: View {
    let f: EquipoFijo
    let r: Resultado?
    var body: some View {
        HStack(spacing: 12) {
            Icono(nombre: icono(tipo: f.tipo)).foregroundStyle(Color.accentColor).frame(width: 26)
            VStack(alignment: .leading, spacing: 3) {
                Text(f.titulo).font(.body.weight(.semibold)).lineLimit(1)
                Text(f.ip).font(.system(.footnote, design: .monospaced)).foregroundStyle(.secondary)
            }
            Spacer(minLength: 8)
            VStack(alignment: .trailing, spacing: 3) {
                HStack(spacing: 6) { Punto(r: r); Text(textoEstado(r)).font(.subheadline) }
                if let r { Text((r.via.map { $0.texto + " · " } ?? "") + horaCorta(r.fecha)).font(.caption).foregroundStyle(.secondary) }
            }
        }
        .contentShape(Rectangle())
    }
}

// la lista como archivo .csv para compartir (Archivos, Mail, WhatsApp…)
struct ArchivoCSV: Transferable {
    let texto: String
    static var transferRepresentation: some TransferRepresentation {
        FileRepresentation(exportedContentType: .commaSeparatedText) { a in
            let u = FileManager.default.temporaryDirectory.appendingPathComponent("ondi-scanner.csv")
            try a.texto.data(using: .utf8)!.write(to: u)
            return SentTransferredFile(u)
        }
    }
}
