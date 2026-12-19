/* Ondi Cámaras · catálogo de cámaras reales, con los datos tal cual vienen en la hoja de datos de cada fabricante.
   Por lente: f = focal (mm); h, v, d = ángulo horizontal, vertical y diagonal (grados); dori = [Detectar, Observar,
   Reconocer, Identificar] en metros, como los publica el fabricante (IEC 62676-4). ir = alcance de la luz de noche (m).
   luz: 'ir' (infrarrojo, de noche blanco y negro) o 'blanca' (luz blanca, de noche en color).
   vari: varifocal; entre las dos puntas se interpola (optica.js › datosLente).
   pixel: tamaño del píxel en mm cuando no hay tabla DORI y hace falta para la densidad (si no, sale del formato del sensor).
   w: consumo máximo por PoE de la hoja (W) · ip: protección (IP67, IK10) · wdr: rango dinámico (dB o «digital»). Con w, el PoE deja de ser estimado.
   doriHoja: la tabla DORI de la hoja cuando no sigue la proporción de la norma (25 · 62,5 · 125 · 250 px/m): se muestra, pero la
   densidad sale de la focal y el sensor (si se usara, una de sus columnas daría mal).
   Para sumar un modelo: copiar un renglón, poner lo que dice la hoja (con su nombre y el enlace) y correr la prueba de abajo, que
   compara cada lente con su tabla y sus ángulos. Revisado el 12/12/2026 y ampliado el 18/12/2026 (hojas leídas ese día).
   Si un fabricante cambia la hoja, se actualiza acá y se corre servidor/pruebas/herr/camaras/cuentas.mjs. */

