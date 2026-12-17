// swift-tools-version: 5.9
// Ondi Scanner para iPhone y iPad. Es un «App Playground»: se abre con Xcode (o Swift Playgrounds en el iPad)
// y desde Xcode se prueba en el teléfono y se sube al App Store (Product → Archive).
// Equipo de Apple: el de Unity Tech (BK488K7F9V). Xcode crea solo el identificador de la app la primera vez.
// DESDE LA 1.1 NO SE USA: lo reemplaza «Ondi Scanner/Ondi Scanner.xcodeproj» (con el widget). Queda solo como historia.

import PackageDescription
import AppleProductTypes

let package = Package(
    name: "Ondi Scanner",
    platforms: [
        .iOS("16.0")
    ],
    products: [
        .iOSApplication(
            name: "Ondi Scanner",
            targets: ["AppModule"],
            bundleIdentifier: "uy.unitytech.ondiscanner",
            teamIdentifier: "BK488K7F9V",
            displayVersion: "1.0",
            bundleVersion: "1",
            appIcon: .asset("AppIcon"),
            accentColor: .asset("AccentColor"),
            supportedDeviceFamilies: [
                .pad,
                .phone
            ],
            supportedInterfaceOrientations: [
                .portrait,
                .landscapeRight,
                .landscapeLeft,
                .portraitUpsideDown(.when(deviceFamilies: [.pad]))
            ],
            capabilities: [
                .localNetwork(purposeString: "Ondi Scanner recorre la red wifi a la que está conectado el teléfono para mostrarte los equipos que hay: cámaras, grabadores, routers, impresoras y computadoras. Lo que encuentra queda en el teléfono.")
            ],
            appCategory: .utilities
        )
    ],
    targets: [
        .executableTarget(
            name: "AppModule",
            path: ".",
            resources: [
                .process("Resources")
            ]
        )
    ]
)
