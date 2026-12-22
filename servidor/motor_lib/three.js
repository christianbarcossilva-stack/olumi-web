// Entrada de la librería 3D del motor (beta): three completo más los agregados que usa el motor, en un solo archivo achicado.
// Se arma con armar.sh y queda en motor/beta/lib/three-<versión>.min.js. El mapa de importación de motor/beta/index.html apunta ahí todos los nombres.
export * from 'three';
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export { clone } from 'three/addons/utils/SkeletonUtils.js';
export { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
export { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
export { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