export const MARCAS = { hik: 'Hikvision', dahua: 'Dahua', intelbras: 'Intelbras', unv: 'Uniview', tplink: 'TP-Link VIGI', hanwha: 'Hanwha Vision', ubnt: 'Ubiquiti UniFi', axis: 'Axis', reolink: 'Reolink', mio: 'Mis modelos', gen: 'Genérica' };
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

  { id: 'hik-1023g0e-i', marca: 'hik', modelo: 'DS-2CD1023G0E-I', nombre: 'Bala 2 MP línea Value', forma: 'bala', W: 1920, H: 1080, sensor: '1/2,7"', ir: 30, luz: 'ir', w: 6.5, ip: 'IP67', wdr: 'digital',
    lentes: [{ f: 2.8, h: 112.1, v: 60, d: 132.2 }, { f: 4, h: 90.2, v: 48.6, d: 107.6 }], nota: 'La hoja no trae tabla DORI: la densidad sale de la focal y el sensor de 1/2,7".',
    hoja: 'DS-2CD1023G0E-I(C) Datasheet (06/2025, es-LA)', fuente: 'https://assets.hikvision.com/prd/normal/all/doc/m000007714/es-la/DS-2CD1023G0E-I-C_Datasheet_20250617.pdf' },
  { id: 'hik-2023g2-i', marca: 'hik', modelo: 'DS-2CD2023G2-I', nombre: 'Bala 2 MP AcuSense', forma: 'bala', W: 1920, H: 1080, sensor: '1/2,8"', ir: 40, luz: 'ir', w: 7, ip: 'IP67', wdr: 120,
    lentes: [{ f: 2.8, h: 107, v: 57, d: 127, dori: [44, 17, 9, 4] }, { f: 4, h: 87, v: 46, d: 104, dori: [54, 21, 11, 5] }, { f: 6, h: 54, v: 29, d: 63, dori: [88, 35, 18, 9] }],
    hoja: 'DS-2CD2023G2-I Datasheet (01/2026)', fuente: 'https://assets.hikvision.com/prd/normal/all/doc/sm000058898/DS-2CD2023G2-I_Datasheet_20260105.pdf' },
  { id: 'hik-2123g2-i', marca: 'hik', modelo: 'DS-2CD2123G2-I', nombre: 'Domo 2 MP AcuSense', forma: 'domo', W: 1920, H: 1080, sensor: '1/2,8"', ir: 30, luz: 'ir', w: 7.5, ip: 'IP67 · IK10', wdr: 120,
    lentes: [{ f: 2.8, h: 107, v: 57, d: 127, dori: [44, 17, 9, 4] }, { f: 4, h: 87, v: 46, d: 104, dori: [54, 21, 11, 5] }],
    hoja: 'DS-2CD2123G2-I Datasheet (05/2026)', fuente: 'https://assets.hikvision.com/prd/normal/all/doc/sm000058892/DS-2CD2123G2-I_Datasheet_20260525.pdf' },
  { id: 'hik-2h43g2-izs', marca: 'hik', modelo: 'DS-2CD2H43G2-IZS', nombre: 'Turret 4 MP varifocal motorizada 2,8–12 mm', forma: 'turret', W: 2688, H: 1520, sensor: '1/3"', ir: 40, luz: 'ir', vari: true, w: 12.5, ip: 'IP67', wdr: 120,
    lentes: [{ f: 2.8, h: 95.8, v: 50.6, d: 114.6, dori: [64, 25.4, 12.8, 6.4] }, { f: 12, h: 29.2, v: 16.4, d: 33.4, dori: [200, 79.4, 40, 20] }],
    hoja: 'DS-2CD2H43G2-IZS Datasheet', fuente: 'https://download.axilogi.com/Hikvision/Datasheet/DS-2CD2H43G2-IZS.pdf' },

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

  { id: 'dahua-hdbw2441e-s', marca: 'dahua', modelo: 'IPC-HDBW2441E-S', nombre: 'Domo antivandálico 4 MP WizSense', forma: 'domo', W: 2688, H: 1520, sensor: '1/2,9"', ir: 30, luz: 'ir', w: 6, ip: 'IP67 · IK10', wdr: 120,
    lentes: [{ f: 2.8, h: 102, v: 54, d: 121, dori: [63.6, 25.4, 12.7, 6.4] }, { f: 3.6, h: 84, v: 42, d: 101, dori: [85.4, 34.2, 17.1, 8.5] }],
    hoja: 'DH-IPC-HDBW2441E-S Datasheet Rev 002.000', fuente: 'https://www.tssgroup.cz/buxus/docs/datasheety/Dahua%20IPC-HDBW2441E-S-0280B%20en%20datasheet.pdf' },

  // ---------------- Uniview ----------------
  { id: 'unv-2124lb-sf-a', marca: 'unv', modelo: 'IPC2124LB-SF28(40)-A', nombre: 'Mini bala 4 MP', forma: 'mini', W: 2560, H: 1440, sensor: '1/3"', ir: 30, luz: 'ir',
    lentes: [{ f: 2.8, h: 97.0, v: 52.2, d: 107.5, dori: [63, 25.2, 12.6, 6.3] }, { f: 4, h: 79.0, v: 42.3, d: 85.1, dori: [90, 36, 18, 9] }],
    hoja: 'IPC2124LB-SF28-A / SF40-A (ficha del fabricante)', fuente: 'https://cms-unv.uniview.com/Products/Network_Cameras/Easy_Series/EasyBasic_Series/IPC2124LB-SF28-A' },
  { id: 'unv-3614sb-adf-km-i0', marca: 'unv', modelo: 'IPC3614SB-ADF28(40)KM-I0', nombre: 'Turret 4 MP LightHunter', forma: 'turret', W: 2688, H: 1520, sensor: '1/3"', ir: 30, luz: 'ir',
    lentes: [{ f: 2.8, h: 101.1, v: 55.3, d: 111.1, dori: [63, 25.2, 12.6, 6.3] }, { f: 4, h: 83.7, v: 44.9, d: 89.2, dori: [90, 36, 18, 9] }],
    hoja: 'IPC3614SB-ADF28KM-I0 (ficha del fabricante)', fuente: 'https://cms-unv.uniview.com/Products/Network_Cameras/Prime_Series/PRIMEI_Series/IPC3614SB-ADF28KM-I0' },

  { id: 'unv-2122lb-sf-a', marca: 'unv', modelo: 'IPC2122LB-SF28(40)-A', nombre: 'Mini bala 2 MP', forma: 'mini', W: 1920, H: 1080, sensor: '1/2,8"', ir: 30, luz: 'ir', w: 5.5, ip: 'IP67', wdr: 'digital',
    lentes: [{ f: 2.8, h: 101.1, v: 56.5, d: 117, dori: [45, 18, 9, 4.5] }, { f: 4, h: 82.5, v: 44.5, d: 93, doriHoja: [64.3, 24.8, 12.4, 6.2] }],
    nota: 'Con 4 mm la tabla DORI de la hoja no sigue la proporción de la norma: la densidad sale de la focal y el sensor.',
    hoja: 'IPC2122LB-SF28(40)-A Datasheet', fuente: 'https://intellcom.net/files/pdf/1741672847794/IPC2122LB_SF28_A_Datasheet.pdf' },

  // ---------------- TP-Link VIGI (su tabla DORI no sigue la proporción de la norma: la densidad sale de la focal y el sensor) ----------------
  { id: 'vigi-c340', marca: 'tplink', modelo: 'VIGI C340', nombre: 'Bala 4 MP con luz doble (infrarroja y blanca)', forma: 'bala', W: 2560, H: 1440, sensor: '1/3"', ir: 30, luz: 'ir', w: 8, ip: 'IP67', wdr: 'digital',
    lentes: [{ f: 2.8, h: 102.5, v: 55.2, d: 122.1, doriHoja: [64, 27, 13, 6] }, { f: 4, h: 76.3, v: 40.6, d: 90.2, doriHoja: [80, 33, 16, 8] }, { f: 6, h: 50.6, v: 27.8, d: 58.8, doriHoja: [128, 53, 26, 13] }],
    nota: 'De noche tiene infrarrojo y luz blanca de 30 m. La tabla DORI de la hoja no sigue la proporción de la norma: la densidad sale de la focal y el sensor.',
    hoja: 'VIGI C340(2.8/4/6mm) 2.20 Datasheet (08/2025)', fuente: 'https://static.tp-link.com/upload/document-and-bulletins/2025/202508/20250818/VIGI%20C340%282.8%204%206mm%29%202.20%20Datasheet.pdf' },

  // ---------------- Hanwha Vision ----------------
  { id: 'hanwha-qno-6012r', marca: 'hanwha', modelo: 'QNO-6012R', nombre: 'Bala 2 MP Wisenet Q', forma: 'bala', W: 1920, H: 1080, sensor: '1/2,8"', ir: 20, luz: 'ir', w: 7, ip: 'IP66 · IK10', wdr: 120,
    lentes: [{ f: 2.8, h: 114, v: 62, d: 135, doriHoja: [25.1, 10, 5, 2.5] }],
    nota: 'La tabla DORI de la hoja (D 25,1 · I 2,5 m) no cierra con los ángulos de su lente: la densidad sale de la focal y el sensor.',
    hoja: 'QNO-6012R Datasheet (02/2024)', fuente: 'https://download.securityrussia.com/DataSheet_QNO-6012R_240226_EN.pdf' },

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

  { id: 'ubnt-g5-turret-ultra', marca: 'ubnt', modelo: 'UVC-G5-Turret-Ultra', nombre: 'G5 Turret Ultra 2K (4 MP)', forma: 'turret', W: 2688, H: 1512, sensor: null, ir: 30, luz: 'ir', w: 4, ip: 'IP66',
    lentes: [{ f: null, h: 102.4, v: 54.9, d: 120.6 }], nota: 'Ubiquiti no publica la focal ni la tabla DORI: la densidad se calcula con el ángulo horizontal, como si la lente no deformara (cuenta conservadora en el centro).',
    hoja: 'UniFi G5 Turret Ultra · Tech Specs', fuente: 'https://techspecs.ui.com/unifi/cameras-nvrs/uvc-g5-turret-ultra' },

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
    lentes: [{ f: 3.6, h: 84, v: 45, dori: [80, 32, 16, 8] }], nota: 'La hoja aclara que los ángulos pueden variar ±5 % según el ajuste del foco.', w: 5, ip: 'IP67', wdr: 120,
    hoja: 'Datasheet VIP 3430 B/D G2 (09/2023)', fuente: 'https://backend.intelbras.com/sites/default/files/2023-09/Datasheet%20VIP%203430%20B%20D%20G2.pdf' },
  { id: 'intelbras-3430d-g2', marca: 'intelbras', modelo: 'VIP 3430 D G2', nombre: 'Domo 4 MP', forma: 'domo', W: 2688, H: 1520, sensor: '1/3"', ir: 30, luz: 'ir', w: 6.6, ip: 'IP67', wdr: 120,
    lentes: [{ f: 2.8, h: 102, v: 55, dori: [56, 22.4, 11.2, 5.6] }], nota: 'La hoja aclara que los ángulos pueden variar ±5 % según el ajuste del foco.',
    hoja: 'Datasheet VIP 3430 B/D G2 (09/2023)', fuente: 'https://backend.intelbras.com/sites/default/files/2023-09/Datasheet%20VIP%203430%20B%20D%20G2.pdf' },
  { id: 'intelbras-1230b-fcap', marca: 'intelbras', modelo: 'VIP 1230 B FC+ AP', nombre: 'Bala 2 MP Full Color+ (luz doble)', forma: 'bala', W: 1920, H: 1080, sensor: '1/2,8"', ir: 30, luz: 'ir', w: 13.1, ip: 'IP67',
    lentes: [{ f: 3.6, h: 86, v: 46, d: 103, dori: [53.8, 21.5, 10.8, 5.4] }], nota: 'De noche, infrarrojo de 30 m o luz blanca de 20 m (Full Color+): acá se toma el infrarrojo.',
    hoja: 'Datasheet VIP 1230 B/D FC+ AP V3 (11/2026)', fuente: 'https://backend.intelbras.com/sites/default/files/2026-11/V3%20-%20Datasheet%20VIP%201230%20BD%20FC%2B%20AP_0.pdf' },
  { id: 'intelbras-1230d-fcap', marca: 'intelbras', modelo: 'VIP 1230 D FC+ AP', nombre: 'Domo 2 MP Full Color+ (luz doble)', forma: 'domo', W: 1920, H: 1080, sensor: '1/2,8"', ir: 30, luz: 'ir', w: 10, ip: 'IP67',
    lentes: [{ f: 2.8, h: 103, v: 55, d: 123, dori: [44.1, 17.7, 8.8, 4.4] }], nota: 'De noche, infrarrojo de 30 m o luz blanca de 15 m (Full Color+): acá se toma el infrarrojo.',
    hoja: 'Datasheet VIP 1230 B/D FC+ AP V3 (11/2026)', fuente: 'https://backend.intelbras.com/sites/default/files/2026-11/V3%20-%20Datasheet%20VIP%201230%20BD%20FC%2B%20AP_0.pdf' },

  // ---------------- Reolink (no publica tabla DORI: la densidad sale de la focal y el sensor) ----------------
  { id: 'reolink-rlc-810a', marca: 'reolink', modelo: 'RLC-810A', nombre: 'Bala 8 MP (4K)', forma: 'bala', W: 3840, H: 2160, sensor: '1/2,5"', ir: 30, luz: 'ir', w: 12, ip: 'IP66',
    lentes: [{ f: 4, h: 87, v: 44 }], nota: 'La hoja dice sensor de 1/2,49": se toma el formato de 1/2,5". Sin tabla DORI: la densidad sale de la focal (4 mm) y el sensor.',
    hoja: 'RLC-810A (8MP) Specifications', fuente: 'https://manuals.plus/m/f6b36d26e55d3f9ca1b220f1e058667383e689a97a0166341a5cffcd31d66b4b' }
];

