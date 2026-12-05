// Wing v2 ("the round crack-stop hole"): our own sets, built for this film. One scene, places far apart:
//   the apron at the origin: the SKYLINE plane (nose +x), its near (left) wing W1 with the crack, the hangar behind,
//     the 40,000 LB gauge, the licence easel, the TAKEOFF sign and runway, the welded wing W2 on trestles,
//     the whiteboard, the chip bag;
//   the wind tunnel at x = +500: the big fan, the speed screen, the test rig with the drilled wing (to -x) and the
//     welded wing (to +x, snaps in half).
// Units are metres, y up.
import * as THREE from 'three';
import { canvasTexture, paint, planeUVs } from '../../engine/paint';
import { rng } from '../../engine/util';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

const R = rng(4000);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const SUN_DIR = V(0.45, 0.78, 0.5).normalize();
export const MOON_DIR = V(0.35, 0.55, -0.76).normalize();

// ---------------------------------------------------------------- spots
export const PLANE_C = V(0, 2.0, -6); // fuselage axis centre (axis along x), radius 1.2
export const NOSE_TIP = V(9.0, 2.0, -6);
/** W1: the plane's near wing: root at (1.0, 0.95, -5.2), span along +z 7.5 m */
export const W1_ROOT = V(1.0, 0.95, -5.2);
export const W1_SPAN = 7.5;
/** the crack decal on W1 (world): centre, chord-wise size (x) and span-wise size (z) */
export const CRACK_U = 0.72;
export const CRACK_C = V(1.0 - CRACK_U * 0.9, 0.95 + 0.15 * (1 - 0.5 * CRACK_U) + 0.006, -5.2 + CRACK_U * W1_SPAN);
export const CRACK_W = 1.9;
export const CRACK_D = 1.5;
/** crack tips in canvas fractions (x along +x, y down the canvas = along +z): A the main tip (first hole), B and C the branch tips */
export const TIPS: [number, number][] = [
  [0.66, 0.5],
  [0.5, 0.2],
  [0.53, 0.8],
];
export const tipWorld = (i: number) => V(CRACK_C.x + (TIPS[i][0] - 0.5) * CRACK_W, CRACK_C.y, CRACK_C.z + (TIPS[i][1] - 0.5) * CRACK_D);
export const MECH_SPOT = V(1.7, 0, 0.95); // where the mechanic stands at W1
export const GAUGE = V(-2.2, 0, 2.2); // the gauge stand's foot; face centre 1.75 up, facing +z
export const GAUGE_FACE = V(-2.2, 1.75, 2.26);
export const EASEL = V(-7.5, 0, 1.0);
export const CERT = V(-7.5, 1.55, 1.08); // licence face centre
export const HANGAR_SIGN = V(0, 13.2, -21.6);
export const TAKEOFF_SIGN = V(11.5, 0, -1.0);
export const TAG = V(8.55, 1.05, -4.75); // price tag centre
export const W2_ROOT = V(-13.5, 1.05, 4.5); // welded wing on trestles, span along +x
export const W2_SPAN = 6;
export const BOARD = V(6.5, 0, 7.5); // whiteboard foot centre
export const BOARD_FACE = V(6.5, 1.65, 7.56);
export const BAG = V(-4.0, 0.85, 6.8); // the chip bag (body centre), held by a worker at (-4, 0, 6.45)
/** the wind tunnel */
export const TUN = V(500, 0, 0);
export const RIG_Y = 1.75; // wing roots' height
export const T_SPAN = 5.2;
export const SCREEN = V(504.6, 1.9, 2.6); // the speed screen face (turned a little to -x)

// ---------------------------------------------------------------- helpers
function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
function box(w: number, h: number, d: number, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x: number, y: number, z: number, shadow = true) {
  return mesh(new THREE.BoxGeometry(w, h, d), m, parent, x, y, z, shadow);
}
const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function flat(color: string, rough = 0.7, metal = 0, emissive?: string, ei = 1) {
  const k = `${color}|${rough}|${metal}|${emissive}|${ei}`;
  let m = matCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    if (emissive) {
      m.emissive.set(emissive);
      m.emissiveIntensity = ei;
    }
    matCache.set(k, m);
  }
  return m;
}
function texMat(tex: THREE.Texture, rough = 0.6, emissive = 0, transparent = false) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: rough, transparent, alphaTest: transparent ? 0.3 : 0 });
  if (emissive > 0) {
    m.emissiveMap = tex;
    m.emissive.set('#ffffff');
    m.emissiveIntensity = emissive;
  }
  return m;
}
function panel(w: number, h: number, m: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number, ry = 0) {
  const o = mesh(new THREE.PlaneGeometry(w, h), m, parent, x, y, z, false);
  o.rotation.y = ry;
  return o;
}
function ground(w: number, d: number, m: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number) {
  const g = new THREE.PlaneGeometry(w, d);
  planeUVs(g, w, d);
  g.rotateX(-Math.PI / 2);
  return mesh(g, m, parent, x, y, z, false);
}

/** a sign: lines of [text, size px, colour?], centred */
function signTex(lines: [string, number, string?][], bg: string, fg: string, w = 1024, h = 512, border = true) {
  return canvasTexture(w, h, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    if (border) {
      c.strokeStyle = fg;
      c.lineWidth = Math.round(h * 0.035);
      const m = h * 0.06;
      c.beginPath();
      c.roundRect(m, m, w - 2 * m, h - 2 * m, h * 0.05);
      c.stroke();
    }
    const total = lines.reduce((s, l) => s + l[1] * 1.15, 0);
    let y = h / 2 - total / 2;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const [t, size, col] of lines) {
      c.font = `900 ${size}px Inter`;
      c.fillStyle = col ?? fg;
      c.fillText(t, w / 2, y + size * 0.575);
      y += size * 1.15;
    }
  });
}

// ---------------------------------------------------------------- the wing
/** A tapered, swept wing: span along local +z (0..span), chord along x (leading edge +x), top at +y. The geometry keeps
 *  its rest positions, so a film can bend it (bend()) each frame. parts: span ranges built as separate meshes. */
