import AppIntents
import WidgetKit

/// Al mantener apretado el widget → «Editar widget» → Cliente: todos o uno. La lista sale del último resumen que dejó la app.
struct ClienteEntidad: AppEntity {
    static var typeDisplayRepresentation: TypeDisplayRepresentation { "Cliente" }
    static var defaultQuery: ClienteConsulta { ClienteConsulta() }
    static let todos = ClienteEntidad(id: OndiResumen.todos, nombre: "Todos los clientes")

    var id: String
    var nombre: String
    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(nombre)") }
}

struct ClienteConsulta: EntityQuery {
    func entities(for identifiers: [ClienteEntidad.ID]) async throws -> [ClienteEntidad] {
        let todas = opciones()
        return identifiers.compactMap { id in todas.first { $0.id == id } }
    }

    func suggestedEntities() async throws -> [ClienteEntidad] { opciones() }

    func defaultResult() async -> ClienteEntidad? { .todos }

    private func opciones() -> [ClienteEntidad] {
        [.todos] + (OndiResumen.leer()?.sitios.map { ClienteEntidad(id: $0.id, nombre: $0.nombre) } ?? [])
    }
}

struct ElegirCliente: WidgetConfigurationIntent {
    static var title: LocalizedStringResource { "Elegir cliente" }
    static var description: IntentDescription { "Qué cliente muestra el widget de Ondi." }

    @Parameter(title: "Cliente")
    var cliente: ClienteEntidad?
}
