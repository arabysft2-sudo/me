// Apollo 12 world: one three.js scene with every set at its own x offset (pad + rocket, capsule interior, mission
// control, moon, sea). update(id, f, camera) poses everything for shot `id` at frame f (a pure function of id + f).
// Sky, fog, two-tone world lighting and the card pool follow the bridge engine (lights.ts / shade.ts / cast.ts).
import * as THREE from "three";
import { Batch, boxGeo, V, lam } from "./build";
import { ctex, cloudHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, capsuleY, ribbon } from "./cast";
import {
  FPS, SHOTS, ShotDef, camAt, rocketY, DECK, CAPS, MCC, MOON, SEA, PANEL_X, SWITCH, ROW_A, ROW_B, RISER, PEOPLE,
  ALARM, FLIP, GREEN_DONE, GARBAGE, CLOUD_DECK, V3, smooth, clamp01,
} from "./story";

export type Kit = Record<string, never>;
export const loadKit = () => Promise.resolve({} as Kit);

const SUN_SHOT: Record<number, { az?: number; el?: number }> = { 16: { az: 40, el: 30 }, 18: { az: 120, el: 40 } };
const cylY = (r0: number, r1: number, y0: number, y1: number, seg = 40, open = false) => {
  const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, seg, 1, open); g.translate(0, (y0 + y1) / 2, 0); return g;
};
const beamBetween = (a: THREE.Vector3, b: THREE.Vector3, th: number) => {
  const g = new THREE.BoxGeometry(th, a.distanceTo(b), th);
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1));
  return g.applyMatrix4(m);
};
const quadUp = (x0: number, x1: number, z0: number, z1: number, y: number, u = 1, v = 1) => {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  return g;
};

