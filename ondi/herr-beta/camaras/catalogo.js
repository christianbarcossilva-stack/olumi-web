/* Ondi Cámaras · catálogo de cámaras reales, con los datos tal cual vienen en la hoja de datos de cada fabricante.
   Por lente: f = focal (mm); h, v, d = ángulo horizontal, vertical y diagonal (grados); dori = [Detectar, Observar,
   Reconocer, Identificar] en metros, como los publica el fabricante (IEC 62676-4). ir = alcance de la luz de noche (m).
   luz: 'ir' (infrarrojo, de noche blanco y negro) o 'blanca' (luz blanca, de noche en color).
   vari: varifocal; entre las dos puntas se interpola (optica.js › datosLente).
   pixel: tamaño del píxel en mm cuando no hay tabla DORI y hace falta para la densidad (si no, sale del formato del sensor).
   Revisado el 12/12/2026. Si un fabricante cambia la hoja, se actualiza acá y se corre servidor/pruebas/herr/camaras/cuentas.mjs. */

export const MARCAS = { hik: 'Hikvision', dahua: 'Dahua', unv: 'Uniview', ubnt: 'Ubiquiti UniFi', axis: 'Axis', intelbras: 'Intelbras', gen: 'Genérica' };
export const FORMAS = { bala: 'Bala', mini: 'Mini bala', domo: 'Domo', turret: 'Turret (ojo de buey)' };

