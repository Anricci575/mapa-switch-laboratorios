"use strict";

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseEndpoint(ep) {
  if (typeof ep === "number") return { type: "sw", num: ep };
  const s = String(ep || "");
  if (s.startsWith("pp2:")) return { type: "pp2", num: Number(s.slice(4)) };
  if (s.startsWith("pp:")) return { type: "pp", num: Number(s.slice(3)) };
  if (s.startsWith("sw:")) return { type: "sw", num: Number(s.slice(3)) };
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? { type: "sw", num: n } : null;
}

function getPatchPanelArray(panelKey) {
  return panelKey === "pp2" ? state.patchPanel2 : state.patchPanel;
}

function formatEndpointShort(ep) {
  const parsed = parseEndpoint(ep);
  if (!parsed) return String(ep || "");
  if (parsed.type === "sw") {
    const p = state.ports[parsed.num - 1];
    const lbl = p && p.label ? ` (${p.label})` : "";
    return `SW P${String(parsed.num).padStart(2, "0")}${lbl}`;
  }
  const arr = getPatchPanelArray(parsed.type);
  const pp = arr && arr[parsed.num - 1];
  const prefix = parsed.type === "pp2" ? "PP2" : "PP1";
  const lbl = pp && pp.label ? ` (${pp.label})` : pp && pp.patchId ? ` (${pp.patchId})` : "";
  return `${prefix} #${String(parsed.num).padStart(2, "0")}${lbl}`;
}

function getEndpointCenter(ep) {
  const rackInner = document.getElementById("rackInner");
  const parsed = parseEndpoint(ep);
  if (!rackInner || !parsed) return null;
  const key = `${parsed.type}:${parsed.num}`;
  const portEl = document.querySelector(`[data-endpoint="${key}"]`);
  if (!portEl) return null;
  const containerRect = rackInner.getBoundingClientRect();
  const portRect = portEl.getBoundingClientRect();
  return {
    x: portRect.left + portRect.width / 2 - containerRect.left,
    y: portRect.top + portRect.height / 2 - containerRect.top,
    type: parsed.type
  };
}

function getConnectedCables(ep) {
  if (!Array.isArray(state.cables)) return [];
  const res = [];
  state.cables.forEach((c, idx) => {
    const color = getCableColor(c, idx);
    if (c.from === ep) res.push({ peer: c.to, color });
    else if (c.to === ep) res.push({ peer: c.from, color });
  });
  return res;
}

function getConnectedEndpoints(ep) {
  return getConnectedCables(ep).map(item => item.peer);
}

function getNextDistinctCableColor() {
  const used = new Set((state.cables || []).map(c => c.color).filter(Boolean));
  for (const col of CABLE_PALETTE) {
    if (!used.has(col)) return col;
  }
  const idx = (state.cables || []).length % CABLE_PALETTE.length;
  return CABLE_PALETTE[idx];
}

function getCableColor(cable, idx = 0) {
  if (cable && cable.color) return cable.color;
  return CABLE_PALETTE[idx % CABLE_PALETTE.length];
}

function isDualSwitchPort(p) {
  if (!p) return false;
  if (typeof p === "number") return p === 38 || p === 44;
  const str = String(p.label || "") + String(p.badge || "");
  return str.includes("SW 1") || str.includes("SW 2") || str.includes("-1") || str.includes("-2");
}

function isFirstLabPort(p) {
  if (!p) return false;
  if (typeof p === "number") return p === 34;
  const str = String(p.label || "") + String(p.badge || "");
  return str.includes("4434");
}

function getDualSwitchLabel(p) {
  if (!p) return null;
  const str = String(p.label || "") + String(p.badge || "");
  if (str.includes("SW 1") || str.includes("-1")) return "1";
  if (str.includes("SW 2") || str.includes("-2")) return "2";
  return null;
}
