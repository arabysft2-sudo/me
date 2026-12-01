// Apollo 12 cast + effects + in-world labels. Characters are the bridge kit's flat cards (toon.ts bodyFront, lit by
// cardshade.ts, on the NOINK layer); effects and labels are unlit cards (labels must stay readable in any light,
// SKILL.md metric 14). The canvas pool keeps one canvas per distinct drawing.
import * as THREE from "three";
import { Pen, bodyFront, fxContact, Outfit, Expr, FrontOpts, INK } from "./toon";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";
import {
  FPS, V3, SHOTS, ASTRO, PEOPLE, MOON, ALARM, GARBAGE, SCE_AT, HUH, SENT, FLIP, GREEN_DONE, STRIKES, CRACKLE, BRIDGE_ON, clamp01, smooth,
  rocketY, CAPS, PANEL_X, SWITCH, MCC, SEA, ROW_B, camAt,
} from "./story";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);

export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(BODY, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit card: hard cut-out (drawings, labels), soft (glows, smoke; optional additive HDR for bloom) or multiply blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; glow: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide, fog: false });
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.glow = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(p: FxPlace) {
    const t = this.r?.tex;
    if (!t) return;
    if (p.mode === "blob") { this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5; return; }
    const m = p.mode === "glow" ? this.glow : p.mode === "soft" ? this.soft : this.mat;
    m.map = t; m.color.setScalar(p.hdr ?? 1); m.opacity = p.alpha ?? 1;
    this.mesh.material = m; this.mesh.renderOrder = p.mode === "glow" ? 3 : p.mode === "soft" ? 2 : 1.5;
  }
}

// ---------------- placements ----------------
export type Place = { key: string; draw: (p: Pen) => void; x: number; y: number; z: number; size: [number, number, number]; mirror?: boolean };
export type FxPlace = {
  key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number;
  flat?: boolean; rot?: number; mode?: "cut" | "soft" | "glow" | "blob"; hdr?: number; alpha?: number;
  /** upright card turned only about y (labels on poles), else a full billboard */
  yawOnly?: boolean;
};
export type Stage = { places: Place[]; fx: FxPlace[] };
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; fwd: THREE.Vector3; up: THREE.Vector3; fov: number };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const tier = (d: number): [number, number, number] =>
  d < 2.2 ? [1800, 3000, 3.0] : d < 4.5 ? [1080, 1800, 1.8] : d < 12 ? [600, 1000, 1.0] : [300, 500, 0.5];
const LEAD = 2 / FPS; // faces change 2 frames before the word
const LID = [0.5, 1, 1, 0.5];
/** idle blinks every 0.5-2.3 s (4 frames), never while speaking */
const lidAt = (t: number, i: number, speaking = false) => {
  if (speaking) return 0;
  const f = Math.round(t * FPS);
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 600; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13));
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

// ---------------- outfits ----------------
const SUIT = "#f2f1ec", SUIT_P = "#e6e5df";
export const CAST: Record<string, Outfit> = {
  conrad: { jacket: SUIT, pants: SUIT_P, boots: "#d9d9df", hat: "hair", hair: "#d8c27a", helmet: true, buttons: "#2c5aa0" },
  gordon: { jacket: SUIT, pants: SUIT_P, boots: "#d9d9df", hat: "hair", hair: "#3a2a20", helmet: true, buttons: "#c0353a" },
  bean: { jacket: SUIT, pants: SUIT_P, boots: "#d9d9df", hat: "hair", hair: "#8a5a34", helmet: true, buttons: "#2c5aa0" },
  griffin: { jacket: "#cfdcec", pants: "#3b3f52", boots: "#2a2420", hat: "hair", hair: "#3a2a20", vest: "#f7f4ec", tie: "#3a3550", headset: true, build: "stout" },
  aaron: { jacket: "#f1eee6", pants: "#3b3f52", boots: "#2a2420", hat: "hair", hair: "#4a3020", glasses: true, headset: true, tie: "#2c3d63" },
  c1: { jacket: "#b9cde3", pants: "#4a4a55", boots: "#2a2420", hat: "hair", hair: "#2a201a", headset: true, tie: "#7a2e2e", skin: "#f5c9a0" },
  c2: { jacket: "#e8dcc0", pants: "#4a4a55", boots: "#2a2420", hat: "hair", hair: "#6a4a30", headset: true, tie: "#2e5a3a", moustache: "#4a3426" },
  c3: { jacket: "#c9d6c0", pants: "#4a4a55", boots: "#2a2420", hat: "hair", hair: "#1e1a18", headset: true, tie: "#3a3a6a", glasses: true, skin: "#ecd0b6" },
  moonwalker: { jacket: SUIT, pants: SUIT_P, boots: "#bfc0c8", hat: "hair", hair: "#8a5a34", helmet: true, buttons: "#2c5aa0" },
};
const SEEDS: Record<string, number> = { conrad: 2, gordon: 5, bean: 3, griffin: 6, aaron: 1, c1: 4, c2: 7, c3: 8, moonwalker: 3 };
const IDX: Record<string, number> = { conrad: 1, gordon: 2, bean: 3, griffin: 4, aaron: 5, c1: 6, c2: 7, c3: 8, moonwalker: 9 };

