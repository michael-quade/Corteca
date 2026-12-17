// Floor plans: SVG rendering, hit-testing, wall detection and the coverage heatmap.
// Ported from the prototype's web/static/plan.js (/home/mquade/BirthCert) largely as is.
// Plans are stored in metres; the SVG uses PX units per metre and snaps to SNAP metres.
// Option B palette (Nokia WiFi app style). heat() needs a browser (canvas).

import type { DeviceRec, Floor, RectM, Room, TestPoint } from "./types";

export const PX = 20;
export const SNAP = 0.5;
const FONT = "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif";

const P = {
  wall: "#001135", gateway: "#005AFF", beacon: "#001135", other: "#5B6270", line: "#5B6270", point: "#005AFF", pointSel: "#001135",
  active: "#005AFF", select: "#005AFF", stairsFill: "#E5EDFF", stairsLine: "#005AFF", label: "#3A404C", grid: "#F1F3F6", grid2: "#E3E7EE",
};

/** Heat colour stops by link rate relative to the target. */
const STOPS: [number, [number, number, number]][] = [[0.25, [224, 123, 57]], [0.8, [242, 193, 78]], [1.25, [95, 179, 184]], [2.4, [11, 110, 121]]];

/** The heat legend's four colours, strongest first. */
export const HEAT_LEGEND = [
  { label: "Excellent", color: "#0B6E79" }, { label: "Good", color: "#5FB3B8" },
  { label: "Fair", color: "#F2C14E" }, { label: "Weak", color: "#E07B39" },
];

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export const snap = (v: number) => Math.round(v / SNAP) * SNAP;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Smallest room containing (x, y), so nested rooms work. */
export function roomAt(f: Floor, x: number, y: number): Room | null {
  let best: Room | null = null, area = Infinity;
  for (const r of f.rooms ?? []) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h && r.w * r.h < area) { best = r; area = r.w * r.h; }
  }
  return best;
}

function insideAny(f: Floor, x: number, y: number): boolean {
  if (f.rooms?.length) return !!roomAt(f, x, y);
  const o = f.outline;
  return !!o && x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h;
}

export function heatRGB(ratio: number): [number, number, number] {
  if (ratio <= STOPS[0][0]) return STOPS[0][1];
  for (let i = 1; i < STOPS.length; i++) {
    if (ratio <= STOPS[i][0]) {
      const [a, ca] = STOPS[i - 1], [b, cb] = STOPS[i];
      const t = (ratio - a) / (b - a);
      return ca.map((c, k) => Math.round(c + (cb[k] - c) * t)) as [number, number, number];
    }
  }
  return STOPS[STOPS.length - 1][1];
}

/**
 * Inverse-distance-weighted (power 3) heatmap of link rate, painted inside rooms: RGBA pixels at
 * 10 px per metre. Pure, so the server can render sealed plans too (pngEncode.ts).
 */
export function heatPixels(f: Floor, points: TestPoint[], target: number): { w: number; h: number; data: Uint8ClampedArray } | null {
  const pts = points.filter((p) => p.floorId === f.id);
  if (!pts.length) return null;
  const res = 10; // pixels per metre
  const w = Math.round(f.w * res), h = Math.round(f.h * res);
  const img = { w, h, data: new Uint8ClampedArray(w * h * 4) };
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / res, y = (j + 0.5) / res;
      if (!insideAny(f, x, y)) continue;
      let num = 0, den = 0, exact: number | null = null;
      for (const p of pts) {
        const d2 = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d2 < 0.0025) { exact = p.linkMbps; break; }
        const wgt = 1 / (d2 * d2 ** 0.5); // power 3: sharper around points
        num += wgt * p.linkMbps; den += wgt;
      }
      const v = exact ?? num / den;
      const [r, g, b] = heatRGB(v / target);
      const o = (j * w + i) * 4;
      img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = 200;
    }
  }
  return img;
}

