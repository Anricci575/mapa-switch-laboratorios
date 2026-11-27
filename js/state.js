"use strict";

let state = loadState();
let currentFilter = "all";
let currentTableView = "switch"; // "switch" | "patch"

function normalizeCables(cables) {
  if (!Array.isArray(cables)) return [];
  return cables.map((c, idx) => ({
    from: typeof c.from === "number" ? `sw:${c.from}` : String(c.from || ""),
    to: typeof c.to === "number" ? `sw:${c.to}` : String(c.to || ""),
    color: c.color || CABLE_PALETTE[idx % CABLE_PALETTE.length]
  })).filter(c => c.from && c.to);
}

function loadState() {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw && Array.isArray(LEGACY_STORAGE_KEYS)) {
      for (const k of LEGACY_STORAGE_KEYS) {
        raw = localStorage.getItem(k);
        if (raw) break;
      }
    }
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.ports) && parsed.ports.length === 52) {
        parsed.cables = normalizeCables(parsed.cables);
        if (!Array.isArray(parsed.patchPanel) || parsed.patchPanel.length !== 48) {
          parsed.patchPanel = buildDefaultPatchPanel();
        }
        if (!Array.isArray(parsed.patchPanel2) || parsed.patchPanel2.length !== 48) {
          parsed.patchPanel2 = buildDefaultPatchPanel2();
        }
        return parsed;
      }
    }
  } catch (e) { console.warn("No se pudo leer localStorage:", e); }
  return {
    meta: { rack: "Rack 14", switchName: "SW Administrable 48P + 4 SFP",
      ip: "Por confirmar", owner: "@Richi_90" },
    ports: buildDefaultPorts(),
    patchPanel: buildDefaultPatchPanel(),
    patchPanel2: buildDefaultPatchPanel2(),
    cables: []
  };
}

function saveState() {
  state.meta = {
    rack: document.getElementById("metaRack").value,
    switchName: document.getElementById("metaSwitch").value,
    ip: document.getElementById("metaIp").value,
    owner: document.getElementById("metaOwner").value
  };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch (e) { console.warn("No se pudo guardar en localStorage:", e); }
}

function syncMetaInputs() {
  document.getElementById("metaRack").value = state.meta.rack || "";
  document.getElementById("metaSwitch").value = state.meta.switchName || "";
  document.getElementById("metaIp").value = state.meta.ip || "";
  document.getElementById("metaOwner").value = state.meta.owner || "";
}

function getLabPortsForCode(code) {
  return state.ports.filter(p => {
    const m = String(p.label || "").match(/LAB\s+(\d+)/);
    return m && m[1] === String(code);
  });
}

function countVerifiedLabs() {
  return LAB_CODES.filter(code => {
    const ports = getLabPortsForCode(code);
    return ports.length > 0 && ports.every(p => p.verified);
  }).length;
}

function updateFilterCounts() {
  const total = state.ports.length;
  const hasCable = portNum => getConnectedCables(`sw:${portNum}`).length > 0;
  const active = state.ports.filter(p => p.status === "1g" || p.status === "100m" || hasCable(p.port)).length;
  const lab = state.ports.filter(p => p.category === "lab" || (p.port >= 33 && p.port <= 44)).length;
  const free = state.ports.filter(p => (p.status === "free" || p.status === "sfp") && !hasCable(p.port)).length;
  const pA = document.getElementById("pillAll");
  const pAct = document.getElementById("pillActive");
  const pL = document.getElementById("pillLab");
  const pF = document.getElementById("pillFree");
  if (pA) pA.textContent = `Todos los puertos (${total})`;
  if (pAct) pAct.textContent = `Solo Activos (${active})`;
  if (pL) pL.textContent = `Laboratorios (${lab})`;
  if (pF) pF.textContent = `Libres / SFP (${free})`;
}

function toggleVerified(portNum, checked) {
  state.ports[portNum - 1].verified = checked;
  saveState();
  renderAll();
}

function setFilter(filter, btn) {
  currentFilter = filter;
  const container = btn.parentElement;
  container.querySelectorAll(".filter-pill").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  renderTable();
}

function setTableView(view, btn) {
  currentTableView = view;
  currentFilter = "all";
  document.getElementById("viewSwitchBtn").classList.toggle("active", view === "switch");
  document.getElementById("viewPatchBtn").classList.toggle("active", view === "patch");
  const vp2 = document.getElementById("viewPatch2Btn");
  if (vp2) vp2.classList.toggle("active", view === "patch2");
  const swPills = document.getElementById("switchFilterPills");
  const ppPills = document.getElementById("patchFilterPills");
  if (swPills) {
    swPills.style.display = view === "switch" ? "flex" : "none";
    swPills.querySelectorAll(".filter-pill").forEach((b, i) => b.classList.toggle("active", i === 0));
  }
  if (ppPills) {
    ppPills.style.display = (view === "patch" || view === "patch2") ? "flex" : "none";
    ppPills.querySelectorAll(".filter-pill").forEach((b, i) => b.classList.toggle("active", i === 0));
  }
  renderTable();
}