/** canvas angle the scene light comes from on a camera-facing card */
const light2D = (cam: CamInfo, sun: THREE.Vector3) => {
  const sx = sun.dot(cam.right), sy = -sun.dot(cam.up);
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};
const tmp = new THREE.Vector3();
const person = (out: Stage, cam: CamInfo, sun: THREE.Vector3, who: string, at: V3, fo: FrontOpts) => {
  const d = cam.pos.distanceTo(tmp.set(at[0], at[1] + 1.2, at[2]));
  const size = tier(d), o = CAST[who];
  const f2: FrontOpts = { light: light2D(cam, sun), seed: SEEDS[who], ...fo };
  out.places.push({ key: `F|${who}|${fkey(f2)}`, x: at[0], y: at[1], z: at[2], size, draw: (p) => bodyFront(p, o, f2) });
};
/** expression timeline: [time, expr] steps; returns the step in force LEAD before each word */
const ex = (t: number, steps: [number, Expr][]): Expr => {
  let e = steps[0][1];
  for (const [ts, x] of steps) if (t >= ts - LEAD) e = x;
  return e;
};
/** fast-in slow-settle 0..1 between t0 and t0 + dur (60-70 % in the first 4-5 frames) */
const snap = (t: number, t0: number, dur = 0.5) => { const u = clamp01((t - t0) / dur); return 1 - (1 - u) ** 4; };

const TALK: Expr[] = ["talk_o", "talk_wide", "determined", "talk_o"];
const talking = (t: number, a: number, b: number) => t >= a - LEAD && t < b;
const talkExpr = (t: number) => TALK[Math.floor(t * FPS / 2) % TALK.length];

// ---------------- the cast by shot ----------------
export const stage = (id: number, t: number, cam: CamInfo, sun: THREE.Vector3): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  if (s.set === "caps") capsule(id, t, cam, sun, out);
  if (s.set === "mcc") control(id, t, cam, sun, out);
  if (s.set === "moon") {
    person(out, cam, sun, "moonwalker", [MOON[0] - 0.6, 0, 0.2], { mode: "stand", expr: ex(t, [[0, "grin"], [48.6, "laugh"]]), wave: 0.6 + 0.4 * Math.sin(t * 9), blink: lidAt(t, 9) });
    out.fx.push({ key: "contact", cw: 128, ch: 128, draw: (p) => fxContact(p, "#5a5a78"), x: MOON[0] - 0.6, y: 0.02, z: 0.2, w: 0.6, h: 0.45, flat: true, mode: "blob" });
  }
  if (s.set === "pad") rocketFx(id, t, cam, out);
  if (s.set === "sea") seaFx(t, out);
  labels(id, t, cam, out);
  return out;
};