/** The heatmap as a PNG data URL, in the browser. */
export function heat(f: Floor, points: TestPoint[], target: number): string | null {
  const px = heatPixels(f, points, target);
  if (!px || typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = px.w; c.height = px.h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(px.w, px.h);
  img.data.set(px.data);
  ctx.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}

function compassAngle(face?: string) { return ({ N: 0, E: -90, S: 180, W: 90 } as Record<string, number>)[face ?? ""] ?? 0; }

export interface PlanOptions {
  devices?: DeviceRec[];
  heat?: string | null;
  points?: TestPoint[];
  active?: { x: number; y: number; n?: number } | null;
  selectedPoint?: string | null;
  selectedRoom?: string | null;
  ghosts?: { x: number; y: number; kind?: string }[];
  doorFaces?: string;
  trace?: string | null;
  grid?: boolean;
  draft?: RectM | null;
  pinStyle?: "solid" | "outline" | "white";
}

const letter = (kind?: string) => (kind === "gateway" ? "G" : kind === "beacon" ? "B" : "•");

/** SVG content for floor f (string markup, as in the prototype; every text value is escaped). */
export function inner(f: Floor, o: PlanOptions = {}): string {
  const W = f.w * PX, H = f.h * PX;
  const col = (kind?: string) => (P as Record<string, string>)[kind ?? ""] ?? P.other;
  const s: string[] = [];
  const devs = Object.fromEntries((o.devices ?? []).map((d) => [d.id, d]));
  s.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="#FFFFFF"/>`);
  if (o.grid) {
    s.push(`<defs><pattern id="g05" width="${PX * SNAP}" height="${PX * SNAP}" patternUnits="userSpaceOnUse"><path d="M ${PX * SNAP} 0 L 0 0 0 ${PX * SNAP}" fill="none" stroke="${P.grid}" stroke-width="1"/></pattern>` +
      `<pattern id="g1" width="${PX * 2}" height="${PX * 2}" patternUnits="userSpaceOnUse"><rect width="${PX * 2}" height="${PX * 2}" fill="url(#g05)"/><path d="M ${PX * 2} 0 L 0 0 0 ${PX * 2}" fill="none" stroke="${P.grid2}" stroke-width="1"/></pattern></defs>`);
    s.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="url(#g1)"/>`);
  }
  if (o.trace) s.push(`<image href="${esc(o.trace)}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid meet" opacity="0.45"/>`);
  if (o.heat) s.push(`<image href="${esc(o.heat)}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none"/>`);
  if (f.outline) {
    const r = f.outline;
    s.push(`<rect x="${r.x * PX}" y="${r.y * PX}" width="${r.w * PX}" height="${r.h * PX}" fill="none" stroke="${P.wall}" stroke-width="4"/>`);
  }
  for (const r of f.rooms ?? []) {
    s.push(`<rect x="${r.x * PX}" y="${r.y * PX}" width="${r.w * PX}" height="${r.h * PX}" fill="none" stroke="${P.wall}" stroke-width="2.5"/>`);
  }
  for (const d of f.doors ?? []) {
    const L = 0.75 * PX;
    s.push(d.vertical
      ? `<line x1="${d.x * PX}" y1="${d.y * PX - L}" x2="${d.x * PX}" y2="${d.y * PX + L}" stroke="#FFFFFF" stroke-width="6"/>`
      : `<line x1="${d.x * PX - L}" y1="${d.y * PX}" x2="${d.x * PX + L}" y2="${d.y * PX}" stroke="#FFFFFF" stroke-width="6"/>`);
  }
  if (f.stairs) {
    const r = f.stairs, x = r.x * PX, y = r.y * PX, w = r.w * PX, h = r.h * PX;
    s.push(`<g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${P.stairsFill}" stroke="${P.stairsLine}" stroke-width="1.5"/>` +
      [1, 2, 3].map((k) => `<path d="M${x} ${y + (h * k) / 4} H${x + w}" stroke="${P.stairsLine}" stroke-width="1"/>`).join("") +
      `<path d="M${x + w / 2} ${y + h - 4} V${y + 6} M${x + w / 2 - 5} ${y + 12} L${x + w / 2} ${y + 6} L${x + w / 2 + 5} ${y + 12}" stroke="${P.wall}" stroke-width="1.6" fill="none"/>` +
      `<text x="${x}" y="${y - 4}" font-family="${FONT}" font-size="9" font-weight="600" fill="#2B3A4E">Stairs</text></g>`);
  }
  // Room labels with a white halo so they read over the heatmap.
  for (const r of f.rooms ?? []) {
    s.push(`<text x="${r.x * PX + 8}" y="${r.y * PX + 18}" font-family="${FONT}" font-size="11" font-weight="600" fill="${P.label}" stroke="#FFFFFF" stroke-width="3" paint-order="stroke">${esc(r.name)}</text>`);
  }
  if (o.doorFaces) {
    const cx = W - 16, cy = 26;
    s.push(`<g transform="rotate(${compassAngle(o.doorFaces)} ${cx} ${cy + 4})"><path d="M${cx} ${cy - 2} L${cx + 5} ${cy + 12} L${cx} ${cy + 8} L${cx - 5} ${cy + 12} Z" fill="${P.wall}"/>` +
      `<text x="${cx}" y="${cy - 6}" text-anchor="middle" font-family="${FONT}" font-size="10" font-weight="700" fill="${P.wall}">N</text></g>`);
  }
  for (const g of o.ghosts ?? []) {
    s.push(`<g opacity="0.4"><circle cx="${g.x * PX}" cy="${g.y * PX}" r="9" fill="none" stroke="${col(g.kind)}" stroke-width="2" stroke-dasharray="3 2"/>` +
      `<text x="${g.x * PX}" y="${g.y * PX + 3.5}" text-anchor="middle" font-family="${FONT}" font-size="9" font-weight="700" fill="${col(g.kind)}">${letter(g.kind)}</text></g>`);
  }
  for (const p of f.pins ?? []) {
    const d = devs[p.deviceId];
    if (!d) continue;
    const c = col(d.kind), l = letter(d.kind), x = p.x * PX, y = p.y * PX;
    if (o.pinStyle === "outline") {
      s.push(`<circle cx="${x}" cy="${y}" r="9" fill="#FFFFFF" stroke="${c}" stroke-width="2"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-family="${FONT}" font-size="10" font-weight="700" fill="${c}">${l}</text>`);
    } else if (o.pinStyle === "white") {
      s.push(`<circle cx="${x}" cy="${y}" r="10" fill="#FFFFFF" stroke="${P.wall}" stroke-width="2"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-family="${FONT}" font-size="10" font-weight="700" fill="${P.wall}">${l}</text>`);
    } else {
      s.push(`<circle cx="${x}" cy="${y}" r="11" fill="${c}"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-family="${FONT}" font-size="11" font-weight="700" fill="#FFFFFF">${l}</text>`);
    }
  }
  for (const p of o.points ?? []) {
    if (p.floorId !== f.id) continue;
    const x = p.x * PX, y = p.y * PX, sel = o.selectedPoint === p.id;
    s.push(`<g data-point="${esc(p.id)}">${sel ? `<circle cx="${x}" cy="${y}" r="17" fill="none" stroke="${P.pointSel}" stroke-width="2"/>` : ""}` +
      `<circle cx="${x}" cy="${y}" r="10" fill="${sel ? P.pointSel : P.point}"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-family="${FONT}" font-size="10.5" font-weight="700" fill="#FFFFFF">${p.n}</text></g>`);
  }
  if (o.active) {
    const x = o.active.x * PX, y = o.active.y * PX;
    s.push(`<circle cx="${x}" cy="${y}" r="20" fill="none" stroke="${P.active}" stroke-width="2" opacity="0.5"><animate attributeName="r" values="14;22;14" dur="1.6s" repeatCount="indefinite"/></circle>` +
      `<circle cx="${x}" cy="${y}" r="11" fill="${P.active}"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-family="${FONT}" font-size="11" font-weight="700" fill="#FFFFFF">${o.active.n ?? "+"}</text>`);
  }
  if (o.selectedRoom) {
    const r = (f.rooms ?? []).find((q) => q.id === o.selectedRoom);
    if (r) {
      const x = r.x * PX, y = r.y * PX, w = r.w * PX, h = r.h * PX;
      s.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${P.select}" fill-opacity="0.06" stroke="${P.select}" stroke-width="2" stroke-dasharray="5 4"/>` +
        `<circle cx="${x}" cy="${y}" r="6" fill="#FFFFFF" stroke="${P.select}" stroke-width="2"/><circle cx="${x + w}" cy="${y + h}" r="6" fill="#FFFFFF" stroke="${P.select}" stroke-width="2"/>`);
    }
  }
  if (o.draft) {
    const r = o.draft;
    s.push(`<rect x="${r.x * PX}" y="${r.y * PX}" width="${r.w * PX}" height="${r.h * PX}" fill="${P.select}" fill-opacity="0.08" stroke="${P.select}" stroke-width="2" stroke-dasharray="5 4"/>` +
      `<text x="${(r.x + r.w / 2) * PX}" y="${(r.y + r.h / 2) * PX}" text-anchor="middle" font-family="${FONT}" font-size="11" fill="#0046C7">${r.w} × ${r.h} m</text>`);
  }
  return s.join("");
}

