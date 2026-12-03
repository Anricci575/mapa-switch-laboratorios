"use strict";

const STATIC_SEED_HASH_KEY = `${STORAGE_KEY}_static_seed`;

let state = loadState();
let currentFilter = "all";
let currentTableView = "switch"; // "switch" | "patch" | "patch2"

let remoteSyncMode = "local"; // "live" | "github" | "static" | "local"
let activeApiUrl = "/api/state";
let remoteFileSha = null;
let lastSyncedSnapshot = "";
let saveRemoteTimer = null;
let isSavingRemote = false;
let hasQueuedRemoteSave = false;
let hasLocalEdits = Boolean(localStorage.getItem(STORAGE_KEY));

function normalizeCables(cables) {
  if (!Array.isArray(cables)) return [];
  return cables.map((c, idx) => ({
    from: typeof c.from === "number" ? `sw:${c.from}` : String(c.from || ""),
    to: typeof c.to === "number" ? `sw:${c.to}` : String(c.to || ""),
    color: c.color || CABLE_PALETTE[idx % CABLE_PALETTE.length]
  })).filter(c => c.from && c.to);
}

function normalizeStateData(parsed) {
  if (!parsed || !Array.isArray(parsed.ports) || parsed.ports.length !== 52) return null;
  const normalized = {
    meta: {
      rack: parsed.meta?.rack || "Rack 14",
      switchName: parsed.meta?.switchName || "SW Administrable 48P + 4 SFP",
      ip: parsed.meta?.ip || "Por confirmar",
      owner: parsed.meta?.owner || "@Richi_90"
    },
    ports: parsed.ports,
    patchPanel: (Array.isArray(parsed.patchPanel) && parsed.patchPanel.length === 48)
      ? parsed.patchPanel
      : buildDefaultPatchPanel(),
    patchPanel2: (Array.isArray(parsed.patchPanel2) && parsed.patchPanel2.length === 48)
      ? parsed.patchPanel2
      : buildDefaultPatchPanel2(),
    cables: normalizeCables(parsed.cables)
  };
  return normalized;
}

function updateSyncStatusBadge(text, color = "#7dd3fc") {
  const el = document.getElementById("syncStatusText");
  if (el) {
    el.textContent = text;
    el.style.color = color;
  }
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
      const normalized = normalizeStateData(JSON.parse(raw));
      if (normalized) return normalized;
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

function saveState(skipRemote = false) {
  const rackEl = document.getElementById("metaRack");
  const swEl = document.getElementById("metaSwitch");
  const ipEl = document.getElementById("metaIp");
  const ownerEl = document.getElementById("metaOwner");
  if (rackEl && swEl && ipEl && ownerEl) {
    state.meta = {
      rack: rackEl.value,
      switchName: swEl.value,
      ip: ipEl.value,
      owner: ownerEl.value
    };
  }
  const serialized = JSON.stringify(state);
  try { localStorage.setItem(STORAGE_KEY, serialized); }
  catch (e) { console.warn("No se pudo guardar en localStorage:", e); }

  if (!skipRemote) {
    hasLocalEdits = true;
    if (remoteSyncMode === "live" || remoteSyncMode === "github") {
      scheduleRemoteSave();
    }
  }
}

function scheduleRemoteSave() {
  if (saveRemoteTimer) clearTimeout(saveRemoteTimer);
  updateSyncStatusBadge("🟡 Guardando en JSON compartido...", "#fde047");
  saveRemoteTimer = setTimeout(() => {
    saveRemoteTimer = null;
    pushRemoteState();
  }, 250);
}

async function pushRemoteState(useKeepalive = false) {
  if (isSavingRemote) {
    hasQueuedRemoteSave = true;
    return;
  }
  isSavingRemote = true;
  hasQueuedRemoteSave = false;
  const snapshotToSave = JSON.stringify(state);
  try {
    const resp = await fetch(activeApiUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: state, sha: remoteFileSha }),
      keepalive: useKeepalive
    });
    const res = await resp.json();
    if (resp.ok && res.ok) {
      if (res.sha) remoteFileSha = res.sha;
      lastSyncedSnapshot = snapshotToSave;
      updateSyncStatusBadge("🟢 Guardado en vivo (todos los dispositivos)", "#4ade80");
    } else {
      updateSyncStatusBadge(`🟠 ${res.error || res.message || "Falta configurar Storage en Vercel"}`, "#fb923c");
    }
  } catch (e) {
    console.warn("No se pudo sincronizar con la API:", e);
    updateSyncStatusBadge("🟠 Error de red al guardar en vivo (respaldado local)", "#fb923c");
  } finally {
    isSavingRemote = false;
    if (hasQueuedRemoteSave) {
      hasQueuedRemoteSave = false;
      pushRemoteState();
    }
  }
}