const capsule = (id: number, t: number, cam: CamInfo, sun: THREE.Vector3, out: Stage) => {
  const A = ASTRO;
  if (id === 6 || id === 7) {
    person(out, cam, sun, "conrad", A.conrad, { mode: "sit", expr: ex(t, [[0, "grin"], [18.8, "smile"], [ALARM, "shock"], [21.2, "worried"]]), blink: lidAt(t, 1), look: t < ALARM ? 0 : 0.6 });
    person(out, cam, sun, "gordon", A.gordon, { mode: "sit", expr: ex(t, [[0, "neutral"], [18.96, "focus"], [ALARM, "alarm"], [21.58, "nervous"]]), blink: lidAt(t, 2), look: t < ALARM ? 0 : 0.8 });
    person(out, cam, sun, "bean", A.bean, { mode: "sit", expr: ex(t, [[0, "smile_closed"], [19.24, "focus"], [ALARM, "shock"], [22.05, "worried"]]), blink: lidAt(t, 3), look: t < ALARM ? 0 : 1, wave: t > ALARM ? 0.2 * snap(t, ALARM, 0.3) : undefined });
  } else {
    // 15: Bean reaches up and flips the switch; then everyone relaxes as the panel turns green
    const reach = t < FLIP - 0.4 ? undefined : snap(t, FLIP - 0.4, 0.4) * (1 - smooth((t - 44.6) / 0.6)) + 0.15;
    person(out, cam, sun, "conrad", A.conrad, { mode: "sit", expr: ex(t, [[0, "worried"], [FLIP, "nervous"], [45.44, "relief_open"], [46.11, "laugh"]]), blink: lidAt(t, 1), look: 0.7 });
    person(out, cam, sun, "gordon", A.gordon, { mode: "sit", expr: ex(t, [[0, "nervous"], [FLIP, "focus"], [45.59, "relief"], [46.3, "grin"]]), blink: lidAt(t, 2), look: 0.7 });
    person(out, cam, sun, "bean", A.bean, { mode: "sit", expr: ex(t, [[0, "focus"], [43.56, "determined"], [FLIP, "stern"], [44.76, "relief"], [45.78, "grin"]]), blink: lidAt(t, 3), look: 1, wave: reach });
  }
};

const control = (id: number, t: number, cam: CamInfo, sun: THREE.Vector3, out: Stage) => {
  const P = PEOPLE;
  const sepia = SHOTS[id - 1].sepia;
  // background controllers
  const bg: Record<string, [number, Expr][]> = {
    c1: [[0, "focus"], [22.31, "worried"], [GARBAGE, "alarm"], [25.6, "nervous"], [35.5, "focus"], [HUH[0], "confused"], [SENT, "shock"], [42.9, "relief"], [50.5, "smile"]],
    c2: [[0, "neutral"], [23.0, "nervous"], [GARBAGE, "shock"], [26.0, "worried"], [35.5, "neutral"], [HUH[0] + 0.1, "confused"], [41.9, "nervous"], [SENT, "relief_open"], [50.5, "smile_closed"]],
    c3: [[0, "focus"], [23.3, "worried"], [GARBAGE, "alarm"], [26.4, "nervous"], [35.5, "focus"], [HUH[0], "shock"], [41.3, "confused"], [SENT, "grin"], [50.5, "smile"]],
  };
  for (const w of ["c1", "c2", "c3"]) person(out, cam, sun, w, P[w as "c1"], { mode: "stand", expr: ex(t, bg[w]), blink: lidAt(t, IDX[w]), look: sepia ? 0 : 0.3 * Math.sin(IDX[w] + t * 0.7) });
  // Griffin: worried, reaches for the abort ("هيفركش المهمة"), then nods the command through
  const reach = t > 26.2 && t < 35 ? snap(t, 26.23, 0.6) * 0.75 : undefined;
  const nod = t > 42.3 && t < 43.0 ? 6 * Math.sin((t - 42.3) * Math.PI * 4) : 0;
  person(out, cam, sun, "griffin", P.griffin, {
    mode: "stand", headTilt: nod, wave: reach, blink: lidAt(t, 4),
    expr: ex(t, [[0, "stern"], [22.31, "worried"], [GARBAGE, "shock"], [25.31, "stern"], [26.23, "worried"], [26.83, "pained"], [35.5, "stern"], [HUH[0], "confused"], [41.9, "stern"], [42.3, "determined"], [50.5, "smile"]]),
  });
  // Aaron: calm, remembers, says it
  const speaking = talking(t, SCE_AT, 39.12);
  person(out, cam, sun, "aaron", P.aaron, {
    mode: "stand", blink: lidAt(t, 5, speaking), look: id === 11 ? -0.4 : 0,
    wave: t > SCE_AT - 0.2 && t < 40 ? 0.35 + 0.25 * snap(t, SCE_AT - 0.1, 0.4) : undefined,
    expr: speaking ? talkExpr(t) : ex(t, [[0, "focus"], [GARBAGE, "focus"], [28.2, "neutral"], [29.11, "smile"], [30.57, "focus"], [31.84, "stern"], [32.74, "focus"], [33.53, "confused"], [34.13, "nervous"], [34.89, "determined"], [35.54, "determined"], [39.12, "smile"], [42.54, "smile_closed"], [50.5, "smile"], [51.84, "smile_closed"], [52.6, "grin"]]),
  });
};