export function svg(f: Floor, o: PlanOptions = {}, attrs = ""): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f.w * PX} ${f.h * PX}" ${attrs}>${inner(f, o)}</svg>`;
}

/** Pointer event → plan metres. */
export function toMetres(svgEl: SVGSVGElement, e: { clientX: number; clientY: number }) {
  const pt = svgEl.createSVGPoint();
  pt.x = e.clientX; pt.y = e.clientY;
  const m = pt.matrixTransform(svgEl.getScreenCTM()!.inverse());
  return { x: m.x / PX, y: m.y / PX };
}

/** Nearest wall (room or outline edge) to a point, for placing doors. */
export function nearestWall(f: Floor, x: number, y: number) {
  let best: { d: number; vertical: boolean; x: number; y: number } | null = null;
  const rects = [...(f.rooms ?? []), ...(f.outline ? [f.outline] : [])];
  for (const r of rects) {
    const edges = [
      { vertical: false, at: r.y, a: r.x, b: r.x + r.w }, { vertical: false, at: r.y + r.h, a: r.x, b: r.x + r.w },
      { vertical: true, at: r.x, a: r.y, b: r.y + r.h }, { vertical: true, at: r.x + r.w, a: r.y, b: r.y + r.h },
    ];
    for (const e of edges) {
      const along = e.vertical ? y : x;
      if (along < e.a || along > e.b) continue;
      const d = e.vertical ? Math.abs(x - e.at) : Math.abs(y - e.at);
      if (!best || d < best.d) {
        best = e.vertical
          ? { d, vertical: true, x: e.at, y: clamp(snap(y * 2) / 2, e.a + 0.75, e.b - 0.75) }
          : { d, vertical: false, y: e.at, x: clamp(snap(x * 2) / 2, e.a + 0.75, e.b - 0.75) };
      }
    }
  }
  return best;
}

/** Devices pinned on other floors, aligned on the stairs, as faint markers. */
export function ghosts(floors: Floor[], f: Floor, devices: DeviceRec[]) {
  const out: { x: number; y: number; kind?: string }[] = [];
  const kinds = Object.fromEntries(devices.map((d) => [d.id, d.kind]));
  for (const g of floors) {
    if (g.id === f.id || !(g.stairs && f.stairs)) continue;
    const dx = f.stairs.x - g.stairs.x, dy = f.stairs.y - g.stairs.y;
    for (const p of g.pins ?? []) out.push({ x: p.x + dx, y: p.y + dy, kind: kinds[p.deviceId] });
  }
  return out;
}
