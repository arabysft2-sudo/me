// Henry Molaison cast + effects + in-world labels. Characters are the bridge kit's flat cards (toon.ts bodyFront, lit
// by cardshade.ts, on the NOINK layer); effects and labels are unlit cards. The canvas pool keeps one canvas per drawing.
import * as THREE from "three";
import { Pen, bodyFront, fxContact, Outfit, Expr, FrontOpts, INK } from "./toon";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";
import {
  FPS, V3, SHOTS, PEOPLE, BC, BULB, CAL, clamp01, smooth, camAt, sec,
  T2PCT, T20PCT, T20W, TBULB, T1953, TNAME, TSEIZE, TSCOV, THART, THIPPO, TOK, TDOOM, TNOMEM, TFORGET, TWAKE, TDAY1,
  TSTORE, TPUZZLE, T55, TSTRANGE, T2008, TWORLD, THOW,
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
export const CAST: Record<string, Outfit> = {
  henry: { jacket: "#efe9da", pants: "#4f5f80", boots: "#3a2a20", hat: "hair", hair: "#2a201a", tie: "#3f6f4a" },
  oldhenry: { jacket: "#9fb3c9", pants: "#5a5a66", boots: "#3a2a20", hat: "hair", hair: "#e2e2e2", glasses: true, build: "stout", buttons: "#f1efe6" },
  scoville: { jacket: "#f6f6f2", pants: "#4a4a55", boots: "#2a2420", hat: "hair", hair: "#9a9a9a", glasses: true, tie: "#2c3d63" },
  nurse: { jacket: "#ffffff", pants: "#ffffff", boots: "#f4f1ea", hat: "hair", hair: "#6a4a30", dress: "#ffffff", skin: "#f5c9a0" },
  visitor: { jacket: "#4f9a7a", pants: "#3b3f52", boots: "#5a3b2a", hat: "hair", hair: "#3a2a20", dress: "#4f9a7a", skin: "#ecd0b6" },
  mother: { jacket: "#7b8fc9", pants: "#3b3f52", boots: "#5a3b2a", hat: "hair", hair: "#c8c8c8", dress: "#7b8fc9", build: "stout" },
  friend: { jacket: "#8a7a5a", pants: "#4a4a55", boots: "#2a2420", hat: "hair", hair: "#bdbdbd", moustache: "#9a9a9a", glasses: true },
};
const SEEDS: Record<string, number> = { henry: 1, oldhenry: 1, scoville: 6, nurse: 4, visitor: 7, mother: 3, friend: 8 };
const IDX: Record<string, number> = { henry: 1, oldhenry: 2, scoville: 3, nurse: 4, visitor: 5, mother: 6, friend: 7 };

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
  contact(out, at, fo.mode === "sit" ? 0.9 : 0.8, at[1] + 0.012);
};
const ex = (t: number, steps: [number, Expr][]): Expr => {
  let e = steps[0][1];
  for (const [ts, x] of steps) if (t >= ts - LEAD) e = x;
  return e;
};
const snap = (t: number, t0: number, dur = 0.5) => { const u = clamp01((t - t0) / dur); return 1 - (1 - u) ** 4; };
const TALK: Expr[] = ["talk_o", "talk_wide", "smile", "talk_o"];
const talkExpr = (t: number) => TALK[Math.floor(t * FPS / 3) % TALK.length];