export class Wing {
  readonly group = new THREE.Group();
  readonly meshes: THREE.Mesh[] = [];
  private rest: Float32Array[] = [];
  constructor(
    readonly span: number,
    readonly root: number,
    readonly tip: number,
    readonly thick: number,
    mat: THREE.Material,
    parts: [number, number][] = [[0, 1]],
  ) {
    for (const [u0, u1] of parts) {
      const g = new THREE.BoxGeometry(1, 1, 1, 6, 1, 18);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const u = lerpN(u0, u1, p.getZ(i) + 0.5);
        const ch = lerpN(root, tip, u);
        const x = p.getX(i) * ch - u * 0.9; // sweep
        const xc = p.getX(i) + 0.5; // 0 trailing .. 1 leading
        const prof = Math.sin(Math.PI * Math.pow(Math.min(1, xc * 0.85 + 0.12), 0.8)) * 0.9 + 0.1;
        const yTop = p.getY(i) > 0;
        const y = (yTop ? 0.5 : -0.25) * thick * lerpN(1, 0.5, u) * prof;
        p.setXYZ(i, x, y, u * span - u0 * span);
      }
      g.computeVertexNormals();
      // each part's origin sits at its root edge (u0), so a part can hinge or fly off from there
      const m = mesh(g, mat, this.group, 0, 0, u0 * span, true);
      m.userData.z0 = u0 * span;
      this.meshes.push(m);
      this.rest.push(Float32Array.from(p.array as Float32Array));
    }
  }
  /** top surface height (local) at a local (x, z) */
  topY(xl: number, zl: number) {
    const u = Math.max(0, Math.min(1, zl / this.span));
    const ch = lerpN(this.root, this.tip, u);
    const xc = Math.max(0, Math.min(1, (xl + u * 0.9) / ch + 0.5));
    const prof = Math.sin(Math.PI * Math.pow(Math.min(1, xc * 0.85 + 0.12), 0.8)) * 0.9 + 0.1;
    return 0.5 * this.thick * lerpN(1, 0.5, u) * prof;
  }
  /** top surface height (local, mid-chord) at span fraction u */
  topAt(u: number) {
    return 0.5 * this.thick * lerpN(1, 0.5, u);
  }
  /** the extra height of the bend at span fraction u for a tip lift */
  static lift(u: number, lift: number) {
    return lift * u * u;
  }
  /** bend the tips up: lift = metres at the tip */
  bend(lift: number) {
    this.meshes.forEach((m, k) => {
      const p = m.geometry.attributes.position as THREE.BufferAttribute;
      const r = this.rest[k];
      for (let i = 0; i < p.count; i++) {
        const u = (r[i * 3 + 2] + (m.userData.z0 as number)) / this.span;
        p.setY(i, r[i * 3 + 1] + Wing.lift(u, lift));
      }
      p.needsUpdate = true;
      m.geometry.computeVertexNormals();
    });
  }
}
function lerpN(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** the wing's skin: pale metal with panel lines and rivets; or a mirror polish */
function wingTex(shiny = false) {
  return canvasTexture(1024, 1024, (c) => {
    c.fillStyle = shiny ? '#eef4fa' : '#bccde2';
    c.fillRect(0, 0, 1024, 1024);
    if (!shiny) {
      c.strokeStyle = 'rgba(40,60,95,0.75)';
      c.lineWidth = 4;
      for (let y = 0; y <= 1024; y += 170) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(1024, y);
        c.stroke();
      }
      for (let x = 0; x <= 1024; x += 256) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x, 1024);
        c.stroke();
      }
      c.fillStyle = 'rgba(60,70,90,0.5)';
      for (let y = 12; y < 1024; y += 170) for (let x = 8; x < 1024; x += 22) c.fillRect(x, y, 5, 5);
    } else {
      for (let i = 0; i < 9; i++) {
        const g = c.createLinearGradient(0, 0, 1024, 1024);
        const o = i / 9;
        g.addColorStop(Math.max(0, o - 0.05), 'rgba(255,255,255,0)');
        g.addColorStop(o, 'rgba(255,255,255,0.7)');
        g.addColorStop(Math.min(1, o + 0.05), 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, 1024, 1024);
      }
    }
  });
}

/** the crack: jagged black lines from the trailing edge, three sharp tips (TIPS) */
function crackTex(fresh = 1) {
  const S = 1024;
  return canvasTexture(S, S, (c) => {
    c.clearRect(0, 0, S, S);
    const r = rng(77);
    const jag = (pts: [number, number][], w0: number) => {
      const all: [number, number][] = [];
      for (let k = 0; k < pts.length - 1; k++) {
        const [x0, y0] = pts[k];
        const [x1, y1] = pts[k + 1];
        const n = 7;
        for (let i = 0; i < n; i++) {
          const f = i / n;
          const j = i === 0 ? 0 : (r() - 0.5) * 0.035;
          all.push([x0 + (x1 - x0) * f + j * 0.4, y0 + (y1 - y0) * f + j]);
        }
      }
      all.push(pts[pts.length - 1]);
      for (const [col, extra] of [
        ['rgba(255,255,255,0.85)', 10],
        ['#120c16', 0],
      ] as [string, number][]) {
        for (let i = 0; i < all.length - 1; i++) {
          const k = i / (all.length - 1);
          c.strokeStyle = col;
          c.lineCap = 'round';
          c.lineWidth = (w0 * (1 - k) + 2) * fresh + extra;
          c.beginPath();
          c.moveTo(all[i][0] * S, all[i][1] * S);
          c.lineTo(all[i + 1][0] * S, all[i + 1][1] * S);
          c.stroke();
        }
      }
    };
    jag([[0.0, 0.52], [0.22, 0.47], [0.42, 0.53], TIPS[0]], 26);
    jag([[0.3, 0.49], [0.38, 0.33], TIPS[1]], 14);
    jag([[0.36, 0.52], [0.45, 0.68], TIPS[2]], 14);
  });
}

/** a decal plane (w along x, d along z, uv like a flat plane seen from above) laid on a wing's top surface.
 *  origin: the wing group's world position (no rotation); c: the decal centre in the same frame as origin. */
function conform(wing: Wing, origin: THREE.Vector3, c: THREE.Vector3, w: number, d: number, lift: number) {
  const g = new THREE.PlaneGeometry(w, d, 24, 24);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = c.x + p.getX(i);
    const z = c.z + p.getZ(i);
    p.setXYZ(i, x, origin.y + wing.topY(x - origin.x, z - origin.z) + lift, z);
  }
  g.computeVertexNormals();
  return g;
}

/** a drilled hole: a dark disc with a bright bored rim (lying flat, face up) */
function hole(parent: THREE.Object3D, r = 0.055) {
  const g = new THREE.Group();
  const d = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshStandardMaterial({ color: '#06060c', roughness: 1, side: THREE.DoubleSide }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(r, r * 1.35, 32), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, metalness: 0.6, side: THREE.DoubleSide }));
  for (const m of [d, ring]) {
    m.rotation.x = -Math.PI / 2;
    g.add(m);
  }
  ring.position.y = 0.0005;
  d.position.y = 0.001;
  parent.add(g);
  return g;
}

