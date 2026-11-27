"use strict";

function renderZoneSummary() {
  const labVerified = countVerifiedLabs();
  const freeRj45 = state.ports.filter(p => p.port <= 48 && p.status === "free" && getConnectedCables(`sw:${p.port}`).length === 0).length;
  const cableCount = (state.cables || []).length;
  const pp1Connected = (state.patchPanel || []).filter(p => p.status === "connected" || getConnectedCables(`pp:${p.port}`).length > 0).length;
  const pp2Connected = (state.patchPanel2 || []).filter(p => p.status === "connected" || getConnectedCables(`pp2:${p.port}`).length > 0).length;
  const dualPorts = state.ports.filter(p => isDualSwitchPort(p)).map(p => `P${p.port}`);
  const dualPortsText = dualPorts.length ? dualPorts.join(" + ") : "P38 + P44";
  const firstLab = state.ports.find(p => isFirstLabPort(p));
  const firstLabText = firstLab ? `P${firstLab.port}` : "P34";

  document.getElementById("zoneSummaryGrid").innerHTML = `
    <div class="zone-card zone-amber">
      <div class="zone-icon">📹</div>
      <div>
        <div class="zone-title">Equipos Actuales (100 Mbps)</div>
        <div class="zone-ports">Puertos 1, 2 y 3</div>
        <p class="zone-desc"><strong>P1:</strong> 16 clientes · <strong>P2:</strong> 2 clientes · <strong>P3:</strong> Cámara IP.</p>
      </div>
    </div>
    <div class="zone-card zone-sky">
      <div class="zone-icon">🧪</div>
      <div>
        <div class="zone-title">Zona Laboratorios (${labVerified}/11 labs verificados)</div>
        <div class="zone-ports">P33–P44 (11 labs, 12 puertos)</div>
        <p class="zone-desc"><strong>4440</strong> usa 2 switchs (${dualPortsText}). El resto 1 puerto. <strong>${firstLabText} ★</strong> primero.</p>
      </div>
    </div>
    <div class="zone-card zone-green">
      <div class="zone-icon">🔵</div>
      <div>
        <div class="zone-title">Patch Panels + Enlaces (1G)</div>
        <div class="zone-ports">PP1: ${pp1Connected}/48 · PP2: ${pp2Connected}/48 · ${cableCount} cable(s)</div>
        <p class="zone-desc"><strong>TRnK-E5-1..4</strong> en P45–P48. En <strong>Modo Cable 🔌</strong> cada conexión usa un color distinto.</p>
      </div>
    </div>
    <div class="zone-card zone-slate">
      <div class="zone-icon">🔌</div>
      <div>
        <div class="zone-title">Puertos Libres</div>
        <div class="zone-ports">${freeRj45} RJ45 + 4 SFP libres</div>
        <p class="zone-desc"><strong>P4–P32</strong> (${freeRj45} RJ45) y <strong>4 SFP</strong>. Debajo: Patch Panel 1 (<strong>24P7</strong>) y 2 (<strong>24P6</strong>).</p>
      </div>
    </div>
  `;
}

function renderCableOrganizer() {
  const bar = document.getElementById("cableOrganizerBar");
  bar.innerHTML = SWITCH_BLOCKS.map(block => {
    const colCount = (block.end - block.start + 1) / 2;
    const flexVal = colCount * 42 + 16;
    const zoneCls = block.kind === "lab" ? "is-lab-zone" : block.kind === "trunk" ? "is-trunk-zone" : "";
    let slotsHtml = "";
    for (let c = 0; c < colCount; c++) {
      const pOdd = block.start + c * 2;
      const pEven = pOdd + 1;
      if (block.kind === "trunk") {
        const label = c === 0 ? "E5-1/2" : "E5-3/4";
        const tip = `Cables azules ${label} (P${pOdd}–P${pEven})`;
        slotsHtml += `<div class="org-slot has-blue-cable" title="${tip}"><span>${label}</span></div>`;
      } else {
        slotsHtml += `<div class="org-slot" title="Guía sobre P${pOdd}–P${pEven}"></div>`;
      }
    }
    return `<div class="org-section ${zoneCls}" style="--cols:${colCount}; flex:${flexVal} 1 0;">${slotsHtml}</div>`;
  }).join("");
}

function renderSwitchJackHtml(p) {
  const sideLabel = p.port % 2 === 1 ? "▲ arriba" : "▼ abajo";
  const dualCls = isDualSwitchPort(p) ? "is-dual-switch" : "";
  const cls = `${p.cableTag ? "has-blue-cord" : `status-${p.status}`} ${isFirstLabPort(p) ? "is-first-lab" : ""} ${dualCls}`;
  let innerHtml = "";
  if (p.cableTag) {
    const roleText = p.category === "uplink" ? "UP ↑" : "AP";
    const shortTag = escapeHtml(p.cableTag.replace("TRnK-", ""));
    innerHtml = `<span class="cord-role">${roleText}</span><span class="cord-label">${shortTag}</span>`;
  } else {
    let mini = "";
    if (p.port >= 33 && p.port <= 44) {
      mini = p.badge || p.label.replace("LAB ", "");
    } else if (p.badge) {
      mini = p.badge;
    } else if (p.port >= 49) {
      mini = "SFP";
    }
    innerHtml = `<span class="hw-jack-mini">${escapeHtml(mini)}</span>`;
  }
  return `<div class="hw-jack ${cls}" data-sw-port="${p.port}" data-endpoint="sw:${p.port}" title="Puerto ${p.port} (${sideLabel}): ${escapeHtml(p.label)} — ${escapeHtml(p.device)}">${innerHtml}</div>`;
}