// ---------------- 2D drawings ----------------
const rng = (seed: number) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
/** jagged bolt on a 512 x 1024 canvas (top centre to bottom centre) */
export const drawBolt = (p: Pen, seed: number, core = "#ffffff", glow = "#a9c8ff") => {
  const g = p.g, r = rng(seed * 977 + 3);
  const main: [number, number][] = [[256, 0]];
  let x = 256;
  for (let y = 60; y <= 1024; y += 50 + r() * 40) { x = Math.max(60, Math.min(452, x + (r() - 0.5) * 140)); main.push([x, Math.min(1024, y)]); }
  main.push([256, 1024]);
  const draw = (pts: [number, number][], w: number, col: string, blur: number) => {
    g.save(); g.filter = blur ? `blur(${blur}px)` : "none"; g.strokeStyle = col; g.lineWidth = w; g.lineJoin = "round"; g.lineCap = "round";
    g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); g.restore();
  };
  draw(main, 46, glow, 14); draw(main, 14, core, 0);
};
const glowBall = (p: Pen, inner: string, outer: string) => {
  const g = p.g, gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, outer); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
};
const puff = (p: Pen, seed: number, col: string, shade: string) => {
  const g = p.g, r = rng(seed);
  g.save(); g.filter = "blur(5px)";
  for (let i = 0; i < 9; i++) { const x = 150 + r() * 210, y = 150 + r() * 210, rad = 50 + r() * 70; g.fillStyle = i < 5 ? shade : col; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill(); }
  g.restore();
};
/** a memory: a polaroid (256 x 300) with a tiny painted scene */
const polaroid = (kind: number) => (p: Pen) => {
  const g = p.g;
  p.poly([[10, 10], [246, 10], [246, 290], [10, 290]], "#fbf8f1", 9);
  const x0 = 30, y0 = 30, w = 196, h = 190;
  g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
  const sky = ["#9fd0f2", "#8cc8f0", "#f7c6d4", "#f6dc7a", "#cfe7c9", "#f2a65a"][kind % 6];
  g.fillStyle = sky; g.fillRect(x0, y0, w, h);
  if (kind === 0) { // house
    g.fillStyle = "#7cc36a"; g.fillRect(x0, y0 + 140, w, 50);
    p.poly([[70, 170], [70, 120], [186, 120], [186, 170]], "#f4e2b8", 6); p.poly([[60, 122], [128, 70], [196, 122]], "#e8913a", 6); p.poly([[116, 170], [116, 140], [140, 140], [140, 170]], "#6a4a30", 5);
  } else if (kind === 1) { // beach
    g.fillStyle = "#2f8fd0"; g.fillRect(x0, y0 + 110, w, 40); g.fillStyle = "#f3d9a0"; g.fillRect(x0, y0 + 150, w, 40);
    p.ell(180, 70, 26, 26, "#ffd24a", 6);
  } else if (kind === 2) { // cake
    p.poly([[70, 190], [70, 140], [186, 140], [186, 190]], "#fbe7ef", 6); p.poly([[70, 152], [186, 152], [186, 140], [70, 140]], "#e8a03a", 5);
    for (const cx of [100, 128, 156]) { p.poly([[cx - 5, 140], [cx - 5, 112], [cx + 5, 112], [cx + 5, 140]], "#7ab8e8", 4); p.ell(cx, 104, 6, 9, "#ffb23a", 3); }
  } else if (kind === 3) { // dog
    p.ell(128, 140, 52, 46, "#b77a44", 7); p.ell(86, 118, 16, 30, "#7a4a28", 6, 0, 360, -0.4); p.ell(170, 118, 16, 30, "#7a4a28", 6, 0, 360, 0.4);
    p.dot(112, 132, 6); p.dot(144, 132, 6); p.ell(128, 156, 12, 9, INK, 0);
  } else if (kind === 4) { // bicycle
    g.fillStyle = "#9ccf8a"; g.fillRect(x0, y0 + 160, w, 30);
    p.ell(84, 160, 30, 30, null, 7); p.ell(172, 160, 30, 30, null, 7); p.stroke([[84, 160], [118, 120], [160, 120], [172, 160]], 7, "#2c7ab8"); p.stroke([[118, 120], [128, 160], [84, 160]], 7, "#2c7ab8");
  } else { // family
    g.fillStyle = "#f6e0b0"; g.fillRect(x0, y0 + 150, w, 40);
    for (const [cx, r, c] of [[80, 20, "#3f6fb0"], [128, 24, "#e8913a"], [176, 16, "#5aa06a"]] as const) { p.ell(cx, 150 - r * 2.2, r * 0.8, r * 0.8, "#ffe2c2", 5); p.poly([[cx - r, 190], [cx - r * 0.8, 150 - r], [cx + r * 0.8, 150 - r], [cx + r, 190]], c, 5); }
  }
  g.restore();
  p.poly([[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], null, 5);
};
/** wall calendar page (512 x 560): month band + big day number */
const calendar = (day: number) => (p: Pen) => {
  const g = p.g;
  p.poly([[16, 30], [496, 30], [496, 544], [16, 544]], "#fbf8f1", 10);
  p.poly([[16, 30], [496, 30], [496, 160], [16, 160]], "#2c5aa0", 10);
  for (const x of [130, 382]) p.ell(x, 30, 14, 14, "#3a3036", 5);
  g.textAlign = "center"; g.textBaseline = "middle"; g.direction = "ltr";
  g.font = '900 84px "Arial Black", "DejaVu Sans", sans-serif'; g.fillStyle = "#ffffff"; g.fillText("SEPT", 256, 98);
  g.font = '900 290px "Arial Black", "DejaVu Sans", sans-serif'; g.fillStyle = INK; g.fillText(String(day), 256, 360);
};

/** framed portrait of young Henry, left on the sofa (shot 17) */
const photoHenry = (p: Pen) => {
  const g = p.g;
  p.poly([[14, 14], [386, 14], [386, 486], [14, 486]], "#6a4a30", 12);
  p.poly([[50, 50], [350, 50], [350, 450], [50, 450]], "#efe2c4", 8);
  const gr = g.createLinearGradient(0, 50, 0, 450); gr.addColorStop(0, "#d9c7a0"); gr.addColorStop(1, "#b9a27a");
  g.fillStyle = gr; g.fillRect(56, 56, 288, 388);
  p.poly([[110, 450], [120, 360], [280, 360], [290, 450]], "#efe9da", 8);
  p.poly([[192, 362], [208, 362], [214, 440], [200, 452], [186, 440]], "#3f6f4a", 5);
  p.ell(200, 250, 82, 92, "#ffe2c2", 9);
  p.poly([[118, 240], [130, 170], [200, 150], [270, 170], [282, 240], [250, 200], [150, 200]], "#2a201a", 8);
  p.dot(170, 262, 9); p.dot(230, 262, 9);
  p.stroke([[172, 300], [200, 314], [228, 300]], 7, INK);
  p.poly([[300, 14], [386, 14], [386, 100]], "#14101e", 0);
};

// ---------------- the cast by shot ----------------
export const stage = (id: number, t: number, cam: CamInfo, sun: THREE.Vector3): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  if (s.set === "home") home(id, t, cam, sun, out);
  if (s.set === "hosp") hosp(id, t, cam, sun, out);
  if (s.set === "brain") { brainFx(id, t, out); out.fx.push({ key: "contactB", cw: 128, ch: 128, draw: (p) => fxContact(p, "#0c0a1e"), x: -0.33, y: 0.505, z: 0, w: 0.95, h: 0.7, flat: true, mode: "blob" }); }
  if (id === 17) out.fx.push({ key: "photoHM", cw: 400, ch: 500, draw: photoHenry, x: PEOPLE.henry[0], y: PEOPLE.henry[1] + 0.33, z: PEOPLE.henry[2] - 0.35, w: 0.46, h: 0.575, yawOnly: true, rot: 0.04 });
  labels(id, t, cam, out);
  return out;
};

