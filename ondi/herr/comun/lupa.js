/* La lupa del dedo: en el celular y la tableta, agranda lo que queda tapado debajo del dedo, con una cruz en el punto exacto.
   La usan Ondi Cámaras y Ondi Wifi. const l = OndiLupa(canvas); l.ver(x, y) mientras se apoya o arrastra; l.fuera() al soltar.
   Copia el mismo lienzo en cada cuadro: no dibuja nada dos veces ni sabe qué hay en él. */
window.OndiLupa = canvas => {
  const T = 112, AUM = 2; let el = null, x = 0, y = 0, raf = 0;
  const pintar = () => { raf = 0; if (!el || el.hidden) return; const d = Math.min(3, devicePixelRatio || 1), g = el.getContext('2d'), k = canvas.width / canvas.clientWidth, s = T / AUM;
    if (el.width !== T * d) el.width = el.height = T * d;
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = getComputedStyle(canvas.parentElement).backgroundColor; g.fillRect(0, 0, T, T);
    g.drawImage(canvas, (x - s / 2) * k, (y - s / 2) * k, s * k, s * k, 0, 0, T, T);
    for (const [c, w] of [['rgba(255,255,255,.9)', 3.5], ['#0B5FFF', 1.5]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const [a, b] of [[1, 0], [0, 1]]) for (const q of [-1, 1]) { g.moveTo(T / 2 + a * q * 4, T / 2 + b * q * 4); g.lineTo(T / 2 + a * q * 15, T / 2 + b * q * 15); } g.stroke(); }
    raf = requestAnimationFrame(pintar); };
  return {
    ver(px, py) { x = px; y = py;
      if (!el) { el = document.createElement('canvas'); el.className = 'lupa-dedo'; el.setAttribute('aria-hidden', 'true'); el.style.cssText = `position:fixed;z-index:60;width:${T}px;height:${T}px;border-radius:50%;border:2px solid #0B5FFF;box-shadow:0 8px 24px rgba(0,0,0,.35);pointer-events:none;box-sizing:content-box`; document.body.appendChild(el); }
      // arriba del dedo; si no entra, al costado que tenga lugar
      const r = canvas.getBoundingClientRect(), cx = r.left + x, cy = r.top + y, arriba = cy - T - 46 > 4;
      el.style.left = Math.max(6, Math.min(innerWidth - T - 10, arriba ? cx - T / 2 : cx > innerWidth / 2 ? cx - T - 50 : cx + 50)) + 'px'; el.style.top = Math.max(6, arriba ? cy - T - 46 : cy - T / 2) + 'px';
      el.hidden = false; if (!raf) raf = requestAnimationFrame(pintar); },
    fuera() { if (el) el.hidden = true; },
    get activa() { return !!el && !el.hidden; } };
};