// ---------------- effects ----------------
const rng = (seed: number) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
/** jagged lightning bolt on a 512 x 1024 canvas, from the top centre down to the bottom centre, with branches */
export const drawBolt = (p: Pen, seed: number, core = "#ffffff", glow = "#a9c8ff") => {
  const g = p.g, r = rng(seed * 977 + 3);
  const main: [number, number][] = [[256, 0]];
  let x = 256;
  for (let y = 60; y <= 1024; y += 50 + r() * 40) { x = Math.max(60, Math.min(452, x + (r() - 0.5) * 140)); main.push([x, Math.min(1024, y)]); }
  main.push([256, 1024]);
  const branches: [number, number][][] = [];
  for (let k = 0; k < 4; k++) {
    const i = 1 + Math.floor(r() * (main.length - 3)); let [bx, by] = main[i]; const dir = r() < 0.5 ? -1 : 1, br: [number, number][] = [[bx, by]];
    for (let j = 0; j < 4; j++) { bx += dir * (25 + r() * 45); by += 40 + r() * 50; br.push([bx, by]); }
    branches.push(br);
  }
  const draw = (pts: [number, number][], w: number, col: string, blur: number) => {
    g.save(); g.filter = blur ? `blur(${blur}px)` : "none"; g.strokeStyle = col; g.lineWidth = w; g.lineJoin = "round"; g.lineCap = "round";
    g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); g.restore();
  };
  for (const b of [main, ...branches]) draw(b, b === main ? 46 : 22, glow, 14);
  for (const b of [main, ...branches]) draw(b, b === main ? 14 : 6, core, 0);
};
const glowBall = (p: Pen, inner: string, outer: string) => {
  const g = p.g, gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, outer); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
};
/** rocket exhaust: soft flame cone on a 256 x 1024 canvas (top = nozzle) */
const flame = (p: Pen) => {
  const g = p.g;
  const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "rgba(255,255,230,1)"); gr.addColorStop(0.18, "rgba(255,214,110,1)"); gr.addColorStop(0.55, "rgba(255,120,40,0.8)"); gr.addColorStop(1, "rgba(255,80,30,0)");
  g.save(); g.filter = "blur(10px)"; g.fillStyle = gr; g.beginPath(); g.moveTo(70, 0); g.lineTo(186, 0); g.quadraticCurveTo(250, 500, 128, 1010); g.quadraticCurveTo(6, 500, 70, 0); g.fill(); g.restore();
};
/** smoke / steam billow on a 512 x 512 canvas */
const puff = (p: Pen, seed: number, col: string, shade: string) => {
  const g = p.g, r = rng(seed);
  g.save(); g.filter = "blur(6px)";
  for (let i = 0; i < 9; i++) { const x = 140 + r() * 230, y = 150 + r() * 220, rad = 70 + r() * 80; g.fillStyle = i < 5 ? shade : col; g.beginPath(); g.arc(x, y - (i < 5 ? 0 : 20), rad, 0, Math.PI * 2); g.fill(); }
  g.restore();
};
/** tiny electric arcs (St Elmo's crackle) on a 256 x 256 canvas */
const sparks = (p: Pen, seed: number) => {
  const g = p.g, r = rng(seed);
  for (let k = 0; k < 5; k++) {
    let x = 128, y = 128; g.strokeStyle = "#e8f2ff"; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y);
    const a = r() * Math.PI * 2;
    for (let j = 0; j < 5; j++) { x += Math.cos(a) * 22 + (r() - 0.5) * 26; y += Math.sin(a) * 22 + (r() - 0.5) * 26; g.lineTo(x, y); }
    g.stroke();
  }
};

