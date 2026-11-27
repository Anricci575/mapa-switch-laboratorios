"use strict";

let cableMode = false;
let dragState = null;
let selectedCableColor = "auto";

let moveMode = false;
let dragMoveState = null;

function setChassisModeClass(cls, active) {
  const hw = document.getElementById("hwChassis");
  const pp = document.getElementById("ppChassis");
  const pp2 = document.getElementById("pp2Chassis");
  const rack = document.getElementById("rackInner");
  if (hw) hw.classList.toggle(cls, active);
  if (pp) pp.classList.toggle(cls, active);
  if (pp2) pp2.classList.toggle(cls, active);
  if (rack) rack.classList.toggle(cls, active);
}

function renderCableColorPicker() {
  const wrap = document.getElementById("cableColorPicker");
  if (!wrap) return;
  const swatches = CABLE_PALETTE.slice(0, 10).map(col => {
    const active = selectedCableColor === col ? "active" : "";
    return `<button type="button" class="cable-swatch ${active}" style="background:${col};" title="Usar color ${col}" onclick="setCableColorChoice('${col}')"></button>`;
  }).join("");
  const autoActive = selectedCableColor === "auto" ? "active" : "";
  wrap.innerHTML = `
    <button type="button" class="cable-swatch cable-swatch-auto ${autoActive}" title="Color distinto automático para cada cable" onclick="setCableColorChoice('auto')">Auto</button>
    ${swatches}
  `;
}

function setCableColorChoice(choice) {
  selectedCableColor = choice;
  renderCableColorPicker();
}

function getPendingCableColor() {
  return selectedCableColor === "auto" ? getNextDistinctCableColor() : selectedCableColor;
}

function buildCablePathD(from, to, isCrossDevice, idx = 0) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (isCrossDevice || Math.abs(dy) > 90) {
    const spread = ((idx % 5) - 2) * 14;
    const cOffset = Math.max(45, Math.min(130, Math.abs(dy) * 0.42)) + Math.abs(spread);
    const dir = dy >= 0 ? 1 : -1;
    return `M ${from.x} ${from.y} C ${from.x + spread} ${from.y + dir * cOffset}, ${to.x - spread} ${to.y - dir * cOffset}, ${to.x} ${to.y}`;
  }
  const midX = (from.x + to.x) / 2;
  const lift = Math.max(36, Math.min(125, Math.abs(dx) * 0.25)) + (idx % 4) * 8;
  const midY = Math.min(from.y, to.y) - lift;
  return `M ${from.x} ${from.y} Q ${midX} ${midY} ${to.x} ${to.y}`;
}

// --- MODO MOVER PUERTOS (Switch↔Switch, PP1↔PP1, PP2↔PP2) ---
function toggleMoveMode() {
  moveMode = !moveMode;
  const btn = document.getElementById("moveModeBtn");
  const lbl = document.getElementById("moveModeLabel");
  const hint = document.getElementById("moveModeHint");

  if (moveMode) {
    btn.classList.add("active");
    lbl.textContent = "✋ Modo Mover: ON";
    hint.style.display = "flex";
    setChassisModeClass("move-mode-active", true);
    if (cableMode) toggleCableMode();
  } else {
    btn.classList.remove("active");
    lbl.textContent = "✋ Modo Mover: OFF";
    hint.style.display = "none";
    setChassisModeClass("move-mode-active", false);
    cancelMoveDrag();
  }
}