function renderPortTagHtml(p, isTop) {
  const led = p.status === "1g" ? "led-1g" : p.status === "100m" ? "led-100m"
    : p.status === "lab" ? (isDualSwitchPort(p) ? "led-dual" : "led-lab") : "";
  const arrow = isTop ? "▲" : "▼";
  const posLabel = isTop ? "fila superior" : "fila inferior";
  const starHtml = isFirstLabPort(p) ? `<span class="hw-first-star" title="1° laboratorio en probar">★</span>` : "";
  return `<div class="hw-port-tag ${isTop ? "top-tag" : "bot-tag"}" title="Puerto ${p.port} (${arrow} ${posLabel})">
    <span class="hw-port-num">${p.port}</span>
    <span class="hw-port-arrow">${arrow}</span>
    <span class="hw-led-dot ${led}" data-sw-led="${p.port}"></span>
    ${starHtml}
  </div>`;
}

function renderPhysicalSwitch() {
  const row = document.getElementById("hwSwitchRow");
  row.innerHTML = "";
  SWITCH_BLOCKS.forEach(block => {
    const colCount = (block.end - block.start + 1) / 2;
    const flexVal = colCount * 42 + 16;
    const blockEl = document.createElement("div");
    const extraClass = block.kind === "lab" ? "block-lab" : block.kind === "trunk" ? "block-trunk" : "";
    blockEl.className = `hw-block ${extraClass}`;
    blockEl.style.flex = `${flexVal} 1 0`;

    let colsHtml = "";
    for (let pOdd = block.start; pOdd <= block.end; pOdd += 2) {
      const topP = state.ports[pOdd - 1];
      const botP = state.ports[pOdd];
      colsHtml += `
        <div class="hw-col">
          ${renderPortTagHtml(topP, true)}
          <div class="hw-jack-pair">
            ${renderSwitchJackHtml(topP)}
            ${renderSwitchJackHtml(botP)}
          </div>
          ${renderPortTagHtml(botP, false)}
        </div>`;
    }
    const blockBadge = block.kind === "lab"
      ? `<span class="hw-badge-tag tag-lab">🧪 11 Labs (P34 ★)</span>`
      : block.kind === "trunk"
        ? `<span class="hw-badge-tag tag-trunk">TRnK</span>`
        : block.kind === "sfp"
          ? `<span class="hw-badge-tag tag-sfp">SFP</span>`
          : (block.start === 1 ? `<span class="hw-badge-tag tag-active">P1–3 Activos</span>` : `<span class="hw-badge-tag tag-free">Libres</span>`);

    blockEl.innerHTML = `
      <div class="hw-block-header">
        <span class="hw-block-title">${block.title}</span>
        ${blockBadge}
      </div>
      <div class="hw-cols" style="--cols:${colCount};">${colsHtml}</div>
      ${block.kind === "sfp" ? `<div class="sfp-legend-foot">1000Base-X / FX</div>` : ""}`;

    blockEl.querySelectorAll(".hw-jack").forEach(j => {
      const num = Number(j.dataset.swPort);
      j.addEventListener("mouseenter", () => { if (!cableMode && !moveMode) highlightSwitchPort(num, true); });
      j.addEventListener("mouseleave", () => { if (!cableMode && !moveMode) highlightSwitchPort(num, false); });
      
      j.addEventListener("pointerdown", (e) => {
        if (moveMode) {
          e.preventDefault();
          e.stopPropagation();
          startMoveDrag(`sw:${num}`, e);
        } else if (cableMode) {
          e.preventDefault();
          e.stopPropagation();
          startCableDrag(`sw:${num}`, e);
        }
      });
      
      j.addEventListener("click", () => {
        if (cableMode || moveMode) return;
        openSwModal(num);
      });
    });
    row.appendChild(blockEl);
  });
}

function highlightSwitchPort(swPort, active) {
  document.querySelectorAll(`[data-sw-port="${swPort}"]`).forEach(el => el.classList.toggle("is-highlighted", active));
  if (active) {
    const p = state.ports[swPort - 1];
    const conns = getConnectedCables(`sw:${swPort}`);
    const connHtml = conns.length
      ? ` · 🔌 Conectado a: ` + conns.map(c =>
          `<span class="mono-badge" style="background:#1e293b;color:#fff;border:1px solid ${c.color};"><span class="cable-dot-inline" style="background:${c.color};"></span>${escapeHtml(formatEndpointShort(c.peer))}</span>`
        ).join(" ")
      : "";
    document.getElementById("inspectorBar").innerHTML = `
      <span>
        🖧 <strong>SW Puerto ${String(p.port).padStart(2, "0")} (${p.port % 2 === 1 ? "▲ arriba" : "▼ abajo"})</strong> ·
        <strong>${escapeHtml(p.label)}</strong> — ${escapeHtml(p.device)} ·
        Rack: <span class="mono-badge" style="background:#334155;color:#fff;">${escapeHtml(p.rackPoint)}</span>${connHtml}
      </span>
      <span style="color:#7dd3fc;">Haz clic para editar este puerto</span>`;
  }
}