/** strike envelope: bright for 3 f, flickers, out by 0.55 s */
export const strikeK = (t: number, t0: number) => {
  const d = t - t0 + LEAD; if (d < 0 || d > 0.55) return 0;
  const f = Math.floor(d * FPS); return f < 3 ? 1 : f % 3 === 0 ? 0.25 : 0.8 * (1 - d / 0.55);
};
const rocketFx = (id: number, t: number, cam: CamInfo, out: Stage) => {
  const ry = rocketY(id, t);
  const burning = id >= 2 && !(id === 2 && t < 2.95);
  if (burning) {
    // flame below the five F-1s, plus the rising steam/smoke at the pad on liftoff
    const L = id === 2 ? 18 + 10 * clamp01((t - 3) / 1) : 34;
    out.fx.push({ key: "flame", cw: 256, ch: 1024, draw: flame, x: 0, y: ry + 8 - L / 2 + 1, z: 0, w: 11, h: L, mode: "glow", hdr: 2.2 });
    if (id === 2) for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, u = clamp01((t - 2.9 - i * 0.05) / 2.6), R = 8 + 34 * u;
      out.fx.push({ key: `steam${i % 3}`, cw: 512, ch: 512, draw: (p) => puff(p, 11 + (i % 3), "#e6e9f2", "#b6bccd"), x: Math.cos(a) * R, y: 6 + 10 * u, z: Math.sin(a) * R * 0.6 + 6, w: 16 + 22 * u, h: 16 + 22 * u, mode: "soft", alpha: 0.95 });
    }
  }
  // the electric bridge: the plume becomes a glowing column down to the ground (shot 5)
  if (id === 5) {
    const on = t >= BRIDGE_ON - LEAD;
    const flick = on ? 0.75 + 0.25 * Math.sin(t * 60) : 0;
    out.fx.push({ key: "plume", cw: 256, ch: 1024, draw: flame, x: 0, y: ry * 0.5 + 4, z: 0, w: 16, h: ry, mode: "glow", hdr: on ? 0.9 : 0.35, alpha: 1 });
    if (on) {
      const seg = Math.floor(t * FPS / 2) % 4;
      out.fx.push({ key: `bridgebolt${seg}`, cw: 512, ch: 1024, draw: (p) => drawBolt(p, 40 + seg, "#ffffff", "#8fd0ff"), x: 0, y: ry * 0.5 + 4, z: 0, w: 60, h: ry + 8, mode: "glow", hdr: 2.6 * flick });
      out.fx.push({ key: "groundglow", cw: 512, ch: 512, draw: (p) => glowBall(p, "rgba(220,240,255,1)", "rgba(120,170,255,0.5)"), x: 0, y: 4, z: 0, w: 120, h: 60, mode: "glow", hdr: 1.6 * flick });
    }
    // the charged cloud glows around the rocket, pulsing
    out.fx.push({ key: "cloudglow", cw: 512, ch: 512, draw: (p) => glowBall(p, "rgba(200,170,255,0.9)", "rgba(120,90,220,0.35)"), x: 0, y: ry + 70, z: -40, w: 420, h: 320, mode: "glow", hdr: 0.55 + 0.25 * Math.abs(Math.sin(t * 7)) });
  }
  // hook: lightning crawling through the clouds above the pad
  if (id === 1) {
    for (const [i, t0] of CRACKLE.entries()) {
      const k = strikeK(t, t0 + LEAD);
      if (k > 0) out.fx.push({ key: `crackle${i}`, cw: 512, ch: 1024, draw: (p) => drawBolt(p, 7 + i), x: -30 + 50 * i, y: 200, z: -60, w: 110, h: 160, rot: i ? 1.3 : -1.4, mode: "glow", hdr: 2.4 * k });
      if (k > 0) out.fx.push({ key: "cglow", cw: 512, ch: 512, draw: (p) => glowBall(p, "rgba(220,230,255,1)", "rgba(140,150,230,0.4)"), x: -30 + 50 * i, y: 200, z: -70, w: 260, h: 200, mode: "glow", hdr: 1.2 * k });
    }
    // a slow far flicker so the clouds never sit dead
    const fk = Math.max(0, Math.sin(t * 11) * Math.sin(t * 3.7));
    out.fx.push({ key: "farglow", cw: 512, ch: 512, draw: (p) => glowBall(p, "rgba(190,200,255,0.8)", "rgba(110,120,210,0.3)"), x: 140, y: 230, z: -220, w: 300, h: 200, mode: "glow", hdr: 0.5 * fk });
  }
  // strikes: a big bolt from the cloud onto the rocket, branches down the plume, crackle on the skin
  for (const [n, t0] of STRIKES.entries()) {
    if (id !== 3 + n) continue;
    const k = strikeK(t, t0);
    if (k <= 0) continue;
    const hit = n === 0 ? 96 : 40; // nose (LES tower) / mid stack
    const top = ry + hit + 150;
    out.fx.push({ key: `strike${n}`, cw: 512, ch: 1024, draw: (p) => drawBolt(p, 21 + n), x: 18, y: (top + ry + hit) / 2, z: -10, w: 70, h: top - ry - hit, rot: 0.12, mode: "glow", hdr: 3.0 * k });
    out.fx.push({ key: `tail${n}`, cw: 512, ch: 1024, draw: (p) => drawBolt(p, 31 + n), x: 0, y: ry - 60, z: 0, w: 40, h: 130, mode: "glow", hdr: 2.4 * k });
    out.fx.push({ key: "hitglow", cw: 512, ch: 512, draw: (p) => glowBall(p, "rgba(255,255,255,1)", "rgba(160,190,255,0.5)"), x: 0, y: ry + hit, z: 6, w: 60, h: 60, mode: "glow", hdr: 2.0 * k });
  }
  // St Elmo's crackle on the skin after each strike
  for (const [n, t0] of STRIKES.entries()) {
    if (id !== 3 + n) continue;
    const d = t - t0;
    if (d < 0 || d > 1.4) continue;
    const ph = Math.floor(t * FPS / 2);
    for (let i = 0; i < 6; i++) {
      if ((ph + i) % 3 === 0) continue;
      const y = ry + 10 + i * 15, a = i * 1.7;
      out.fx.push({ key: `spark${(ph + i) % 4}`, cw: 256, ch: 256, draw: (p) => sparks(p, (ph + i) % 4 + 1), x: Math.cos(a) * 5.4, y, z: Math.sin(a) * 5.4 + 2, w: 8, h: 8, mode: "glow", hdr: 2.0 * (1 - d / 1.4) });
    }
  }
  // shot 16: sunlit contrail as it breaks out of the clouds
  if (id === 16) out.fx.push({ key: "trail", cw: 512, ch: 512, draw: (p) => puff(p, 5, "#ffffff", "#dfe6f2"), x: 0, y: ry - 50, z: 0, w: 40, h: 90, mode: "soft" });
};

