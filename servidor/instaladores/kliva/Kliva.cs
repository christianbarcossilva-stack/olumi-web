// Kliva.exe: abre Kliva en su propia ventana (Christian, 17/12: «los programas que se descargan tienen que abrirse como programa, no en el
// navegador»). Kliva ya está andando como servicio de Windows; esto solo lo muestra, con la ventana sin pestañas de Edge (viene con Windows)
// o de Chrome. Lo compila windows.ps1 con el compilador de .NET que ya trae Windows.
using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Net.Sockets;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Kliva")]
[assembly: AssemblyProduct("Kliva")]
[assembly: AssemblyCompany("Unity Tech")]
[assembly: AssemblyCopyright("© 2026 Unity Tech")]

static class Kliva {
  const string Url = "http://localhost:8088/";

  static bool Contesta() {
    try { using (var c = new TcpClient()) return c.ConnectAsync("127.0.0.1", 8088).Wait(1000); } catch { return false; }
  }

  // recién prendida la compu el servicio puede tardar unos segundos
  static bool Espera(int segundos) {
    for (var r = Stopwatch.StartNew(); r.Elapsed.TotalSeconds < segundos; Thread.Sleep(300)) if (Contesta()) return true;
    return false;
  }

  static string Programa(string exe) {
    foreach (var raiz in new[] { Registry.CurrentUser, Registry.LocalMachine })
      using (var k = raiz.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + exe)) {
        var ruta = k == null ? null : k.GetValue(null) as string;
        if (ruta != null && File.Exists(ruta = ruta.Trim('"'))) return ruta;
      }
    return null;
  }

  [STAThread]
  static void Main() {
    if (!Espera(20)) {
      if (MessageBox.Show("Kliva no está andando en esta computadora.\n\n¿Lo pongo en marcha ahora?", "Kliva", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
      try { Process.Start(new ProcessStartInfo("sc.exe", "start Kliva") { Verb = "runas", UseShellExecute = true, WindowStyle = ProcessWindowStyle.Hidden }); } catch (Win32Exception) { return; }
      if (!Espera(30)) { MessageBox.Show("Kliva no arrancó. Reiniciá la computadora; si sigue igual, instalalo de nuevo: los datos no se borran.", "Kliva", MessageBoxButtons.OK, MessageBoxIcon.Error); return; }
    }
    var navegador = Programa("msedge.exe") ?? Programa("chrome.exe");
    if (navegador == null) { Process.Start(new ProcessStartInfo(Url) { UseShellExecute = true }); return; }
    Process.Start(new ProcessStartInfo(navegador, "--app=" + Url + " --window-size=1280,820 --no-first-run --no-default-browser-check --disable-features=Translate") { UseShellExecute = false });
  }
}