function renderSinglePatchPanel(panelKey, chassisId, topRowId, botRowId) {
  const topRow = document.getElementById(topRowId);
  const botRow = document.getElementById(botRowId);
  const arr = getPatchPanelArray(panelKey);
  if (!topRow || !botRow || !Array.isArray(arr)) return;
  const panelTitle = panelKey === "pp2" ? "Patch Panel 2" : "Patch Panel 1";

  const renderRowBlocks = (rowName) => {
    const blocks = PATCH_PANEL_BLOCKS.filter(b => b.row === rowName);
    return blocks.map(block => {
      let colsHtml = "";
      for (let num = block.start; num <= block.end; num++) {
        const pp = arr[num - 1];
        const isBlank = !pp.label;
        const stripCls = isBlank ? "is-blank" : pp.isLab ? "is-lab-strip" : "";
        const jackCls = pp.status === "connected"
          ? `pp-connected-${pp.cableColor || "blue"}`
          : "pp-free";
        const innerJack = pp.tapeTag
          ? `<span class="pp-tape-pill" title="Cinta manual: ${escapeHtml(pp.tapeTag)}">${escapeHtml(pp.tapeTag)}</span>`
          : pp.status === "connected"
            ? `<span class="pp-plug-dot"></span>`
            : "";
        const titleParts = [
          `${panelTitle} #${pp.port} (${pp.patchId})`,
          pp.label ? `Punto: ${pp.label}` : "Sin etiqueta impresa",
          pp.status === "connected" ? `Conectado (cable ${pp.cableColor || "azul"})` : "Libre",
          pp.tapeTag ? `Cinta: ${pp.tapeTag}` : ""
        ].filter(Boolean).join(" · ");

        colsHtml += `
          <div class="pp-col">
            <div class="pp-label-strip ${stripCls}" title="${escapeHtml(titleParts)}">
              <div class="pp-lbl-room">${escapeHtml(pp.label || "—")}</div>
              <div class="pp-lbl-id">${escapeHtml(pp.patchId)}</div>
            </div>
            <div class="pp-jack ${jackCls}" data-pp-panel="${panelKey}" data-pp-port="${pp.port}" data-endpoint="${panelKey}:${pp.port}" title="${escapeHtml(titleParts)}">
              ${innerJack}
            </div>
            <div class="pp-port-num">${pp.port}</div>
          </div>`;
      }
      return `<div class="pp-block">${colsHtml}</div>`;
    }).join("");
  };

  topRow.innerHTML = renderRowBlocks("top");
  botRow.innerHTML = renderRowBlocks("bot");

  document.querySelectorAll(`#${chassisId} .pp-jack`).forEach(j => {
    const num = Number(j.dataset.ppPort);
    j.addEventListener("mouseenter", () => { if (!cableMode && !moveMode) highlightPatchPort(panelKey, num, true); });
    j.addEventListener("mouseleave", () => { if (!cableMode && !moveMode) highlightPatchPort(panelKey, num, false); });

    j.addEventListener("pointerdown", (e) => {
      if (moveMode) {
        e.preventDefault();
        e.stopPropagation();
        startMoveDrag(`${panelKey}:${num}`, e);
      } else if (cableMode) {
        e.preventDefault();
        e.stopPropagation();
        startCableDrag(`${panelKey}:${num}`, e);
      }
    });

    j.addEventListener("click", () => {
      if (cableMode || moveMode) return;
      openPpModal(num, panelKey);
    });
  });
}

function renderPatchPanels() {
  renderSinglePatchPanel("pp", "ppChassis", "ppTopRow", "ppBotRow");
  renderSinglePatchPanel("pp2", "pp2Chassis", "pp2TopRow", "pp2BotRow");
}

function highlightPatchPort(panelKey, ppNum, active) {
  document.querySelectorAll(`[data-endpoint="${panelKey}:${ppNum}"]`).forEach(el => el.classList.toggle("is-highlighted", active));
  if (active) {
    const arr = getPatchPanelArray(panelKey);
    const pp = arr && arr[ppNum - 1];
    if (!pp) return;
    const panelName = panelKey === "pp2" ? "Patch Panel 2 (24P6)" : "Patch Panel 1 (24P7)";
    const conns = getConnectedCables(`${panelKey}:${ppNum}`);
    const connHtml = conns.length
      ? ` · 🔌 Cable a: ` + conns.map(c =>
          `<span class="mono-badge" style="background:#1e293b;color:#fff;border:1px solid ${c.color};"><span class="cable-dot-inline" style="background:${c.color};"></span>${escapeHtml(formatEndpointShort(c.peer))}</span>`
        ).join(" ")
      : "";
    const tapeHtml = pp.tapeTag ? ` · Cinta: <span class="mono-badge" style="background:#fef08a;color:#713f12;">${escapeHtml(pp.tapeTag)}</span>` : "";
    const estado = pp.status === "connected" ? `Conectado en foto (${pp.cableColor || "azul"})` : "Libre en foto";
    document.getElementById("inspectorBar").innerHTML = `
      <span>
        🔌 <strong>${panelName} #${String(pp.port).padStart(2, "0")}</strong> ·
        <strong>${escapeHtml(pp.label || "Sin etiqueta impresa")}</strong>
        <span class="mono-badge" style="background:#334155;color:#fff;">${escapeHtml(pp.patchId)}</span> ·
        ${estado}${tapeHtml}${connHtml}
      </span>
      <span style="color:#5eead4;">Haz clic para editar este punto</span>`;
  }
}

function renderLabSequence() {
  const grid = document.getElementById("labSequenceGrid");
  const labs = state.ports.slice(32, 44);
  grid.innerHTML = labs.map(p => {
    const isFirst = isFirstLabPort(p);
    const isDual = isDualSwitchPort(p);
    const swLabel = getDualSwitchLabel(p);
    const tileClass = p.verified ? "is-done" : isFirst ? "is-first-test" : isDual ? "is-dual" : "";
    const badge = isFirst
      ? `<span class="lab-badge-pill" style="background:#2563eb;">⭐ 1° PROBAR</span>`
      : p.verified
        ? `<span class="lab-badge-pill" style="background:#16a34a;">LISTO</span>`
        : isDual
          ? `<span class="lab-badge-pill" style="background:#7c3aed;">SW ${swLabel}</span>`
          : `<span class="lab-badge-pill" style="background:#0284c7;">LAB</span>`;
    const conns = getConnectedCables(`sw:${p.port}`);
    const rackStateHtml = conns.length
      ? conns.map(c => `<span class="cable-badge" style="border-color:${c.color};"><span class="cable-dot-inline" style="background:${c.color};"></span>${escapeHtml(formatEndpointShort(c.peer))}</span>`).join(" ")
      : `<strong>${escapeHtml(p.rackPoint)}</strong>`;
    return `
      <div class="lab-step-tile ${tileClass}">
        <div class="lab-tile-top" style="white-space:nowrap;">
          <span>Puerto ${p.port} (${p.port % 2 === 1 ? "▲" : "▼"})</span>
          ${badge}
        </div>
        <div class="lab-tile-name">${escapeHtml(p.label)}</div>
        <div class="lab-tile-rack">${conns.length ? "Conectado:" : "Estado:"} ${rackStateHtml}</div>
        <div class="lab-tile-actions">
          <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer; font-weight:700;">
            <input type="checkbox" ${p.verified ? "checked" : ""} onchange="toggleVerified(${p.port}, this.checked)" />
            ${p.verified ? "✅ Verificado" : "Marcar listo"}
          </label>
          <button class="btn" style="padding:3px 8px; font-size:0.73rem;" onclick="openSwModal(${p.port})">Editar</button>
        </div>
      </div>`;
  }).join("");
}