// ---------------------------------------------------------------- the world
export interface World {
  w1: Wing;
  crack: THREE.Mesh;
  holes: THREE.Group[];
  tipGlow: THREE.Mesh;
  w2: Wing;
  w2Glint: THREE.Mesh[];
  needle: THREE.Object3D;
  tagL: THREE.Object3D;
  tagR: THREE.Object3D;
  stamp: THREE.Mesh;
  drill: THREE.Group;
  torch: THREE.Group;
  sparks: THREE.InstancedMesh;
  steam: THREE.Mesh[];
  board: { mesh: THREE.Mesh; set: (phase: number) => void };
  bag: { group: THREE.Group; top: THREE.Group; tear: THREE.Mesh; chips: THREE.InstancedMesh };
  t1: Wing;
  t2: Wing;
  t1Group: THREE.Group;
  t2Group: THREE.Group;
  t2Crack: THREE.Mesh;
  fan: THREE.Group;
  streaks: THREE.InstancedMesh;
  screen: { set: (pct: number) => void };
  debris: THREE.InstancedMesh;
  flash: THREE.Mesh;
}

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);

  // ------------------------------------------------ the apron
  ground(220, 220, paint('slabs', { base: '#c2b49a', grime: 0 }), root, 0, 0, 0);
  ground(400, 160, paint('grass', { base: '#7cc04a', grime: 0 }), root, 0, 0.004, 190);
  const yl = flat('#ffd21f', 0.6);
  box(30, 0.012, 0.22, yl, root, 0, 0.007, 10.5, false);
  for (let i = 0; i < 6; i++) box(0.22, 0.012, 1.4, yl, root, -3, 0.007, 12 + i * 2.4, false);
  // the runway: dark asphalt with white dashes, beyond the TAKEOFF sign
  box(18, 0.02, 220, flat('#4a4d58', 0.9), root, 26, 0.01, 0, false);
  for (let z = -100; z < 100; z += 8) box(0.5, 0.025, 4, flat('#ffffff', 0.6), root, 26, 0.012, z, false);

  // ------------------------------------------------ the hangar
  const hz = -22;
  const wallM = flat('#e5553a', 0.75);
  box(40, 12, 1, wallM, root, 0, 6, hz - 8, false);
  box(1, 12, 16, wallM, root, -19.5, 6, hz, false);
  box(1, 12, 16, wallM, root, 19.5, 6, hz, false);
  box(9, 12, 1, wallM, root, -15.5, 6, hz + 7.5, false);
  box(9, 12, 1, wallM, root, 15.5, 6, hz + 7.5, false);
  box(22, 3, 1, wallM, root, 0, 10.5, hz + 7.5, false);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(20.5, 20.5, 17, 40, 1, false, -Math.PI / 2, Math.PI), flat('#c8d0da', 0.5, 0.3));
  roof.rotation.x = Math.PI / 2;
  roof.scale.set(1, 1, 0.28);
  roof.position.set(0, 12, hz);
  root.add(roof);
  box(22, 9, 0.2, flat('#33384a', 0.9), root, 0, 4.5, hz + 6.6, false);
  for (let x = -19; x <= 19; x += 1.2) if (Math.abs(x) > 11) box(0.12, 12, 0.08, flat('#c94630', 0.8), root, x, 6, hz + 8.05, false);
  const hs = signTex([['SKYLINE AIRWAYS', 150]], '#1f3c88', '#ffffff', 2048, 360, true);
  panel(17, 3.0, texMat(hs, 0.5, 0.15), root, HANGAR_SIGN.x, HANGAR_SIGN.y, HANGAR_SIGN.z + 8.15);
  for (const x of [-24, 24]) {
    box(0.15, 9, 0.15, flat('#ffffff', 0.4, 0.5), root, x, 4.5, -10);
    panel(2.2, 1.2, new THREE.MeshStandardMaterial({ color: '#1f3c88', side: THREE.DoubleSide }), root, x + 1.15, 8.2, -10);
  }
  const treeM = flat('#3f9a3a', 0.9);
  for (let i = 0; i < 26; i++) {
    const x = -90 + i * 7 + R() * 3;
    const tz = -60 - R() * 12;
    mesh(new THREE.SphereGeometry(2.6 + R(), 12, 8), treeM, root, x, 2.6, tz, false);
  }
  box(3, 20, 3, flat('#f2efe8', 0.6), root, -34, 10, -40, false);
  mesh(new THREE.CylinderGeometry(3.4, 3.0, 3, 8), flat('#5ab0e0', 0.2, 0.3), root, -34, 21.5, -40, false);

  // ------------------------------------------------ the plane
  const plane = new THREE.Group();
  plane.position.copy(PLANE_C);
  root.add(plane);
  const white = flat('#fbfbf8', 0.35, 0.05);
  const blue = flat('#1f4fb8', 0.35, 0.05);
  const red = flat('#e8403a', 0.4);
  const fus = mesh(new THREE.CylinderGeometry(1.2, 1.2, 14, 40), white, plane);
  fus.rotation.z = Math.PI / 2;
  const nose = mesh(new THREE.SphereGeometry(1.2, 40, 24), white, plane, 7, 0, 0);
  nose.scale.set(1.65, 1, 1);
  const tail = mesh(new THREE.CylinderGeometry(1.2, 0.35, 5, 40), white, plane, -9.5, 0.4, 0);
  tail.rotation.z = Math.PI / 2 + 0.1;
  const stripe = mesh(new THREE.CylinderGeometry(1.215, 1.215, 14, 40, 1, true, Math.PI * 0.62, Math.PI * 0.18), blue, plane);
  stripe.rotation.z = Math.PI / 2;
  const stripe2 = mesh(new THREE.CylinderGeometry(1.215, 1.215, 14, 40, 1, true, Math.PI * 1.2, Math.PI * 0.18), blue, plane);
  stripe2.rotation.z = Math.PI / 2;
  const winM = flat('#2a3550', 0.2, 0.3);
  for (let x = -6; x <= 5; x += 0.9) {
    const w = mesh(new THREE.SphereGeometry(0.17, 12, 8), winM, plane, x, 0.3, 1.13, false);
    w.scale.set(0.8, 1.15, 0.35);
  }
  const ck = mesh(new THREE.BoxGeometry(1.0, 0.36, 2.0), flat('#1b2438', 0.1, 0.5), plane, 8.1, 0.55, 0, false);
  ck.rotation.z = -0.5;
  const nameT = signTex([['SKYLINE', 200]], 'rgba(0,0,0,0)', '#1f4fb8', 1024, 256, false);
  const nameP = panel(3.6, 0.9, texMat(nameT, 0.4, 0, true), plane, -2.0, 0.85, 0.95);
  nameP.rotation.x = -0.75;
  const finS = new THREE.Shape();
  finS.moveTo(0, 0);
  finS.lineTo(2.6, 0);
  finS.lineTo(1.0, 3.6);
  finS.lineTo(-0.2, 3.6);
  finS.lineTo(0, 0);
  mesh(new THREE.ExtrudeGeometry(finS, { depth: 0.18, bevelEnabled: false }), red, plane, -11.4, 0.6, -0.09);
  for (const s of [-1, 1]) {
    const st = mesh(new THREE.BoxGeometry(2.2, 0.12, 3.4), white, plane, -11.0, 0.5, s * 1.6);
    st.rotation.y = s * 0.25;
  }
  const tyre = flat('#22222a', 0.8);
  for (const [x, z] of [[7.5, 0], [-0.5, 2.0], [-0.5, -2.0]] as [number, number][]) {
    box(0.12, 0.9, 0.12, flat('#9aa0aa', 0.4, 0.6), plane, x, -1.35, z);
    const w = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 20), tyre, plane, x, -1.58, z);
    w.rotation.x = Math.PI / 2;
  }

  // W1: the near wing (the mechanic's)
  const w1 = new Wing(W1_SPAN, 3.2, 1.5, 0.3, new THREE.MeshStandardMaterial({ map: wingTex(), roughness: 0.45, metalness: 0.15 }));
  w1.group.position.copy(W1_ROOT);
  root.add(w1.group);
  const wf = new Wing(W1_SPAN, 3.2, 1.5, 0.3, new THREE.MeshStandardMaterial({ map: wingTex(), roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide }));
  wf.group.position.set(1.0, 0.95, -6.8);
  wf.group.scale.z = -1;
  root.add(wf.group);
  for (const z of [-2.6, -9.4]) {
    const en = mesh(new THREE.CylinderGeometry(0.62, 0.55, 2.4, 28), flat('#e9edf2', 0.35, 0.3), root, 1.2, 0.45, z);
    en.rotation.z = Math.PI / 2;
    const ring = mesh(new THREE.TorusGeometry(0.6, 0.07, 10, 28), red, root, 2.4, 0.45, z);
    ring.rotation.y = Math.PI / 2;
    const fanFace = mesh(new THREE.CircleGeometry(0.55, 28), flat('#3a3f4c', 0.5, 0.4), root, 2.38, 0.45, z, false);
    fanFace.rotation.y = Math.PI / 2;
  }
  const crack = mesh(conform(w1, W1_ROOT, CRACK_C, CRACK_W, CRACK_D, 0.006), texMat(crackTex(), 0.8, 0, true), root, 0, 0, 0, false);
  crack.layers.set(1);
  const holes = [0, 1, 2].map((i) => {
    const h = hole(root);
    const p = tipWorld(i);
    h.position.set(p.x, W1_ROOT.y + w1.topY(p.x - W1_ROOT.x, p.z - W1_ROOT.z) + 0.009, p.z);
    h.children.forEach((c) => c.layers.set(1));
    return h;
  });
  const glowT = canvasTexture(256, 256, (c) => {
    // a hot ring round the hole's rim, its centre clear (the hole stays black)
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,40,30,0)');
    g.addColorStop(0.3, 'rgba(255,40,30,0)');
    g.addColorStop(0.42, 'rgba(255,70,40,1)');
    g.addColorStop(1, 'rgba(255,40,30,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
  const tipGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshBasicMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.6, 0.9, 0.8) }));
  tipGlow.rotation.x = -Math.PI / 2;
  tipGlow.position.copy(holes[0].position).add(V(0, 0.004, 0));
  tipGlow.layers.set(1);
  root.add(tipGlow);

  // ------------------------------------------------ the gauge (40,000 LB) and its hose to the wing
  box(0.14, 1.75, 0.14, flat('#5a6070', 0.5, 0.5), root, GAUGE.x, 0.85, GAUGE.z - 0.1);
  box(0.8, 0.08, 0.8, flat('#5a6070', 0.5, 0.5), root, GAUGE.x, 0.04, GAUGE.z - 0.1);
  const rim = mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 40), flat('#c8ccd4', 0.25, 0.8), root, GAUGE_FACE.x, GAUGE_FACE.y, GAUGE_FACE.z - 0.1);
  rim.rotation.x = Math.PI / 2;
  const faceT = canvasTexture(1024, 1024, (c) => {
    c.fillStyle = '#fffdf4';
    c.beginPath();
    c.arc(512, 512, 512, 0, Math.PI * 2);
    c.fill();
    const a0 = (-225 * Math.PI) / 180;
    const ang = (v: number) => a0 + (v / 50) * ((270 * Math.PI) / 180);
    c.lineWidth = 70;
    c.strokeStyle = '#e8403a';
    c.beginPath();
    c.arc(512, 512, 400, ang(40), ang(50));
    c.stroke();
    c.strokeStyle = '#3fb34f';
    c.beginPath();
    c.arc(512, 512, 400, ang(0), ang(40));
    c.stroke();
    c.strokeStyle = '#141016';
    c.fillStyle = '#141016';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let v = 0; v <= 50; v += 5) {
      const a = ang(v);
      c.lineWidth = v % 10 === 0 ? 14 : 7;
      c.beginPath();
      c.moveTo(512 + Math.cos(a) * 330, 512 + Math.sin(a) * 330);
      c.lineTo(512 + Math.cos(a) * 440, 512 + Math.sin(a) * 440);
      c.stroke();
      if (v % 10 === 0) {
        c.font = '900 62px Inter';
        c.fillText(`${v}K`, 512 + Math.cos(a) * 255, 512 + Math.sin(a) * 255);
      }
    }
    c.font = '900 120px Inter';
    c.fillStyle = '#e8403a';
    c.fillText('40,000', 512, 690);
    c.font = '900 70px Inter';
    c.fillStyle = '#141016';
    c.fillText('LB', 512, 800);
    c.font = '800 46px Inter';
    c.fillText('AIR PRESSURE', 512, 380);
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.56, 48), texMat(faceT, 0.3));
  face.position.copy(GAUGE_FACE);
  face.position.z -= 0.015;
  root.add(face);
  const needle = new THREE.Group();
  needle.position.copy(GAUGE_FACE);
  box(0.035, 0.42, 0.02, flat('#e8203a', 0.4, 0, '#601010', 0.3), needle, 0, 0.18, 0, false);
  box(0.09, 0.09, 0.04, flat('#141016', 0.4), needle, 0, 0, 0, false);
  root.add(needle);
  const hose = new THREE.CatmullRomCurve3([V(GAUGE.x, 0.6, GAUGE.z - 0.15), V(GAUGE.x + 0.5, 0.05, GAUGE.z - 0.6), V(-0.4, 0.05, 0.2), V(-0.2, 0.88, -0.2)]);
  mesh(new THREE.TubeGeometry(hose, 40, 0.045, 8), flat('#222230', 0.6), root);

  // ------------------------------------------------ the licence on an easel, and its REVOKED stamp
  for (const s of [-1, 1]) {
    const leg = box(0.07, 2.2, 0.07, flat('#8a5a32', 0.8), root, EASEL.x + s * 0.55, 1.05, EASEL.z - 0.15);
    leg.rotation.z = -s * 0.12;
  }
  box(0.07, 2.0, 0.07, flat('#8a5a32', 0.8), root, EASEL.x, 1.0, EASEL.z - 0.55).rotation.x = -0.3;
  box(1.3, 0.06, 0.18, flat('#8a5a32', 0.8), root, EASEL.x, 0.92, EASEL.z);
  const certT = canvasTexture(1024, 768, (c) => {
    c.fillStyle = '#fff6dc';
    c.fillRect(0, 0, 1024, 768);
    c.strokeStyle = '#1f3c88';
    c.lineWidth = 22;
    c.strokeRect(30, 30, 964, 708);
    c.lineWidth = 6;
    c.strokeRect(62, 62, 900, 644);
    c.textAlign = 'center';
    c.fillStyle = '#1f3c88';
    c.font = '900 92px Inter';
    c.fillText('AIRLINE LICENSE', 512, 190);
    c.font = '800 54px Inter';
    c.fillStyle = '#2a2a35';
    c.fillText('SKYLINE AIRWAYS', 512, 290);
    c.font = '700 34px Inter';
    c.fillText('CLEARED TO FLY', 512, 360);
    c.fillStyle = '#e0b030';
    c.beginPath();
    c.arc(512, 530, 110, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = '900 64px Inter';
    c.fillText('✈', 512, 555);
  });
  panel(1.2, 0.9, texMat(certT, 0.6), root, CERT.x, CERT.y, CERT.z);
  const stampT = canvasTexture(1024, 360, (c) => {
    c.strokeStyle = '#e01e2a';
    c.lineWidth = 34;
    c.beginPath();
    c.roundRect(24, 24, 976, 312, 30);
    c.stroke();
    c.fillStyle = '#e01e2a';
    c.font = '900 210px Inter';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('REVOKED', 512, 190);
  });
  const stamp = panel(1.15, 0.4, new THREE.MeshBasicMaterial({ map: stampT, transparent: true, depthWrite: false, color: new THREE.Color(1.15, 1.15, 1.15) }), root, CERT.x, CERT.y - 0.05, CERT.z + 0.02);
  stamp.rotation.z = 0.22;
  stamp.layers.set(1);

  // ------------------------------------------------ the TAKEOFF sign and a windsock
  box(0.12, 1.2, 0.12, flat('#30303a', 0.6), root, TAKEOFF_SIGN.x - 1.1, 0.6, TAKEOFF_SIGN.z);
  box(0.12, 1.2, 0.12, flat('#30303a', 0.6), root, TAKEOFF_SIGN.x + 1.1, 0.6, TAKEOFF_SIGN.z);
  const toT = signTex([['TAKEOFF  →', 170, '#ffd21f']], '#121218', '#ffd21f', 1024, 360, true);
  const dk = flat('#121218');
  box(2.6, 0.95, 0.25, [dk, dk, dk, dk, texMat(toT, 0.5, 0.25), dk], root, TAKEOFF_SIGN.x, 1.55, TAKEOFF_SIGN.z);
  box(0.1, 6, 0.1, flat('#e8e8e8', 0.5, 0.4), root, 18, 3, -6);
  const sock = mesh(new THREE.CylinderGeometry(0.45, 0.2, 2.2, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#ff7a1a', side: THREE.DoubleSide }), root, 19.1, 5.7, -6);
  sock.rotation.z = Math.PI / 2 + 0.15;

  // ------------------------------------------------ the price tag on the nose (two halves: it rips on "نصين")
  const tagT = canvasTexture(1024, 512, (c) => {
    c.fillStyle = '#fff1a8';
    c.beginPath();
    c.moveTo(120, 0);
    c.lineTo(1024, 0);
    c.lineTo(1024, 512);
    c.lineTo(120, 512);
    c.lineTo(0, 256);
    c.closePath();
    c.fill();
    c.strokeStyle = '#141016';
    c.lineWidth = 16;
    c.stroke();
    c.fillStyle = '#141016';
    c.beginPath();
    c.arc(110, 256, 34, 0, Math.PI * 2);
    c.fill();
    c.font = '900 170px Inter';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#1a8a3a';
    c.fillText('$1,000,000', 585, 270);
  });
  const halfTag = (left: boolean) => {
    const g = new THREE.Group();
    const geo = new THREE.PlaneGeometry(0.42, 0.42);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, left ? uv.getX(i) * 0.5 : 0.5 + uv.getX(i) * 0.5);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tagT, roughness: 0.6, side: THREE.DoubleSide }));
    m.position.x = left ? -0.21 : 0.21;
    g.add(m);
    g.position.copy(TAG);
    root.add(g);
    return g;
  };
  const tagL = halfTag(true);
  const tagR = halfTag(false);
  const str = new THREE.CatmullRomCurve3([V(TAG.x - 0.38, TAG.y, TAG.z), V(TAG.x - 0.3, TAG.y + 0.4, TAG.z - 0.05), V(TAG.x - 0.1, TAG.y + 0.62, TAG.z - 0.25)]);
  mesh(new THREE.TubeGeometry(str, 12, 0.006, 5), flat('#141016'), root, 0, 0, 0, false);

  // ------------------------------------------------ W2: the welded wing on two trestles
  const chrome = new THREE.MeshStandardMaterial({ map: wingTex(true), roughness: 0.06, metalness: 0.95, color: '#ffffff' });
  const w2 = new Wing(W2_SPAN, 2.4, 1.3, 0.12, chrome);
  w2.group.position.copy(W2_ROOT);
  w2.group.rotation.y = Math.PI / 2; // span along +x, leading edge toward -z
  root.add(w2.group);
  // "smooth as a mirror": a real mirror laid on its top (colour pass only)
  const mirror = new Reflector(new THREE.PlaneGeometry(W2_SPAN * 0.92, 1.45), { textureWidth: 1024, textureHeight: 1024, color: new THREE.Color('#dfe9f4') });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(W2_ROOT.x + W2_SPAN * 0.48, W2_ROOT.y + 0.062, W2_ROOT.z + 0.45);
  mirror.layers.set(1);
  root.add(mirror);
  for (const dx of [0.8, 4.8]) {
    const tx = W2_ROOT.x + dx;
    box(1.6, 0.1, 0.3, flat('#2f6fd8', 0.6), root, tx, 0.95, W2_ROOT.z - 0.3);
    for (const s of [-1, 1]) {
      const l = box(0.08, 1.0, 0.08, flat('#2f6fd8', 0.6), root, tx + s * 0.6, 0.47, W2_ROOT.z - 0.3);
      l.rotation.z = s * 0.15;
    }
  }
  const twT = canvasTexture(256, 256, (c) => {
    c.fillStyle = 'rgba(255,255,255,1)';
    for (const [w, h] of [[10, 120], [120, 10]]) {
      c.beginPath();
      c.moveTo(128 - w, 128);
      c.quadraticCurveTo(128, 128, 128, 128 - h);
      c.quadraticCurveTo(128, 128, 128 + w, 128);
      c.quadraticCurveTo(128, 128, 128, 128 + h);
      c.quadraticCurveTo(128, 128, 128 - w, 128);
      c.fill();
    }
  });
  const w2Glint = [0, 1, 2].map((i) => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: twT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(2.2, 2.2, 2.2) }));
    s.position.set(W2_ROOT.x + 1.2 + i * 1.7, W2_ROOT.y + 0.1, W2_ROOT.z + 0.2 + (i % 2) * 0.5);
    s.layers.set(1);
    root.add(s);
    return s;
  });

  // ------------------------------------------------ tools: the drill and the welding torch, sparks, steam
  const drill = new THREE.Group();
  box(0.34, 0.16, 0.12, flat('#ff8a1a', 0.5), drill, 0, 0, 0);
  box(0.1, 0.24, 0.1, flat('#2a2a32', 0.6), drill, -0.08, -0.17, 0);
  box(0.08, 0.06, 0.08, flat('#2a2a32', 0.6), drill, 0.2, 0, 0);
  const bit = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), flat('#d8dde6', 0.2, 0.9), drill, 0.34, 0, 0);
  bit.rotation.z = Math.PI / 2;
  drill.visible = false;
  root.add(drill);
  const torch = new THREE.Group();
  box(0.06, 0.06, 0.4, flat('#30343c', 0.5, 0.5), torch, 0, 0, 0);
  box(0.2, 0.2, 0.14, flat('#3a8a3a', 0.6), torch, 0, 0, -0.2);
  const flame = mesh(new THREE.ConeGeometry(0.035, 0.16, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 2.5, 5) }), torch, 0, 0, 0.27, false);
  flame.rotation.x = Math.PI / 2;
  flame.layers.set(1);
  torch.visible = false;
  root.add(torch);
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.007, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.5, 1.0) }), 40);
  sparks.layers.set(1);
  sparks.frustumCulled = false;
  sparks.visible = false;
  root.add(sparks);
  const steamM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, emissive: '#ffffff', emissiveIntensity: 0.35 });
  const steam = Array.from({ length: 10 }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), steamM);
    m.visible = false;
    root.add(m);
    return m;
  });

  // ------------------------------------------------ the whiteboard (the explanation)
  for (const s of [-1, 1]) box(0.08, 2.3, 0.08, flat('#9aa2ae', 0.4, 0.6), root, BOARD.x + s * 1.3, 1.15, BOARD.z);
  box(2.75, 0.06, 0.5, flat('#9aa2ae', 0.4, 0.6), root, BOARD.x, 0.25, BOARD.z);
  box(2.62, 1.72, 0.06, flat('#c0c6d0', 0.4, 0.5), root, BOARD.x, BOARD_FACE.y, BOARD.z);
  const bcv = document.createElement('canvas');
  bcv.width = 1536;
  bcv.height = 1024;
  const bTex = new THREE.CanvasTexture(bcv);
  bTex.colorSpace = THREE.SRGBColorSpace;
  bTex.anisotropy = 8;
  const boardMesh = panel(2.5, 1.62, new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.35 }), root, BOARD_FACE.x, BOARD_FACE.y, BOARD.z + 0.035);
  let lastPhase = -1;
  const drawBoard = (phase: number) => {
    const q = Math.round(phase * 40) / 40;
    if (q === lastPhase) return;
    lastPhase = q;
    drawBoardCanvas(bcv.getContext('2d')!, q);
    bTex.needsUpdate = true;
  };
  drawBoard(0);

  // ------------------------------------------------ the chip bag
  const bagG = new THREE.Group();
  bagG.position.copy(BAG);
  root.add(bagG);
  const bagT = canvasTexture(768, 1024, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, '#ff3b2f');
    g.addColorStop(1, '#d81e1e');
    c.fillStyle = g;
    c.fillRect(0, 0, 768, 1024);
    c.fillStyle = '#ffd21f';
    c.beginPath();
    c.ellipse(384, 600, 300, 220, -0.15, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#d81e1e';
    c.font = '900 170px Inter';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('CHIPS', 384, 600);
    c.setLineDash([22, 16]);
    c.strokeStyle = '#ffffff';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(40, 150);
    c.lineTo(728, 150);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#ffffff';
    c.font = '900 64px Inter';
    c.fillText('TEAR HERE ✂', 400, 240);
  });
  const bagMat = new THREE.MeshStandardMaterial({ map: bagT, roughness: 0.35, metalness: 0.2 });
  const silver = flat('#d8dde6', 0.3, 0.7);
  // the bag is 0.42 x 0.56: the body below the tear line (0.48) and the top strip (0.08) above it
  const body = new THREE.BoxGeometry(0.42, 0.48, 0.12);
  {
    const uv = body.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (0.48 / 0.56));
  }
  const bm = new THREE.Mesh(body, [silver, silver, silver, silver, bagMat, silver]);
  bm.position.y = -0.04;
  bm.castShadow = true;
  bagG.add(bm);
  const top = new THREE.Group();
  top.position.y = 0.2;
  bagG.add(top);
  const topG = new THREE.BoxGeometry(0.42, 0.08, 0.1);
  {
    const uv = topG.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 0.48 / 0.56 + uv.getY(i) * (0.08 / 0.56));
  }
  const tm = new THREE.Mesh(topG, [silver, silver, silver, silver, bagMat, silver]);
  tm.position.y = 0.04;
  top.add(tm);
  // the notch: a small dark V cut into the left edge at the tear line
  const notchS = new THREE.Shape();
  notchS.moveTo(0, 0.025);
  notchS.lineTo(0.05, 0);
  notchS.lineTo(0, -0.025);
  notchS.lineTo(0, 0.025);
  const notch = new THREE.Mesh(new THREE.ShapeGeometry(notchS), new THREE.MeshBasicMaterial({ color: '#141016' }));
  notch.position.set(-0.212, 0.2, 0.062);
  notch.layers.set(1);
  bagG.add(notch);
  const tearT = canvasTexture(1024, 64, (c) => {
    c.strokeStyle = '#ffffff';
    c.lineWidth = 14;
    c.lineJoin = 'miter';
    c.beginPath();
    c.moveTo(0, 32);
    for (let x = 0; x <= 1024; x += 32) c.lineTo(x, 32 + ((x / 32) % 2 ? 12 : -12));
    c.stroke();
  });
  const tearGeo = new THREE.PlaneGeometry(0.42, 0.035);
  tearGeo.translate(0.21, 0, 0);
  const tear = new THREE.Mesh(tearGeo, new THREE.MeshBasicMaterial({ map: tearT, transparent: true, depthWrite: false, color: new THREE.Color(1.2, 1.2, 1.2) }));
  tear.position.set(-0.21, 0.2, 0.065);
  tear.layers.set(1);
  bagG.add(tear);
  const chips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 10, 6), flat('#ffcf3a', 0.6), 24);
  chips.frustumCulled = false;
  chips.visible = false;
  bagG.add(chips);

  // ------------------------------------------------ the wind tunnel
  const tun = new THREE.Group();
  tun.position.copy(TUN);
  scene.add(tun);
  const tw = flat('#2f9ab4', 0.8);
  box(16, 0.2, 34, flat('#3b4660', 0.85), tun, 0, -0.1, -3, false);
  box(0.4, 10, 34, tw, tun, -8, 5, -3, false);
  box(0.4, 10, 34, tw, tun, 8, 5, -3, false);
  box(16, 0.4, 34, flat('#e8f2f4', 0.8), tun, 0, 10, -3, false);
  box(16, 10, 0.4, tw, tun, 0, 5, -20, false);
  for (let z = -18; z <= 12; z += 3) {
    box(0.15, 10, 0.25, flat('#1f7890', 0.7), tun, -7.75, 5, z, false);
    box(0.15, 10, 0.25, flat('#1f7890', 0.7), tun, 7.75, 5, z, false);
    box(12, 0.12, 0.35, flat('#ffffff', 0.4, 0, '#ffffff', 1.4), tun, 0, 9.75, z, false);
  }
  for (let i = -6; i <= 6; i++) box(0.5, 0.012, 0.18, flat(i % 2 ? '#ffd21f' : '#141016', 0.7), tun, i * 0.55, 0.005, 2.2, false);
  const fan = new THREE.Group();
  fan.position.set(0, 4.8, -17.5);
  tun.add(fan);
  mesh(new THREE.TorusGeometry(4.3, 0.35, 12, 48), flat('#3a4256', 0.4, 0.6), tun, 0, 4.8, -17.6);
  mesh(new THREE.CircleGeometry(4.3, 48), flat('#1c2232', 0.9), tun, 0, 4.8, -19.6, false);
  mesh(new THREE.SphereGeometry(0.8, 20, 12), flat('#e8403a', 0.4), fan, 0, 0, 0.2);
  for (let i = 0; i < 7; i++) {
    const bl = new THREE.Group();
    bl.rotation.z = (i / 7) * Math.PI * 2;
    const b = box(0.9, 3.6, 0.08, flat('#dfe6ee', 0.4, 0.5), bl, 0, 2.2, 0);
    b.rotation.y = 0.5;
    fan.add(bl);
  }
  const wtT = signTex([['WIND TUNNEL', 150]], '#e8403a', '#ffffff', 2048, 330, true);
  panel(8, 1.3, texMat(wtT, 0.5, 0.2), tun, 0, 9.0, -19.7);
  // the test rig: a yellow pedestal and a fuselage stub
  box(1.3, RIG_Y - 0.2, 2.4, flat('#ffc21a', 0.55), tun, 0, (RIG_Y - 0.2) / 2, 0);
  const stub = mesh(new THREE.CylinderGeometry(0.75, 0.75, 3.4, 28), flat('#fbfbf8', 0.35), tun, 0, RIG_Y + 0.25, 0);
  stub.rotation.x = Math.PI / 2;
  const cone = mesh(new THREE.SphereGeometry(0.75, 24, 16), flat('#e8403a', 0.4), tun, 0, RIG_Y + 0.25, 1.7);
  cone.scale.set(1, 1, 1.4);
  // T1 (drilled) to -x, T2 (welded, two parts that snap at 0.52) to +x. Leading edge toward the fan (-z)
  const t1 = new Wing(T_SPAN, 2.4, 1.3, 0.4, new THREE.MeshStandardMaterial({ map: wingTex(), color: '#e6ecf4', roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide }));
  const t1Group = new THREE.Group();
  t1Group.position.set(-0.6, RIG_Y, 0);
  t1Group.rotation.y = -Math.PI / 2;
  t1Group.scale.x = -1;
  t1Group.add(t1.group);
  tun.add(t1Group);
  const t2 = new Wing(T_SPAN, 2.4, 1.3, 0.4, new THREE.MeshStandardMaterial({ map: wingTex(true), color: '#f4f6fa', roughness: 0.22, metalness: 0.55, side: THREE.DoubleSide }), [
    [0, 0.52],
    [0.52, 1],
  ]);
  const t2Group = new THREE.Group();
  t2Group.position.set(0.6, RIG_Y, 0);
  t2Group.rotation.y = Math.PI / 2;
  t2Group.add(t2.group);
  tun.add(t2Group);
  // T1's crack and three holes, near 0.7 span (they ride the bend: see Film.tunnel)
  // the decals hinge about their own centre as the wing bends (pivot at the centre's span station)
  const t1Pivot = new THREE.Group();
  t1Pivot.position.set(0, 0, 0.7 * T_SPAN);
  t1.group.add(t1Pivot);
  const t1Deco = new THREE.Group();
  t1Deco.position.set(0, 0, -0.7 * T_SPAN);
  t1Pivot.add(t1Deco);
  const t1c = V(-0.7 * 0.9, 0, 0.7 * T_SPAN);
  const t1Crack = mesh(conform(t1, V(0, 0, 0), t1c, 1.4, 1.1, 0.008), new THREE.MeshStandardMaterial({ map: crackTex(0.7), roughness: 0.8, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }), t1Deco, 0, 0, 0, false);
  t1Crack.layers.set(1);
  for (let i = 0; i < 3; i++) {
    const h = hole(t1Deco, 0.045);
    const x = t1c.x + (TIPS[i][0] - 0.5) * 1.4;
    const z = t1c.z + (TIPS[i][1] - 0.5) * 1.1;
    h.position.set(x, t1.topY(x, z) + 0.011, z);
    h.children.forEach((c) => c.layers.set(1));
  }
  t1.group.userData.deco = t1Pivot;
  // T2's crack at the weld (0.52 span), revealed from the trailing edge across the chord
  const ct = canvasTexture(1024, 128, (c) => {
    c.clearRect(0, 0, 1024, 128);
    const r = rng(9);
    c.beginPath();
    c.moveTo(0, 64);
    for (let x = 0; x <= 1024; x += 40) c.lineTo(x, 64 + (r() - 0.5) * 70);
    c.strokeStyle = 'rgba(255,60,40,0.85)';
    c.lineWidth = 34;
    c.stroke();
    c.strokeStyle = '#120c16';
    c.lineWidth = 18;
    c.stroke();
  });
  const t2CrackGeo = new THREE.PlaneGeometry(1, 0.28);
  t2CrackGeo.translate(0.5, 0, 0);
  const t2Crack = new THREE.Mesh(t2CrackGeo, new THREE.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  t2Crack.layers.set(1);
  t2.group.add(t2Crack);
  const lt1 = signTex([['DRILLED', 120]], '#ffffff', '#141016', 1024, 256, true);
  const lt2 = signTex([['WELDED', 120]], '#ffffff', '#141016', 1024, 256, true);
  panel(0.6, 0.15, texMat(lt1, 0.5), tun, -0.33, 1.05, 1.21);
  panel(0.6, 0.15, texMat(lt2, 0.5), tun, 0.33, 1.05, 1.21);
  // the speed screen on a pole
  box(0.12, SCREEN.y, 0.12, flat('#3a4256', 0.5, 0.5), tun, SCREEN.x - TUN.x, SCREEN.y / 2 - 0.4, SCREEN.z - 0.12);
  const scv = document.createElement('canvas');
  scv.width = 1024;
  scv.height = 640;
  const sTex = new THREE.CanvasTexture(scv);
  sTex.colorSpace = THREE.SRGBColorSpace;
  const sd = flat('#20242e');
  const scr = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 0.1), [sd, sd, sd, sd, new THREE.MeshStandardMaterial({ map: sTex, emissiveMap: sTex, emissive: '#ffffff', emissiveIntensity: 0.9, roughness: 0.3 }), sd]);
  scr.position.set(SCREEN.x - TUN.x, SCREEN.y, SCREEN.z - TUN.z);
  scr.rotation.y = -0.35;
  tun.add(scr);
  let lastPct = -1;
  const setScreen = (pct: number) => {
    const p = Math.round(pct);
    if (p === lastPct) return;
    lastPct = p;
    const c = scv.getContext('2d')!;
    c.fillStyle = '#0d1a2a';
    c.fillRect(0, 0, 1024, 640);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#9fe8ff';
    c.font = '900 84px Inter';
    c.fillText('WIND SPEED', 512, 100);
    const hot = p >= 100;
    c.fillStyle = hot ? '#ff4a3a' : '#5dff8a';
    c.font = '900 250px Inter';
    c.fillText(hot ? 'MAX' : `${p}%`, 512, 330);
    c.fillStyle = '#26364a';
    c.fillRect(80, 500, 864, 70);
    c.fillStyle = hot ? '#ff4a3a' : '#5dff8a';
    c.fillRect(80, 500, 864 * Math.min(1, p / 100), 70);
    sTex.needsUpdate = true;
  };
  setScreen(0);
  const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.03, 1.8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.7, 1.8), transparent: true, opacity: 0.75 }), 70);
  streaks.layers.set(1);
  streaks.frustumCulled = false;
  tun.add(streaks);
  const debris = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.03, 0.08), flat('#eef2f6', 0.2, 0.8), 30);
  debris.frustumCulled = false;
  debris.visible = false;
  tun.add(debris);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.5, 3.5), transparent: true, depthWrite: false }));
  flash.layers.set(1);
  flash.visible = false;
  tun.add(flash);

  return {
    w1,
    crack,
    holes,
    tipGlow,
    w2,
    w2Glint,
    needle,
    tagL,
    tagR,
    stamp,
    drill,
    torch,
    sparks,
    steam,
    board: { mesh: boardMesh, set: drawBoard },
    bag: { group: bagG, top, tear, chips },
    t1,
    t2,
    t1Group,
    t2Group,
    t2Crack,
    fan,
    streaks,
    screen: { set: setScreen },
    debris,
    flash,
  };
}

