// Henry Molaison world: one three.js scene with three sets at their own x offsets (the brain stage, the 1950s home,
// the hospital). update(id, f, camera) poses everything for shot `id` at frame f (a pure function of id + f).
// Sky, fog, two-tone lighting and the card pool follow the Apollo 12 engine (lights.ts / shade.ts / cast.ts).
import * as THREE from "three";
import { Batch, boxGeo, V, lam } from "./build";
import { ctex } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { FPS, SHOTS, ShotDef, camAt, BC, BULB, BATT, HOME, HOSP, T20PCT, T20W, THIPPO, TCUT, TDOOM, smooth, clamp01 } from "./story";

export type Kit = Record<string, never>;
export const loadKit = () => Promise.resolve({} as Kit);

const cylY = (r0: number, r1: number, y0: number, y1: number, seg = 40, open = false) => {
  const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, seg, 1, open); g.translate(0, (y0 + y1) / 2, 0); return g;
};
const quadUp = (x0: number, x1: number, z0: number, z1: number, y: number, u = 1, v = 1) => {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  return g;
};

// ---------------- painted textures ----------------
const wallpaperTex = () => ctex("hm_paper", 512, 512, (g) => {
  g.fillStyle = "#ecd9b0"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "rgba(196,150,96,0.55)";
  for (let y = 0; y < 512; y += 128) for (let x = 0; x < 512; x += 128) {
    const ox = (y / 128) % 2 ? 64 : 0;
    g.beginPath(); g.moveTo(x + ox + 64, y + 34); g.lineTo(x + ox + 86, y + 64); g.lineTo(x + ox + 64, y + 94); g.lineTo(x + ox + 42, y + 64); g.closePath(); g.fill();
  }
  g.strokeStyle = "rgba(160,110,70,0.35)"; g.lineWidth = 4; for (let x = 0; x <= 512; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
});
const plankTex = () => ctex("hm_planks", 512, 512, (g, r) => {
  g.fillStyle = "#9a6a42"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    g.fillStyle = `rgba(${120 + r() * 40},${80 + r() * 25},${50 + r() * 15},0.6)`; g.fillRect(0, y, 512, 64);
    g.fillStyle = "#5a3a22"; g.fillRect(0, y, 512, 4);
    const cut = r() * 512; g.fillRect(cut, y, 4, 64);
    g.strokeStyle = "rgba(80,50,30,0.25)"; g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(0, y + 12 + k * 12); g.bezierCurveTo(170, y + 8 + k * 12 + r() * 8, 340, y + 16 + k * 12 - r() * 8, 512, y + 12 + k * 12); g.stroke(); }
  }
});
const tileTex = () => ctex("hm_tile", 512, 512, (g) => {
  g.fillStyle = "#b5ccbf"; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = "#86a090"; g.lineWidth = 6; for (let i = 0; i <= 512; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
});
const paintingTex = () => ctex("hm_paint", 512, 384, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 384); gr.addColorStop(0, "#f2a65a"); gr.addColorStop(0.55, "#f7d28a"); gr.addColorStop(0.56, "#3f7a8a"); gr.addColorStop(1, "#2a4f6a");
  g.fillStyle = gr; g.fillRect(0, 0, 512, 384);
  g.fillStyle = "#fff0b0"; g.beginPath(); g.arc(330, 200, 46, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#3a3a4a"; g.beginPath(); g.moveTo(0, 220); g.lineTo(120, 140); g.lineTo(220, 215); g.closePath(); g.fill();
});
/** EEG paper strip: calm or spiking traces, tiled horizontally (scrolled by offset) */
const eegTex = (wild: boolean) => ctex(`hm_eeg${wild ? 1 : 0}`, 1024, 512, (g, r) => {
  g.fillStyle = "#f6f1e2"; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = "rgba(220,120,120,0.35)"; g.lineWidth = 2; for (let x = 0; x < 1024; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
  g.strokeStyle = "#1e2a44"; g.lineWidth = 4;
  for (let ch = 0; ch < 5; ch++) {
    const y0 = 60 + ch * 96; g.beginPath();
    for (let x = 0; x <= 1024; x += 4) {
      const ph = (x / 1024) * Math.PI * 2;
      let y = y0 + 8 * Math.sin(ph * 24 + ch) + 5 * Math.sin(ph * 61 + ch * 2);
      if (wild) y += 34 * Math.sin(ph * 9 + ch) * (r() < 0.5 ? 1 : -1) * Math.abs(Math.sin(ph * 5));
      x ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
});

// ---------------- the brain ----------------
/** one hemisphere: an ellipsoid with squiggly sulci grooves (the ink pass draws them) and a flattened medial wall */
const hemisphere = (side: 1 | -1) => {
  const g = new THREE.SphereGeometry(1, 180, 130);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const s1 = Math.sin(7.5 * x + 3.2 * Math.sin(5.5 * y + 2.0 * z) + side), s2 = Math.sin(8.5 * y + 3.0 * Math.sin(4.5 * z + 3.5 * x) + 2 * side);
    const s3 = Math.sin(6.5 * z + 2.6 * Math.sin(7 * x - 3 * y));
    const groove = Math.exp(-((s1 * 2.4) ** 2)) + 0.85 * Math.exp(-((s2 * 2.4) ** 2)) + 0.6 * Math.exp(-((s3 * 2.6) ** 2));
    const r = 1 - 0.05 * Math.min(1.2, groove);
    x *= r; y *= r; z *= r;
    x *= 0.98; y *= 0.68; z *= 0.6;
    if (y < -0.42) y = -0.42 + (y + 0.42) * 0.55; // flatter underside
    if (x > 0.3 && y < -0.2) y -= 0.06 * (x - 0.3); // temporal pole dips at the front
    const mz = z * side; if (mz < -0.26) z = side * (-0.26 + (mz + 0.26) * 0.2); // medial wall
    p.setXYZ(i, x, y, z + side * 0.31);
  }
  g.computeVertexNormals();
  return g;
};
const cerebellum = () => {
  const g = new THREE.SphereGeometry(1, 96, 72);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = 1 - 0.07 * Math.exp(-((Math.sin(y * 20 + 0.6 * Math.sin(z * 4)) * 2.2) ** 2));
    p.setXYZ(i, x * r * 0.36, y * r * 0.25, z * r * 0.56);
  }
  g.computeVertexNormals();
  return g;
};
const hippoCurve = () => new THREE.CatmullRomCurve3([
  V(0.36, -0.26, 0.37), V(0.4, -0.16, 0.38), V(0.3, -0.12, 0.39), V(0.18, -0.28, 0.38), V(0.0, -0.33, 0.37), V(-0.18, -0.3, 0.36), V(-0.32, -0.18, 0.34), V(-0.38, -0.02, 0.32),
]);
/** fresnel shell for the x-ray shots: rim bright, centre clear */
const xrayMat = (col: string) => new THREE.ShaderMaterial({
  uniforms: { c: { value: new THREE.Color(col) }, k: { value: 1 }, yc: { value: 1.95 } },
  vertexShader: "varying vec3 vN; varying vec3 vV; varying float wy; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); wy = (modelMatrix * vec4(position,1.0)).y; vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
  fragmentShader: "uniform vec3 c; uniform float k; uniform float yc; varying vec3 vN; varying vec3 vV; varying float wy; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); float sh = mix(0.35, 1.0, smoothstep(yc - 0.55, yc + 0.35, wy)); gl_FragColor = vec4(c * (0.04 + 0.85 * f) * k * sh, 1.0); }",
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
});

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#1c2348", 60, 700);
  private sunCache = new Map<number, THREE.Vector3>();
  private sets: Record<string, THREE.Group> = {};
  private brain = new THREE.Group(); private brainParts: THREE.Mesh[] = []; private orig: THREE.Material[] = []; private solid!: THREE.Material; private xray = xrayMat("#f2a3b3");
  private hippo!: THREE.Mesh; private hippoMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.5, 0.35), toneMapped: true });
  private segs: THREE.MeshBasicMaterial[] = [];
  private bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.95, 0.75) });
  private dust!: THREE.Points;
  private eeg!: THREE.MeshBasicMaterial; private eegTex: THREE.Texture[] = [];
  private lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.92, 0.92, 0.88) }); private bulbG = new THREE.Group();
  private frustum = new THREE.Frustum(); private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el)); c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el)); c = mix(c, c4, smoothstep(e.z, e.w, el)); gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    R.add(this.hemi, this.sun, this.sun.target);
    for (const n of ["brain", "home", "hosp"]) { this.sets[n] = new THREE.Group(); R.add(this.sets[n]); }
    this.buildBrainStage(); this.buildHome(); this.buildHosp();
  }

  // ---------------- sets ----------------
  private buildBrainStage() {
    const G = this.sets.brain, b = new Batch();
    const floor = lam("hm_stage", () => ({ color: "#2a2f5c" }));
    const ped = lam("hm_ped", () => ({ color: "#3a4070" }));
    const shell = lam("hm_batt", () => ({ color: "#3b4152" })), cap = lam("hm_cap", () => ({ color: "#c9ccd2" }));
    const metal = lam("hm_screw", () => ({ color: "#b9b9bf" })), cord = lam("hm_cord", () => ({ color: "#1c1c22" }));
    const disc = new THREE.CircleGeometry(40, 64); disc.rotateX(-Math.PI / 2); b.add(disc, floor);
    b.add(cylY(0.55, 0.45, 0, 0.5, 40), ped);
    // battery: upright cell with a nub; the five charge segments are separate meshes (lit per frame)
    const [bx, , bz] = BATT;
    const bc = cylY(0.3, 0.3, 0, 1.3, 40); bc.translate(bx, 0, bz); b.add(bc, shell);
    const nub = cylY(0.12, 0.12, 1.3, 1.42, 24); nub.translate(bx, 0, bz); b.add(nub, cap);
    // bulb: screw base + cord up into the dark
    const [ux, uy, uz] = BULB;
    b.build(G);
    for (let i = 0; i < 5; i++) {
      const m = new THREE.MeshBasicMaterial({ color: "#252a36" }); this.segs.push(m);
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.06), m);
      s.position.set(bx, 0.17 + i * 0.235, bz + 0.29); G.add(s);
    }
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.3, 40, 30), this.bulbMat);
    glass.scale.set(1, 1.1, 1); glass.position.set(ux, uy, uz); this.bulbG.add(glass);
    const bb = new Batch(); const base = cylY(0.13, 0.15, uy + 0.24, uy + 0.5, 24); base.translate(ux, 0, uz); bb.add(base, metal);
    const wire = cylY(0.02, 0.02, uy + 0.5, uy + 6, 8); wire.translate(ux, 0, uz); bb.add(wire, cord); bb.build(this.bulbG); G.add(this.bulbG);
    // the brain
    this.solid = lam("hm_brain", () => ({ color: "#f2a3b3" }));
    const stemMat = lam("hm_stem", () => ({ color: "#e48e9f" }));
    const parts: [THREE.BufferGeometry, THREE.Material][] = [[hemisphere(1), this.solid], [hemisphere(-1), this.solid], [cerebellum(), stemMat]];
    for (const [g, m] of parts) { const mesh = new THREE.Mesh(g, m); mesh.castShadow = false; mesh.receiveShadow = false; this.brain.add(mesh); this.brainParts.push(mesh); }
    this.brainParts[2].position.set(-0.6, -0.48, 0);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.85, 24), stemMat);
    stem.position.set(-0.36, -0.85, 0); stem.rotation.z = 0.12; this.brain.add(stem); this.brainParts.push(stem);
    this.orig = this.brainParts.map((m) => m.material as THREE.Material);
    this.hippo = new THREE.Mesh(new THREE.TubeGeometry(hippoCurve(), 64, 0.055, 14, false), this.hippoMat);
    this.hippo.layers.set(NOINK); this.brain.add(this.hippo);
    this.brain.position.set(...BC); G.add(this.brain);
    // neural dust
    const pts: number[] = []; let s = 5; const rr = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 520; i++) { const a = rr() * Math.PI * 2, e = (rr() - 0.5) * Math.PI, d = 1.6 + rr() * 7; pts.push(BC[0] + Math.cos(a) * Math.cos(e) * d, Math.max(0.2, BC[1] + Math.sin(e) * d * 0.6), BC[2] + Math.sin(a) * Math.cos(e) * d - 1); }
    const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: new THREE.Color(0.75, 0.8, 1.4), size: 3, sizeAttenuation: false, fog: false }));
    this.dust.layers.set(NOINK); G.add(this.dust);
  }

  private buildHome() {
    const G = this.sets.home, b = new Batch(), H = HOME[0];
    const floor = lam("hm_floor", () => ({ map: plankTex() })); floor.map!.wrapS = floor.map!.wrapT = THREE.RepeatWrapping;
    const paper = lam("hm_paperm", () => ({ map: wallpaperTex() })); paper.map!.wrapS = paper.map!.wrapT = THREE.RepeatWrapping;
    const trim = lam("hm_trim", () => ({ color: "#f3ead6" })), ceil = lam("hm_ceil", () => ({ color: "#efe6d2" }));
    const teal = lam("hm_sofa", () => ({ color: "#3f8f8a" })), tealD = lam("hm_sofa2", () => ({ color: "#33766f" }));
    const mustard = lam("hm_chair", () => ({ color: "#d39b3a" })), wood = lam("hm_wood", () => ({ color: "#7a4f33" }));
    const curtain = lam("hm_curt", () => ({ color: "#7a9a5a" })), shade = lam("hm_shade", () => ({ color: "#f4dca0" }));
    const sheet = lam("hm_sheet", () => ({ color: "#f4f1ea" })), blanket = lam("hm_blanket", () => ({ color: "#5a7ab8" }));
    const radio = lam("hm_radio", () => ({ color: "#b5763c" })), rug = lam("hm_rug", () => ({ color: "#6a5a8a" }));
    b.add(quadUp(H - 5, H + 7, -3, 6, 0, 6, 4.5), floor);
    b.add(quadUp(H - 2.4, H + 2.2, -1.0, 1.6, 0.01, 1, 1), rug);
    b.add(boxGeo(V(H - 5, 0, -3.1), V(H + 7, 3.2, -3.0), 1.2), paper); // back wall
    b.add(boxGeo(V(H - 5.1, 0, -3.1), V(H - 5.0, 3.2, 6), 1.2), paper); b.add(boxGeo(V(H + 7.0, 0, -3.1), V(H + 7.1, 3.2, 6), 1.2), paper);
    b.add(boxGeo(V(H - 5, 3.2, -3.1), V(H + 7, 3.3, 6)), ceil);
    b.add(boxGeo(V(H - 5, 0, -3.0), V(H + 7, 0.14, -2.95)), trim); // skirting
    b.add(boxGeo(V(H + 3.45, 0, -3.0), V(H + 3.6, 3.2, -1.6), 1.2), paper); // partition to the bedroom corner
    // window with curtains (the light outside is a flat bright panel)
    b.add(boxGeo(V(H - 3.0, 0.95, -3.0), V(H - 1.4, 2.4, -2.96)), lam("hm_frame", () => ({ color: "#f6f1e6" })));
    b.add(boxGeo(V(H - 3.35, 0.7, -2.98), V(H - 2.95, 2.75, -2.85)), curtain); b.add(boxGeo(V(H - 1.45, 0.7, -2.98), V(H - 1.05, 2.75, -2.85)), curtain);
    // sofa (seat 0.42): base, back, arms, cushions
    b.add(boxGeo(V(H - 2.2, 0.08, -2.6), V(H + 0.6, 0.36, -1.1)), teal);
    b.add(boxGeo(V(H - 2.1, 0.36, -2.45), V(H + 0.5, 0.45, -1.15)), tealD);
    b.add(boxGeo(V(H - 2.2, 0.36, -2.65), V(H + 0.6, 1.05, -2.35)), teal);
    b.add(boxGeo(V(H - 2.45, 0.08, -2.65), V(H - 2.2, 0.72, -1.1)), teal); b.add(boxGeo(V(H + 0.6, 0.08, -2.65), V(H + 0.85, 0.72, -1.1)), teal);
    for (const x of [H - 2.3, H + 0.7]) for (const z of [-2.55, -1.2]) b.add(boxGeo(V(x - 0.04, 0, z - 0.04), V(x + 0.04, 0.08, z + 0.04)), wood);
    // armchair, side table, floor lamp, sideboard + radio, painting
    b.add(boxGeo(V(H + 1.6, 0.08, -2.6), V(H + 2.5, 0.42, -1.6)), mustard); b.add(boxGeo(V(H + 1.6, 0.42, -2.6), V(H + 2.5, 1.1, -2.35)), mustard);
    b.add(boxGeo(V(H + 1.45, 0.08, -2.6), V(H + 1.65, 0.66, -1.6)), mustard); b.add(boxGeo(V(H + 2.45, 0.08, -2.6), V(H + 2.65, 0.66, -1.6)), mustard);
    b.add(cylY(0.03, 0.03, 0, 1.6, 10).translate(H + 3.0, 0, -2.6), wood); b.add(cylY(0.34, 0.2, 1.5, 1.95, 24).translate(H + 3.0, 0, -2.6), shade);
    b.add(boxGeo(V(H - 4.7, 0, -2.95), V(H - 3.6, 0.8, -2.45)), wood);
    b.add(boxGeo(V(H - 4.5, 0.8, -2.85), V(H - 3.85, 1.25, -2.55)), radio);
    b.add(boxGeo(V(H - 1.4, 1.45, -3.0), V(H - 0.1, 2.35, -2.95)), wood);
    // bed corner
    b.add(boxGeo(V(H + 4.0, 0, -2.9), V(H + 6.0, 0.3, -0.9)), wood);
    b.add(boxGeo(V(H + 4.05, 0.3, -2.85), V(H + 5.95, 0.5, -0.95)), sheet);
    b.add(boxGeo(V(H + 4.0, 0.5, -2.1), V(H + 6.0, 0.56, -0.9)), blanket);
    b.add(boxGeo(V(H + 4.3, 0.5, -2.75), V(H + 5.7, 0.68, -2.3)), sheet);
    b.add(boxGeo(V(H + 3.95, 0, -3.0), V(H + 6.05, 1.15, -2.9)), wood);
    b.add(boxGeo(V(H + 6.2, 0, -2.9), V(H + 6.8, 0.6, -2.3)), wood);
    b.build(G);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.35), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.95, 1.15) }));
    sky.position.set(H - 2.2, 1.68, -2.955); G.add(sky);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.72), lam("hm_picm", () => ({ map: paintingTex() })));
    pic.position.set(H - 0.75, 1.9, -2.94); G.add(pic);
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.1, 0.6) }));
    dial.position.set(H - 4.17, 1.03, -2.54); G.add(dial);
  }

  private buildHosp() {
    const G = this.sets.hosp, b = new Batch(), Q = HOSP[0];
    const tile = lam("hm_tilem", () => ({ map: tileTex() })); tile.map!.wrapS = tile.map!.wrapT = THREE.RepeatWrapping;
    const floor = lam("hm_hfloor", () => ({ color: "#a9b8ae" })), ceil = lam("hm_hceil", () => ({ color: "#e8eee9" }));
    const steel = lam("hm_steel", () => ({ color: "#aeb6bc" })), dark = lam("hm_hdark", () => ({ color: "#4a5258" }));
    const sheet = lam("hm_hsheet", () => ({ color: "#f6f6f2" })), cab = lam("hm_cab", () => ({ color: "#dfe6e0" }));
    b.add(quadUp(Q - 5, Q + 5, -3.5, 6, 0, 1, 1), floor);
    b.add(boxGeo(V(Q - 5, 0, -3.6), V(Q + 5, 3.4, -3.5), 1.6), tile);
    b.add(boxGeo(V(Q - 5.1, 0, -3.6), V(Q - 5.0, 3.4, 6), 1.6), tile); b.add(boxGeo(V(Q + 5.0, 0, -3.6), V(Q + 5.1, 3.4, 6), 1.6), tile);
    b.add(boxGeo(V(Q - 5, 3.4, -3.6), V(Q + 5, 3.5, 6)), ceil);
    // bed (seat 0.6): frame on legs + mattress + pillow
    for (const x of [Q - 1.1, Q + 1.1]) for (const z of [-1.85, -0.8]) b.add(cylY(0.03, 0.03, 0, 0.42, 8).translate(x, 0, z), steel);
    b.add(boxGeo(V(Q - 1.2, 0.42, -1.95), V(Q + 1.2, 0.48, -0.7)), steel);
    b.add(boxGeo(V(Q - 1.15, 0.48, -1.9), V(Q + 1.15, 0.62, -0.75)), sheet);
    b.add(boxGeo(V(Q - 1.1, 0.62, -1.85), V(Q - 0.6, 0.76, -0.8)), sheet);
    // surgical lamp on a ceiling arm
    b.add(cylY(0.04, 0.04, 2.95, 3.4, 10).translate(Q, 0, -1.25), steel);
    b.add(cylY(0.6, 0.42, 2.85, 3.0, 40).translate(Q, 0, -1.25), steel);
    // EEG cart: stand + box; paper strip is a separate plane
    b.add(boxGeo(V(Q - 2.75, 0, -2.85), V(Q - 1.85, 0.9, -2.25)), dark);
    b.add(boxGeo(V(Q - 2.8, 0.9, -2.9), V(Q - 1.8, 1.35, -2.2)), cab);
    // instrument tray + cabinet with jars
    b.add(cylY(0.03, 0.03, 0, 0.95, 8).translate(Q + 1.2, 0, -2.4), steel); b.add(boxGeo(V(Q + 0.8, 0.95, -2.7), V(Q + 1.6, 1.0, -2.1)), steel);
    b.add(boxGeo(V(Q + 2.4, 0, -3.5), V(Q + 3.8, 2.0, -3.0)), cab);
    for (let i = 0; i < 4; i++) b.add(cylY(0.09, 0.09, 1.0, 1.28, 14).translate(Q + 2.6 + i * 0.33, 0, -3.0), lam("hm_jar", () => ({ color: "#9fc8d8" })));
    b.build(G);
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.4, 40), this.lampMat);
    lamp.rotation.x = Math.PI / 2; lamp.position.set(Q, 2.845, -1.25); G.add(lamp);
    this.eegTex = [eegTex(false), eegTex(true)];
    for (const t of this.eegTex) { t.wrapS = THREE.RepeatWrapping; t.repeat.set(0.5, 1); }
    this.eeg = new THREE.MeshBasicMaterial({ map: this.eegTex[0] });
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.38), this.eeg);
    strip.rotation.x = -0.5; strip.position.set(Q - 2.3, 1.42, -2.45); G.add(strip);
  }

  // ---------------- per frame ----------------
  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) { const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1; fx += x / n; fz += z / n; }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(L.az), el = THREE.MathUtils.degToRad(L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], K = LOOK[s.light];
    const L0 = s.set === "brain" ? LIGHTS.room : LIGHTS[s.light];
    // hospital: one-sided key so faces get depth; less fill
    const L: LightPreset = s.set === "hosp" ? { ...L0, az: 72, el: 34, hemiI: L0.hemiI * 0.6, sunI: L0.sunI * 1.3 } : L0;
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.08; cam.far = 9000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    for (const n in this.sets) this.sets[n].visible = n === s.set;
    // ---- light rig ----
    let sunDir = this.shotSun(id, s, L);
    if (id === 4) sunDir = V(BULB[0] - BC[0] + 0.6, BULB[1] - BC[1], BULB[2] - BC[2] - 0.5).normalize(); // the bulb is the key: warm rim from the right
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 4, 6, 40);
    this.sun.position.copy(focus).addScaledVector(sunDir, 60); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 5; sc.far = 140; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    const red = s.red ? 0.65 + 0.35 * Math.sin(t * 14) : 0;
    const warm = id === 4 ? 0.25 + 0.75 * smooth((t - T20W + 2 / FPS) / 0.4) : 0, hk = id === 9 ? 0.85 : 1;
    TONE.uLitCol.value.set(L.lit[0] * (1 + 0.4 * red + 0.35 * warm) * hk, L.lit[1] * (1 - 0.5 * red + 0.08 * warm) * hk, L.lit[2] * (1 - 0.5 * red - 0.3 * warm) * hk);
    TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color);
    this.fog.near = s.set === "brain" ? 8 : 20; this.fog.far = s.set === "brain" ? 30 : 80;
    scene.fog = this.fog; scene.background = null;
    // ---- brain stage ----
    if (s.set === "brain") {
      this.brain.rotation.y = 0.18 * Math.sin(t * 0.5) + (id === 1 ? 0.25 * (1 - t / 2.55) : 0);
      this.brain.position.y = BC[1] + 0.04 * Math.sin(t * 1.6);
      const xr = !!s.xray;
      this.brainParts.forEach((m, i) => { m.material = xr ? this.xray : this.orig[i]; m.layers.set(xr ? NOINK : 0); m.castShadow = false; });
      this.hippo.visible = xr;
      const col = this.hippoMat.color;
      if (id === 8) { const k = t < TCUT ? 0.25 : t < THIPPO - 0.6 ? 0.4 + 0.25 * Math.sin(t * 8) : 1.0 + 0.3 * Math.sin(t * 10); col.setRGB(2.2 * k, 1.5 * k, 0.35 * k); }
      else if (id === 10) { const k = t < TDOOM - 2 / FPS ? 0.3 : 0.7 + 0.5 * Math.sin(t * 16); col.setRGB(1.8 * k, 0.12 * k, 0.12 * k); }
      else if (id === 11) { const k = 0.3 + 0.08 * Math.sin(t * 6); col.setRGB(0.55 * k, 0.5 * k, 0.75 * k); }
      else if (id === 14) { const k = 0.35 + 0.3 * clamp01((t - 35.2) / 1.2) + 0.15 * Math.sin(t * 7); col.setRGB(2.0 * k, 1.4 * k, 0.4 * k); }
      this.xray.uniforms.k.value = id === 10 ? 1.2 : 1.0;
      this.xray.uniforms.c.value.set(id === 10 ? "#ff5a5a" : "#f2a3b3"); this.xray.uniforms.yc.value = this.brain.position.y;
      // battery: one segment of five lights up green on "20%"
      const on = id === 3 ? smooth((t - T20PCT + 2 / FPS) / 0.15) : 1;
      this.segs.forEach((m, i) => (i === 0 ? m.color.setRGB(0.15 + 0.3 * on, 0.2 + 1.5 * on, 0.18 + 0.3 * on) : m.color.set("#252a36")));
      const bk = id === 4 && t > T20W - 2 / FPS ? 1.25 + 0.05 * Math.sin(t * 30) : 0.85;
      this.bulbMat.color.setRGB(1.0 * bk, 0.93 * bk, 0.7 * bk);
      this.dust.rotation.y = t * 0.03; this.bulbG.visible = id === 4;
    }
    if (s.set === "hosp") {
      this.eeg.map = this.eegTex[id === 7 ? 1 : 0];
      this.eeg.map.offset.x = (t * 0.25) % 1;
    }
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0), up = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 1);
    const fwd = V(0, 0, 0); cam.getWorldDirection(fwd);
    const st = stage(id, t, { pos: cam.position, right, up, fwd, fov: c.fov }, sunDir);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0; const used: Actor[] = [];
    for (const p of st.places) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1, p.z), 2.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size;
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true; a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, Math.atan2(cam.position.x - p.x, cam.position.z - p.z), 0);
      a.mesh.scale.set(p.mirror ? -1 : 1, 1, 1);
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0; const fused: [Fx, (typeof st.fx)[number]][] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const ef = this.fx(fi++);
      ef.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      ef.mesh.visible = true; ef.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) ef.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else if (p.yawOnly) ef.mesh.rotation.set(0, Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.rot ?? 0);
      else { ef.mesh.quaternion.copy(cam.quaternion); ef.mesh.rotateZ(p.rot ?? 0); }
      ef.mesh.scale.set(p.w, p.h, 1);
      fused.push([ef, p]);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const [ef, p] of fused) ef.use(p);
    return focus;
  }
}