function truncateSvgText(str, maxLen) {
  const s = String(str ?? "").trim();
  if (s.length <= maxLen) return s;
  return s.slice(0, Math.max(1, maxLen - 1)) + "…";
}

function findPatchPanelRefForLab(lp) {
  const m = String(lp && lp.label || "").match(/LAB\s+(\d+)/);
  if (!m) return null;
  const code = m[1];
  const panels = [
    { key: "PP1", arr: state.patchPanel || [] },
    { key: "PP2", arr: state.patchPanel2 || [] }
  ];
  const matches = [];
  panels.forEach(({ key, arr }) => {
    arr.forEach(pp => {
      if (String(pp.label || "").startsWith(code)) {
        matches.push({ panel: key, pp });
      }
    });
  });
  if (!matches.length) return null;
  const preferred = matches.find(item => item.pp.status === "connected") || matches[0];
  return `${preferred.panel} #${String(preferred.pp.port).padStart(2, "0")} (${preferred.pp.label})`;
}

function getLogicalSublineForPort(p, maxLen = 21) {
  const conns = getConnectedCables(`sw:${p.port}`);
  if (conns.length) {
    const first = conns[0];
    const extra = conns.length > 1 ? ` +${conns.length - 1}` : "";
    return {
      text: truncateSvgText(`${formatEndpointShort(first.peer)}${extra}`, maxLen),
      color: first.color,
      isConnected: true
    };
  }
  const rackPt = String(p.rackPoint || "").trim();
  if (p.category === "lab" && (!rackPt || rackPt.toLowerCase() === "por conectar")) {
    const ppRef = findPatchPanelRefForLab(p);
    if (ppRef) {
      return { text: truncateSvgText(`Ref: ${ppRef}`, maxLen), color: "#0369a1", isConnected: false, isRef: true };
    }
  }
  return { text: truncateSvgText(rackPt || "Por conectar", maxLen), color: "#64748b", isConnected: false };
}

function formatApCardTitle(p) {
  const lbl = String(p.label || "");
  if (p.cableTag && lbl.includes(p.cableTag)) {
    const cleaned = lbl.replace(p.cableTag, "").replace(/^\s*[-–·()]?\s*/, "").replace(/\)\s*$/, "").trim();
    if (cleaned) return cleaned;
  }
  return lbl;
}