const contact = (out: Stage, at: V3, w = 0.75, y = 0.015) =>
  out.fx.push({ key: "contact", cw: 128, ch: 128, draw: (p) => fxContact(p, "#4a3a40"), x: at[0], y, z: at[2] + 0.05, w, h: w * 0.6, flat: true, mode: "blob" });

const home = (id: number, t: number, cam: CamInfo, sun: THREE.Vector3, out: Stage) => {
  const P = PEOPLE;
  if (id === 5) {
    person(out, cam, sun, "henry", P.henry, { mode: "sit", blink: lidAt(t, 1), look: 0.2, expr: ex(t, [[0, "neutral"], [TNAME, "smile_closed"], [14.69, "worried"]]) });
  }
  if (id === 6) {
    // the seizure: the card jerks, the face goes from pain to dazed; electric arcs around the head
    const on = t >= TSEIZE - LEAD, j = on ? 0.03 * Math.sin(t * 97) : 0;
    const at: V3 = [P.henry[0] + j, P.henry[1], P.henry[2]];
    person(out, cam, sun, "henry", at, { mode: "sit", blink: on ? 0 : lidAt(t, 1), headTilt: on ? 9 * Math.sin(t * 41) : 0,
      expr: on ? (Math.floor(t * FPS / 4) % 2 ? "pained" : "dazed") : "worried" });
    if (on) for (let k = 0; k < 3; k++) {
      const seg = (Math.floor(t * FPS / 2) + k) % 4, a = k * 2.1 + t * 3;
      out.fx.push({ key: `zap${seg}`, cw: 512, ch: 1024, draw: (p) => drawBolt(p, 60 + seg, "#ffffff", "#ffd36a"),
        x: P.henry[0] + 0.62 * Math.cos(a) * (Math.cos(a) < 0 ? 1 : 1), y: P.henry[1] + 1.25 + 0.42 * Math.sin(a), z: P.henry[2] + 0.1, w: 0.13, h: 0.28, rot: a, mode: "glow", hdr: 1.0 });
    }
  }
  if (id === 12) {
    const talk = t < TFORGET - 0.15;
    person(out, cam, sun, "henry", P.henry, { mode: "sit", blink: lidAt(t, 1, talk), look: 0.6,
      expr: talk ? (t > 29.26 && t < 30.05 ? talkExpr(t) : "smile") : ex(t, [[TFORGET, "neutral"], [31.4, "confused"]]) });
    person(out, cam, sun, "visitor", P.visitor, { mode: "stand", blink: lidAt(t, 5), look: -0.6, wave: t > 31.4 ? 0.3 : undefined,
      expr: ex(t, [[0, "smile"], [30.2, "talk_o"], [30.5, "smile"], [31.3, "worried"]]) });
  }
  if (id === 13) {
    person(out, cam, sun, "henry", P.henryBed, { mode: "sit", blink: t < TWAKE + 0.3 ? 1 : lidAt(t, 1), look: 0,
      expr: ex(t, [[0, "neutral"], [TDAY1, "smile_closed"], [33.9, "grin"]]) });
    const day = t < TWAKE ? 1 : 1 + (Math.floor((t - TWAKE) * 7) % 30);
    out.fx.push({ key: `cal${day}`, cw: 512, ch: 560, draw: calendar(day), x: CAL[0], y: CAL[1], z: CAL[2], w: 0.62, h: 0.68, yawOnly: true });
  }
  if (id === 16) {
    person(out, cam, sun, "oldhenry", P.henry, { mode: "sit", blink: lidAt(t, 2), look: 0,
      expr: ex(t, [[0, "smile"], [42.5, "smile_closed"], [TSTRANGE, "confused"]]) });
    person(out, cam, sun, "mother", P.mother, { mode: "stand", blink: lidAt(t, 6), look: 0.5, wave: t > 41.0 && t < 42.6 ? 0.5 + 0.3 * Math.sin(t * 9) : undefined,
      expr: ex(t, [[0, "smile_closed"], [41.0, "grin"], [TSTRANGE, "worried"]]) });
    person(out, cam, sun, "friend", P.friend, { mode: "stand", blink: lidAt(t, 7), look: -0.5,
      expr: ex(t, [[0, "grin"], [42.9, "smile"], [TSTRANGE + 0.1, "nervous"]]) });
  }
};