function startMoveDrag(endpointId, ev) {
  if (dragMoveState) return;
  const parsed = parseEndpoint(endpointId);
  if (!parsed) return;
  dragMoveState = { fromEp: endpointId, type: parsed.type, fromNum: parsed.num };

  const originJack = document.querySelector(`[data-endpoint="${endpointId}"]`);
  let ghost = null;

  if (originJack) {
    originJack.classList.add("is-moving-origin");

    ghost = document.createElement("div");
    ghost.id = "dragGhost";
    ghost.className = `drag-ghost ${originJack.className.replace("is-moving-origin", "")}`;
    ghost.innerHTML = originJack.innerHTML || `<span>${parsed.type.toUpperCase()} ${parsed.num}</span>`;
    ghost.style.left = ev.clientX + "px";
    ghost.style.top = ev.clientY + "px";
    document.body.appendChild(ghost);
    document.body.classList.add("dragging-move");
  }

  const onMove = (e) => {
    if (!dragMoveState) return;

    if (ghost) {
      ghost.style.left = e.clientX + "px";
      ghost.style.top = e.clientY + "px";
    }

    document.querySelectorAll(".is-moving-target").forEach(el => el.classList.remove("is-moving-target"));
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const jack = el?.closest?.("[data-endpoint]");
    if (jack) {
      const targetEp = jack.dataset.endpoint;
      const targetParsed = parseEndpoint(targetEp);
      if (targetParsed && targetParsed.type === dragMoveState.type && targetEp !== dragMoveState.fromEp) {
        jack.classList.add("is-moving-target");
      }
    }

    updateMovePreview(dragMoveState.fromEp, e.clientX, e.clientY);
  };

  const onUp = (e) => {
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerup", onUp);
    document.removeEventListener("pointercancel", onCancel);
    if (!dragMoveState) return;

    const { fromEp, type, fromNum } = dragMoveState;
    if (originJack) originJack.classList.remove("is-moving-origin");
    document.querySelectorAll(".is-moving-target").forEach(el => el.classList.remove("is-moving-target"));

    if (ghost) ghost.remove();
    document.body.classList.remove("dragging-move");
    clearPreview();
    dragMoveState = null;

    const el = document.elementFromPoint(e.clientX, e.clientY);
    const jack = el?.closest?.("[data-endpoint]");
    if (!jack) return;
    const targetEp = jack.dataset.endpoint;
    const targetParsed = parseEndpoint(targetEp);
    if (!targetParsed || targetParsed.type !== type || targetEp === fromEp) return;

    if (type === "sw") {
      swapSwitchPortsData(fromNum, targetParsed.num);
    } else {
      swapPatchPortsData(type, fromNum, targetParsed.num);
    }
  };

  const onCancel = () => {
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerup", onUp);
    document.removeEventListener("pointercancel", onCancel);
    cancelMoveDrag();
  };

  document.addEventListener("pointermove", onMove);
  document.addEventListener("pointerup", onUp);
  document.addEventListener("pointercancel", onCancel);
}

function updateMovePreview(fromEp, mouseX, mouseY) {
  const previewGroup = document.getElementById("previewGroup");
  const rackInner = document.getElementById("rackInner");
  if (!previewGroup || !rackInner) return;

  const from = getEndpointCenter(fromEp);
  if (!from) return;

  const rect = rackInner.getBoundingClientRect();
  const to = { x: mouseX - rect.left, y: mouseY - rect.top };
  const d = buildCablePathD(from, to, false);

  previewGroup.innerHTML = `
    <path d="${d}" stroke="#f59e0b" stroke-width="3" fill="none"
          stroke-dasharray="6,6" opacity="0.9" stroke-linecap="round"/>
    <circle cx="${from.x}" cy="${from.y}" r="5" fill="#f59e0b" opacity="0.8"/>
    <circle cx="${to.x}" cy="${to.y}" r="6" fill="#f59e0b" opacity="0.9"/>
  `;
}

function cancelMoveDrag() {
  if (!dragMoveState) return;
  const ghost = document.getElementById("dragGhost");
  if (ghost) ghost.remove();
  document.body.classList.remove("dragging-move");
  document.querySelectorAll(".is-moving-origin, .is-moving-target").forEach(el => {
    el.classList.remove("is-moving-origin", "is-moving-target");
  });
  clearPreview();
  dragMoveState = null;
}

function swapCableEndpoints(ep1, ep2) {
  if (!Array.isArray(state.cables)) return;
  state.cables.forEach(c => {
    if (c.from === ep1) c.from = ep2;
    else if (c.from === ep2) c.from = ep1;

    if (c.to === ep1) c.to = ep2;
    else if (c.to === ep2) c.to = ep1;
  });
}

function flashSwapSuccess(ep1, ep2) {
  setTimeout(() => {
    const j1 = document.querySelector(`[data-endpoint="${ep1}"]`);
    const j2 = document.querySelector(`[data-endpoint="${ep2}"]`);
    if (j1) j1.classList.add("swap-success");
    if (j2) j2.classList.add("swap-success");
    setTimeout(() => {
      if (j1) j1.classList.remove("swap-success");
      if (j2) j2.classList.remove("swap-success");
    }, 600);
  }, 50);
}

function swapSwitchPortsData(fromPort, toPort) {
  const p1 = state.ports[fromPort - 1];
  const p2 = state.ports[toPort - 1];

  const portNum1 = p1.port;
  const portNum2 = p2.port;

  state.ports[fromPort - 1] = { ...p2, port: portNum1 };
  state.ports[toPort - 1] = { ...p1, port: portNum2 };

  swapCableEndpoints(`sw:${fromPort}`, `sw:${toPort}`);
  saveState();
  renderAll();
  flashSwapSuccess(`sw:${fromPort}`, `sw:${toPort}`);
}