function renderLogicalDiagram() {
  const p1 = state.ports[0], p2 = state.ports[1], p3 = state.ports[2];
  const p45 = state.ports[44], p46 = state.ports[45], p47 = state.ports[46], p48 = state.ports[47];
  const labs = state.ports.slice(32, 44);

  const labVerified = countVerifiedLabs();
  const freeRj45 = state.ports.filter(p => p.port <= 48 && p.status === "free").length;
  const freeSfp = state.ports.filter(p => p.port >= 49 && (p.status === "sfp" || p.status === "free")).length;
  const dualPorts = state.ports.filter(p => isDualSwitchPort(p)).map(p => `P${p.port}`);
  const dualPortsText = dualPorts.length ? dualPorts.join(" + ") : "P38 + P44";
  const firstLab = state.ports.find(p => isFirstLabPort(p));
  const firstLabText = firstLab ? `P${firstLab.port}` : "P34";

  const cables = Array.isArray(state.cables) ? state.cables : [];
  const pp1Arr = state.patchPanel || [];
  const pp2Arr = state.patchPanel2 || [];
  const pp1Conn = pp1Arr.filter(p => p.status === "connected").length;
  const pp2Conn = pp2Arr.filter(p => p.status === "connected").length;
  const pp1Lab = pp1Arr.filter(p => p.isLab).length;
  const pp2Lab = pp2Arr.filter(p => p.isLab).length;
  const pp1Traced = cables.filter(c => String(c.from).startsWith("pp:") || String(c.to).startsWith("pp:")).length;
  const pp2Traced = cables.filter(c => String(c.from).startsWith("pp2:") || String(c.to).startsWith("pp2:")).length;

  const p1Sub = getLogicalSublineForPort(p1, 24);
  const p2Sub = getLogicalSublineForPort(p2, 24);
  const p3Sub = getLogicalSublineForPort(p3, 21);
  const p45Sub = getLogicalSublineForPort(p45, 22);
  const p46Sub = getLogicalSublineForPort(p46, 22);

  const labCards = labs.map((lp, idx) => {
    const col = idx % 4, row = Math.floor(idx / 4);
    const x = 668 + col * 146, y = 374 + row * 74;
    const isFirst = isFirstLabPort(lp);
    const isDual = isDualSwitchPort(lp);
    const swLabel = getDualSwitchLabel(lp);
    const sub = getLogicalSublineForPort(lp, 19);
    const fill = lp.verified ? "#dcfce7" : isFirst ? "#dbeafe" : isDual ? "#f3e8ff" : "#ffffff";
    const stroke = lp.verified ? "#16a34a" : isFirst ? "#2563eb" : isDual ? "#7c3aed" : sub.isConnected ? "#0284c7" : "#38bdf8";
    const subX = sub.isConnected ? x + 20 : x + 10;
    const subFill = sub.isConnected ? "#0f172a" : sub.isRef ? "#0369a1" : "#64748b";
    const subWeight = sub.isConnected ? "700" : "500";
    return `
      <g style="cursor:pointer;" onclick="openSwModal(${lp.port})">
        <rect x="${x}" y="${y}" width="138" height="64" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="${isFirst || sub.isConnected ? 2.1 : 1.5}"/>
        <text x="${x + 10}" y="${y + 18}" font-size="10.5" font-weight="700" fill="#475569">Puerto ${lp.port} (${lp.port % 2 === 1 ? "▲" : "▼"})${lp.verified ? " ✅" : ""}</text>
        <text x="${x + 10}" y="${y + 36}" font-size="12" font-weight="800" fill="#0f172a">${escapeHtml(truncateSvgText(lp.label, 16))}</text>
        ${sub.isConnected ? `<circle cx="${x + 13}" cy="${y + 50}" r="3.6" fill="${sub.color}" stroke="#0f172a" stroke-width="0.8"/>` : ""}
        <text x="${subX}" y="${y + 53}" font-size="9.2" font-weight="${subWeight}" fill="${subFill}">${escapeHtml(sub.text)}</text>
        ${isFirst ? `<rect x="${x + 70}" y="${y - 9}" width="64" height="17" rx="8.5" fill="#2563eb"/><text x="${x + 102}" y="${y + 3}" text-anchor="middle" font-size="8.8" font-weight="800" fill="#fff">1° PROBAR</text>` : ""}
        ${isDual ? `<rect x="${x + 80}" y="${y - 9}" width="54" height="17" rx="8.5" fill="#7c3aed"/><text x="${x + 107}" y="${y + 3}" text-anchor="middle" font-size="8.8" font-weight="800" fill="#fff">SW ${swLabel}</text>` : ""}
      </g>`;
  }).join("");

  document.getElementById("logicalSvgContainer").innerHTML = `
    <svg viewBox="0 0 1280 756" width="1280" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, system-ui, sans-serif">
      <!-- Core / Router -->
      <rect x="410" y="16" width="460" height="72" rx="16" fill="#0f172a" stroke="#334155" stroke-width="2"/>
      <text x="640" y="45" text-anchor="middle" font-size="15.5" font-weight="800" fill="#ffffff">🌐 Red Principal / Router / Core (E5)</text>
      <text x="640" y="67" text-anchor="middle" font-size="12" fill="#cbd5e1">Envía internet y todas las redes hacia el ${escapeHtml(state.meta.rack || "Rack 14")}</text>

      <!-- Uplinks simétricos P47 & P48 -->
      <line x1="500" y1="88" x2="500" y2="168" stroke="#2563eb" stroke-width="4"/>
      <g style="cursor:pointer;" onclick="openSwModal(47)">
        <rect x="386" y="114" width="228" height="28" rx="14" fill="#dbeafe" stroke="#2563eb" stroke-width="1.6"/>
        <text x="500" y="132" text-anchor="middle" font-size="11" font-weight="800" fill="#1e40af">P47 · ${escapeHtml(p47.cableTag || "TRnK-E5-3")} (1 Gbps ↑)</text>
      </g>

      <line x1="780" y1="88" x2="780" y2="168" stroke="#2563eb" stroke-width="4"/>
      <g style="cursor:pointer;" onclick="openSwModal(48)">
        <rect x="666" y="114" width="228" height="28" rx="14" fill="#dbeafe" stroke="#2563eb" stroke-width="1.6"/>
        <text x="780" y="132" text-anchor="middle" font-size="11" font-weight="800" fill="#1e40af">P48 · ${escapeHtml(p48.cableTag || "TRnK-E5-4")} (1 Gbps ↑)</text>
      </g>

      <!-- Switch Principal -->
      <rect x="180" y="168" width="920" height="84" rx="18" fill="#1e293b" stroke="#0f172a" stroke-width="2.5"/>
      <text x="640" y="198" text-anchor="middle" font-size="17" font-weight="800" fill="#ffffff">🖧 ${escapeHtml(state.meta.switchName)}</text>
      <text x="640" y="220" text-anchor="middle" font-size="12.5" fill="#cbd5e1">${escapeHtml(state.meta.rack)} · IP: ${escapeHtml(state.meta.ip)} · ${escapeHtml(state.meta.owner)}</text>
      <text x="640" y="240" text-anchor="middle" font-size="11" fill="#7dd3fc">11 labs (P33–P44) · LAB 4440: ${dualPortsText} · ${labVerified}/11 verificados · ${cables.length} cable(s) trazado(s)</text>

      <!-- Conexiones Switch -> Ramas -->
      <path d="M 300 252 C 300 290, 122 276, 122 316" fill="none" stroke="#f59e0b" stroke-width="3"/>
      <path d="M 430 252 C 430 290, 334 276, 334 316" fill="none" stroke="#f59e0b" stroke-width="3"/>
      <path d="M 542 252 C 542 286, 542 290, 542 316" fill="none" stroke="#22c55e" stroke-width="3"/>
      <path d="M 860 252 C 860 290, 957 276, 957 316" fill="none" stroke="#0284c7" stroke-width="3.5"/>

      <!-- Col 1: Equipos y Clientes -->
      <rect x="20" y="316" width="204" height="290" rx="16" fill="#fffbeb" stroke="#f59e0b" stroke-width="2"/>
      <text x="122" y="342" text-anchor="middle" font-size="13" font-weight="800" fill="#92400e">💻 Equipos y Clientes</text>
      <text x="122" y="358" text-anchor="middle" font-size="10.5" fill="#b45309">Conexión estándar (100 Mbps)</text>
      <g style="cursor:pointer;" onclick="openSwModal(1)">
        <rect x="32" y="374" width="180" height="84" rx="10" fill="#ffffff" stroke="#fbbf24" stroke-width="1.5"/>
        <text x="44" y="394" font-size="11" font-weight="800" fill="#92400e">Puerto 1 (▲) · 100M</text>
        <text x="44" y="414" font-size="12.5" font-weight="800" fill="#0f172a">${escapeHtml(truncateSvgText(p1.label, 20))}</text>
        ${p1Sub.isConnected ? `<circle cx="47" cy="434" r="3.5" fill="${p1Sub.color}" stroke="#0f172a" stroke-width="0.8"/>` : ""}
        <text x="${p1Sub.isConnected ? 55 : 44}" y="437" font-size="9.5" fill="${p1Sub.isConnected ? "#0f172a" : "#64748b"}">${escapeHtml(p1Sub.text)}</text>
        <text x="44" y="451" font-size="9" fill="#94a3b8">${escapeHtml(truncateSvgText(p1.vlan, 24))}</text>
      </g>
      <g style="cursor:pointer;" onclick="openSwModal(2)">
        <rect x="32" y="472" width="180" height="84" rx="10" fill="#ffffff" stroke="#fbbf24" stroke-width="1.5"/>
        <text x="44" y="492" font-size="11" font-weight="800" fill="#92400e">Puerto 2 (▼) · 100M</text>
        <text x="44" y="512" font-size="12.5" font-weight="800" fill="#0f172a">${escapeHtml(truncateSvgText(p2.label, 20))}</text>
        ${p2Sub.isConnected ? `<circle cx="47" cy="532" r="3.5" fill="${p2Sub.color}" stroke="#0f172a" stroke-width="0.8"/>` : ""}
        <text x="${p2Sub.isConnected ? 55 : 44}" y="535" font-size="9.5" fill="${p2Sub.isConnected ? "#0f172a" : "#64748b"}">${escapeHtml(p2Sub.text)}</text>
        <text x="44" y="549" font-size="9" fill="#94a3b8">${escapeHtml(truncateSvgText(p2.vlan, 24))}</text>
      </g>
      <text x="122" y="586" text-anchor="middle" font-size="9.8" font-weight="700" fill="#b45309">P1–P2 activos · Confirmar destino</text>

      <!-- Col 2: Cámara CCTV + Puertos Libres -->
      <rect x="238" y="316" width="192" height="138" rx="16" fill="#fffbeb" stroke="#f59e0b" stroke-width="2"/>
      <text x="334" y="342" text-anchor="middle" font-size="13" font-weight="800" fill="#92400e">📹 Cámara CCTV</text>
      <g style="cursor:pointer;" onclick="openSwModal(3)">
        <rect x="250" y="356" width="168" height="84" rx="10" fill="#ffffff" stroke="#fbbf24" stroke-width="1.5"/>
        <text x="262" y="376" font-size="11" font-weight="800" fill="#92400e">Puerto 3 (▲) · 100M</text>
        <text x="262" y="396" font-size="12.5" font-weight="800" fill="#0f172a">${escapeHtml(truncateSvgText(p3.label, 18))}</text>
        <text x="262" y="414" font-size="9.5" fill="#64748b">${escapeHtml(truncateSvgText(p3.vlan, 21))}</text>
        <text x="262" y="430" font-size="9" fill="#94a3b8">${escapeHtml(p3Sub.text)}</text>
      </g>

      <rect x="238" y="468" width="192" height="138" rx="16" fill="#f8fafc" stroke="#94a3b8" stroke-dasharray="6,4" stroke-width="1.6"/>
      <text x="334" y="494" text-anchor="middle" font-size="12.5" font-weight="800" fill="#334155">⚪ Puertos Libres</text>
      <text x="334" y="518" text-anchor="middle" font-size="11" fill="#475569">• ${freeRj45} RJ45 libres (P4–P32)</text>
      <text x="334" y="538" text-anchor="middle" font-size="11" fill="#475569">• ${freeSfp} SFP libres (P49–P52)</text>
      <text x="334" y="564" text-anchor="middle" font-size="10.5" font-weight="700" fill="#7c3aed">• LAB 4440: ${dualPortsText}</text>
      <text x="334" y="584" text-anchor="middle" font-size="10.5" font-weight="700" fill="#2563eb">• 1° probar: ${firstLabText} ★</text>

      <!-- Col 3: Wi-Fi / Cables Azules -->
      <rect x="444" y="316" width="196" height="290" rx="16" fill="#f0fdf4" stroke="#22c55e" stroke-width="2"/>
      <text x="542" y="342" text-anchor="middle" font-size="13" font-weight="800" fill="#166534">📶 Wi-Fi / Cables Azules</text>
      <text x="542" y="358" text-anchor="middle" font-size="10.5" fill="#15803d">Alta velocidad (1 Gbps)</text>
      <g style="cursor:pointer;" onclick="openSwModal(45)">
        <rect x="456" y="374" width="172" height="84" rx="10" fill="#ffffff" stroke="#4ade80" stroke-width="1.5"/>
        <text x="468" y="394" font-size="11" font-weight="800" fill="#1d4ed8">P45 (▲) · ${escapeHtml(p45.cableTag || "TRnK-E5-2")}</text>
        <text x="468" y="414" font-size="12.5" font-weight="800" fill="#0f172a">${escapeHtml(truncateSvgText(formatApCardTitle(p45), 18))}</text>
        <text x="468" y="433" font-size="9.5" fill="#64748b">${escapeHtml(p45Sub.text)}</text>
        <text x="468" y="449" font-size="9" fill="#15803d">${escapeHtml(truncateSvgText(p45.vlan, 22))}</text>
      </g>
      <g style="cursor:pointer;" onclick="openSwModal(46)">
        <rect x="456" y="472" width="172" height="84" rx="10" fill="#ffffff" stroke="#4ade80" stroke-width="1.5"/>
        <text x="468" y="492" font-size="11" font-weight="800" fill="#1d4ed8">P46 (▼) · ${escapeHtml(p46.cableTag || "TRnK-E5-1")}</text>
        <text x="468" y="512" font-size="12.5" font-weight="800" fill="#0f172a">${escapeHtml(truncateSvgText(formatApCardTitle(p46), 18))}</text>
        <text x="468" y="531" font-size="9.5" fill="#64748b">${escapeHtml(p46Sub.text)}</text>
        <text x="468" y="547" font-size="9" fill="#15803d">${escapeHtml(truncateSvgText(p46.vlan, 22))}</text>
      </g>
      <text x="542" y="586" text-anchor="middle" font-size="9.8" font-weight="700" fill="#15803d">Guías derechas → Organizador 1U</text>

      <!-- Col 4: Bloque LAB -->
      <rect x="654" y="316" width="606" height="290" rx="16" fill="#f0f9ff" stroke="#0284c7" stroke-width="2.2"/>
      <text x="957" y="340" text-anchor="middle" font-size="14" font-weight="800" fill="#0369a1">🧪 Bloque LAB — P33–P44 (11 labs · 12 puertos)</text>
      <text x="957" y="357" text-anchor="middle" font-size="10.5" fill="#0284c7">${firstLabText} ★ primero · LAB 4440: ${dualPortsText} · ${labVerified}/11 listos · Clic en un puerto para editar</text>
      ${labCards}

      <!-- Conexiones hacia Patch Panels -->
      <path d="M 790 606 C 790 626, 330 618, 330 644" fill="none" stroke="#0d9488" stroke-width="2.4" stroke-dasharray="6,4"/>
      <path d="M 1050 606 C 1050 624, 957 624, 957 644" fill="none" stroke="#6366f1" stroke-width="2.4" stroke-dasharray="6,4"/>

      <!-- Fila inferior: Patch Panels 3U y 4U -->
      <rect x="20" y="644" width="620" height="94" rx="14" fill="#f0fdfa" stroke="#0d9488" stroke-width="1.8"/>
      <text x="36" y="670" font-size="13" font-weight="800" fill="#115e59">🔌 3U · Patch Panel 1 LANPRO Cat5e (24P7-01 a 24P7-48)</text>
      <text x="36" y="692" font-size="11" font-weight="700" fill="#0f766e">Foto: ${pp1Conn}/48 conectados · ${pp1Lab} puntos LAB · ${pp1Traced} cable(s) trazado(s) en app</text>
      <text x="36" y="714" font-size="10" fill="#475569">LABs en panel: 4433 (#37) · 4434 (#32–36) · 4435 (#31) · 4438 (#22–26) · 4439 (#21) · 4440 (#20) · 4441 (#15–19) · 4445 (#07)</text>

      <rect x="654" y="644" width="606" height="94" rx="14" fill="#eef2ff" stroke="#6366f1" stroke-width="1.8"/>
      <text x="670" y="670" font-size="13" font-weight="800" fill="#3730a3">🔌 4U · Patch Panel 2 LANPRO Cat5e (24P6-01 a 24P6-48)</text>
      <text x="670" y="692" font-size="11" font-weight="700" fill="#4338ca">Foto: ${pp2Conn}/48 conectados · ${pp2Lab} punto LAB · ${pp2Traced} cable(s) trazado(s) en app</text>
      <text x="670" y="714" font-size="10" fill="#475569">LAB en panel: 4450 (#44 · 24P6-44) · Otros salones: 4420–4427 (#10–21) y 4449–4459 (#22–48)</text>
    </svg>`;
}