/** splashdown (shot 18): three striped canopies + the command module under them, then the splash */
const canopy = (p: Pen) => {
  const g = p.g;
  g.save(); g.beginPath(); g.ellipse(256, 230, 230, 170, 0, Math.PI, 0); g.lineTo(486, 230); g.closePath(); g.clip();
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? "#e2453c" : "#f6f1e6"; g.beginPath(); g.moveTo(256, 230); g.arc(256, 230, 300, Math.PI + (i / 12) * Math.PI, Math.PI + ((i + 1) / 12) * Math.PI); g.fill(); }
  g.restore();
  p.ell(256, 230, 230, 170, null, 9, 180, 360);
  p.stroke([[26, 230], [486, 230]], 9);
  for (const x of [40, 150, 256, 362, 472]) p.stroke([[x, 232], [256, 500]], 3, "#3a3036");
};
const splash = (p: Pen, u: number) => {
  const g = p.g; g.fillStyle = "#ffffff"; g.strokeStyle = INK; g.lineWidth = 8;
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.1 + 0.8 * (i / 8)), r = 80 + 160 * u, x = 256 + Math.cos(a) * r * 1.4, y = 420 - Math.sin(a) * r * (1 - u * 0.4); g.beginPath(); g.ellipse(x, y, 30 * (1 - u * 0.5), 46 * (1 - u * 0.5), 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
};
export const capsuleY = (t: number) => Math.max(0.6, 30 - 18 * (t - 48.91));
const seaFx = (t: number, out: Stage) => {
  const y = capsuleY(t);
  if (y > 0.7) for (const [dx, dz, s] of [[-5, 0, 1], [5, 0.5, 1], [0, -2, 1.1]] as const)
    out.fx.push({ key: "canopy", cw: 512, ch: 512, draw: canopy, x: SEA[0] + dx, y: y + 12 * s, z: dz, w: 14 * s, h: 14 * s, yawOnly: true });
  const u = (t - (48.91 + (30 - 0.6) / 18)) / 0.8;
  if (u > 0 && u < 1) out.fx.push({ key: `splash${q(u, 15)}`, cw: 512, ch: 512, draw: (p) => splash(p, q(u, 15)), x: SEA[0], y: 2.2, z: 0.5, w: 9, h: 9 });
};

