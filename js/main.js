"use strict";

function switchTab(tab, btn) {
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  document.querySelectorAll(".section-card").forEach(sec => {
    const name = sec.dataset.section;
    if (tab === "all" || name === "summary" || name === tab) {
      sec.classList.remove("hidden-by-tab");
    } else {
      sec.classList.add("hidden-by-tab");
    }
  });
  if (tab === "all" || tab === "graphic") {
    requestAnimationFrame(() => renderCables());
  }
}

function exportConfig() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "mapa-visual-switch-laboratorios.json";
  a.click();
  URL.revokeObjectURL(url);
}

function importConfig(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (parsed && Array.isArray(parsed.ports) && parsed.ports.length === 52) {
        state = parsed;
        state.cables = normalizeCables(state.cables);
        if (!Array.isArray(state.patchPanel) || state.patchPanel.length !== 48) {
          state.patchPanel = buildDefaultPatchPanel();
        }
        if (!Array.isArray(state.patchPanel2) || state.patchPanel2.length !== 48) {
          state.patchPanel2 = buildDefaultPatchPanel2();
        }
        saveState();
        syncMetaInputs();
        renderAll();
      } else {
        alert("El archivo JSON no tiene el formato esperado.");
      }
    } catch {
      alert("No se pudo leer el archivo JSON.");
    }
  };
  reader.readAsText(file);
  event.target.value = "";
}

function resetDefaults() {
  if (!confirm("¿Restaurar todos los datos a la configuración inicial?")) return;
  localStorage.removeItem(STORAGE_KEY);
  if (Array.isArray(LEGACY_STORAGE_KEYS)) {
    LEGACY_STORAGE_KEYS.forEach(k => localStorage.removeItem(k));
  }
  state = {
    meta: {
      rack: "Rack 14",
      switchName: "SW Administrable 48P + 4 SFP",
      ip: "Por confirmar",
      owner: "@Richi_90"
    },
    ports: buildDefaultPorts(),
    patchPanel: buildDefaultPatchPanel(),
    patchPanel2: buildDefaultPatchPanel2(),
    cables: []
  };
  syncMetaInputs();
  renderAll();
}

// Inicialización
["metaRack", "metaSwitch", "metaIp", "metaOwner"].forEach(id => {
  document.getElementById(id).addEventListener("input", saveState);
});

document.addEventListener("DOMContentLoaded", async () => {
  syncMetaInputs();
  renderAll();
  await loadRemoteState({ silent: false });
  startLiveSyncPolling();
});