const hosp = (id: number, t: number, cam: CamInfo, sun: THREE.Vector3, out: Stage) => {
  const P = PEOPLE;
  const hx: Record<number, [number, Expr][]> = {
    7: [[0, "worried"], [THART, "nervous"]],
    9: [[0, "relief"], [TOK, "grin"]],
    15: [[0, "neutral"], [TPUZZLE, "smile"]],
  };
  const sx: Record<number, [number, Expr][]> = {
    7: [[0, "focus"], [TSCOV, "determined"], [THART, "smile"]],
    9: [[0, "smile"], [TOK, "smile_closed"]],
    15: [[0, "focus"], [38.0, "worried"], [TPUZZLE, "confused"]],
  };
  const nx: Record<number, [number, Expr][]> = {
    7: [[0, "neutral"]], 9: [[0, "smile"], [TOK, "relief"]], 15: [[0, "neutral"], [TPUZZLE + 0.1, "confused"]],
  };
  person(out, cam, sun, "henry", P.henryHosp, { mode: "sit", blink: lidAt(t, 1), look: 0.3, expr: ex(t, hx[id]) });
  const speak = id === 7 && t > TSCOV && t < 18.3;
  if (id !== 9) person(out, cam, sun, "scoville", P.scoville, { mode: "stand", blink: lidAt(t, 3, speak), look: -0.5, expr: speak ? talkExpr(t) : ex(t, sx[id]),
    wave: id === 7 && t > 18.0 ? 0.25 + 0.15 * snap(t, 18.0, 0.4) : id === 15 && t > TPUZZLE ? 0.15 : undefined, headTilt: id === 15 && t > TPUZZLE ? 8 : 0 });
  person(out, cam, sun, "nurse", P.nurse, { mode: "stand", blink: lidAt(t, 4), look: 0.5, expr: ex(t, nx[id]) });
};