function swapPatchPortsData(panelKey, fromPort, toPort) {
  const arr = getPatchPanelArray(panelKey);
  if (!arr) return;
  const p1 = arr[fromPort - 1];
  const p2 = arr[toPort - 1];

  const portNum1 = p1.port;
  const portNum2 = p2.port;

  arr[fromPort - 1] = { ...p2, port: portNum1 };
  arr[toPort - 1] = { ...p1, port: portNum2 };

  swapCableEndpoints(`${panelKey}:${fromPort}`, `${panelKey}:${toPort}`);
  saveState();
  renderAll();
  flashSwapSuccess(`${panelKey}:${fromPort}`, `${panelKey}:${toPort}`);
}

// --- MODO CABLE (Switch ↔ Patch Panel 1 ↔ Patch Panel 2) ---
function toggleCableMode() {
  cableMode = !cableMode;
  const btn = document.getElementById("cableModeBtn");
  const lbl = document.getElementById("cableModeLabel");
  const hint = document.getElementById("cableModeHint");

  if (cableMode) {
    btn.classList.add("active");
    lbl.textContent = "🔌 Modo Cable: ON";
    hint.style.display = "flex";
    setChassisModeClass("cable-mode-active", true);
    renderCableColorPicker();
    if (moveMode) toggleMoveMode();
  } else {
    btn.classList.remove("active");
    lbl.textContent = "🔌 Modo Cable: OFF";
    hint.style.display = "none";
    setChassisModeClass("cable-mode-active", false);
    cancelDrag();
  }
}

function startCableDrag(endpointId, ev) {
  if (dragState) return;
  const previewColor = getPendingCableColor();
  dragState = { fromEp: endpointId, color: previewColor };

  const originJack = document.querySelector(`[data-endpoint="${endpointId}"]`);
  if (originJack) originJack.classList.add("cable-origin");

  document.body.classList.add("dragging-cable");
  updateCablePreview(ev.clientX, ev.clientY);

  const onMove = (e) => {
    if (!dragState) return;
    updateCablePreview(e.clientX, e.clientY);
  };

  const onUp = (e) => {
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerup", onUp);
    document.removeEventListener("pointercancel", onCancel);
    if (!dragState) return;
    const fromEp = dragState.fromEp;
    const color = dragState.color;

    document.body.classList.remove("dragging-cable");
    if (originJack) originJack.classList.remove("cable-origin");
    document.querySelectorAll(".cable-target").forEach(el => el.classList.remove("cable-target"));
    clearPreview();
    dragState = null;

    const el = document.elementFromPoint(e.clientX, e.clientY);
    const jack = el?.closest?.("[data-endpoint]");
    if (!jack) return;
    const targetEp = jack.dataset.endpoint;
    if (!targetEp || targetEp === fromEp) return;

    const exists = state.cables.some(c =>
      (c.from === fromEp && c.to === targetEp) ||
      (c.from === targetEp && c.to === fromEp)
    );
    if (exists) return;

    state.cables.push({ from: fromEp, to: targetEp, color });
    saveState();
    renderCables();
    renderZoneSummary();
    renderLogicalDiagram();
    renderLabSequence();
    renderTable();
  };

  const onCancel = () => {
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerup", onUp);
    document.removeEventListener("pointercancel", onCancel);
    cancelDrag();
  };

  document.addEventListener("pointermove", onMove);
  document.addEventListener("pointerup", onUp);
  document.addEventListener("pointercancel", onCancel);
}

function updateCablePreview(mouseX, mouseY) {
  if (!dragState) return;
  const previewGroup = document.getElementById("previewGroup");
  const rackInner = document.getElementById("rackInner");
  if (!previewGroup || !rackInner) return;

  const from = getEndpointCenter(dragState.fromEp);
  if (!from) return;

  const rect = rackInner.getBoundingClientRect();
  const to = { x: mouseX - rect.left, y: mouseY - rect.top };

  document.querySelectorAll(".cable-target").forEach(el => el.classList.remove("cable-target"));
  const el = document.elementFromPoint(mouseX, mouseY);
  const jack = el?.closest?.("[data-endpoint]");
  let isCross = Math.abs(to.y - from.y) > 90;
  if (jack) {
    const t = jack.dataset.endpoint;
    if (t && t !== dragState.fromEp) {
      jack.classList.add("cable-target");
      const tp = parseEndpoint(t);
      if (tp && tp.type !== from.type) isCross = true;
    }
  }

  const col = dragState.color || "#38bdf8";
  const d = buildCablePathD(from, to, isCross, (state.cables || []).length);
  previewGroup.innerHTML = `
    <path d="${d}" stroke="#0f172a" stroke-width="6" fill="none" opacity="0.65" stroke-linecap="round"/>
    <path d="${d}" stroke="${col}" stroke-width="3.5" fill="none"
          stroke-dasharray="8,6" opacity="0.95" stroke-linecap="round"/>
    <circle cx="${to.x}" cy="${to.y}" r="7" fill="${col}" opacity="0.9"/>
    <circle cx="${to.x}" cy="${to.y}" r="3" fill="#0f172a"/>
  `;
}

