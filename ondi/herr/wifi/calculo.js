/* Ondi Wifi · el cálculo en segundo plano (Web Worker), para que la página no se trabe mientras calcula.
   La lógica está en modelo.js (OndiModelo.motor): acá solo se conecta con los mensajes. Si el navegador no deja
   usar un Worker, la página usa el mismo motor en su propio hilo. */
importScripts('datos.js', 'modelo.js');
const motor = self.OndiModelo.motor((r, buf) => self.postMessage(r, buf || []));
self.onmessage = e => motor.recibir(e.data);
