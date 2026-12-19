// Qué copia de Ondi Wifi prueban estos scripts: la de prueba (ondi/herr-beta/, la que usa la app de Ondi en prueba) o,
// con ONDI_HERR=herr, la publicada (ondi/herr/). Así las mismas pruebas sirven antes y después de pasarla a publicado.
module.exports = process.env.ONDI_HERR === 'herr' ? 'herr' : 'herr-beta';