function clearPreview() {
  const previewGroup = document.getElementById("previewGroup");
  if (previewGroup) previewGroup.innerHTML = "";
}

function cancelDrag() {
  if (!dragState) return;
  document.body.classList.remove("dragging-cable");
  document.querySelectorAll(".cable-origin, .cable-target").forEach(el => {
    el.classList.remove("cable-origin", "cable-target");
  });
  clearPreview();
  dragState = null;
}

function renderCables() {
  const overlay = document.getElementById("cableOverlay");
  const rackInner = document.getElementById("rackInner");
  if (!overlay || !rackInner) return;

  const w = rackInner.clientWidth;
  const h = rackInner.clientHeight;
  overlay.setAttribute("viewBox", `0 0 ${w} ${h}`);

  const group = document.getElementById("cableGroup");
  if (!group) return;

  if (!Array.isArray(state.cables)) state.cables = [];

  document.querySelectorAll(".has-virtual-cable").forEach(el => {
    el.classList.remove("has-virtual-cable");
    el.style.removeProperty("--cable-color");
  });
  document.querySelectorAll(".led-connected").forEach(el => {
    el.classList.remove("led-connected");
    el.style.removeProperty("--cable-color");
  });

  group.innerHTML = state.cables.map((cable, idx) => {
    const from = getEndpointCenter(cable.from);
    const to   = getEndpointCenter(cable.to);
    if (!from || !to) return "";

    const color = getCableColor(cable, idx);
    const fromEl = document.querySelector(`[data-endpoint="${cable.from}"]`);
    const toEl   = document.querySelector(`[data-endpoint="${cable.to}"]`);
    if (fromEl) {
      fromEl.classList.add("has-virtual-cable");
      fromEl.style.setProperty("--cable-color", color);
    }
    if (toEl) {
      toEl.classList.add("has-virtual-cable");
      toEl.style.setProperty("--cable-color", color);
    }
    [cable.from, cable.to].forEach(ep => {
      const parsed = parseEndpoint(ep);
      if (parsed && parsed.type === "sw") {
        const ledEl = document.querySelector(`[data-sw-led="${parsed.num}"]`);
        if (ledEl) {
          ledEl.classList.add("led-connected");
          ledEl.style.setProperty("--cable-color", color);
        }
      }
    });

    const isCross = from.type !== to.type;
    const d = buildCablePathD(from, to, isCross, idx);
    const tip = `${formatEndpointShort(cable.from)} ↔ ${formatEndpointShort(cable.to)} (clic en Modo Cable para eliminar)`;

    return `
      <g class="cable-item" data-cable-idx="${idx}">
        <title>${escapeHtml(tip)}</title>
        <path class="cable-casing" d="${d}" stroke="#0f172a" stroke-width="6.4"
              fill="none" opacity="0.72" stroke-linecap="round"/>
        <path class="cable-path" d="${d}" stroke="${color}" stroke-width="3.6"
              fill="none" opacity="0.96" stroke-linecap="round"/>
        <circle class="cable-endpoint" cx="${from.x}" cy="${from.y}" r="5.5"
                fill="${color}" stroke="#ffffff" stroke-width="1.6"/>
        <circle class="cable-endpoint" cx="${to.x}" cy="${to.y}" r="5.5"
                fill="${color}" stroke="#ffffff" stroke-width="1.6"/>
      </g>
    `;
  }).join("");

  group.querySelectorAll(".cable-item").forEach(g => {
    g.addEventListener("click", (e) => {
      if (!cableMode) return;
      e.stopPropagation();
      const idx = Number(g.dataset.cableIdx);
      const c = state.cables[idx];
      if (!c) return;
      if (confirm(`¿Eliminar el cable entre ${formatEndpointShort(c.from)} y ${formatEndpointShort(c.to)}?`)) {
        state.cables.splice(idx, 1);
        saveState();
        renderCables();
        renderZoneSummary();
        renderLogicalDiagram();
        renderLabSequence();
        renderTable();
      }
    });
  });
}

function clearAllCables() {
  if (!state.cables || state.cables.length === 0) {
    alert("No hay cables para borrar.");
    return;
  }
  if (!confirm(`¿Eliminar los ${state.cables.length} cable(s) creados?`)) return;
  state.cables = [];
  saveState();
  renderCables();
  renderZoneSummary();
  renderLogicalDiagram();
  renderLabSequence();
  renderTable();
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (dragState) cancelDrag();
    if (dragMoveState) cancelMoveDrag();
  }
});
window.addEventListener("resize", () => {
  if (state.cables && state.cables.length) renderCables();
});