// ---------------- in-world labels ----------------
const LABEL_FONT = (px: number) => `900 ${px}px "Arial Black", "Cairo", "DejaVu Sans", sans-serif`;
const fitText = (g: CanvasRenderingContext2D, text: string, maxW: number, px: number) => {
  g.font = LABEL_FONT(px); const w = g.measureText(text).width; if (w > maxW) { px = Math.floor((px * maxW) / w); g.font = LABEL_FONT(px); } return px;
};
/** red ribbon banner with folded tails, white bold text (1024 x 300) */
export const ribbon = (text: string, col = "#d8342c") => (p: Pen) => {
  const g = p.g, dark = "#8e1f1a";
  for (const s of [-1, 1]) { const x0 = s < 0 ? 30 : 994, x1 = s < 0 ? 150 : 874; p.poly([[x0, 110], [x1, 110], [x1, 250], [x0, 250], [x0 + s * -40, 180]].map(([x, y]) => [x, y] as [number, number]), dark, 9); }
  p.poly([[110, 60], [914, 60], [914, 210], [110, 210]], col, 10);
  p.poly([[110, 210], [150, 250], [150, 210]], "#5a1410", 6); p.poly([[914, 210], [874, 250], [874, 210]], "#5a1410", 6);
  fitText(g, text, 740, 104); g.textAlign = "center"; g.textBaseline = "middle"; g.direction = "ltr";
  g.lineWidth = 14; g.strokeStyle = INK; g.lineJoin = "round"; g.strokeText(text, 512, 140); g.fillStyle = "#ffffff"; g.fillText(text, 512, 140);
};
/** paper tag: cream card, ink rim, string hole, dark text (768 x 256) */
export const tag = (text: string, paper = "#f6ecd2", ink = "#241726") => (p: Pen) => {
  const g = p.g;
  p.poly([[60, 30], [740, 30], [740, 226], [60, 226], [12, 128]], paper, 10);
  p.ell(70, 128, 16, 16, "#c9b994", 6);
  fitText(g, text, 600, 104); g.textAlign = "center"; g.textBaseline = "middle"; g.direction = "ltr";
  g.fillStyle = ink; g.fillText(text, 410, 134);
};
/** label anchored to the world: given as a point on screen (sx, sy in -1..1) at depth d of the camera at frame f0 */
const anchorAt = (id: number, f0: number, sx: number, sy: number, d: number): { p: V3; scale: number } => {
  const c = camAt(id, f0), o = new THREE.Vector3(...c.pos), fw = new THREE.Vector3(...c.look).sub(o).normalize();
  const rt = fw.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), up = rt.clone().cross(fw);
  const ty = Math.tan((c.fov * Math.PI) / 360), tx = ty * (9 / 16);
  const v = fw.clone().addScaledVector(rt, sx * tx).addScaledVector(up, sy * ty).normalize().multiplyScalar(d).add(o);
  return { p: [v.x, v.y, v.z], scale: 2 * d * tx };
};
type Lab = { id: number; a: number; b: number; f0: number; sx: number; sy: number; d: number; w: number; kind: "ribbon" | "tag"; text: string; drop?: boolean; rot?: number; col?: string };
// w = width as a fraction of the frame width at f0
const LABELS: Lab[] = [
  { id: 1, a: 0, b: 2.9, f0: 30, sx: 0.0, sy: -0.55, d: 60, w: 0.8, kind: "ribbon", text: "14 NOV 1969", drop: true },
  { id: 3, a: 5.47, b: 9.3, f0: 170, sx: -0.35, sy: 0.62, d: 30, w: 0.55, kind: "tag", text: "T+36.5 s", rot: -0.06 },
  { id: 4, a: 9.27, b: 11.9, f0: 282, sx: 0.35, sy: 0.6, d: 30, w: 0.5, kind: "tag", text: "T+52 s", rot: 0.06 },
  { id: 5, a: 14.3, b: 18.2, f0: 472, sx: 0.0, sy: 0.45, d: 300, w: 0.75, kind: "ribbon", text: "CHARGED CLOUD", col: "#5b49b8", drop: true },
  { id: 7, a: 21.21, b: 22.4, f0: 640, sx: 0.0, sy: 0.55, d: 1.6, w: 0.85, kind: "ribbon", text: "FUEL CELLS OFFLINE", drop: true },
  { id: 9, a: 26.0, b: 27.8, f0: 790, sx: -0.25, sy: 0.55, d: 2.4, w: 0.5, kind: "tag", text: "ABORT?", rot: -0.08 },
  { id: 10, a: 28.55, b: 31.6, f0: 900, sx: 0.0, sy: 0.55, d: 2.0, w: 0.72, kind: "tag", text: "JOHN AARON, 26", rot: 0.04 },
  { id: 12, a: 32.74, b: 35.6, f0: 990, sx: 0.0, sy: 0.6, d: 2.0, w: 0.7, kind: "ribbon", text: "1968 TEST", col: "#8a6a3a", drop: true },
  { id: 13, a: SCE_AT, b: 39.7, f0: 1140, sx: 0.0, sy: 0.55, d: 1.4, w: 0.9, kind: "ribbon", text: "SCE TO AUX", drop: true },
  { id: 14, a: 42.54, b: 43.3, f0: 1276, sx: 0.0, sy: 0.6, d: 2.2, w: 0.75, kind: "ribbon", text: "COMMAND SENT", col: "#2f7d4a", drop: true },
  { id: 19, a: 50.5, b: 54.1, f0: 1520, sx: 0.0, sy: 0.58, d: 1.6, w: 0.85, kind: "ribbon", text: "SCE TO AUX", drop: true },
];
const labels = (id: number, t: number, cam: CamInfo, out: Stage) => {
  for (const L of LABELS) {
    if (L.id !== id || t < L.a - LEAD || t >= L.b) continue;
    const { p, scale } = anchorAt(id, L.f0, L.sx, L.sy, L.d);
    const w = L.w * scale, h = L.kind === "ribbon" ? (w * 300) / 1024 : (w * 256) / 768;
    // labels land: drop in from above with a snap-and-settle overshoot (6 frames), tags swing a little
    const u = snap(t, L.a - LEAD, 0.35), drop = L.drop ? (1 - u) * h * 1.6 + Math.sin(u * Math.PI) * h * 0.06 : 0;
    const sw = L.kind === "tag" ? (L.rot ?? 0) + 0.04 * Math.sin((t - L.a) * 5) * Math.exp(-(t - L.a) * 1.5) : 0;
    out.fx.push({ key: `lab|${L.kind}|${L.text}|${L.col ?? ""}`, cw: L.kind === "ribbon" ? 1024 : 768, ch: L.kind === "ribbon" ? 300 : 256,
      draw: L.kind === "ribbon" ? ribbon(L.text, L.col) : tag(L.text), x: p[0], y: p[1] + drop, z: p[2], w, h, rot: sw });
  }
  // "SCE??" tags over the heads in the confused room
  if (id === 14 && t >= HUH[0] - LEAD && t < HUH[1] + 0.25) {
    for (const [i, w] of ["c1", "c2", "c3", "griffin"].entries()) {
      const P = PEOPLE[w as "c1"], u = snap(t, HUH[0] - LEAD + i * 0.05, 0.3);
      out.fx.push({ key: "lab|q", cw: 768, ch: 256, draw: tag("SCE??", "#fff6b0"), x: P[0], y: P[1] + 1.95 + 0.25 * (1 - u), z: P[2], w: 0.95, h: 0.32, rot: (i % 2 ? 0.08 : -0.08) });
    }
  }
  void MCC; void CAPS; void PANEL_X; void SWITCH; void ROW_B; void GREEN_DONE; void cam;
};