function renderTable() {
  const query = document.getElementById("searchInput").value.trim().toLowerCase();
  const thead = document.getElementById("portsTableHead");
  const tbody = document.getElementById("portsTableBody");

  if (currentTableView === "patch" || currentTableView === "patch2") {
    const panelKey = currentTableView === "patch2" ? "pp2" : "pp";
    const prefix = panelKey === "pp2" ? "PP2" : "PP1";
    if (thead) {
      thead.innerHTML = `
        <tr>
          <th>Puerto ${prefix}</th><th>Fila</th><th>ID Patch</th><th>Etiqueta Impresa</th>
          <th>Cinta Manual</th><th>Estado</th><th>Cable Trazado (App)</th>
          <th>Notas</th><th class="no-print">Editar</th>
        </tr>`;
    }
    const ppList = getPatchPanelArray(panelKey) || [];
    const isPpConnected = pp => pp.status === "connected" || getConnectedCables(`${panelKey}:${pp.port}`).length > 0;
    const filtered = ppList.filter(pp => {
      const conn = isPpConnected(pp);
      if (currentFilter === "connected" && !conn) return false;
      if (currentFilter === "lab" && !pp.isLab) return false;
      if (currentFilter === "free" && conn) return false;
      if (query) {
        const peers = getConnectedEndpoints(`${panelKey}:${pp.port}`).map(formatEndpointShort).join(" ");
        const hay = `${pp.port} ${pp.patchId} ${pp.label} ${pp.tapeTag} ${pp.notes} ${peers}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    tbody.innerHTML = filtered.map(pp => {
      const conns = getConnectedCables(`${panelKey}:${pp.port}`);
      const peerHtml = conns.length
        ? conns.map(c => `<span class="cable-badge" style="border-color:${c.color};"><span class="cable-dot-inline" style="background:${c.color};"></span>${escapeHtml(formatEndpointShort(c.peer))}</span>`).join(" ")
        : `<span style="color:var(--text-light);">—</span>`;
      const chip = conns.length > 0 && pp.status !== "connected"
        ? `<span class="status-chip chip-1g">● Conectado (Switch)</span>`
        : pp.status === "connected"
          ? `<span class="status-chip chip-1g">● Conectado (${escapeHtml(pp.cableColor || "azul")})</span>`
          : `<span class="status-chip chip-free">○ Libre</span>`;
      return `
        <tr class="${pp.isLab ? "row-lab" : ""}">
          <td><strong>${prefix} #${String(pp.port).padStart(2, "0")}</strong></td>
          <td style="white-space:nowrap;">${pp.port <= 24 ? "▲ Superior (1–24)" : "▼ Inferior (25–48)"}</td>
          <td><span class="mono-badge">${escapeHtml(pp.patchId)}</span></td>
          <td><strong>${escapeHtml(pp.label || "Sin etiqueta")}</strong></td>
          <td>${pp.tapeTag ? `<span class="status-chip chip-100m">${escapeHtml(pp.tapeTag)}</span>` : "—"}</td>
          <td>${chip}</td>
          <td>${peerHtml}</td>
          <td style="max-width:250px; color:var(--text-muted);">${escapeHtml(pp.notes)}</td>
          <td class="no-print"><button class="btn" style="padding:4px 10px; font-size:0.76rem;" onclick="openPpModal(${pp.port}, '${panelKey}')">Editar</button></td>
        </tr>`;
    }).join("");

    const ppAll = document.getElementById("ppPillAll");
    const ppConn = document.getElementById("ppPillConnected");
    const ppLab = document.getElementById("ppPillLab");
    const ppFree = document.getElementById("ppPillFree");
    if (ppAll) ppAll.textContent = `Todos (${ppList.length})`;
    if (ppConn) ppConn.textContent = `Conectados (${ppList.filter(isPpConnected).length})`;
    if (ppLab) ppLab.textContent = `Puntos LAB (${ppList.filter(p => p.isLab).length})`;
    if (ppFree) ppFree.textContent = `Libres (${ppList.filter(p => !isPpConnected(p)).length})`;
    return;
  }

  if (thead) {
    thead.innerHTML = `
      <tr>
        <th>Puerto SW</th><th>Ubicación Física</th><th>Cable / Etiqueta</th>
        <th>Nombre / Etiqueta</th><th>Qué hay conectado</th><th>Estado</th>
        <th>Red / VLAN</th><th>Notas</th><th>Verif.</th><th class="no-print">Editar</th>
      </tr>`;
  }
  const isGenericRackPoint = val => {
    const s = String(val || "").trim().toLowerCase();
    return !s || s === "por conectar" || s === "disponible" || s === "cable activo (por identificar)";
  };
  const filtered = state.ports.filter(p => {
    const hasCable = getConnectedCables(`sw:${p.port}`).length > 0;
    if (currentFilter === "active" && !(p.status === "1g" || p.status === "100m" || hasCable)) return false;
    if (currentFilter === "lab" && !(p.category === "lab" || (p.port >= 33 && p.port <= 44))) return false;
    if (currentFilter === "free" && !((p.status === "free" || p.status === "sfp") && !hasCable)) return false;
    if (query) {
      const peers = getConnectedEndpoints(`sw:${p.port}`).map(formatEndpointShort).join(" ");
      const hay = `${p.port} ${p.rackPoint} ${p.cableTag} ${p.label} ${p.device} ${p.vlan} ${p.notes} ${peers}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
  tbody.innerHTML = filtered.map(p => {
    const isLab = p.category === "lab" || (p.port >= 33 && p.port <= 44);
    const isTrunk = p.port >= 45 && p.port <= 48;
    const block = SWITCH_BLOCKS.find(b => p.port >= b.start && p.port <= b.end);
    const rowClass = isLab ? "row-lab" : isTrunk ? "row-trunk" : "";
    const conns = getConnectedCables(`sw:${p.port}`);
    const hasCable = conns.length > 0;

    const chip = p.status === "1g" ? `<span class="status-chip chip-1g">● Activo 1 Gbps</span>`
      : p.status === "100m" ? `<span class="status-chip chip-100m">● Activo 100 Mbps</span>`
      : p.status === "lab"
        ? (hasCable ? `<span class="status-chip chip-1g">● LAB Conectado</span>` : `<span class="status-chip chip-lab">🧪 Bloque LAB</span>`)
      : hasCable
        ? `<span class="status-chip chip-1g">● Conectado (Cable)</span>`
        : `<span class="status-chip chip-free">○ ${p.port >= 49 ? "SFP Libre" : "Libre"}</span>`;

    const peerBadgesHtml = hasCable
      ? conns.map(c =>
          `<span class="cable-badge" style="border-color:${c.color};" title="Cable visual trazado"><span class="cable-dot-inline" style="background:${c.color};"></span>${escapeHtml(formatEndpointShort(c.peer))}</span>`
        ).join(" ")
      : "";

    let cableCellHtml = "";
    if (p.cableTag) {
      cableCellHtml = `<span class="cable-badge">${escapeHtml(p.cableTag)}</span>${peerBadgesHtml ? " " + peerBadgesHtml : ""}`;
    } else if (hasCable && isGenericRackPoint(p.rackPoint)) {
      cableCellHtml = peerBadgesHtml;
    } else {
      cableCellHtml = `<span class="mono-badge">${escapeHtml(p.rackPoint)}</span>${peerBadgesHtml ? " " + peerBadgesHtml : ""}`;
    }

    const peerText = hasCable ? conns.map(c => formatEndpointShort(c.peer)).join(" · ") : "";
    let deviceCellHtml = escapeHtml(p.device);
    if (hasCable) {
      if (p.status === "free" || String(p.device || "").toLowerCase().includes("disponible sin conexión")) {
        deviceCellHtml = `<strong>Conectado a ${escapeHtml(peerText)}</strong>`;
      } else {
        deviceCellHtml = `${escapeHtml(p.device)}<div style="font-size:0.74rem; color:var(--sky); font-weight:700; margin-top:2px;">↳ ${escapeHtml(peerText)}</div>`;
      }
    }

    return `
      <tr class="${rowClass}">
        <td><strong>P${String(p.port).padStart(2, "0")}</strong></td>
        <td style="white-space:nowrap;">${block ? block.title : ""} · ${p.port % 2 === 1 ? "▲" : "▼"}</td>
        <td>${cableCellHtml}</td>
        <td><strong>${escapeHtml(p.label)}</strong></td>
        <td>${deviceCellHtml}</td>
        <td>${chip}</td>
        <td>${escapeHtml(p.vlan)}</td>
        <td style="max-width:250px; color:var(--text-muted);">${escapeHtml(p.notes)}</td>
        <td style="text-align:center;"><input type="checkbox" ${p.verified ? "checked" : ""} onchange="toggleVerified(${p.port}, this.checked)" /></td>
        <td class="no-print"><button class="btn" style="padding:4px 10px; font-size:0.76rem;" onclick="openSwModal(${p.port})">Editar</button></td>
      </tr>`;
  }).join("");
  updateFilterCounts();
}

function renderAll() {
  renderZoneSummary();
  renderCableOrganizer();
  renderPhysicalSwitch();
  renderPatchPanels();
  renderLogicalDiagram();
  renderLabSequence();
  renderTable();
  renderCables();
  renderCableColorPicker();
}