/** The whiteboard: phase 0..1 = a sharp crack with stress piling at its tip (red arrows into the tip);
 *  1..2 = a round hole drawn at the tip, the sharp tip crossed out; 2..3 = the stress spreads evenly round the hole. */
function drawBoardCanvas(c: CanvasRenderingContext2D, phase: number) {
  const W = 1536;
  c.fillStyle = '#fbfcfd';
  c.fillRect(0, 0, W, 1024);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.fillStyle = '#dfe6ee';
  c.strokeStyle = '#2a3550';
  c.lineWidth = 10;
  c.beginPath();
  c.roundRect(120, 270, 1296, 620, 24);
  c.fill();
  c.stroke();
  const tipX = 760;
  const tipY = 580;
  const crackPts: [number, number][] = [
    [120, 565],
    [260, 605],
    [380, 550],
    [500, 610],
    [620, 560],
    [tipX, tipY],
  ];
  c.fillStyle = '#141016';
  const up: [number, number][] = [];
  const dn: [number, number][] = [];
  crackPts.forEach(([x, y], i) => {
    const w = 18 * (1 - i / (crackPts.length - 1));
    up.push([x, y - w]);
    dn.push([x, y + w]);
  });
  c.beginPath();
  c.moveTo(up[0][0], up[0][1]);
  for (const p of up) c.lineTo(p[0], p[1]);
  for (const p of dn.reverse()) c.lineTo(p[0], p[1]);
  c.closePath();
  c.fill();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const arrow = (x0: number, y0: number, x1: number, y1: number, col: string, w = 14) => {
    c.strokeStyle = col;
    c.fillStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
    const a = Math.atan2(y1 - y0, x1 - x0);
    c.beginPath();
    c.moveTo(x1 + Math.cos(a) * 22, y1 + Math.sin(a) * 22);
    c.lineTo(x1 + Math.cos(a + 2.4) * 36, y1 + Math.sin(a + 2.4) * 36);
    c.lineTo(x1 + Math.cos(a - 2.4) * 36, y1 + Math.sin(a - 2.4) * 36);
    c.closePath();
    c.fill();
  };
  if (phase < 1) {
    const k = Math.min(1, phase * 1.6);
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.42 + (i / 6) * Math.PI * 0.84;
      const r0 = 300;
      const r1 = 70 + 170 * (1 - k);
      arrow(tipX + Math.cos(a) * r0, tipY + Math.sin(a) * r0, tipX + Math.cos(a) * r1, tipY + Math.sin(a) * r1, '#e8203a', 13);
    }
    const g = c.createRadialGradient(tipX, tipY, 0, tipX, tipY, 90);
    g.addColorStop(0, 'rgba(255,40,30,0.95)');
    g.addColorStop(1, 'rgba(255,40,30,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(tipX, tipY, 90, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#e8203a';
    c.font = '900 130px Inter';
    c.fillText('SHARP = SNAP', W / 2, 150);
  } else {
    c.fillStyle = '#141016';
    c.beginPath();
    c.arc(tipX + 34, tipY, 52, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#8aa0b8';
    c.lineWidth = 10;
    c.stroke();
    if (phase < 2) {
      c.strokeStyle = '#e8203a';
      c.lineWidth = 22;
      const k = Math.min(1, (phase - 1) * 2.5);
      c.beginPath();
      c.moveTo(tipX - 140, tipY - 120);
      c.lineTo(tipX - 140 + 240 * Math.min(1, k * 2), tipY - 120 + 240 * Math.min(1, k * 2));
      c.stroke();
      if (k > 0.5) {
        const k2 = (k - 0.5) * 2;
        c.beginPath();
        c.moveTo(tipX - 140, tipY + 120);
        c.lineTo(tipX - 140 + 240 * k2, tipY + 120 - 240 * k2);
        c.stroke();
      }
      c.fillStyle = '#1f4fb8';
      c.font = '900 130px Inter';
      c.fillText('ROUND HOLE', W / 2, 150);
    } else {
      const k = Math.min(1, (phase - 2) * 1.5);
      const n = 12;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r0 = 80;
        const r1 = 80 + 150 * k;
        arrow(tipX + 34 + Math.cos(a) * r0, tipY + Math.sin(a) * r0, tipX + 34 + Math.cos(a) * r1, tipY + Math.sin(a) * r1, '#18a048', 12);
      }
      c.fillStyle = '#18a048';
      c.font = '900 130px Inter';
      c.fillText('EVEN = SAFE', W / 2, 150);
    }
  }
}
