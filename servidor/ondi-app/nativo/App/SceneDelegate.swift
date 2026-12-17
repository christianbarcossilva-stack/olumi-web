import UIKit
import Capacitor

// Desde el SDK de iOS 27, una app sin escenas (UIScene) no arranca: «UIScene life cycle is required».
// La pantalla sale de Main.storyboard (lo dice UIApplicationSceneManifest en Info.plist), y los enlaces
// que abren la app (ondi:// del widget o https) se le pasan a Capacitor como antes lo hacía el AppDelegate.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        if let url = connectionOptions.urlContexts.first?.url { abrir(url) }
        if let actividad = connectionOptions.userActivities.first { seguir(actividad) }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        if let url = URLContexts.first?.url { abrir(url) }
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) { seguir(userActivity) }

    private func abrir(_ url: URL) {
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: url, options: [:])
    }

    private func seguir(_ actividad: NSUserActivity) {
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, continue: actividad, restorationHandler: { _ in })
    }
}
