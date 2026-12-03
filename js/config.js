"use strict";

const STORAGE_KEY = "sw_rack14_lab_diagram_v9";
const LEGACY_STORAGE_KEYS = ["sw_rack14_lab_diagram_v8", "sw_rack14_lab_diagram_v7"];
const VERCEL_STATE_API_URL = "https://mapa-switch-laboratorios.vercel.app/api/state";

const CABLE_PALETTE = Object.freeze([
  "#38bdf8", // Celeste
  "#f43f5e", // Coral / Rojo
  "#22c55e", // Verde
  "#facc15", // Amarillo
  "#a855f7", // Morado
  "#fb923c", // Naranja
  "#2dd4bf", // Turquesa
  "#ec4899", // Magenta
  "#84cc16", // Lima
  "#60a5fa", // Azul cielo
  "#f87171", // Salmón
  "#c084fc", // Lavanda
  "#34d399", // Esmeralda
  "#fbbf24", // Ámbar
  "#e879f9", // Fucsia
  "#e2e8f0"  // Blanco plata
]);

const PATCH_PANEL_BLOCKS = Object.freeze([
  { id: "pp-top-1", row: "top", start: 1, end: 6 },
  { id: "pp-top-2", row: "top", start: 7, end: 12 },
  { id: "pp-top-3", row: "top", start: 13, end: 18 },
  { id: "pp-top-4", row: "top", start: 19, end: 24 },
  { id: "pp-bot-1", row: "bot", start: 25, end: 30 },
  { id: "pp-bot-2", row: "bot", start: 31, end: 36 },
  { id: "pp-bot-3", row: "bot", start: 37, end: 42 },
  { id: "pp-bot-4", row: "bot", start: 43, end: 48 }
]);

