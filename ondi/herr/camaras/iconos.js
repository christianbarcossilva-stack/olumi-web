/* Ondi Cámaras · íconos propios (20 × 20, trazo de 1,6). Se meten una vez en la página y se usan con ico('nombre'). */
const T = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
const I = {
  seleccionar: `<path ${T} d="M5.2 3.2l10.3 6.3-4.6 1.1 2.8 5.1-2.1 1.1-2.8-5.1-3.3 3.3z"/>`,
  mano: `<path ${T} d="M7.2 10.6V4.9a1.25 1.25 0 0 1 2.5 0v4.6m0-.4V3.6a1.25 1.25 0 0 1 2.5 0v5.6m0-.3V5a1.25 1.25 0 0 1 2.5 0v4.6m0 0V8a1.2 1.2 0 0 1 2.4 0v3.6c0 3.4-2.3 5.9-5.4 5.9h-1c-1.9 0-3.1-.8-4.3-2.4L3.7 12a1.3 1.3 0 0 1 2.1-1.6l1.4 1.7"/>`,
  camara: `<g ${T}><path d="M3.2 6.4l10.6-3 1.7 6-10.6 3z"/><path d="M15.2 4.6l2.3-.7.7 2.6-2.3.6"/><path d="M8.6 11.1l.9 3.2-4.9 1.4"/><path d="M3.3 13.8v3"/></g>`,
  pared: `<g ${T}><path d="M2.6 13.2l11.8-9.4 3 3.8-11.8 9.4z"/><path d="M6.3 10.3l3 3.8M10.3 7.1l3 3.8"/></g>`,
  obstaculo: `<g ${T}><path d="M10 2.8l6.6 3.7v7.1L10 17.2l-6.6-3.6V6.5z"/><path d="M3.4 6.5L10 10.1l6.6-3.6M10 10.1v7.1"/></g>`,
  persona: `<g ${T}><circle cx="10" cy="5.6" r="2.7"/><path d="M4.4 17.4c.5-3.7 2.8-5.9 5.6-5.9s5.1 2.2 5.6 5.9"/></g>`,
  vehiculo: `<g ${T}><path d="M3.6 14.6V9.8l1.7-3.9c.3-.6.8-.9 1.4-.9h6.6c.6 0 1.1.3 1.4.9l1.7 3.9v4.8z"/><path d="M3.6 9.8h12.8M5 14.6v1.8M15 14.6v1.8M8.2 12.3h3.6"/><circle cx="6.1" cy="12" r=".5" fill="currentColor"/><circle cx="13.9" cy="12" r=".5" fill="currentColor"/></g>`,
  medir: `<g ${T}><path d="M2.9 13.5L13.5 2.9l3.6 3.6L6.5 17.1z"/><path d="M5.6 10.8l1.6 1.6M7.8 8.6l2.3 2.3M10 6.4l1.6 1.6M12.2 4.2l2.3 2.3"/></g>`,
  escala: `<g ${T}><circle cx="4.5" cy="15.5" r="1.7"/><circle cx="15.5" cy="4.5" r="1.7"/><path d="M5.8 14.2l8.4-8.4"/><path d="M2.5 10.5l3-3M9.5 17.5l3-3" opacity=".55"/></g>`,
  deshacer: `<g ${T}><path d="M7.5 4.5L4 8l3.5 3.5"/><path d="M4 8h7.6a4.4 4.4 0 0 1 0 8.8H8.2"/></g>`,
  rehacer: `<g ${T}><path d="M12.5 4.5L16 8l-3.5 3.5"/><path d="M16 8H8.4a4.4 4.4 0 0 0 0 8.8h3.4"/></g>`,
  carpeta: `<path ${T} d="M2.8 6.2c0-.9.7-1.6 1.6-1.6h3.4l1.6 1.8h6.2c.9 0 1.6.7 1.6 1.6v6.8c0 .9-.7 1.6-1.6 1.6H4.4c-.9 0-1.6-.7-1.6-1.6z"/>`,
  mas: `<path ${T} d="M10 4.2v11.6M4.2 10h11.6"/>`,
  menos: `<path ${T} d="M4.2 10h11.6"/>`,
  subir: `<g ${T}><path d="M10 13V3.6M6.4 7.2L10 3.6l3.6 3.6"/><path d="M3.6 12.6v2.6c0 .9.7 1.6 1.6 1.6h9.6c.9 0 1.6-.7 1.6-1.6v-2.6"/></g>`,
  bajar: `<g ${T}><path d="M10 3.6V13M6.4 9.4L10 13l3.6-3.6"/><path d="M3.6 12.6v2.6c0 .9.7 1.6 1.6 1.6h9.6c.9 0 1.6-.7 1.6-1.6v-2.6"/></g>`,
  imagen: `<g ${T}><rect x="2.8" y="3.8" width="14.4" height="12.4" rx="1.6"/><circle cx="7.2" cy="8" r="1.4"/><path d="M3.2 14.2l4.2-3.6 3 2.4 2.6-2.2 4 3.4"/></g>`,
  sol: `<g ${T}><circle cx="10" cy="10" r="3.2"/><path d="M10 2.6v1.8M10 15.6v1.8M2.6 10h1.8M15.6 10h1.8M4.8 4.8l1.3 1.3M13.9 13.9l1.3 1.3M4.8 15.2l1.3-1.3M13.9 6.1l1.3-1.3"/></g>`,
  luna: `<path ${T} d="M15.8 12.4A6.4 6.4 0 0 1 7.6 4.2a6.4 6.4 0 1 0 8.2 8.2z"/>`,
  ajustar: `<path ${T} d="M3.4 7.4V4.6c0-.7.5-1.2 1.2-1.2h2.8M12.6 3.4h2.8c.7 0 1.2.5 1.2 1.2v2.8M16.6 12.6v2.8c0 .7-.5 1.2-1.2 1.2h-2.8M7.4 16.6H4.6c-.7 0-1.2-.5-1.2-1.2v-2.8"/>`,
  ojo: `<g ${T}><path d="M2.4 10s2.8-5.2 7.6-5.2 7.6 5.2 7.6 5.2-2.8 5.2-7.6 5.2S2.4 10 2.4 10z"/><circle cx="10" cy="10" r="2.4"/></g>`,
  ampliar: `<path ${T} d="M11.6 3.4h5v5M16.6 3.4l-5.8 5.8M8.4 16.6h-5v-5M3.4 16.6l5.8-5.8"/>`,
  cerrar: `<path ${T} d="M5 5l10 10M15 5L5 15"/>`,
  duplicar: `<g ${T}><rect x="6.6" y="6.6" width="10" height="10" rx="1.6"/><path d="M13.4 6.6V4.8c0-.9-.7-1.6-1.6-1.6H4.8c-.9 0-1.6.7-1.6 1.6v7c0 .9.7 1.6 1.6 1.6h1.8"/></g>`,
  borrar: `<g ${T}><path d="M3.6 5.6h12.8M8 5.6V4c0-.6.4-1 1-1h2c.6 0 1 .4 1 1v1.6"/><path d="M5.2 5.6l.8 10.2c.1.8.7 1.4 1.5 1.4h5c.8 0 1.4-.6 1.5-1.4l.8-10.2M8.4 9v5M11.6 9v5"/></g>`,
  girar: `<g ${T}><path d="M15.6 9.4A5.8 5.8 0 1 1 13.9 5"/><path d="M14.6 2.4v3.4h-3.4"/></g>`,
  capas: `<g ${T}><path d="M10 3.2l7 3.6-7 3.6-7-3.6z"/><path d="M3 10.4l7 3.6 7-3.6M3 13.8l7 3.6 7-3.6" opacity=".6"/></g>`,
  ayuda: `<g ${T}><circle cx="10" cy="10" r="7.2"/><path d="M7.9 7.9a2.2 2.2 0 1 1 3.1 2c-.6.3-1 .8-1 1.5v.4"/><circle cx="10" cy="14.2" r=".5" fill="currentColor"/></g>`,
  teclado: `<g ${T}><rect x="2.4" y="5" width="15.2" height="10" rx="1.6"/><path d="M5.4 8h.01M8.2 8h.01M11 8h.01M13.8 8h.01M5.4 10.6h.01M8.2 10.6h.01M11 10.6h.01M13.8 10.6h.01M7 13h6"/></g>`,
  info: `<g ${T}><circle cx="10" cy="10" r="7.2"/><path d="M10 9.2v4.6"/><circle cx="10" cy="6.6" r=".5" fill="currentColor"/></g>`,
  enlace: `<g ${T}><path d="M11.4 3.6h5v5M16.4 3.6l-7.2 7.2"/><path d="M14.4 11.4v3.4c0 .9-.7 1.6-1.6 1.6H5.2c-.9 0-1.6-.7-1.6-1.6V7.2c0-.9.7-1.6 1.6-1.6h3.4"/></g>`,
  check: `<path ${T} d="M4.4 10.4l3.6 3.6 7.6-7.6"/>`,
  puntos: `<g fill="currentColor"><circle cx="4.6" cy="10" r="1.4"/><circle cx="10" cy="10" r="1.4"/><circle cx="15.4" cy="10" r="1.4"/></g>`,
  lista: `<path ${T} d="M7.4 5.4h9.2M7.4 10h9.2M7.4 14.6h9.2M3.6 5.4h.01M3.6 10h.01M3.6 14.6h.01"/>`,
  objetivo: `<g ${T}><circle cx="10" cy="10" r="6.4"/><circle cx="10" cy="10" r="2.2"/><path d="M10 1.8v3M10 15.2v3M1.8 10h3M15.2 10h3"/></g>`,
  abajo: `<path ${T} d="M5.6 8l4.4 4.4L14.4 8"/>`,
  derecha: `<path ${T} d="M8 5.6l4.4 4.4L8 14.4"/>`,
  izquierda: `<path ${T} d="M12 5.6L7.6 10l4.4 4.4"/>`,
  grilla: `<path ${T} d="M3.4 7.2h13.2M3.4 12.8h13.2M7.2 3.4v13.2M12.8 3.4v13.2"/>`,
  archivo: `<g ${T}><path d="M5.2 2.8h6.4l3.6 3.6v10c0 .9-.7 1.6-1.6 1.6H5.2c-.9 0-1.6-.7-1.6-1.6V4.4c0-.9.7-1.6 1.6-1.6z"/><path d="M11.4 2.8v3.8h3.8"/></g>`,
  foto: `<g ${T}><path d="M3 7c0-.9.7-1.6 1.6-1.6h2l1.2-1.8h4.4l1.2 1.8h2c.9 0 1.6.7 1.6 1.6v7.6c0 .9-.7 1.6-1.6 1.6H4.6c-.9 0-1.6-.7-1.6-1.6z"/><circle cx="10" cy="10.6" r="2.8"/></g>`,
  zona: `<g ${T}><rect x="3.2" y="3.2" width="13.6" height="13.6" rx="1.4" stroke-dasharray="2.6 2.2"/><circle cx="10" cy="10" r="2.6"/></g>`,
  rack: `<g ${T}><rect x="4.6" y="2.8" width="10.8" height="14.4" rx="1.4"/><path d="M7.2 6.4h5.6M7.2 9.6h5.6M7.2 12.8h3"/><circle cx="13" cy="13" r=".5" fill="currentColor"/></g>`,
  informe: `<g ${T}><path d="M5.2 2.8h6.4l3.6 3.6v10c0 .9-.7 1.6-1.6 1.6H5.2c-.9 0-1.6-.7-1.6-1.6V4.4c0-.9.7-1.6 1.6-1.6z"/><path d="M11.4 2.8v3.8h3.8M7 14.6v-2.4M9.8 14.6V10M12.6 14.6v-3.4"/></g>`,
  nube: `<g ${T}><path d="M6 15.6H5.4a3.4 3.4 0 0 1-.4-6.8 4.8 4.8 0 0 1 9.3-1 3.9 3.9 0 0 1 .9 7.8H14"/><path d="M10 16.8v-6.4M7.6 12.6L10 10.2l2.4 2.4"/></g>`,
  nubeAbrir: `<g ${T}><path d="M6 15.6H5.4a3.4 3.4 0 0 1-.4-6.8 4.8 4.8 0 0 1 9.3-1 3.9 3.9 0 0 1 .9 7.8H14"/><path d="M10 10.2v6.4M7.6 14.4l2.4 2.4 2.4-2.4"/></g>`,
  disco: `<g ${T}><rect x="3" y="4.4" width="14" height="11.2" rx="1.8"/><path d="M3 11.2h14"/><circle cx="13.6" cy="13.4" r=".5" fill="currentColor"/><path d="M5.8 13.4h4"/></g>`,
  mosaico: `<g ${T}><rect x="2.8" y="3.6" width="6.2" height="5.4" rx="1"/><rect x="11" y="3.6" width="6.2" height="5.4" rx="1"/><rect x="2.8" y="11" width="6.2" height="5.4" rx="1"/><rect x="11" y="11" width="6.2" height="5.4" rx="1"/></g>`,
  copiar: `<g ${T}><rect x="7" y="7" width="9.6" height="9.6" rx="1.6"/><path d="M13 7V4.9c0-.9-.7-1.5-1.5-1.5H4.9c-.9 0-1.5.7-1.5 1.5v6.6c0 .9.7 1.5 1.5 1.5H7"/></g>`,
  pegar: `<g ${T}><path d="M7.4 4.2H5.6c-.9 0-1.6.7-1.6 1.6v10.2c0 .9.7 1.6 1.6 1.6h8.8c.9 0 1.6-.7 1.6-1.6V5.8c0-.9-.7-1.6-1.6-1.6h-1.8"/><rect x="7.4" y="2.8" width="5.2" height="2.8" rx=".9"/><path d="M7.2 10h5.6M7.2 13h3.8"/></g>`,
  cortar: `<g ${T}><circle cx="5.6" cy="14.4" r="2.2"/><circle cx="14.4" cy="14.4" r="2.2"/><path d="M7.3 13L15 3.4M12.7 13L5 3.4"/></g>`,
  sugerir: `<g ${T}><path d="M3.4 16.6l8.8-8.8 2 2-8.8 8.8z"/><path d="M12.2 7.8l1.4-1.4 2 2-1.4 1.4"/><path d="M14.6 2.6v2.2M13.5 3.7h2.2M17.4 6.2v1.6M16.6 7h1.6M8.6 2.8v1.6M7.8 3.6h1.6"/></g>`,
  planilla: `<g ${T}><rect x="3" y="3.2" width="14" height="13.6" rx="1.6"/><path d="M3 7.6h14M3 12.2h14M8 3.2v13.6"/></g>`,
  perfil: `<g ${T}><path d="M3 17h14"/><path d="M4.4 4v13"/><path d="M4.4 5.4l3-1 .6 1.9-3 .9"/><path d="M8 6.2l9 4.6M8 6.2l7.6 9.2" opacity=".7"/></g>`,
  cubo: `<g ${T}><path d="M10 2.6l6.4 3.6v7.6L10 17.4l-6.4-3.6V6.2z"/><path d="M3.6 6.2L10 9.8l6.4-3.6M10 9.8v7.6"/></g>`
};
export function inyectar() {
  if (document.getElementById('oc-iconos')) return;
  const d = document.createElement('div'); d.id = 'oc-iconos'; d.hidden = true;
  d.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg">${Object.entries(I).map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 20 20">${v}</symbol>`).join('')}</svg>`;
  document.body.prepend(d);
}
export const ico = (n, cls = '') => `<svg class="i ${cls}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`;
export const NOMBRES = Object.keys(I);
