"use strict";

function openSwModal(portNum) {
  const p = state.ports[portNum - 1];
  document.getElementById("swModalHeading").textContent = `Editar Puerto SW ${String(p.port).padStart(2, "0")} (${p.port % 2 === 1 ? "▲ Arriba" : "▼ Abajo"})`;
  document.getElementById("editSwNum").value = p.port;
  document.getElementById("editSwRackPoint").value = p.rackPoint;
  document.getElementById("editSwLabel").value = p.label;
  document.getElementById("editSwDevice").value = p.device;
  document.getElementById("editSwCategory").value = p.category;
  document.getElementById("editSwStatus").value = p.status;
  document.getElementById("editSwVlan").value = p.vlan;
  document.getElementById("editSwBadge").value = p.cableTag || p.badge || "";
  document.getElementById("editSwNotes").value = p.notes || "";
  document.getElementById("editSwModal").classList.add("open");
}

function saveSwEdit(e) {
  e.preventDefault();
  const portNum = Number(document.getElementById("editSwNum").value);
  const p = state.ports[portNum - 1];
  p.rackPoint = document.getElementById("editSwRackPoint").value.trim();
  p.label = document.getElementById("editSwLabel").value.trim();
  p.device = document.getElementById("editSwDevice").value.trim();
  p.category = document.getElementById("editSwCategory").value;
  p.status = document.getElementById("editSwStatus").value;
  p.vlan = document.getElementById("editSwVlan").value.trim();
  const tagVal = document.getElementById("editSwBadge").value.trim();
  if (tagVal.toUpperCase().startsWith("TRNK")) {
    p.cableTag = tagVal;
    p.badge = tagVal;
  } else {
    p.cableTag = "";
    p.badge = tagVal;
  }
  p.notes = document.getElementById("editSwNotes").value.trim();
  saveState();
  closeModals();
  renderAll();
}

function openPpModal(portNum, panelKey = "pp") {
  const arr = getPatchPanelArray(panelKey);
  const pp = arr && arr[portNum - 1];
  if (!pp) return;
  const rowText = pp.port <= 24 ? "Fila Superior" : "Fila Inferior";
  const panelLabel = panelKey === "pp2" ? "Patch Panel 2 (24P6)" : "Patch Panel 1 (24P7)";
  document.getElementById("ppModalHeading").textContent = `Editar ${panelLabel} #${String(pp.port).padStart(2, "0")} (${rowText})`;
  document.getElementById("editPpPanel").value = panelKey;
  document.getElementById("editPpNum").value = pp.port;
  document.getElementById("editPpLabel").value = pp.label || "";
  document.getElementById("editPpPatchId").value = pp.patchId || "";
  document.getElementById("editPpStatus").value = pp.status || "free";
  document.getElementById("editPpCableColor").value = pp.cableColor || "";
  document.getElementById("editPpTapeTag").value = pp.tapeTag || "";
  document.getElementById("editPpIsLab").checked = Boolean(pp.isLab);
  document.getElementById("editPpNotes").value = pp.notes || "";
  document.getElementById("editPpModal").classList.add("open");
}

function savePpEdit(e) {
  e.preventDefault();
  const panelKey = document.getElementById("editPpPanel").value || "pp";
  const portNum = Number(document.getElementById("editPpNum").value);
  const arr = getPatchPanelArray(panelKey);
  const pp = arr && arr[portNum - 1];
  if (!pp) return;
  pp.label = document.getElementById("editPpLabel").value.trim();
  pp.patchId = document.getElementById("editPpPatchId").value.trim();
  pp.status = document.getElementById("editPpStatus").value;
  pp.cableColor = document.getElementById("editPpCableColor").value;
  if (pp.status === "connected" && !pp.cableColor) pp.cableColor = "blue";
  if (pp.status === "free") pp.cableColor = "";
  pp.tapeTag = document.getElementById("editPpTapeTag").value.trim();
  pp.isLab = document.getElementById("editPpIsLab").checked;
  pp.notes = document.getElementById("editPpNotes").value.trim();
  saveState();
  closeModals();
  renderAll();
}

function closeModals() {
  document.getElementById("editSwModal").classList.remove("open");
  const ppModal = document.getElementById("editPpModal");
  if (ppModal) ppModal.classList.remove("open");
}

document.getElementById("editSwModal").addEventListener("click", e => {
  if (e.target.id === "editSwModal") closeModals();
});
const ppModalEl = document.getElementById("editPpModal");
if (ppModalEl) {
  ppModalEl.addEventListener("click", e => {
    if (e.target.id === "editPpModal") closeModals();
  });
}