// Datos extraídos directamente de las fotos del Patch Panel LANPRO Cat5e (48 puertos)
const PATCH_PANEL_PHOTO_DATA = {
  1:  { label: "",          patchId: "24P7-01", plugged: false, cableColor: "",     tapeTag: "",      notes: "Sin etiqueta impresa en el panel. Puerto libre." },
  2:  { label: "",          patchId: "24P7-02", plugged: true,  cableColor: "blue", tapeTag: "444?",  notes: "Sin etiqueta impresa. Cable azul conectado con cinta blanca '444...'." },
  3:  { label: "",          patchId: "24P7-03", plugged: true,  cableColor: "blue", tapeTag: "445?",  notes: "Sin etiqueta impresa. Cable azul conectado con cinta blanca '445...'." },
  4:  { label: "",          patchId: "24P7-04", plugged: false, cableColor: "",     tapeTag: "",      notes: "Sin etiqueta impresa en el panel. Puerto libre." },
  5:  { label: "",          patchId: "24P7-05", plugged: false, cableColor: "",     tapeTag: "",      notes: "Sin etiqueta impresa en el panel. Puerto libre." },
  6:  { label: "",          patchId: "24P7-06", plugged: false, cableColor: "",     tapeTag: "",      notes: "Sin etiqueta impresa en el panel. Puerto libre." },
  7:  { label: "4445#2",    patchId: "24P7-07", plugged: false, cableColor: "",     tapeTag: "",      notes: "Salón/LAB 4445 punto #2. Libre en foto." },
  8:  { label: "4444#1",    patchId: "24P7-08", plugged: false, cableColor: "",     tapeTag: "",      notes: "Salón 4444 punto #1. Libre en foto." },
  9:  { label: "4443#2",    patchId: "24P7-09", plugged: false, cableColor: "",     tapeTag: "",      notes: "Salón 4443 punto #2. Libre en foto." },
  10: { label: "4443#1",    patchId: "24P7-10", plugged: false, cableColor: "",     tapeTag: "",      notes: "Salón 4443 punto #1. Libre en foto." },
  11: { label: "4442#4",    patchId: "24P7-11", plugged: false, cableColor: "",     tapeTag: "",      notes: "Salón 4442 punto #4. Libre en foto." },
  12: { label: "4442#3",    patchId: "24P7-12", plugged: false, cableColor: "",     tapeTag: "",      notes: "Salón 4442 punto #3. Libre en foto." },
  13: { label: "4442#2",    patchId: "24P7-13", plugged: false, cableColor: "",     tapeTag: "",      notes: "Salón 4442 punto #2. Libre en foto." },
  14: { label: "4442#1",    patchId: "24P7-14", plugged: false, cableColor: "",     tapeTag: "",      notes: "Salón 4442 punto #1. Libre en foto." },
  15: { label: "4441-2#2",  patchId: "24P7-15", plugged: false, cableColor: "",     tapeTag: "",      notes: "LAB 4441-2 punto #2. Libre en foto." },
  16: { label: "4441-2#1",  patchId: "24P7-16", plugged: true,  cableColor: "blue", tapeTag: "4440",  notes: "Cable azul conectado en foto (cinta '4440')." },
  17: { label: "4441-1#2",  patchId: "24P7-17", plugged: true,  cableColor: "blue", tapeTag: "4440-", notes: "Cable azul conectado en foto (cinta '4440-')." },
  18: { label: "4441-1#1",  patchId: "24P7-18", plugged: true,  cableColor: "blue", tapeTag: "",      notes: "LAB 4441-1 punto #1. Cable azul conectado en foto." },
  19: { label: "4441#2",    patchId: "24P7-19", plugged: false, cableColor: "",     tapeTag: "",      notes: "LAB 4441 punto #2. Libre en foto." },
  20: { label: "4440#2",    patchId: "24P7-20", plugged: true,  cableColor: "blue", tapeTag: "",      notes: "LAB 4440 punto #2. Cable azul conectado en foto." },
  21: { label: "4439#1",    patchId: "24P7-21", plugged: true,  cableColor: "blue", tapeTag: "",      notes: "LAB 4439 punto #1. Cable azul oscuro conectado en foto." },
  22: { label: "4438-2#2",  patchId: "24P7-22", plugged: true,  cableColor: "blue", tapeTag: "",      notes: "LAB 4438-2 punto #2. Cable azul conectado en foto." },
  23: { label: "4438-2#1",  patchId: "24P7-23", plugged: true,  cableColor: "blue", tapeTag: "443?",  notes: "LAB 4438-2 punto #1. Cable azul conectado (cinta '443...')." },
  24: { label: "4438#2",    patchId: "24P7-24", plugged: false, cableColor: "",     tapeTag: "4439*", notes: "LAB 4438 punto #2. Puerto libre; cable suelto con cinta '4439' frente al puerto." },
  25: { label: "4438-1#1",  patchId: "24P7-25", plugged: false, cableColor: "",     tapeTag: "",      notes: "LAB 4438-1 punto #1. Libre en foto." },
  26: { label: "4438#1",    patchId: "24P7-26", plugged: false, cableColor: "",     tapeTag: "",      notes: "LAB 4438 punto #1. Libre en foto." },
  27: { label: "4437#4",    patchId: "24P7-27", plugged: false, cableColor: "",     tapeTag: "",      notes: "Salón 4437 punto #4. Libre en foto." },
  28: { label: "4437#3",    patchId: "24P7-28", plugged: false, cableColor: "",     tapeTag: "",      notes: "Salón 4437 punto #3. Libre en foto." },
  29: { label: "4437#2",    patchId: "24P7-29", plugged: false, cableColor: "",     tapeTag: "",      notes: "Salón 4437 punto #2. Libre en foto." },
  30: { label: "4437#1",    patchId: "24P7-30", plugged: false, cableColor: "",     tapeTag: "",      notes: "Salón 4437 punto #1. Libre en foto." },
  31: { label: "4435#2",    patchId: "24P7-31", plugged: false, cableColor: "",     tapeTag: "",      notes: "LAB 4435 punto #2. Libre en foto." },
  32: { label: "4434-1#4",  patchId: "24P7-32", plugged: false, cableColor: "",     tapeTag: "",      notes: "LAB 4434-1 punto #4. Libre en foto." },
  33: { label: "4434-1#3",  patchId: "24P7-33", plugged: false, cableColor: "",     tapeTag: "",      notes: "LAB 4434-1 punto #3. Libre en foto." },
  34: { label: "4434-1#2",  patchId: "24P7-34", plugged: true,  cableColor: "blue", tapeTag: "443?",  notes: "LAB 4434-1 punto #2. Cable azul conectado (cinta '443...')." },
  35: { label: "4434-1#1",  patchId: "24P7-35", plugged: false, cableColor: "",     tapeTag: "",      notes: "LAB 4434-1 punto #1. Libre en foto." },
  36: { label: "4434#1",    patchId: "24P7-36", plugged: true,  cableColor: "gray", tapeTag: "",      notes: "LAB 4434 punto #1. Cable gris conectado en foto." },
  37: { label: "4433#2",    patchId: "24P7-37", plugged: true,  cableColor: "blue", tapeTag: "",      notes: "LAB 4433 punto #2. Cable azul conectado en foto." },
  38: { label: "4432#1",    patchId: "24P7-38", plugged: true,  cableColor: "blue", tapeTag: "",      notes: "Salón 4432 punto #1. Cable azul conectado en foto." },
  39: { label: "4430#4",    patchId: "24P7-39", plugged: true,  cableColor: "blue", tapeTag: "",      notes: "Salón 4430 punto #4. Cable azul conectado en foto." },
  40: { label: "4430#3",    patchId: "24P7-40", plugged: true,  cableColor: "blue", tapeTag: "",      notes: "Salón 4430 punto #3. Cable azul conectado en foto." },
  41: { label: "4430#2",    patchId: "24P7-41", plugged: false, cableColor: "",     tapeTag: "",      notes: "Salón 4430 punto #2. Libre en foto." },
  42: { label: "4430#1",    patchId: "24P7-42", plugged: false, cableColor: "",     tapeTag: "",      notes: "Salón 4430 punto #1. Libre en foto." },
  43: { label: "4829#2",    patchId: "24P7-43", plugged: false, cableColor: "",     tapeTag: "",      notes: "Punto 4829#2 (etiqueta impresa). Libre en foto." },
  44: { label: "4428#7",    patchId: "24P7-44", plugged: true,  cableColor: "blue", tapeTag: "",      notes: "Salón 4428 punto #7. Cable azul conectado en foto." },
  45: { label: "4428#6",    patchId: "24P7-45", plugged: true,  cableColor: "blue", tapeTag: "",      notes: "Salón 4428 punto #6. Cable azul conectado en foto." },
  46: { label: "4428#4",    patchId: "24P7-46", plugged: true,  cableColor: "gray", tapeTag: "",      notes: "Salón 4428 punto #4. Cable gris conectado en foto." },
  47: { label: "4428#2",    patchId: "24P7-47", plugged: true,  cableColor: "gray", tapeTag: "",      notes: "Salón 4428 punto #2. Cable conectado en foto." },
  48: { label: "4428#1",    patchId: "24P7-48", plugged: true,  cableColor: "blue", tapeTag: "",      notes: "Salón 4428 punto #1. Cable azul conectado en foto." }
};