// memories: polaroids orbiting the brain, flying in, crumbling, or sinking into the memory store
const brainFx = (id: number, t: number, out: Stage) => {
  const glowOn = (id === 4 && t > T20W - LEAD) || id === 18;
  if (glowOn) {
    const k = id === 4 ? 0.5 + 0.5 * snap(t, T20W, 0.4) : 0.9;
    out.fx.push({ key: "bglow", cw: 512, ch: 512, draw: (p) => glowBall(p, "rgba(255,170,200,0.55)", "rgba(190,110,255,0.22)"), x: BC[0], y: BC[1], z: BC[2] - 0.4, w: 4.2, h: 4.2, mode: "glow", hdr: 0.9 * k });
  }
  // the bulb: its own warm halo
  const bulbK = id === 4 ? (t > T20W - LEAD ? 1 : 0.4) : 0.4;
  if (id === 4) out.fx.push({ key: "bulbglow", cw: 512, ch: 512, draw: (p) => glowBall(p, "rgba(255,236,170,0.9)", "rgba(255,190,90,0.3)"), x: BULB[0], y: BULB[1], z: BULB[2] + 0.05, w: 1.9, h: 1.9, mode: "glow", hdr: 1.3 * bulbK });
  const N = 6;
  const orbit = (i: number, r: number, spin: number) => {
    const a = (i / N) * Math.PI * 2 + spin, y = 0.55 * Math.sin(i * 1.7 + spin * 0.7);
    return [BC[0] + r * Math.cos(a), BC[1] + y, BC[2] + r * Math.sin(a)] as V3;
  };
  if (id === 2 || id === 18) {
    for (let i = 0; i < N; i++) {
      const t0 = id === 2 ? 2.75 + i * 0.16 : 46.6, u = id === 2 ? smooth((t - t0) / 0.8) : 1;
      if (u <= 0) continue;
      const r = 1.65 + (1 - u) * 3.2, p = orbit(i, r, 0.55 * t + (1 - u) * 1.5);
      out.fx.push({ key: `mem${i}`, cw: 256, ch: 300, draw: polaroid(i), x: p[0], y: p[1], z: p[2], w: 0.42, h: 0.49, rot: 0.15 * Math.sin(i * 3 + t), mode: "cut" });
    }
  }
  if (id === 11) {
    // new memories fly in from the camera side and crumble to ash short of the brain
    for (let i = 0; i < 4; i++) {
      const t0 = 26.6 + i * 0.55, u = (t - t0) / 1.1;
      if (u < 0 || u > 1.6) continue;
      const from: V3 = [BC[0] + 2.6 - i * 0.4, BC[1] + 0.9 - i * 0.45, BC[2] + 2.4], to: V3 = [BC[0] + 0.5, BC[1] - 0.1, BC[2] + 0.6];
      const k = smooth(Math.min(u, 1)) * 0.78, p: V3 = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k];
      if (u < 0.78) out.fx.push({ key: `mem${(i + 2) % 6}`, cw: 256, ch: 300, draw: polaroid((i + 2) % 6), x: p[0], y: p[1], z: p[2], w: 0.42, h: 0.49, rot: 0.2 * Math.sin(i + t * 2), mode: "cut" });
      else { const a = clamp01(1 - (u - 0.78) / 0.8); out.fx.push({ key: `ash${i % 3}`, cw: 512, ch: 512, draw: (pp) => puff(pp, 30 + (i % 3), "#9a9aa8", "#6a6a78"), x: p[0], y: p[1] - (u - 0.78) * 0.3, z: p[2], w: 0.5 + (u - 0.78) * 0.6, h: 0.5 + (u - 0.78) * 0.6, mode: "soft", alpha: a }); }
    }
  }
  if (id === 14) {
    // the old way: memories drawn down into the (now empty) store
    for (let i = 0; i < 5; i++) {
      const t0 = 34.8 + i * 0.4, u = smooth((t - t0) / 1.4);
      if (u <= 0 || u >= 1) continue;
      const s0 = orbit(i, 1.7, 0.4 + i), to: V3 = [BC[0] - 0.05, BC[1] - 0.25, BC[2] + 0.36];
      const p: V3 = [s0[0] + (to[0] - s0[0]) * u, s0[1] + (to[1] - s0[1]) * u, s0[2] + (to[2] - s0[2]) * u], sc = 1 - 0.85 * u;
      out.fx.push({ key: `mem${i}`, cw: 256, ch: 300, draw: polaroid(i), x: p[0], y: p[1], z: p[2], w: 0.42 * sc, h: 0.49 * sc, rot: 0.3 * u, mode: "cut" });
    }
  }
};

