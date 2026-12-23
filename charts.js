// =====================================================================
//  charts.js — gráficos em SVG puro (sem biblioteca): rosca, anel de
//  progresso, barras e linha. Cada função devolve um texto de SVG.
//  As animações são feitas pelo CSS (classe .in é colocada por ui.js).
// =====================================================================

import { escapeHtml, formatBRL, formatCompact } from "./utils.js";

let seq = 0;
const nid = (p) => `${p}${++seq}`;

/** Rosca de categorias. data: [{label, value, color}] */
export function donut({ data, size = 200, thickness = 26, centerTop = "", centerBottom = "", gap = 3 }) {
  const items = data.filter((d) => d.value > 0);
  const total = items.reduce((s, d) => s + d.value, 0);
  const r = (size - thickness) / 2;
  const C = 2 * Math.PI * r;
  const cx = size / 2;
  let acc = 0;
  const segs = items.map((d, i) => {
    const frac = d.value / total;
    const len = Math.max(frac * C - (items.length > 1 ? gap : 0), 0.5);
    const off = acc * C;
    acc += frac;
    return `<circle class="donut-seg" cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="${d.color}" stroke-width="${thickness}" stroke-linecap="butt" transform="rotate(-90 ${cx} ${cx})" style="--len:${len.toFixed(2)};--c:${C.toFixed(2)};--off:${(-off).toFixed(2)};--i:${i}"><title>${escapeHtml(d.label)}: ${formatBRL(d.value)}</title></circle>`;
  }).join("");
  return `<svg class="chart donut" viewBox="0 0 ${size} ${size}" role="img" aria-label="Gráfico de rosca">
    <circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${thickness}"/>
    ${total > 0 ? segs : ""}
    ${centerTop ? `<text x="${cx}" y="${cx - 4}" text-anchor="middle" class="donut-top">${escapeHtml(centerTop)}</text>` : ""}
    ${centerBottom ? `<text x="${cx}" y="${cx + 18}" text-anchor="middle" class="donut-bottom">${escapeHtml(centerBottom)}</text>` : ""}
  </svg>`;
}

/** Anel de progresso (0–100). */
export function ring({ value, size = 140, thickness = 12, from = "var(--gold-strong)", to = "var(--gold)", top = "", bottom = "", id = nid("rg") }) {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  const r = (size - thickness) / 2;
  const C = 2 * Math.PI * r;
  const cx = size / 2;
  return `<svg class="chart ring" viewBox="0 0 ${size} ${size}" role="img" aria-label="${escapeHtml(top)} ${escapeHtml(bottom)}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
    <circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${thickness}"/>
    <circle class="ring-fill" cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${thickness}" stroke-linecap="round" transform="rotate(-90 ${cx} ${cx})" style="--len:${((v / 100) * C).toFixed(2)};--c:${C.toFixed(2)}"/>
    ${top ? `<text x="${cx}" y="${cx + (bottom ? 2 : 10)}" text-anchor="middle" class="ring-top">${escapeHtml(top)}</text>` : ""}
    ${bottom ? `<text x="${cx}" y="${cx + 24}" text-anchor="middle" class="ring-bottom">${escapeHtml(bottom)}</text>` : ""}
  </svg>`;
}

/** Barras agrupadas. groups: [{label, bars:[{value,color,name}]}] */
export function bars({ groups, width = 560, height = 220, highlight = -1 }) {
  const padL = 8, padR = 8, padT = 22, padB = 30;
  const max = Math.max(1, ...groups.flatMap((g) => g.bars.map((b) => b.value)));
  const H = height - padT - padB;
  const gw = (width - padL - padR) / Math.max(groups.length, 1);
  const bw = Math.min(26, (gw * 0.7) / Math.max(groups[0]?.bars.length || 1, 1));
  const grid = [0.25, 0.5, 0.75, 1].map((f) => `<line x1="${padL}" x2="${width - padR}" y1="${padT + H - H * f}" y2="${padT + H - H * f}" class="grid"/>`).join("");
  const body = groups.map((g, gi) => {
    const x0 = padL + gi * gw + (gw - bw * g.bars.length - (g.bars.length - 1) * 4) / 2;
    const rects = g.bars.map((b, bi) => {
      const h = Math.max((b.value / max) * H, b.value > 0 ? 2 : 0);
      const x = x0 + bi * (bw + 4);
      return `<rect class="bar-rect" x="${x.toFixed(1)}" y="${(padT + H - h).toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" rx="5" fill="${b.color}" style="--i:${gi}"><title>${escapeHtml(b.name || "")} ${escapeHtml(g.label)}: ${formatBRL(b.value)}</title></rect>`;
    }).join("");
    const top = Math.max(...g.bars.map((b) => b.value));
    const topH = Math.max((top / max) * H, 0);
    return `${rects}<text x="${(padL + gi * gw + gw / 2).toFixed(1)}" y="${height - 9}" text-anchor="middle" class="axis ${gi === highlight ? "axis-hi" : ""}">${escapeHtml(g.label)}</text>${top > 0 ? `<text x="${(padL + gi * gw + gw / 2).toFixed(1)}" y="${(padT + H - topH - 7).toFixed(1)}" text-anchor="middle" class="bar-val">${formatCompact(top)}</text>` : ""}`;
  }).join("");
  return `<svg class="chart bars" viewBox="0 0 ${width} ${height}" role="img" aria-label="Gráfico de barras">${grid}${body}</svg>`;
}

function smoothPath(pts) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/** Linha suave com área. values: números. Marca o último ponto. */
export function sparkline({ values, width = 320, height = 80, color = "var(--gold)", fill = true, id = nid("sp"), dots = true, yMin = null }) {
  const vals = values.length > 1 ? values : [0, ...values, ...values];
  const min = yMin != null ? yMin : Math.min(...vals, 0);
  const max = Math.max(...vals, min + 1);
  const padX = 6, padT = 10, padB = 6;
  const step = (width - padX * 2) / (vals.length - 1);
  const pts = vals.map((v, i) => [padX + i * step, padT + (1 - (v - min) / (max - min)) * (height - padT - padB)]);
  const line = smoothPath(pts);
  const last = pts[pts.length - 1];
  const area = `${line} L${last[0].toFixed(1)},${height - padB} L${pts[0][0].toFixed(1)},${height - padB} Z`;
  return `<svg class="chart spark" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="Gráfico de linha">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".38"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    ${fill ? `<path d="${area}" fill="url(#${id})" class="spark-area"/>` : ""}
    <path d="${line}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="spark-line" pathLength="1"/>
    ${dots ? `<circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="4" fill="${color}" class="spark-dot"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="8" fill="${color}" opacity=".18" class="spark-dot"/>` : ""}
  </svg>`;
}

/** Mini barras do mês (gasto por dia). values: um número por dia. */
export function dayBars({ values, today = -1, width = 320, height = 64, color = "var(--gold)" }) {
  const max = Math.max(1, ...values);
  const gap = 2;
  const bw = (width - gap * (values.length - 1)) / values.length;
  const rects = values.map((v, i) => {
    const h = Math.max((v / max) * (height - 4), v > 0 ? 3 : 1.5);
    return `<rect class="bar-rect" x="${(i * (bw + gap)).toFixed(1)}" y="${(height - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(3, bw / 2)}" fill="${i === today ? color : "var(--bar-dim)"}" opacity="${v > 0 || i === today ? 1 : 0.5}" style="--i:${i * 0.3}"><title>Dia ${i + 1}: ${formatBRL(v)}</title></rect>`;
  }).join("");
  return `<svg class="chart daybars" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="Gasto por dia">${rects}</svg>`;
}