function getCandidateApiUrls() {
  const isVercelHost = typeof location !== "undefined" && location.hostname.endsWith(".vercel.app");
  const urls = [];
  if (isVercelHost) {
    urls.push("/api/state");
  } else {
    if (typeof VERCEL_STATE_API_URL === "string" && VERCEL_STATE_API_URL) {
      urls.push(VERCEL_STATE_API_URL);
    }
    urls.push("/api/state");
  }
  return urls;
}

async function fetchSharedJsonState() {
  const candidates = getCandidateApiUrls();
  for (const baseUrl of candidates) {
    try {
      const sep = baseUrl.includes("?") ? "&" : "?";
      const resp = await fetch(`${baseUrl}${sep}t=${Date.now()}`, { cache: "no-store" });
      if (resp.ok) {
        const contentType = resp.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) continue;
        const payload = await resp.json();
        if (payload && payload.data) {
          activeApiUrl = baseUrl;
          return {
            data: payload.data,
            sha: payload.sha || null,
            mode: payload.mode || "static",
            warning: payload.warning || ""
          };
        }
      }
    } catch { /* try next candidate */ }
  }

  try {
    const resp = await fetch(`./js/mapa-visual-switch-laboratorios.json?t=${Date.now()}`, { cache: "no-store" });
    if (resp.ok) {
      const data = await resp.json();
      return { data, sha: null, mode: "static", warning: "" };
    }
  } catch { /* file:// or offline */ }

  return null;
}

async function loadRemoteState({ silent = false } = {}) {
  if (isSavingRemote || saveRemoteTimer || hasQueuedRemoteSave) return;
  const activeModal = document.querySelector(".modal-backdrop.open");
  const isDragging = typeof dragState !== "undefined" && (dragState || dragMoveState);
  const focusedMeta = ["metaRack", "metaSwitch", "metaIp", "metaOwner"].includes(document.activeElement?.id);
  if (silent && (activeModal || isDragging || focusedMeta)) return;

  const result = await fetchSharedJsonState();
  if (!result) {
    if (!silent) updateSyncStatusBadge("🔵 Modo local (localStorage)", "#7dd3fc");
    return;
  }

  remoteSyncMode = result.mode;
  if (result.sha) remoteFileSha = result.sha;

  const normalized = normalizeStateData(result.data);
  if (!normalized) return;

  const incomingSnapshot = JSON.stringify(normalized);

  if (remoteSyncMode === "live" || remoteSyncMode === "github") {
    if (incomingSnapshot !== lastSyncedSnapshot) {
      state = normalized;
      lastSyncedSnapshot = incomingSnapshot;
      saveState(true);
      syncMetaInputs();
      renderAll();
    }
    updateSyncStatusBadge("🟢 Sincronizado en vivo (todos los dispositivos)", "#4ade80");
    return;
  }

  // En modo estático (ej. red local sin acceso a Vercel), actualizar automáticamente si el JSON local fue actualizado por el script
  const prevSeed = localStorage.getItem(STATIC_SEED_HASH_KEY) || "";
  if (!hasLocalEdits || incomingSnapshot !== prevSeed) {
    state = normalized;
    lastSyncedSnapshot = incomingSnapshot;
    try { localStorage.setItem(STATIC_SEED_HASH_KEY, incomingSnapshot); } catch {}
    saveState(true);
    syncMetaInputs();
    renderAll();
  }
  const warnMsg = result.warning
    ? `🟠 Error de sincronización: ${result.warning}`
    : "🔵 Sincronizado vía JSON local (script)";
  updateSyncStatusBadge(warnMsg, "#7dd3fc");
}

function startLiveSyncPolling() {
  setInterval(() => {
    if (document.visibilityState === "visible") {
      loadRemoteState({ silent: true });
    }
  }, 3000);

  window.addEventListener("pagehide", () => {
    if (saveRemoteTimer && (remoteSyncMode === "live" || remoteSyncMode === "github")) {
      clearTimeout(saveRemoteTimer);
      saveRemoteTimer = null;
      pushRemoteState(true);
    }
  });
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