function buildDefaultPatchPanel() {
  return buildPatchPanelFromPhotoData(PATCH_PANEL_PHOTO_DATA, "24P7");
}

// Datos extraídos directamente de las fotos del Patch Panel 2 LANPRO Cat5e (24P6-01 a 24P6-48)
const PATCH_PANEL_2_PHOTO_DATA = {
  1:  { label: "",           patchId: "24P6-01", plugged: false, cableColor: "",     tapeTag: "", notes: "Sin etiqueta impresa en el panel. Puerto libre." },
  2:  { label: "",           patchId: "24P6-02", plugged: false, cableColor: "",     tapeTag: "", notes: "Sin etiqueta impresa en el panel. Puerto libre." },
  3:  { label: "",           patchId: "24P6-03", plugged: false, cableColor: "",     tapeTag: "", notes: "Sin etiqueta impresa en el panel. Puerto libre." },
  4:  { label: "",           patchId: "24P6-04", plugged: false, cableColor: "",     tapeTag: "", notes: "Sin etiqueta impresa en el panel. Puerto libre." },
  5:  { label: "",           patchId: "24P6-05", plugged: false, cableColor: "",     tapeTag: "", notes: "Sin etiqueta impresa en el panel. Puerto libre." },
  6:  { label: "",           patchId: "24P6-06", plugged: false, cableColor: "",     tapeTag: "", notes: "Sin etiqueta impresa en el panel. Puerto libre." },
  7:  { label: "",           patchId: "24P6-07", plugged: false, cableColor: "",     tapeTag: "", notes: "Sin etiqueta impresa en el panel. Puerto libre." },
  8:  { label: "AS2",        patchId: "24P6-08", plugged: false, cableColor: "",     tapeTag: "", notes: "Etiqueta escrita a lápiz 'AS2' en el panel. Puerto libre." },
  9:  { label: "AS1",        patchId: "24P6-09", plugged: false, cableColor: "",     tapeTag: "", notes: "Etiqueta escrita a lápiz 'AS1' en el panel. Puerto libre." },
  10: { label: "4427#2",     patchId: "24P6-10", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4427 punto #2. Libre en foto." },
  11: { label: "4424-1#3",   patchId: "24P6-11", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4424-1 punto #3. Libre en foto." },
  12: { label: "4424-1#2",   patchId: "24P6-12", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4424-1 punto #2. Libre en foto." },
  13: { label: "4424-1#1",   patchId: "24P6-13", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4424-1 punto #1. Libre en foto." },
  14: { label: "4423-1#3",   patchId: "24P6-14", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4423-1 punto #3. Libre en foto." },
  15: { label: "4423-1#2",   patchId: "24P6-15", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4423-1 punto #2. Libre en foto." },
  16: { label: "4423-1#1",   patchId: "24P6-16", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4423-1 punto #1. Libre en foto." },
  17: { label: "4423#1",     patchId: "24P6-17", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4423 punto #1. Libre en foto." },
  18: { label: "4422#2",     patchId: "24P6-18", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4422 punto #2. Libre en foto." },
  19: { label: "4420#3",     patchId: "24P6-19", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4420 punto #3. Libre en foto." },
  20: { label: "4420#2",     patchId: "24P6-20", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4420 punto #2. Libre en foto." },
  21: { label: "4420#1",     patchId: "24P6-21", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4420 punto #1. Libre en foto." },
  22: { label: "4459-2#1",   patchId: "24P6-22", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4459-2 punto #1. Libre en foto." },
  23: { label: "4459-1-1#3", patchId: "24P6-23", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4459-1-1 punto #3. Libre en foto." },
  24: { label: "4459-1-1#2", patchId: "24P6-24", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4459-1-1 punto #2. Libre en foto." },
  25: { label: "4459-1-1#1", patchId: "24P6-25", plugged: true,  cableColor: "blue", tapeTag: "", notes: "Salón 4459-1-1 punto #1. Cable azul conectado en foto." },
  26: { label: "4459-1#1",   patchId: "24P6-26", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4459-1 punto #1. Libre en foto." },
  27: { label: "4458-1#3",   patchId: "24P6-27", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4458-1 punto #3. Libre en foto." },
  28: { label: "4458-1#2",   patchId: "24P6-28", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4458-1 punto #2. Libre en foto." },
  29: { label: "4458-1#1",   patchId: "24P6-29", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4458-1 punto #1. Libre en foto." },
  30: { label: "4458#1",     patchId: "24P6-30", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4458 punto #1. Libre en foto." },
  31: { label: "4457-1#3",   patchId: "24P6-31", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4457-1 punto #3. Libre en foto." },
  32: { label: "4457-1#2",   patchId: "24P6-32", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4457-1 punto #2. Libre en foto." },
  33: { label: "4457-1#1",   patchId: "24P6-33", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4457-1 punto #1. Libre en foto." },
  34: { label: "4457#2",     patchId: "24P6-34", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4457 punto #2. Libre en foto." },
  35: { label: "4456-1#3",   patchId: "24P6-35", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4456-1 punto #3. Libre en foto." },
  36: { label: "4456-1#2",   patchId: "24P6-36", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4456-1 punto #2. Libre en foto." },
  37: { label: "4456-1#1",   patchId: "24P6-37", plugged: true,  cableColor: "blue", tapeTag: "", notes: "Salón 4456-1 punto #1. Cable azul conectado en foto." },
  38: { label: "4456#1",     patchId: "24P6-38", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4456 punto #1. Libre en foto." },
  39: { label: "4455-3#1",   patchId: "24P6-39", plugged: true,  cableColor: "blue", tapeTag: "", notes: "Salón 4455-3 punto #1. Cable azul conectado en foto." },
  40: { label: "4455#7",     patchId: "24P6-40", plugged: true,  cableColor: "blue", tapeTag: "", notes: "Salón 4455 punto #7. Cable azul conectado en foto." },
  41: { label: "4455#5",     patchId: "24P6-41", plugged: true,  cableColor: "blue", tapeTag: "", notes: "Salón 4455 punto #5. Cable azul conectado en foto." },
  42: { label: "4455#3",     patchId: "24P6-42", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4455 punto #3. Libre en foto." },
  43: { label: "4455#1",     patchId: "24P6-43", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4455 punto #1. Libre en foto." },
  44: { label: "4450#1",     patchId: "24P6-44", plugged: false, cableColor: "",     tapeTag: "", notes: "LAB 4450 punto #1. Libre en foto." },
  45: { label: "4449#4",     patchId: "24P6-45", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4449 punto #4. Libre en foto." },
  46: { label: "4449#3",     patchId: "24P6-46", plugged: false, cableColor: "",     tapeTag: "", notes: "Salón 4449 punto #3. Libre en foto." },
  47: { label: "4449#2",     patchId: "24P6-47", plugged: true,  cableColor: "blue", tapeTag: "", notes: "Salón 4449 punto #2. Cable azul conectado en foto." },
  48: { label: "4449#1",     patchId: "24P6-48", plugged: true,  cableColor: "blue", tapeTag: "", notes: "Salón 4449 punto #1. Cable azul conectado en foto." }
};

function buildDefaultPatchPanel2() {
  return buildPatchPanelFromPhotoData(PATCH_PANEL_2_PHOTO_DATA, "24P6");
}

function buildPatchPanelFromPhotoData(photoMap, prefix) {
  const list = [];
  for (let i = 1; i <= 48; i++) {
    const info = photoMap[i] || {};
    const lbl = info.label || "";
    const isLabRoom = LAB_CODES.some(code => lbl.startsWith(code));
    list.push({
      port: i,
      label: lbl,
      patchId: info.patchId || `${prefix}-${String(i).padStart(2, "0")}`,
      status: info.plugged ? "connected" : "free",
      cableColor: info.cableColor || "",
      tapeTag: info.tapeTag || "",
      isLab: isLabRoom,
      notes: info.notes || ""
    });
  }
  return list;
}

const LAB_PORT_MAP = {
  33: 4433, 34: 4434, 35: 4435, 36: 4438, 37: 4439,
  38: 4440, 39: 4441, 40: 4445, 41: 4446, 42: 4447,
  43: 4450, 44: 4440
};
const LAB_CODES = ['4433','4434','4435','4438','4439','4440','4441','4445','4446','4447','4450'];

const SWITCH_BLOCKS = Object.freeze([
  { id: "b1", title: "1–8", start: 1, end: 8, kind: "std" },
  { id: "b2", title: "9–16", start: 9, end: 16, kind: "std" },
  { id: "b3", title: "17–24", start: 17, end: 24, kind: "std" },
  { id: "b4", title: "25–32", start: 25, end: 32, kind: "std" },
  { id: "b5", title: "33–44 · LAB", start: 33, end: 44, kind: "lab" },
  { id: "b6", title: "45–48", start: 45, end: 48, kind: "trunk" },
  { id: "b7", title: "49–52", start: 49, end: 52, kind: "sfp" }
]);

function buildDefaultPorts() {
  const ports = [];
  for (let i = 1; i <= 52; i++) {
    let port = {
      port: i,
      rackPoint: i >= 49 ? `SFP-${i}` : "Disponible",
      label: `Libre P${i}`,
      device: i >= 49 ? "Ranura libre de fibra óptica (SFP)" : "Puerto disponible sin conexión",
      category: i >= 49 ? "sfp" : "free",
      status: i >= 49 ? "sfp" : "free",
      vlan: "Sin asignar", badge: "", cableTag: "",
      notes: i >= 49 ? "Puerto SFP libre en extremo derecho" : "Disponible para futuras conexiones",
      verified: false
    };
    if (i === 1) {
      port = { ...port, rackPoint: "Cable activo (Por identificar)", label: "16 Clientes",
        device: "Switch o segmento con 16 equipos conectados", category: "clients",
        status: "100m", vlan: "Datos / Red Local", badge: "16",
        notes: "Activo hoy (100 Mbps). Confirmar destino físico en sitio.", verified: true };
    } else if (i === 2) {
      port = { ...port, rackPoint: "Cable activo (Por identificar)", label: "2 Clientes",
        device: "Switch o segmento con 2 equipos conectados", category: "clients",
        status: "100m", vlan: "Datos / Red Local", badge: "2",
        notes: "Activo hoy (100 Mbps). Confirmar destino físico en sitio.", verified: true };
    } else if (i === 3) {
      port = { ...port, rackPoint: "Cable activo (Por identificar)", label: "Cámara IP",
        device: "Cámara de videovigilancia", category: "camera",
        status: "100m", vlan: "CCTV / Cámaras", badge: "CAM",
        notes: "Activo hoy (100 Mbps). Identificar ubicación de la cámara.", verified: true };
    } else if (i >= 33 && i <= 43) {
      const labCode = LAB_PORT_MAP[i];
      const isFirst = i === 34;
      const isDual1 = i === 38;
      port = { ...port, rackPoint: "Por conectar",
        label: isDual1 ? `LAB ${labCode} (SW 1)` : `LAB ${labCode}`,
        device: isDual1 ? `Laboratorio ${labCode} — switch 1 de 2` : `Laboratorio ${labCode}`,
        category: "lab", status: "lab", vlan: "VLAN LAB",
        badge: isDual1 ? `${labCode}-1` : `${labCode}`,
        notes: isFirst
          ? "⭐ PRIMER LABORATORIO A PROBAR: conectar en P34 primero y verificar red/internet."
          : isDual1
            ? "Primer switch del LAB 4440. El segundo switch va en P44 (SW 2)."
            : `Conectar después de probar LAB 4434.`, verified: false };
    } else if (i === 44) {
      port = { ...port, rackPoint: "Por conectar",
        label: "LAB 4440 (SW 2)", device: "Laboratorio 4440 — switch 2 de 2",
        category: "lab", status: "lab", vlan: "VLAN LAB", badge: "4440-2",
        notes: "Segundo switch del LAB 4440. Conectar junto con P38 (SW 1).", verified: false };
    } else if (i === 45) {
      port = { ...port, rackPoint: "Cable azul → Organizador 1U",
        label: "TRnK-E5-2 (AP #1)", device: "Access Point / Troncal (Cable azul TRnK-E5-2)",
        category: "ap", status: "1g", vlan: "Wi-Fi / Trunk", badge: "E5-2",
        cableTag: "TRnK-E5-2", notes: "Visible en foto en P45 (▲) con etiqueta TRnK-E5-2.", verified: true };
    } else if (i === 46) {
      port = { ...port, rackPoint: "Cable azul → Organizador 1U",
        label: "TRnK-E5-1 (AP #2)", device: "Access Point / Troncal (Cable azul TRnK-E5-1)",
        category: "ap", status: "1g", vlan: "Wi-Fi / Trunk", badge: "E5-1",
        cableTag: "TRnK-E5-1", notes: "Visible en foto en P46 (▼) con etiqueta TRnK-E5-1.", verified: true };
    } else if (i === 47) {
      port = { ...port, rackPoint: "Cable azul → Organizador 1U",
        label: "TRnK-E5-3 (Uplink ↑)", device: "Enlace principal hacia Router / Core (1 Gbps)",
        category: "uplink", status: "1g", vlan: "Trunk (Todas las redes)", badge: "E5-3",
        cableTag: "TRnK-E5-3", notes: "Cable azul en P47 (▲). Confirmar si es E5-3 o E5-4.", verified: true };
    } else if (i === 48) {
      port = { ...port, rackPoint: "Cable azul → Organizador 1U",
        label: "TRnK-E5-4 (Uplink ↑)", device: "Segundo enlace hacia Router / Core (1 Gbps)",
        category: "uplink", status: "1g", vlan: "Trunk (Todas las redes)", badge: "E5-4",
        cableTag: "TRnK-E5-4", notes: "Cable azul en P48 (▼). Confirmar si es E5-4 o E5-3.", verified: true };
    }
    ports.push(port);
  }
  return ports;
}