export const CATALOGO = [
  // ---------------- Hikvision ----------------
  { id: 'hik-2043g2-i', marca: 'hik', modelo: 'DS-2CD2043G2-I', nombre: 'Bala 4 MP AcuSense', forma: 'bala', W: 2688, H: 1520, sensor: '1/3"', ir: 40, luz: 'ir',
    lentes: [{ f: 2.8, h: 103, v: 55, d: 122, dori: [67, 26, 13, 6] }, { f: 4, h: 84, v: 45, d: 100, dori: [80, 31, 16, 8] }, { f: 6, h: 52, v: 28, d: 61, dori: [120, 47, 24, 12] }],
    hoja: 'DS-2CD2043G2-I(U) Datasheet V5.5.113 (03/2023)', fuente: 'https://www.secplan.de/media/pdf/86/a8/84/DS-2CD2043G2-IU_Datasheet_V5-5-113_20230303.pdf' },
  { id: 'hik-2143g2-is', marca: 'hik', modelo: 'DS-2CD2143G2-IS', nombre: 'Domo 4 MP AcuSense', forma: 'domo', W: 2688, H: 1520, sensor: '1/3"', ir: 30, luz: 'ir',
    lentes: [{ f: 2.8, h: 103, v: 55, d: 122, dori: [67, 26, 13, 6] }, { f: 4, h: 84, v: 45, d: 100, dori: [80, 31, 16, 8] }],
    hoja: 'DS-2CD2143G2-IS Datasheet (10/2025)', fuente: 'https://assets.hikvision.com/prd/normal/all/doc/m000037851/DS-2CD2143G2-IS-Black_Datasheet_20251021.pdf' },
  { id: 'hik-1043g2-i', marca: 'hik', modelo: 'DS-2CD1043G2-I', nombre: 'Bala 4 MP línea Value', forma: 'bala', W: 2560, H: 1440, sensor: '1/3"', ir: 30, luz: 'ir',
    lentes: [{ f: 2.8, h: 99, v: 55, d: 116, dori: [59, 23, 11, 5] }, { f: 4, h: 76, v: 41, d: 90, dori: [79, 31, 15, 7] }],
    hoja: 'DS-2CD1043G2-I(UF) Datasheet', fuente: 'https://cdn.panacompu.com/doc/pd/Datasheet%20-%20Hikvision%20DS-2CD1043G2-I(2.8mm).pdf' },
  { id: 'hik-2643g2-izs', marca: 'hik', modelo: 'DS-2CD2643G2-IZS', nombre: 'Bala 4 MP varifocal motorizada 2,8–12 mm', forma: 'bala', W: 2688, H: 1520, sensor: '1/3"', ir: 60, luz: 'ir', vari: true,
    lentes: [{ f: 2.8, h: 95.8, v: 50.6, d: 114.6, dori: [64, 25.4, 12.8, 6.4] }, { f: 12, h: 29.2, v: 16.4, d: 33.4, dori: [200, 79.4, 40, 20] }],
    hoja: 'DS-2CD2643G2-IZS Datasheet V5.5.113 (03/2023)', fuente: 'https://www.secplan.de/media/pdf/38/9a/39/DS-2CD2643G2-IZS_Datasheet_V5-5-113_20230318.pdf' },
  { id: 'hik-2047g2-lu', marca: 'hik', modelo: 'DS-2CD2047G2-LU', nombre: 'Bala 4 MP ColorVu (de noche en color)', forma: 'bala', W: 2688, H: 1520, sensor: '1/1,8"', ir: 40, luz: 'blanca',
    lentes: [{ f: 2.8, h: 111.9, v: 60.5, d: 133.6, dori: [58.2, 23.1, 11.6, 5.8] }, { f: 4, h: 95.2, v: 50.6, d: 114.7, dori: [77, 30.5, 15.4, 7.7] }, { f: 6, h: 58.4, v: 31, d: 68.7, dori: [115.6, 45.9, 23.1, 11.6] }],
    hoja: 'DS-2CD2047G2-LU/SL (C) Datasheet (01/2026)', fuente: 'https://assets.hikvision.com/prd/normal/all/doc/sm000058370/DS-2CD2047G2-LU_SL-C_Datasheet_20260105.pdf' },
  { id: 'hik-2386g2-iu', marca: 'hik', modelo: 'DS-2CD2386G2-IU', nombre: 'Turret 8 MP (4K) AcuSense', forma: 'turret', W: 3840, H: 2160, sensor: '1/1,8"', ir: 30, luz: 'ir',
    lentes: [{ f: 2.8, h: 111, v: 59, d: 131, dori: [89.2, 35.4, 17.8, 8.9] }, { f: 4, h: 87, v: 47, d: 102, dori: [99.4, 39.4, 19.9, 9.9] }, { f: 6, h: 51, v: 28, d: 60, dori: [140, 55.6, 28, 14] }],
    hoja: 'DS-2CD2386G2-IU (C) Datasheet V5.5.112 (02/2023)', fuente: 'https://www.secplan.de/media/pdf/bd/41/60/DS-2CD2386G2-IU-C_Datasheet_V5-5-112_20230217.pdf' },

  // ---------------- Dahua ----------------
  { id: 'dahua-hfw2441s-s', marca: 'dahua', modelo: 'IPC-HFW2441S-S', nombre: 'Bala 4 MP WizSense', forma: 'bala', W: 2688, H: 1520, sensor: '1/2,9"', ir: 30, luz: 'ir',
    lentes: [{ f: 2.8, h: 95, v: 52, d: 114, dori: [63.6, 25.4, 12.7, 6.4] }, { f: 3.6, h: 78, v: 41, d: 94, dori: [85.4, 34.2, 17.1, 8.5] }],
    hoja: 'IPC-HFW2441S-S Datasheet', fuente: 'https://www.tssgroup.cz/buxus/docs/datasheety/Dahua%20IPC-HFW2441S-S-0280B%20en%20datasheet.pdf' },
  { id: 'dahua-hdw2441t-s', marca: 'dahua', modelo: 'IPC-HDW2441T-S', nombre: 'Turret 4 MP WizSense', forma: 'turret', W: 2688, H: 1520, sensor: '1/2,9"', ir: 30, luz: 'ir',
    lentes: [{ f: 2.8, h: 95, v: 52, d: 114, dori: [63.6, 25.4, 12.7, 6.4] }, { f: 3.6, h: 78, v: 41, d: 94, dori: [85.4, 34.2, 17.1, 8.5] }],
    hoja: 'IPC-HDW2441T-S Datasheet (02/2025)', fuente: 'https://materialfile.dahuasecurity.com/uploads/cpq/prm-os-srv-res/smart/datasheetzipfiles/IPC-HDW2441T-S_S0_datasheet_20250218.pdf' },
  { id: 'dahua-hfw1230s1-s5', marca: 'dahua', modelo: 'IPC-HFW1230S1-S5', nombre: 'Bala 2 MP de entrada', forma: 'bala', W: 1920, H: 1080, sensor: '1/2,8"', ir: 30, luz: 'ir',
    lentes: [{ f: 2.8, h: 102, v: 54, d: 120, dori: [38.6, 15.4, 7.7, 3.9] }, { f: 3.6, h: 84, v: 45, d: 100, dori: [49.7, 19.9, 9.9, 5.0] }],
    hoja: 'DH-IPC-HFW1230S1-S5 Datasheet (12/2020)', fuente: 'https://material.dahuasecurity.com/uploads/soft/20240104/DH-IPC-HFW1230S1-S5_datsheet_20201217.en.pt.pdf' },
  { id: 'dahua-hfw2441t-zs', marca: 'dahua', modelo: 'IPC-HFW2441T-ZS', nombre: 'Bala 4 MP varifocal motorizada 2,7–13,5 mm', forma: 'bala', W: 2688, H: 1520, sensor: '1/2,9"', ir: 60, luz: 'ir', vari: true,
    lentes: [{ f: 2.7, h: 104, v: 54, d: 125, dori: [64, 25.6, 12.8, 6.4] }, { f: 13.5, h: 29, v: 16, d: 34, dori: [210, 84, 42, 21] }],
    hoja: 'DH-IPC-HFW2441T-ZS Datasheet', fuente: 'https://material.dahuasecurity.com/uploads/soft/20230426/DH-IPC-HFW2441T-ZSIOnly-For-Project.pdf' },

  // ---------------- Uniview ----------------
  { id: 'unv-2124lb-sf-a', marca: 'unv', modelo: 'IPC2124LB-SF28(40)-A', nombre: 'Mini bala 4 MP', forma: 'mini', W: 2560, H: 1440, sensor: '1/3"', ir: 30, luz: 'ir',
    lentes: [{ f: 2.8, h: 97.0, v: 52.2, d: 107.5, dori: [63, 25.2, 12.6, 6.3] }, { f: 4, h: 79.0, v: 42.3, d: 85.1, dori: [90, 36, 18, 9] }],
    hoja: 'IPC2124LB-SF28-A / SF40-A (ficha del fabricante)', fuente: 'https://cms-unv.uniview.com/Products/Network_Cameras/Easy_Series/EasyBasic_Series/IPC2124LB-SF28-A' },
  { id: 'unv-3614sb-adf-km-i0', marca: 'unv', modelo: 'IPC3614SB-ADF28(40)KM-I0', nombre: 'Turret 4 MP LightHunter', forma: 'turret', W: 2688, H: 1520, sensor: '1/3"', ir: 30, luz: 'ir',
    lentes: [{ f: 2.8, h: 101.1, v: 55.3, d: 111.1, dori: [63, 25.2, 12.6, 6.3] }, { f: 4, h: 83.7, v: 44.9, d: 89.2, dori: [90, 36, 18, 9] }],
    hoja: 'IPC3614SB-ADF28KM-I0 (ficha del fabricante)', fuente: 'https://cms-unv.uniview.com/Products/Network_Cameras/Prime_Series/PRIMEI_Series/IPC3614SB-ADF28KM-I0' },

  // ---------------- Ubiquiti (no publica focal ni tabla DORI de los modelos fijos: la densidad sale del ángulo, sin deformación) ----------------
  { id: 'ubnt-g5-bullet', marca: 'ubnt', modelo: 'UVC-G5-Bullet', nombre: 'G5 Bullet 2K (4 MP)', forma: 'bala', W: 2688, H: 1512, sensor: null, ir: 9, luz: 'ir',
    lentes: [{ f: null, h: 84.4, v: 45.4, d: 99.8 }], nota: 'Ubiquiti no publica la focal ni la tabla DORI: la densidad se calcula con el ángulo horizontal, como si la lente no deformara (cuenta conservadora en el centro).',
    hoja: 'UniFi G5 Bullet · Tech Specs', fuente: 'https://techspecs.ui.com/unifi/cameras-nvrs/uvc-g5-bullet' },
  { id: 'ubnt-g5-dome', marca: 'ubnt', modelo: 'UVC-G5-Dome', nombre: 'G5 Dome 2K (4 MP)', forma: 'domo', W: 2688, H: 1512, sensor: null, ir: 9, luz: 'ir',
    lentes: [{ f: null, h: 102.4, v: 54.9, d: 120.6 }], nota: 'Ubiquiti no publica la focal ni la tabla DORI: la densidad se calcula con el ángulo horizontal, como si la lente no deformara (cuenta conservadora en el centro).',
    hoja: 'UniFi G5 Dome · Tech Specs', fuente: 'https://techspecs.ui.com/unifi/physical-security/uvc-g5-dome' },
  { id: 'ubnt-g5-pro', marca: 'ubnt', modelo: 'UVC-G5-Pro', nombre: 'G5 Pro 4K con zoom óptico 3×', forma: 'bala', W: 3840, H: 2160, sensor: '1/2"', ir: 25, luz: 'ir', vari: true, pixel: 0.00202,
    lentes: [{ f: 4.1, h: 109.9, v: 60, d: 127.7 }, { f: 12.3, h: 35, v: 19.8, d: 40 }], nota: 'Sin tabla DORI: la densidad sale de la focal y de un píxel de 2,02 µm, deducido del ángulo en el extremo tele (donde la lente casi no deforma).',
    hoja: 'UniFi G5 Pro · Tech Specs', fuente: 'https://techspecs.ui.com/unifi/physical-security/uvc-g5-pro' },

  // ---------------- Axis (no publica tabla DORI: la densidad sale de la focal y el tamaño del sensor) ----------------
  { id: 'axis-m2036-le', marca: 'axis', modelo: 'AXIS M2036-LE', nombre: 'Mini bala 4 MP', forma: 'mini', W: 2688, H: 1512, sensor: '1/2,7"', ir: 20, luz: 'ir',
    lentes: [{ f: 2.4, h: 130, v: 71 }], nota: 'Ángulos del modo 16:9. Densidad por la focal (2,4 mm) y el tamaño del sensor de 1/2,7".',
    hoja: 'AXIS M2036-LE Datasheet', fuente: 'https://www.axis.com/dam/public/bc/50/1b/datasheet-axis-m2036-le-bullet-camera-en-US-555403.pdf' },
  { id: 'axis-m3216-lve', marca: 'axis', modelo: 'AXIS M3216-LVE', nombre: 'Domo 4 MP', forma: 'domo', W: 2688, H: 1512, sensor: '1/2,7"', ir: 30, luz: 'ir',
    lentes: [{ f: 2.9, h: 102, v: null }], nota: 'La hoja da 102° horizontal y 73° vertical; el vertical corresponde al modo 4:3, así que en 16:9 se calcula con la lente.',
    hoja: 'AXIS M3216-LVE Datasheet (es-ES)', fuente: 'https://www.axis.com/dam/public/cc/07/d6/datasheet-axis-m3216-lve-dome-camera-es-ES-513084.pdf' },

  // ---------------- Intelbras ----------------
  { id: 'intelbras-1230b-g4', marca: 'intelbras', modelo: 'VIP 1230 B G4', nombre: 'Bala 2 MP', forma: 'bala', W: 1920, H: 1080, sensor: '1/2,8"', ir: 30, luz: 'ir',
    lentes: [{ f: 3.6, h: 82, v: 45 }], nota: 'Sin tabla DORI: densidad por la focal (3,6 mm) y el sensor de 1/2,8".',
    hoja: 'Datasheet unificado VIP 1230 B/D G4 (06/2025)', fuente: 'https://backend.intelbras.com/sites/default/files/2025-06/Datasheet%20UNIFICADO%20-%20VIP%201230%20BD%20G4_0.pdf' },
  { id: 'intelbras-3430b-g2', marca: 'intelbras', modelo: 'VIP 3430 B G2', nombre: 'Bala 4 MP', forma: 'bala', W: 2688, H: 1520, sensor: '1/3"', ir: 30, luz: 'ir',
    lentes: [{ f: 3.6, h: 84, v: 45, dori: [80, 32, 16, 8] }], nota: 'La hoja aclara que los ángulos pueden variar ±5 % según el ajuste del foco.',
    hoja: 'Datasheet VIP 3430 B/D G2 (09/2023)', fuente: 'https://backend.intelbras.com/sites/default/files/2023-09/Datasheet%20VIP%203430%20B%20D%20G2.pdf' }
];

// la cámara genérica: se arma a mano (resolución, sensor, focal y, si se sabe, el ángulo de la hoja)
export const RESOLUCIONES = [[1920, 1080, '2 MP · 1920 × 1080'], [2560, 1440, '4 MP · 2560 × 1440'], [2688, 1520, '4 MP · 2688 × 1520'], [2880, 1620, '5 MP · 2880 × 1620'],
  [3072, 1728, '5 MP · 3072 × 1728'], [3200, 1800, '6 MP · 3200 × 1800'], [3840, 2160, '8 MP · 3840 × 2160 (4K)'], [4000, 3000, '12 MP · 4000 × 3000']];
export const GENERICA = { W: 2688, H: 1520, sensor: '1/2,8"', f: 2.8, h: null, ir: 30, luz: 'ir' };

export const modelo = id => CATALOGO.find(m => m.id === id) || null;