// la cámara genérica: se arma a mano (resolución, sensor, focal y, si se sabe, el ángulo de la hoja)
export const RESOLUCIONES = [[1920, 1080, '2 MP · 1920 × 1080'], [2560, 1440, '4 MP · 2560 × 1440'], [2688, 1520, '4 MP · 2688 × 1520'], [2880, 1620, '5 MP · 2880 × 1620'],
  [3072, 1728, '5 MP · 3072 × 1728'], [3200, 1800, '6 MP · 3200 × 1800'], [3840, 2160, '8 MP · 3840 × 2160 (4K)'], [4000, 3000, '12 MP · 4000 × 3000']];
export const GENERICA = { W: 2688, H: 1520, sensor: '1/2,8"', f: 2.8, h: null, ir: 30, luz: 'ir' };

/* Mis modelos: las cámaras que alguien arma a mano (resolución, sensor, focal, ángulo) y guarda para usarlas de nuevo, como un
   modelo más. Viven en este navegador (o en el programa) y, las que usa un proyecto, viajan adentro del proyecto. */
export const PROPIOS = [];
const CLAVE_PROPIOS = 'ondi.camaras.mios';
export function cargarPropios() { try { const L = JSON.parse(localStorage.getItem(CLAVE_PROPIOS) || '[]'); if (Array.isArray(L)) for (const M of L) sumarPropio(M, false); } catch (e) {} }
// valida y suma (o reemplaza) un modelo propio; guardar: también en el navegador
export function sumarPropio(M, guardar = true) {
  if (!M || typeof M !== 'object' || !/^mio-[\w-]{3,40}$/.test(String(M.id)) || !(M.W > 0 && M.H > 0) || !Array.isArray(M.lentes) || !M.lentes.length || !(M.lentes[0].f > 0)) return null;
  const q = { id: String(M.id), marca: 'mio', modelo: String(M.modelo || 'Mi modelo').slice(0, 60), nombre: String(M.nombre || 'Modelo propio').slice(0, 80), forma: FORMAS[M.forma] ? M.forma : 'bala',
    W: Math.round(M.W), H: Math.round(M.H), sensor: String(M.sensor || '1/2,8"'), ir: Math.max(0, +M.ir || 0), luz: M.luz === 'blanca' ? 'blanca' : 'ir', w: M.w > 0 ? +M.w : undefined, propio: true,
    lentes: [{ f: +M.lentes[0].f, h: M.lentes[0].h > 0 ? +M.lentes[0].h : null }], hoja: 'Modelo propio, armado a mano', fuente: '' };
  const i = PROPIOS.findIndex(x => x.id === q.id); if (i >= 0) PROPIOS[i] = q; else PROPIOS.push(q);
  if (guardar) guardarPropios(); return q;
}
export function quitarPropio(id) { const i = PROPIOS.findIndex(x => x.id === id); if (i >= 0) { PROPIOS.splice(i, 1); guardarPropios(); } }
function guardarPropios() { try { localStorage.setItem(CLAVE_PROPIOS, JSON.stringify(PROPIOS)); } catch (e) {} }
export const todos = () => CATALOGO.concat(PROPIOS);
export const modelo = id => CATALOGO.find(m => m.id === id) || PROPIOS.find(m => m.id === id) || null;
