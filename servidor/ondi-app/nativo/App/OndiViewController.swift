import UIKit
import Capacitor

/// La pantalla de la app: la de Capacitor, más el puente con el widget y el fondo de Ondi
/// (blanco de etiqueta de día, grafito del rack de noche), así no hay un destello de otro color al abrir.
class OndiViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(OndiWidgetPlugin())
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        let fondo = UIColor { rasgos in
            rasgos.userInterfaceStyle == .dark
                ? UIColor(red: 0x14 / 255, green: 0x17 / 255, blue: 0x1A / 255, alpha: 1)
                : UIColor(red: 0xF4 / 255, green: 0xF5 / 255, blue: 0xF2 / 255, alpha: 1)
        }
        view.backgroundColor = fondo
        webView?.isOpaque = false
        webView?.backgroundColor = fondo
        webView?.scrollView.backgroundColor = fondo
    }
}
