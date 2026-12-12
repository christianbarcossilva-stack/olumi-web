/* Sonidos de edición, comunes a las apps de Unity Tech (Ondi, Olumi, Kliva, el motor 3D).
   Se arman en el navegador con Web Audio, sin archivos: los mismos del video de presentación.
   Uso: UTsonido.tocar('equipo' | 'cable' | 'saca' | 'clic' | 'listo' | 'no'); UTsonido.on(); UTsonido.poner(true|false).
   Se prende o apaga para la persona en ese equipo (se guarda en el navegador) y nunca suena sin un toque antes. */
(() => {
  if (window.UTsonido) return;
  const CLAVE = 'ut-sonido', VOL = 0.32;
  let ac = null, sal = null, ruidoB = null, ultimo = {};
  const on = () => { try { return localStorage.getItem(CLAVE) !== '0'; } catch (e) { return true; } };
  const abrir = () => {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    try { ac = new C(); } catch (e) { return null; }
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    sal = ac.createGain(); sal.gain.value = VOL; sal.connect(comp); comp.connect(ac.destination);
    ruidoB = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate); const d = ruidoB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ac;
  };
  // piezas: un tono con golpe y caída, un barrido y un poco de ruido filtrado
  const env = (g, t, a, pico, tau, fin) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pico, t + a); g.gain.setTargetAtTime(0.0001, t + a, tau); return t + (fin || a + tau * 6); };
  function tono(f, t, { pico = 0.5, tau = 0.05, a = 0.004, f2 = 0, arm = 0.18, tipo = 'sine' } = {}) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + tau * 4);
    o.connect(g); g.connect(sal); const fin = env(g, t, a, pico, tau); o.start(t); o.stop(fin);
    if (arm) { const o2 = ac.createOscillator(), g2 = ac.createGain(); o2.frequency.setValueAtTime(f * 2, t); if (f2) o2.frequency.exponentialRampToValueAtTime(f2 * 2, t + tau * 4); o2.connect(g2); g2.connect(sal); env(g2, t, a, pico * arm, tau * 0.6); o2.start(t); o2.stop(fin); }
  }
  function ruido(t, { lo = 1500, hi = 6000, pico = 0.4, tau = 0.004, a = 0.0006, sube = 0 } = {}) {
    const s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = ruidoB; bp.type = 'bandpass'; bp.frequency.value = Math.sqrt(lo * hi); bp.Q.value = Math.max(0.3, Math.sqrt(lo * hi) / (hi - lo));
    s.connect(bp); bp.connect(g); g.connect(sal);
    if (sube) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pico, t + sube); g.gain.linearRampToValueAtTime(0.0001, t + sube + 0.02); s.start(t); s.stop(t + sube + 0.03); return; }
    const fin = env(g, t, a, pico, tau); s.start(t); s.stop(fin);
  }
  const traba = (t, k = 1) => { ruido(t, { pico: 0.5 * k }); tono(200, t, { pico: 0.32 * k, tau: 0.03, f2: 130, arm: 0 }); ruido(t + 0.028, { lo: 2500, hi: 8000, pico: 0.6 * k, tau: 0.003 }); tono(2600, t + 0.028, { pico: 0.18 * k, tau: 0.008, arm: 0 }); };
  const SON = {
    // el clic de la interfaz
    clic: t => { tono(1900, t, { pico: 0.32, tau: 0.006, arm: 0.5 }); ruido(t, { lo: 4000, hi: 9000, pico: 0.18, tau: 0.002 }); },
    // un equipo que entra al rack: se desliza, apoya y hace «tic» contra el parante
    equipo: (t, k = 1) => { const g = k; ruido(t, { lo: 500, hi: 3200, pico: 0.16, sube: 0.14 }); tono(112 * g, t + 0.14, { pico: 0.55, tau: 0.075, f2: 58 * g, arm: 0 }); tono(340 * g, t + 0.14, { pico: 0.32, tau: 0.03, f2: 190 * g, arm: 0 });
      ruido(t + 0.14, { lo: 80, hi: 1100, pico: 0.3, tau: 0.025, a: 0.001 }); tono(3100, t + 0.142, { pico: 0.12, tau: 0.012, arm: 0 }); tono(3600, t + 0.2, { pico: 0.06, tau: 0.008, arm: 0 }); },
    // enchufar un patch cord: la traba del RJ45 y dos notas que suben
    cable: t => { traba(t); tono(880, t + 0.06, { pico: 0.3, tau: 0.03 }); tono(1318.5, t + 0.115, { pico: 0.3, tau: 0.09 }); },
    // sacarlo: la traba más suave y las dos notas que bajan
    saca: t => { traba(t, 0.7); tono(1318.5, t + 0.05, { pico: 0.24, tau: 0.03 }); tono(880, t + 0.105, { pico: 0.24, tau: 0.08 }); },
    // terminó bien (cargar una planilla, armar un rack)
    listo: t => { [783.99, 1046.5, 1318.5].forEach((f, i) => tono(f, t + i * 0.09, { pico: 0.3, tau: 0.3 + i * 0.05, arm: 0.34 })); },
    // no se pudo: dos golpes graves y cortos, sin alarma
    no: t => { tono(220, t, { pico: 0.3, tau: 0.03, arm: 0.1, tipo: 'triangle' }); tono(185, t + 0.09, { pico: 0.3, tau: 0.05, arm: 0.1, tipo: 'triangle' }); }
  };
  function tocar(n, k) {
    if (!on() || !SON[n]) return; const ahora = performance.now(); if (ultimo[n] && ahora - ultimo[n] < 45) return; ultimo[n] = ahora;
    if (!abrir()) return; try { SON[n](ac.currentTime + 0.005, k); } catch (e) {}
  }
  // el navegador recién deja sonar después de un toque: se abre en el primero, en silencio
  const primero = () => { if (on()) abrir(); removeEventListener('pointerdown', primero, true); removeEventListener('keydown', primero, true); };
  addEventListener('pointerdown', primero, true); addEventListener('keydown', primero, true);
  window.UTsonido = { tocar, on, poner: v => { try { localStorage.setItem(CLAVE, v ? '1' : '0'); } catch (e) {} if (v) { abrir(); tocar('clic'); } }, nombres: Object.keys(SON) };
})();