// ---------------- painted textures ----------------
const stage1Tex = () => ctex("a12_sic", 1024, 2048, (g) => {
  g.fillStyle = "#f4f2ec"; g.fillRect(0, 0, 1024, 2048);
  g.fillStyle = "#26232b";
  for (let k = 0; k < 4; k++) { // roll pattern: black panels on alternating quarters, top and bottom bands
    g.fillRect(k * 256 + (k % 2 ? 0 : 128), 1560, 128, 488);
    g.fillRect(k * 256 + (k % 2 ? 128 : 0), 0, 128, 300);
  }
  g.fillRect(0, 300, 1024, 26); g.fillRect(0, 1534, 1024, 26);
  g.save(); g.translate(560, 1000); g.rotate(-Math.PI / 2); g.font = '900 150px "Arial Black", "DejaVu Sans", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = "#26232b"; g.fillText("U S A", 0, 0); g.restore();
  g.strokeStyle = "rgba(60,50,60,0.25)"; g.lineWidth = 3; for (let x = 0; x < 1024; x += 64) { g.beginPath(); g.moveTo(x, 330); g.lineTo(x, 1530); g.stroke(); }
});
const stage2Tex = () => ctex("a12_sii", 1024, 1024, (g) => {
  g.fillStyle = "#f4f2ec"; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "#26232b"; g.fillRect(0, 880, 1024, 144);
  g.save(); g.translate(560, 470); g.rotate(-Math.PI / 2); g.font = '900 64px "Arial Black", "DejaVu Sans", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("UNITED STATES", 0, 0); g.restore();
  g.strokeStyle = "rgba(60,50,60,0.22)"; g.lineWidth = 3; for (let x = 0; x < 1024; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 880); g.stroke(); }
});
const stage3Tex = () => ctex("a12_sivb", 512, 1024, (g) => {
  g.fillStyle = "#f4f2ec"; g.fillRect(0, 0, 512, 1024);
  g.fillStyle = "#26232b"; for (let k = 0; k < 4; k++) g.fillRect(k * 128 + (k % 2 ? 0 : 64), 780, 64, 244);
  g.fillRect(0, 0, 512, 40);
});
const padTex = () => ctex("a12_wet", 1024, 1024, (g, r) => {
  g.fillStyle = "#59625c"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? "rgba(70,80,96,0.35)" : "rgba(120,130,140,0.25)"; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 10 + r() * 60, 5 + r() * 20, r() * 3, 0, Math.PI * 2); g.fill(); }
});
const grassTex = () => ctex("a12_marsh", 1024, 1024, (g, r) => {
  g.fillStyle = "#4f6a4c"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? "rgba(70,96,64,0.6)" : "rgba(96,120,80,0.5)"; g.fillRect(r() * 1024, r() * 1024, 6 + r() * 30, 3 + r() * 8); }
  for (let i = 0; i < 60; i++) { g.fillStyle = "rgba(80,100,130,0.45)"; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 20 + r() * 50, 8 + r() * 14, 0, 0, Math.PI * 2); g.fill(); }
});
const quiltTex = () => ctex("a12_quilt", 512, 512, (g) => {
  g.fillStyle = "#a7b2a6"; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = "rgba(70,80,72,0.55)"; g.lineWidth = 5;
  for (let i = 0; i <= 512; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
  g.fillStyle = "rgba(70,80,72,0.6)"; for (let x = 64; x < 512; x += 128) for (let y = 64; y < 512; y += 128) { g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill(); }
});
const panelTex = () => ctex("a12_panel", 1024, 1024, (g, r) => {
  g.fillStyle = "#5f6a70"; g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = "#2c3034"; g.lineWidth = 8; g.strokeRect(10, 10, 1004, 1004);
  for (let i = 0; i < 7; i++) { // round gauges
    const x = 110 + (i % 4) * 260, y = 820 + Math.floor(i / 4) * 0 - (i >= 4 ? 170 : 0);
    g.fillStyle = "#f1eee4"; g.beginPath(); g.arc(x, y, 62, 0, Math.PI * 2); g.fill(); g.lineWidth = 10; g.stroke();
    g.lineWidth = 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 * Math.cos(r() * 6), y + 40 * Math.sin(r() * 6)); g.stroke();
  }
  g.fillStyle = "#2c3034"; for (let i = 0; i < 40; i++) { const x = 60 + r() * 900, y = 60 + r() * 520; g.fillRect(x, y, 10, 26); g.beginPath(); g.arc(x + 5, y, 10, 0, Math.PI * 2); g.fill(); }
});
const moonTex = () => ctex("a12_moon", 1024, 1024, (g, r) => {
  g.fillStyle = "#a3a3a8"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 70; i++) { const x = r() * 1024, y = r() * 1024, R = 10 + r() * 50; g.fillStyle = "rgba(120,120,128,0.6)"; g.beginPath(); g.ellipse(x, y, R, R * 0.7, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = "rgba(200,200,205,0.6)"; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y - 3, R, R * 0.7, 0, Math.PI, Math.PI * 2); g.stroke(); }
  for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? "rgba(90,90,98,0.35)" : "rgba(200,200,206,0.35)"; g.fillRect(r() * 1024, r() * 1024, 3, 3); }
});
const seaTex = () => ctex("a12_sea", 1024, 1024, (g, r) => {
  g.fillStyle = "#2f78b8"; g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = "rgba(190,230,250,0.55)"; g.lineWidth = 6; g.lineCap = "round";
  for (let i = 0; i < 160; i++) { const x = r() * 1024, y = r() * 1024, w = 20 + r() * 50; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 8, x + w, y); g.stroke(); }
});
const flagTex = () => ctex("a12_flag", 512, 320, (g) => {
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f6f2ea" : "#c8323a"; g.fillRect(0, (i * 320) / 13, 512, 320 / 13 + 1); }
  g.fillStyle = "#2a3d7a"; g.fillRect(0, 0, 220, (320 * 7) / 13);
  g.fillStyle = "#f6f2ea"; for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) { g.beginPath(); g.arc(20 + x * 36, 18 + y * 32, 5, 0, Math.PI * 2); g.fill(); }
});
const earthTex = () => ctex("a12_earth", 256, 256, (g) => {
  g.fillStyle = "#3a7bd5"; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#5fae5a"; for (const [x, y, rx, ry] of [[90, 100, 40, 28], [160, 150, 30, 40], [120, 190, 25, 14]]) { g.beginPath(); g.ellipse(x, y, rx, ry, 0.5, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "rgba(255,255,255,0.8)"; for (const [x, y] of [[70, 70], [150, 90], [180, 190], [100, 160]]) { g.beginPath(); g.ellipse(x, y, 30, 9, 0.3, 0, Math.PI * 2); g.fill(); }
  g.globalCompositeOperation = "destination-in"; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill();
});
/** mission control wall screens: plot / telemetry / map; garbage variants after the strike */
const screenTex = (kind: number) => ctex(`a12_scr${kind}`, 1024, 640, (g, r) => {
  g.fillStyle = "#0e2236"; g.fillRect(0, 0, 1024, 640);
  g.strokeStyle = "rgba(90,160,200,0.35)"; g.lineWidth = 2; for (let x = 0; x < 1024; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 640); g.stroke(); } for (let y = 0; y < 640; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  g.font = 'bold 40px "DejaVu Sans Mono", monospace';
  if (kind === 0) { // trajectory plot
    g.strokeStyle = "#ffffff"; g.lineWidth = 8; g.beginPath(); for (let x = 0; x <= 1024; x += 8) { const y = 520 - 420 * Math.sin((x / 1024) * Math.PI * 0.5) ** 1.5; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    g.fillStyle = "#ffd36b"; g.beginPath(); g.arc(380, 520 - 420 * Math.sin((380 / 1024) * Math.PI * 0.5) ** 1.5, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#9fe8b8"; g.fillText("APOLLO 12  LAUNCH", 40, 70);
  } else if (kind === 1) { // telemetry columns
    g.fillStyle = "#9fe8b8"; for (let y = 60; y < 640; y += 52) for (let x = 40; x < 1000; x += 250) g.fillText(`${Math.floor(r() * 900 + 100)}.${Math.floor(r() * 9)}`, x, y);
  } else if (kind === 2) { // world map with the ground track
    g.fillStyle = "#2f6b4a"; for (const [x, y, rx, ry] of [[220, 260, 140, 120], [300, 450, 70, 120], [560, 230, 110, 90], [600, 420, 80, 120], [800, 260, 160, 110], [880, 500, 70, 40]]) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = "#ffffff"; g.lineWidth = 6; g.beginPath(); for (let x = 0; x <= 1024; x += 8) { const y = 320 + 180 * Math.sin((x / 1024) * Math.PI * 2 + 0.6); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  } else { // garbage: static, smeared characters, red/green noise
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? "rgba(255,90,80,0.8)" : "rgba(160,255,190,0.8)"; g.fillRect(r() * 1024, r() * 640, 4 + r() * 30, 2 + r() * 5); }
    g.fillStyle = "#ffffff"; for (let y = 40; y < 640; y += 46) { let s = ""; for (let k = 0; k < 30; k++) s += "#%&@?!0X*"[Math.floor(r() * 9)]; g.fillText(s, (r() - 0.5) * 60, y); }
  }
});
const rearTex = () => ctex("a12_rear", 1024, 256, (g) => {
  g.fillStyle = "#4b5160"; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = "#1a1d24"; g.fillRect(260, 70, 500, 110);
  g.fillStyle = "#ff6a3a"; g.font = 'bold 70px "DejaVu Sans Mono", monospace'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("000:00:36", 510, 128);
});

type Cloud = { m: THREE.Mesh; base: THREE.Vector3; set: "ceil" | "fly" | "charged" | "deck" };

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#5d6788", 60, 700);
  private sunCache = new Map<number, THREE.Vector3>();
  private sets: Record<string, THREE.Group> = {};
  private rocket = new THREE.Group();
  private clouds: Cloud[] = [];
  private lights!: THREE.InstancedMesh; private nLights = 0;
  private lever = new THREE.Group();
  private screens: THREE.Mesh[] = []; private scrMats: THREE.MeshBasicMaterial[] = [];
  private scrTex: THREE.Texture[] = [];
  private cm = new THREE.Group();
  private stars: THREE.Points;
  private earth: THREE.Sprite;
  private frustum = new THREE.Frustum(); private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit) {
    const R = this.root;
    // ---- sky + light ----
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
    for (const n of ["pad", "caps", "mcc", "moon", "sea"]) { this.sets[n] = new THREE.Group(); R.add(this.sets[n]); }
    this.buildPad(); this.buildRocket(); this.buildCapsule(); this.buildMcc(); this.buildMoon(); this.buildSea();
    // stars + earth for the moon (NOINK, unlit)
    const sp: number[] = []; let s = 7;
    const rr = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 900; i++) { const a = rr() * Math.PI * 2, el = 0.05 + rr() * 1.4; sp.push(Math.cos(a) * Math.cos(el) * 3000, Math.sin(el) * 3000, Math.sin(a) * Math.cos(el) * 3000); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: "#ffffff", size: 2.2, sizeAttenuation: false, fog: false }));
    this.stars.layers.set(NOINK); this.stars.frustumCulled = false; R.add(this.stars);
    this.earth = new THREE.Sprite(new THREE.SpriteMaterial({ map: earthTex(), fog: false }));
    this.earth.layers.set(NOINK); R.add(this.earth);
  }

  // ---------------- sets ----------------
  private buildPad() {
    const G = this.sets.pad, b = new Batch();
    const marsh = lam("a12_marsh", () => ({ map: grassTex() })); marsh.map!.repeat.set(60, 60);
    const conc = lam("a12_wet", () => ({ map: padTex() })); conc.map!.repeat.set(8, 8);
    const grey = lam("a12_mlp", () => ({ color: "#8d8f94" }));
    const red = lam("a12_lut", () => ({ color: "#c4472f" }));
    const dark = lam("a12_dark", () => ({ color: "#3a3c44" }));
    b.add(quadUp(-3000, 3000, -3000, 3000, -0.05), marsh);
    const disc = new THREE.CircleGeometry(150, 48); disc.rotateX(-Math.PI / 2); b.add(disc, conc);
    b.add(quadUp(-12, 12, 140, 1500, 0.02, 1, 40), conc); // crawlerway
    // mobile launcher platform (with the exhaust hole) on six pedestals
    b.add(boxGeo(V(-25, 3, -20), V(25, DECK, -7)), grey); b.add(boxGeo(V(-25, 3, 7), V(25, DECK, 20)), grey);
    b.add(boxGeo(V(-25, 3, -7), V(-8, DECK, 7)), grey); b.add(boxGeo(V(8, 3, -7), V(25, DECK, 7)), grey);
    for (const x of [-20, 0, 20]) for (const z of [-15, 15]) b.add(boxGeo(V(x - 2, 0, z - 2), V(x + 2, 3, z + 2)), dark);
    // launch umbilical tower: four red columns, a floor every 6 m, X braces on two faces, swing arms, hammerhead crane
    const X0 = -22, X1 = -10, Z0 = -6, Z1 = 6, TOPY = 130;
    for (const [x, z] of [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1]]) b.add(boxGeo(V(x - 0.5, DECK, z - 0.5), V(x + 0.5, TOPY, z + 0.5)), red);
    for (let y = DECK + 6; y < TOPY; y += 6) {
      b.add(boxGeo(V(X0, y - 0.3, Z0 - 0.3), V(X1, y + 0.3, Z0 + 0.3)), red); b.add(boxGeo(V(X0, y - 0.3, Z1 - 0.3), V(X1, y + 0.3, Z1 + 0.3)), red);
      b.add(boxGeo(V(X0 - 0.3, y - 0.3, Z0), V(X0 + 0.3, y + 0.3, Z1)), red); b.add(boxGeo(V(X1 - 0.3, y - 0.3, Z0), V(X1 + 0.3, y + 0.3, Z1)), red);
      b.add(beamBetween(V(X1, y - 6, Z0), V(X1, y, Z1), 0.35), red); b.add(beamBetween(V(X0, y - 6, Z1), V(X0, y, Z0), 0.35), red);
      b.add(beamBetween(V(X0, y - 6, Z1), V(X1, y, Z1), 0.35), red);
    }
    for (const y of [40, 70, 92, 108]) b.add(boxGeo(V(X1, DECK + y - 0.8, -1.2), V(-5.2, DECK + y + 0.8, 1.2)), red);
    b.add(boxGeo(V(X0 - 2, TOPY, -1), V(X1 + 14, TOPY + 2, 1)), red);
    b.add(boxGeo(V(X0 - 1, TOPY + 2, -1), V(X0 + 3, TOPY + 6, 1)), dark);
    // service structures far away for scale
    for (const [x, z, w, h] of [[-400, -600, 60, 160], [520, -900, 80, 60], [-900, 300, 120, 40]]) b.add(boxGeo(V(x, 0, z), V(x + w, h, z + w * 0.6)), lam("a12_vab", () => ({ color: "#b7b7b0" })));
    b.build(G);
    // storm clouds: a low dark ceiling over the pad, a band that streams past the climbing rocket, the charged cloud,
    // and the sunlit deck for the break-out (camera-facing sprites, NOINK)
    const dark0 = [0, 1, 2, 3].map((k) => cloudHD(k + 10, LOOK.storm.cloud));
    const charged = [0, 1, 2, 3].map((k) => cloudHD(k + 20, { lit: "#b9a6f0", mid: "#7c6cc4", shade: "#4a4488" }));
    const white = [0, 1, 2, 3].map((k) => cloudHD(k + 30, LOOK.day.cloud));
    const add = (set: Cloud["set"], tex: THREE.Texture, x: number, y: number, z: number, w: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: set !== "deck" }));
      m.scale.set(w, w / 2, 1); m.layers.set(NOINK); m.renderOrder = 0.2;
      this.clouds.push({ m, base: V(x, y, z), set }); G.add(m);
    };
    let s = 11; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 46; i++) { const a = r() * Math.PI * 2, d = 40 + r() * 420; add("ceil", dark0[i % 4], Math.cos(a) * d, 150 + r() * 110, Math.sin(a) * d - 60, 220 + r() * 220); }
    for (let i = 0; i < 30; i++) { const a = r() * Math.PI * 2, d = 30 + r() * 150; add("fly", dark0[i % 4], Math.cos(a) * d, r() * 260, Math.sin(a) * d - 30, 90 + r() * 110); }
    for (let i = 0; i < 26; i++) { const a = -Math.PI * 0.1 + r() * Math.PI * 1.2, d = 60 + r() * 200; add("charged", charged[i % 4], Math.cos(a) * d * 1.2, 280 + r() * 200, -Math.sin(a) * d - 40, 160 + r() * 160); }
    for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, d = 20 + r() * 500; add("deck", white[i % 4], Math.cos(a) * d, CLOUD_DECK - 10 + r() * 14, Math.sin(a) * d, 120 + r() * 160); }
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshBasicMaterial({ color: untone("#e9edf5"), fog: true }));
    deck.rotateX(-Math.PI / 2); deck.position.y = CLOUD_DECK - 12; deck.layers.set(NOINK); deck.name = "deck"; G.add(deck);
  }

  private buildRocket() {
    const b = new Batch(), G = this.rocket;
    const white = lam("a12_white", () => ({ color: "#f1f0ea" }));
    const sic = lam("a12_sicm", () => ({ map: stage1Tex() })), sii = lam("a12_siim", () => ({ map: stage2Tex() })), sivb = lam("a12_sivbm", () => ({ map: stage3Tex() }));
    const black = lam("a12_blk", () => ({ color: "#2e2b33" }));
    const metal = lam("a12_bell", () => ({ color: "#55555e" }));
    const red = lam("a12_les", () => ({ color: "#c4472f" }));
    const silver = lam("a12_silver", () => ({ color: "#c9ccd2" }));
    const E = 6; // engine bells below the first stage
    for (const [x, z] of [[0, 0], [2.6, 2.6], [-2.6, 2.6], [2.6, -2.6], [-2.6, -2.6]]) { const g = cylY(1.9, 0.9, 0, E, 20, true); g.translate(x, 0, z); b.add(g, metal); }
    b.add(cylY(5, 5, E, E + 42), sic);
    for (let k = 0; k < 4; k++) { // fins + engine fairings
      const a = Math.PI / 4 + (k * Math.PI) / 2, fin = new THREE.BoxGeometry(0.5, 8, 4.5); fin.translate(0, 0, 0); 
      const m = new THREE.Matrix4().makeRotationY(-a).premultiply(new THREE.Matrix4().makeTranslation(Math.cos(a) * 6.6, E + 4, Math.sin(a) * 6.6));
      const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(4.2, 0); shape.lineTo(1.6, 8.5); shape.lineTo(0, 8.5); shape.closePath();
      const fg = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false }); fg.translate(4.6, E - 1, -0.25);
      b.add(fg, black, new THREE.Matrix4().makeRotationY(-a)); void fin; void m;
      const fair = cylY(1.4, 1.0, E - 1, E + 7, 16); fair.translate(Math.cos(a) * 4.9, 0, Math.sin(a) * 4.9); b.add(fair, white);
    }
    b.add(cylY(5, 5, E + 42, E + 66.5), sii);
    b.add(cylY(5, 3.3, E + 66.5, E + 71), white);
    b.add(cylY(3.3, 3.3, E + 71, E + 89), sivb);
    b.add(cylY(3.32, 3.32, E + 89, E + 90), black);
    b.add(cylY(3.3, 2.0, E + 90, E + 99), silver);
    b.add(cylY(2.0, 0.35, E + 99, E + 103.5), white);
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; b.add(beamBetween(V(Math.cos(a) * 0.9, E + 103, Math.sin(a) * 0.9), V(Math.cos(a) * 0.3, E + 108, Math.sin(a) * 0.3), 0.18), red); }
    b.add(cylY(0.42, 0.42, E + 108, E + 113, 12), red);
    b.add(cylY(0.42, 0.05, E + 113, E + 114.5, 12), black);
    b.build(G);
    this.sets.pad.add(G);
  }

  private buildCapsule() {
    const G = this.sets.caps, b = new Batch(), [cx] = CAPS;
    const quilt = lam("a12_quiltm", () => ({ map: quiltTex() }));
    const floor = lam("a12_cfloor", () => ({ color: "#7d8578" }));
    const seat = lam("a12_seat", () => ({ color: "#8c97a6" }));
    const panel = lam("a12_panelm", () => ({ map: panelTex() }));
    const frame = lam("a12_pframe", () => ({ color: "#3c4247" }));
    b.add(quadUp(cx - 3, cx + 3, -1.4, 4, 0, 3, 3), floor);
    b.add(boxGeo(V(cx - 2.9, 0, -1.6), V(cx + 2.9, 3.0, -1.2), 1.2), quilt); // back wall
    b.add(boxGeo(V(cx - 3.2, 0, -1.6), V(cx - 2.8, 3.0, 4), 1.2), quilt); // left wall
    b.add(boxGeo(V(cx - 3.2, 2.9, -1.6), V(cx + 3.0, 3.2, 4), 1.2), quilt); // ceiling
    for (const s of [-0.85, 0, 0.85]) { // couches: seat pan + back
      b.add(boxGeo(V(cx + s - 0.4, 0, -0.55), V(cx + s + 0.4, 0.42, 0.35)), seat);
      b.add(boxGeo(V(cx + s - 0.4, 0.42, -0.85), V(cx + s + 0.4, 1.55, -0.55)), seat);
    }
    // the main display console on the right wall, facing -x, slightly tilted
    b.add(boxGeo(V(PANEL_X, 0.3, -1.2), V(PANEL_X + 0.5, 2.7, 2.6)), panel);
    b.add(boxGeo(V(PANEL_X - 0.08, 0.3, -1.25), V(PANEL_X + 0.02, 0.42, 2.65)), frame);
    b.add(boxGeo(V(PANEL_X - 0.08, 2.6, -1.25), V(PANEL_X + 0.02, 2.72, 2.65)), frame);
    // window in the back wall (rain + storm outside)
    b.add(boxGeo(V(cx - 0.4, 1.9, -1.22), V(cx + 0.4, 2.5, -1.18)), lam("a12_win", () => ({ color: "#3a4466" })));
    b.build(G);
    // caution & warning lights: an instanced grid on the panel face
    const cols = 12, rows = 7;
    this.nLights = cols * rows;
    const lg = new THREE.BoxGeometry(0.03, 0.11, 0.17);
    this.lights = new THREE.InstancedMesh(lg, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true }), this.nLights);
    const m = new THREE.Matrix4();
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) this.lights.setMatrixAt(r * cols + c, m.makeTranslation(PANEL_X - 0.01, 1.62 + r * 0.14, -0.95 + c * 0.24));
    this.lights.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < this.nLights; i++) this.lights.setColorAt(i, new THREE.Color(0.3, 1.2, 0.5));
    G.add(this.lights);
    // the SCE switch: a chrome bat-handle toggle on a black plate
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.16), lam("a12_plate", () => ({ color: "#26262c" })));
    plate.position.set(SWITCH[0] + 0.08, SWITCH[1], SWITCH[2]); G.add(plate);
    const bat = new THREE.Mesh(cylY(0.018, 0.012, 0, 0.12, 10), lam("a12_chrome", () => ({ color: "#e4e6ea" })));
    this.lever.add(bat); this.lever.position.set(SWITCH[0] + 0.06, SWITCH[1], SWITCH[2]); G.add(this.lever);
  }

  private buildMcc() {
    const G = this.sets.mcc, b = new Batch(), [mx] = MCC;
    const carpet = lam("a12_carpet", () => ({ color: "#5e6a7a" }));
    const wall = lam("a12_mwall", () => ({ color: "#4b5160" }));
    const cons = lam("a12_cons", () => ({ color: "#aab3ae" }));
    const top = lam("a12_ctop", () => ({ color: "#3e4448" }));
    const rear = lam("a12_rearm", () => ({ map: rearTex() }));
    b.add(quadUp(mx - 16, mx + 16, -6, 10, 0, 1, 1), carpet);
    b.add(boxGeo(V(mx - 16, 0, -6.4), V(mx + 16, 9, -6)), wall);
    b.add(boxGeo(V(mx - 16.4, 0, -6.4), V(mx - 16, 9, 10)), wall); b.add(boxGeo(V(mx + 16, 0, -6.4), V(mx + 16.4, 9, 10)), wall);
    b.add(boxGeo(V(mx - 16, 0, 9.6), V(mx + 16, 9, 10)), wall);
    b.add(boxGeo(V(mx - 6, 3.2, 9.5), V(mx + 6, 6.2, 9.6)), rear);
    b.add(boxGeo(V(mx - 16, 0, 3.4), V(mx + 16, RISER, 9.6)), carpet); // back-row riser
    // console rows (low, so no hutch ever covers a face): body + dark sloped top strip
    for (const [z, y] of [[ROW_A - 0.85, 0], [ROW_B - 0.85, RISER]] as const) {
      b.add(boxGeo(V(mx - 6, y, z - 0.35), V(mx + 6, y + 0.9, z + 0.35)), cons);
      b.add(boxGeo(V(mx - 6.02, y + 0.9, z - 0.36), V(mx + 6.02, y + 0.98, z + 0.36)), top);
    }
    // abort handle on the flight director's console
    b.add(boxGeo(V(PEOPLE.griffin[0] + 0.35, RISER + 0.98, ROW_B - 0.95), V(PEOPLE.griffin[0] + 0.6, RISER + 1.08, ROW_B - 0.75)), lam("a12_abort", () => ({ color: "#d42f2f" })));
    b.build(G);
    // three big wall screens (unlit, swapped to garbage after the strike)
    [0, 1, 2].forEach((k) => this.scrTex.push(screenTex(k)));
    this.scrTex.push(screenTex(3), screenTex(4), screenTex(5));
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: this.scrTex[i] }); mat.color.setScalar(1.05);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4.0), mat);
      s.position.set(mx - 7.4 + i * 7.4, 4.6, -5.95); G.add(s); this.screens.push(s); this.scrMats.push(mat);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.4, 0.1), lam("a12_sframe", () => ({ color: "#2a2e36" })));
      fr.position.set(mx - 7.4 + i * 7.4, 4.6, -6.02); G.add(fr);
    }
  }

  private buildMoon() {
    const G = this.sets.moon, b = new Batch(), [mx] = MOON;
    const reg = lam("a12_regolith", () => ({ map: moonTex() })); reg.map!.repeat.set(40, 40);
    b.add(quadUp(mx - 400, mx + 400, -400, 400, 0, 40, 40), reg);
    const rim = lam("a12_rim", () => ({ color: "#9c9ca2" }));
    for (const [x, z, r] of [[mx + 6, -8, 4], [mx - 9, -14, 6], [mx + 14, -30, 9], [mx - 4, 8.5, 1.6]]) { const t = new THREE.TorusGeometry(r, r * 0.12, 6, 32); t.rotateX(Math.PI / 2); t.scale(1, 0.35, 1); t.translate(x, 0, z); b.add(t, rim); }
    // lunar module, simplified: gold descent stage on four legs, grey ascent stage
    const gold = lam("a12_gold", () => ({ color: "#d8a93a" })), lmg = lam("a12_lm", () => ({ color: "#b9b9bf" }));
    b.add(boxGeo(V(mx + 3, 1.4, -7), V(mx + 7, 3.2, -3)), gold); b.add(boxGeo(V(mx + 3.5, 3.2, -6.5), V(mx + 6.5, 5.4, -3.5)), lmg);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add(beamBetween(V(mx + 5 + dx * 2, 2.2, -5 + dz * 2), V(mx + 5 + dx * 3.6, 0, -5 + dz * 3.6), 0.15), gold);
    // flag pole
    b.add(boxGeo(V(mx + 0.55, 0, -0.03), V(mx + 0.61, 2.5, 0.03)), lam("a12_pole", () => ({ color: "#d9d9de" })));
    b.build(G);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75), new THREE.MeshBasicMaterial({ map: flagTex(), side: THREE.DoubleSide }));
    flag.position.set(mx + 0.58 + 0.6, 2.1, 0); G.add(flag);
  }

  private buildSea() {
    const G = this.sets.sea, b = new Batch(), [sx] = SEA;
    const sea = lam("a12_seam", () => ({ map: seaTex() })); sea.map!.repeat.set(30, 30);
    b.add(quadUp(sx - 1500, sx + 1500, -1500, 1500, 0, 1, 1), sea);
    b.build(G);
    const cmb = new Batch();
    cmb.add(cylY(1.95, 0.4, 0, 3.2, 32), lam("a12_cm", () => ({ color: "#b8bcc4" })));
    cmb.add(cylY(1.97, 1.97, -0.3, 0.05, 32), lam("a12_heat", () => ({ color: "#6b4a34" })));
    cmb.build(this.cm);
    G.add(this.cm);
    // an aircraft carrier on the horizon
    const ship = new Batch();
    ship.add(boxGeo(V(sx - 260, 0, -520), V(sx - 60, 14, -480)), lam("a12_ship", () => ({ color: "#7b8089" })));
    ship.add(boxGeo(V(sx - 120, 14, -505), V(sx - 100, 34, -495)), lam("a12_ship", () => ({ color: "#7b8089" })));
    ship.build(G);
  }

  // ---------------- per frame ----------------
  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) { const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1; fx += x / n; fz += z / n; }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = s.set === "pad" || s.set === "sea" ? 1.0 : 0.08; cam.far = 9000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cam.layers.enable(NOINK);
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    for (const n in this.sets) this.sets[n].visible = n === s.set;
    // ---- light rig ----
    const sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 8, 140);
    this.sun.position.copy(focus).addScaledVector(sunDir, 400); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 900; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // the red alarm washes the capsule; the lightning lifts the storm
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color);
    const [fn, ff] = s.fog ?? [L.fogNear, L.fogFar];
    this.fog.near = fn; this.fog.far = ff;
    scene.fog = this.fog; scene.background = null;
    this.stars.visible = s.set === "moon"; this.earth.visible = s.set === "moon";
    if (s.set === "moon") { this.stars.position.copy(cam.position); this.earth.position.set(MOON[0] - 60, 70, -260); this.earth.scale.setScalar(26); }
    // ---- rocket + clouds ----
    if (s.set === "pad") {
      const ry = rocketY(id, t);
      this.rocket.position.set(0, DECK - 6 + 6 + ry, 0);
      this.rocket.position.y = DECK + ry - 6 + 6;
      // shake on the pad and in flight
      const sh = id >= 2 ? 0.08 * Math.sin(t * 53) : 0; this.rocket.position.x = sh;
      const deck = this.sets.pad.getObjectByName("deck")!; deck.visible = id === 16;
      for (const cl of this.clouds) {
        let vis = false; const p = cl.base.clone();
        if (cl.set === "ceil") vis = id <= 2;
        else if (cl.set === "fly") { vis = id === 3 || id === 4; p.y = ry - 140 + ((cl.base.y - 70 * t) % 260 + 260) % 260 * 1.2; }
        else if (cl.set === "charged") vis = id === 5;
        else if (cl.set === "deck") vis = id === 16;
        cl.m.visible = vis;
        if (vis) { cl.m.position.copy(p); cl.m.quaternion.copy(cam.quaternion); }
      }
    }
    // ---- capsule panel ----
    if (s.set === "caps") {
      const col = new THREE.Color();
      for (let i = 0; i < this.nLights; i++) {
        const h = Math.sin(i * 91.7) * 43758.5; const r = h - Math.floor(h);
        let state: "off" | "green" | "red" | "amber" = r < 0.35 ? "off" : "green";
        const alarmOn = t >= ALARM - 2 / FPS && !(id === 15 && t >= FLIP + 0.15 + (r * 0.8 + 0.2) * (GREEN_DONE - FLIP - 0.3));
        if (alarmOn) state = r < 0.5 ? "red" : "amber";
        const blink = alarmOn && Math.floor(t * 6 + r * 4) % 2 === 0 ? 0.55 : 1;
        if (state === "off") col.setRGB(0.12, 0.13, 0.14);
        else if (state === "green") col.setRGB(0.35, 1.35, 0.55);
        else if (state === "red") col.setRGB(2.6 * blink, 0.25 * blink, 0.18 * blink);
        else col.setRGB(2.4 * blink, 1.1 * blink, 0.15 * blink);
        this.lights.setColorAt(i, col);
      }
      this.lights.instanceColor!.needsUpdate = true;
      const flip = id === 15 ? smooth((t - FLIP + 2 / FPS) / 0.12) : 0;
      this.lever.rotation.set(0, 0, 0.6 - 1.2 * flip);
      // red wash in the cabin while the alarm is on
      const red = t >= ALARM - 2 / FPS && !(id === 15 && t >= GREEN_DONE) ? 0.5 + 0.5 * (Math.floor(t * 6) % 2) : 0;
      this.hemi.color.set(red ? "#ff6a5a" : L.sky); this.hemi.intensity = L.hemiI + red * 0.6;
      CHAR.uCharTint.value.set(L.charTint[0], L.charTint[1] * (1 - 0.12 * red), L.charTint[2] * (1 - 0.15 * red));
      TONE.uLitCol.value.set(L.lit[0], L.lit[1] * (1 - 0.2 * red), L.lit[2] * (1 - 0.25 * red));
    }
    // ---- mission control screens ----
    if (s.set === "mcc") {
      const bad = t >= GARBAGE - 2 / FPS && t < 42.54;
      for (let i = 0; i < 3; i++) this.scrMats[i].map = bad ? this.scrTex[3 + ((Math.floor(t * FPS / 2) + i) % 3)] : this.scrTex[i];
    }
    if (s.set === "sea") { this.cm.position.set(SEA[0], capsuleY(t) + (capsuleY(t) < 0.7 ? 0.15 * Math.sin(t * 3) : 0), 0); this.cm.rotation.z = 0.08 * Math.sin(t * 2); }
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
      const e = this.fx(fi++);
      e.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e.mesh.visible = true; e.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else if (p.yawOnly) e.mesh.rotation.set(0, Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.rot ?? 0);
      else { e.mesh.quaternion.copy(cam.quaternion); e.mesh.rotateZ(p.rot ?? 0); }
      e.mesh.scale.set(p.w, p.h, 1);
      fused.push([e, p]);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const [e, p] of fused) e.use(p);
    void ribbon; void clamp01; void ROW_A;
    return focus;
  }
}
export type { V3 };