// ---------------- in-world labels ----------------
const LABEL_FONT = (px: number) => `900 ${px}px "Arial Black", "Cairo", "DejaVu Sans", sans-serif`;
const fitText = (g: CanvasRenderingContext2D, text: string, maxW: number, px: number) => {
  g.font = LABEL_FONT(px); const w = g.measureText(text).width; if (w > maxW) { px = Math.floor((px * maxW) / w); g.font = LABEL_FONT(px); } return px;
};
export const ribbon = (text: string, col = "#2c5aa0") => (p: Pen) => {
  const g = p.g, dark = "#241a30";
  for (const s of [-1, 1]) { const x0 = s < 0 ? 30 : 994, x1 = s < 0 ? 150 : 874; p.poly([[x0, 110], [x1, 110], [x1, 250], [x0, 250], [x0 + s * -40, 180]].map(([x, y]) => [x, y] as [number, number]), dark, 9); }
  p.poly([[110, 60], [914, 60], [914, 210], [110, 210]], col, 10);
  p.poly([[110, 210], [150, 250], [150, 210]], "#14101e", 6); p.poly([[914, 210], [874, 250], [874, 210]], "#14101e", 6);
  fitText(g, text, 740, 104); g.textAlign = "center"; g.textBaseline = "middle"; g.direction = "ltr";
  g.lineWidth = 14; g.strokeStyle = INK; g.lineJoin = "round"; g.strokeText(text, 512, 140); g.fillStyle = "#ffffff"; g.fillText(text, 512, 140);
};
export const tag = (text: string, paper = "#f6ecd2", ink = "#241726") => (p: Pen) => {
  const g = p.g;
  p.poly([[60, 30], [740, 30], [740, 226], [60, 226], [12, 128]], paper, 10);
  p.ell(70, 128, 16, 16, "#c9b994", 6);
  fitText(g, text, 600, 104); g.textAlign = "center"; g.textBaseline = "middle"; g.direction = "ltr";
  g.fillStyle = ink; g.fillText(text, 410, 134);
};
export const anchorAt = (id: number, f0: number, sx: number, sy: number, d: number): { p: V3; scale: number } => {
  const c = camAt(id, f0), o = new THREE.Vector3(...c.pos), fw = new THREE.Vector3(...c.look).sub(o).normalize();
  const rt = fw.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), up = rt.clone().cross(fw);
  const ty = Math.tan((c.fov * Math.PI) / 360), tx = ty * (9 / 16);
  const v = fw.clone().addScaledVector(rt, sx * tx).addScaledVector(up, sy * ty).normalize().multiplyScalar(d).add(o);
  return { p: [v.x, v.y, v.z], scale: 2 * d * tx };
};
type Lab = { id: number; a: number; b: number; sx: number; sy: number; d: number; w: number; kind: "ribbon" | "tag"; text: string; drop?: boolean; rot?: number; col?: string; dark?: boolean };
const ORANGE = "#e0761a", SLATE = "#3d4a6e", GOLD = "#c98a1a", GREEN = "#2f7d4a", BLUE = "#2c5aa0", PURPLE = "#6a4ab8", SEPIA = "#8a6a3a";
const LABELS: Lab[] = [
  { id: 1, a: T2PCT, b: 2.6, sx: 0, sy: 0.62, d: 3.2, w: 0.86, kind: "ribbon", text: "2% OF BODY WEIGHT", col: PURPLE, drop: true },
  { id: 2, a: 3.55, b: 4.75, sx: 0, sy: 0.48, d: 3.4, w: 0.78, kind: "tag", text: "ALL YOUR MEMORIES", rot: -0.04 },
  { id: 3, a: T20PCT, b: 7.15, sx: 0, sy: 0.62, d: 2.4, w: 0.86, kind: "ribbon", text: "20% OF YOUR ENERGY", col: GREEN, drop: true },
  { id: 4, a: T20W, b: 9.1, sx: -0.35, sy: 0.78, d: 3.0, w: 0.42, kind: "tag", text: "20 W", rot: 0.05 },
  { id: 4, a: TBULB, b: 10.5, sx: 0, sy: 0.8, d: 3.6, w: 0.84, kind: "ribbon", text: "LESS THAN A BULB", col: GOLD, drop: true },
  { id: 5, a: T1953, b: 12.3, sx: 0, sy: 0.64, d: 3.0, w: 0.6, kind: "ribbon", text: "1953", col: SEPIA, drop: true },
  { id: 5, a: TNAME, b: 14.6, sx: 0, sy: 0.6, d: 2.2, w: 0.84, kind: "tag", text: "HENRY MOLAISON, 27", rot: 0.03 },
  { id: 6, a: TSEIZE, b: 16.65, sx: 0, sy: 0.64, d: 1.4, w: 0.86, kind: "ribbon", text: "SEVERE EPILEPSY", col: ORANGE, drop: true },
  { id: 7, a: TSCOV, b: 18.6, sx: 0, sy: 0.62, d: 2.0, w: 0.86, kind: "tag", text: "DR. WILLIAM SCOVILLE", rot: -0.03 },
  { id: 7, a: THART, b: 19.6, sx: 0, sy: 0.62, d: 2.4, w: 0.86, kind: "ribbon", text: "HARTFORD HOSPITAL", col: BLUE, drop: true },
  { id: 8, a: THIPPO, b: 23.25, sx: 0, sy: 0.6, d: 2.0, w: 0.82, kind: "ribbon", text: "HIPPOCAMPUS", col: GOLD, drop: true },
  { id: 9, a: TOK, b: 25.25, sx: 0, sy: 0.62, d: 2.4, w: 0.84, kind: "ribbon", text: "SEIZURES: GONE", col: GREEN, drop: true },
  { id: 11, a: TNOMEM, b: 29.2, sx: 0, sy: 0.62, d: 3.0, w: 0.86, kind: "ribbon", text: "NO NEW MEMORIES", col: SLATE, drop: true },
  { id: 12, a: 31.3, b: 32.25, sx: 0.1, sy: 0.4, d: 2.2, w: 0.7, kind: "tag", text: "WHO ARE YOU?", rot: -0.05, dark: true },
  { id: 13, a: TDAY1, b: 34.7, sx: -0.3, sy: 0.72, d: 1.6, w: 0.42, kind: "tag", text: "DAY 1", rot: 0.04 },
  { id: 14, a: TSTORE, b: 37.5, sx: 0, sy: 0.62, d: 2.4, w: 0.84, kind: "ribbon", text: "THE MEMORY STORE", col: GOLD, drop: true },
  { id: 15, a: TPUZZLE, b: 40.35, sx: 0, sy: 0.64, d: 3.0, w: 0.84, kind: "ribbon", text: "UNKNOWN TERRITORY", col: PURPLE, drop: true },
  { id: 16, a: T55, b: 43.6, sx: 0, sy: 0.64, d: 3.2, w: 0.66, kind: "ribbon", text: "55 YEARS", col: SEPIA, drop: true },
  { id: 16, a: TSTRANGE, b: 44.9, sx: 0, sy: 0.4, d: 2.2, w: 0.7, kind: "tag", text: "WHO ARE YOU?", rot: 0.05, dark: true },
  { id: 17, a: T2008, b: 46.65, sx: 0, sy: 0.62, d: 2.6, w: 0.84, kind: "ribbon", text: "1926 - 2008", col: SEPIA, drop: true },
  { id: 18, a: 46.75, b: 48.1, sx: 0, sy: 0.62, d: 3.0, w: 0.8, kind: "ribbon", text: "PATIENT H.M.", col: PURPLE, drop: true },
  { id: 18, a: THOW, b: 50.1, sx: 0, sy: 0.6, d: 3.4, w: 0.86, kind: "tag", text: "HOW MEMORY WORKS", rot: -0.03 },
];
const labels = (id: number, t: number, cam: CamInfo, out: Stage) => {
  for (const L of LABELS) {
    if (L.id !== id || t < L.a - LEAD || t >= L.b) continue;
    const f0 = Math.round(t * FPS);
    const { p, scale } = anchorAt(id, f0, L.sx, L.sy, L.d);
    const w = L.w * scale, h = L.kind === "ribbon" ? (w * 300) / 1024 : (w * 256) / 768;
    const u = snap(t, L.a - LEAD, 0.35), drop = L.drop ? (1 - u) * h * 1.6 + Math.sin(u * Math.PI) * h * 0.06 : 0;
    const sw = L.kind === "tag" ? (L.rot ?? 0) + 0.04 * Math.sin((t - L.a) * 5) * Math.exp(-(t - L.a) * 1.5) : 0;
    out.fx.push({ key: `lab|${L.kind}|${L.text}|${L.col ?? ""}|${L.dark ? 1 : 0}`, cw: L.kind === "ribbon" ? 1024 : 768, ch: L.kind === "ribbon" ? 300 : 256,
      draw: L.kind === "ribbon" ? ribbon(L.text, L.col) : L.dark ? tag(L.text, "#2a2238", "#ffffff") : tag(L.text), x: p[0], y: p[1] + drop, z: p[2], w, h, rot: sw });
  }
  // "??" over the doctors in the puzzled room
  if (id === 15 && t >= TPUZZLE - LEAD) {
    for (const [i, w] of ["scoville", "nurse"].entries()) {
      const P = PEOPLE[w], u = snap(t, TPUZZLE - LEAD + i * 0.08, 0.3);
      out.fx.push({ key: "lab|q", cw: 768, ch: 256, draw: tag("??", "#fff6b0"), x: P[0], y: P[1] + 2.0 + 0.25 * (1 - u), z: P[2], w: 0.6, h: 0.2, rot: i % 2 ? 0.08 : -0.08 });
    }
  }
  void cam; void TDOOM; void TWORLD;
};
