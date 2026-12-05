// The Abilene Paradox (Coleman, Texas, a summer afternoon in the 1950s): our own sets, built for this film (no set,
// prop or layout of the reference's or of the kit's samples). One scene, several places far apart (the camera's far
// plane is 600 m, so no place sees another):
//   the porch at the origin: a clapboard ranch house with a deep porch, the domino table, the lemonade, the fan, the
//     thermometer on the post, the windmill, mesquite, a flagpole, the Buick parked in the yard;
//   the road at x = +1500: a straight two-lane highway across flat desert (runs +z), telephone poles, mesas, the
//     "Abilene 85 km" sign, the antacid billboard, the city-limits sign;
//   the cafeteria at z = +1500: inside (checker floor, steam counter, the plate of grey food and its fly, the neon
//     sign) and the front outside at x = +40 from it;
//   the study at x = -1500: Jerry's desk, the typewriter, the journal of Summer 1974, the chalkboard.
// Units are metres, y is up.
import * as THREE from 'three';
import { boxUVs, canvasTexture, paint, planeUVs } from '../../engine/paint';
import { PuffSystem, Puff } from '../../engine/vfx';
import { rng } from '../../engine/util';

const R = rng(1974);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- the spots the shots use
/** Towards the sun: high and a little behind the camera's usual side, so the porch front (facing +z) is lit. */
export const SUN_DIR = V(0.38, 0.8, 0.46).normalize();
export const MOON_DIR = V(0.35, 0.55, -0.76).normalize();
/** the porch deck's top */
export const DECK = 0.5;
/** where the four sit behind the table (feet sunk so the table hides their legs: they read as sitting) */
export const SIT_Y = DECK - 0.1;
export const SEATS = { mil: V(-1.55, SIT_Y, 1.25), fil: V(-0.52, SIT_Y, 1.2), wife: V(0.52, SIT_Y, 1.2), jerry: V(1.55, SIT_Y, 1.25) };
export const TABLE = V(0, DECK + 0.76, 1.95); // the table top's centre
export const DOMINO = V(0.25, TABLE.y + 0.03, 2.0);
export const PITCHER = V(-0.75, TABLE.y, 2.05);
export const FAN = V(2.75, DECK, 2.5); // the fan's foot; its head is 1.35 up, turned to the table
export const THERMO = V(-5.8, 1.95, 4.125); // the thermometer's face on the corner post
export const PARK = V(8.5, 0, 9.5); // the Buick in the yard
export const PARK_YAW = -Math.PI / 2; // facing +z, out to the road
export const WINDMILL = V(15, 0, -14);
/** the road: x = ROAD_X, running +z; the car's lane centre */
export const ROAD_X = 1500;
export const LANE_X = ROAD_X - 1.8; // the right-hand lane, heading +z
/** the face directions of the roadside boards (rotation.y of a panel facing +z) */
export const SIGN_RY = 2.84;
export const BOARD_RY = -2.61;
export const SIGN85 = V(ROAD_X - 5.4, 0, 40);
export const BILLBOARD = V(ROAD_X + 11, 0, 120);
export const TOWN = V(ROAD_X - 5.4, 0, 230);
/** the cafeteria inside and the front outside */
export const CAFE = V(0, 0, 1500);
export const PLATE = V(0.3, 0.8, 1501.2);
export const CAFE_EXT = V(40, 0, 1500);
/** the study */
export const STUDY = V(-1500, 0, 0);
export const JOURNAL = V(-1499.6, 0.82, 0.55);
export const TYPEWRITER = V(-1500.55, 0.8, 0.35);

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
  const g = new THREE.BoxGeometry(w, h, d);
  boxUVs(g, w, h, d, R);
  return mesh(g, m, parent, x, y, z, shadow);
}
const matCache = new Map<string, THREE.MeshStandardMaterial>();
function flat(color: string, rough = 0.75, metal = 0, emissive?: string, ei = 1) {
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
function texMat(tex: THREE.Texture, rough = 0.7, emissive = 0) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: rough });
  if (emissive > 0) {
    m.emissiveMap = tex;
    m.emissive.set('#ffffff');
    m.emissiveIntensity = emissive;
  }
  return m;
}
/** a plane lying flat (face up) with UVs in metres */
function ground(w: number, d: number, m: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number) {
  const g = new THREE.PlaneGeometry(w, d);
  planeUVs(g, w, d);
  g.rotateX(-Math.PI / 2);
  return mesh(g, m, parent, x, y, z, false);
}
/** an upright panel facing +z (rotate the result to face elsewhere) */
function panel(w: number, h: number, m: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number, ry = 0) {
  const o = mesh(new THREE.PlaneGeometry(w, h), m, parent, x, y, z, false);
  o.rotation.y = ry;
  return o;
}

/** Instanced boxes or shapes. add() each, build() once at the end. */
class Batch {
  private ms: THREE.Matrix4[] = [];
  private cs: THREE.Color[] = [];
  constructor(private geo: THREE.BufferGeometry, private mat: THREE.Material, private shadow = true) {}
  add(x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, ry = 0, color?: string, rx = 0, rz = 0) {
    this.ms.push(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz)));
    this.cs.push(new THREE.Color(color ?? '#ffffff'));
  }
  build(parent: THREE.Object3D) {
    if (!this.ms.length) return null;
    const im = new THREE.InstancedMesh(this.geo, this.mat, this.ms.length);
    this.ms.forEach((m, i) => {
      im.setMatrixAt(i, m);
      im.setColorAt(i, this.cs[i]);
    });
    im.castShadow = this.shadow;
    im.receiveShadow = true;
    im.computeBoundingSphere();
    parent.add(im);
    return im;
  }
}
const unitBox = new THREE.BoxGeometry(1, 1, 1);

// ---------------------------------------------------------------- textures
function signTex(lines: [string, number, string?][], bg: string, fg: string, w = 1024, h = 512, border = true, font = 'Inter') {
  return canvasTexture(w, h, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    if (border) {
      c.strokeStyle = fg;
      c.lineWidth = Math.round(h * 0.035);
      const m = h * 0.06;
      c.beginPath();
      c.roundRect(m, m, w - 2 * m, h - 2 * m, h * 0.06);
      c.stroke();
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const tot = lines.reduce((a, l) => a + l[1], 0);
    let y = h / 2 - (tot * h) / 2;
    for (const [t, size, col] of lines) {
      c.fillStyle = col ?? fg;
      c.font = `900 ${Math.round(size * h * 0.82)}px ${font}`;
      c.fillText(t, w / 2, y + (size * h) / 2);
      y += size * h;
    }
  });
}
function texasFlag() {
  return canvasTexture(600, 400, (c) => {
    c.fillStyle = '#ffffff';
    c.fillRect(200, 0, 400, 200);
    c.fillStyle = '#c8202e';
    c.fillRect(200, 200, 400, 200);
    c.fillStyle = '#1f3a8a';
    c.fillRect(0, 0, 200, 400);
    c.fillStyle = '#ffffff';
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 26 : 64;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      c.lineTo(100 + Math.cos(a) * r, 200 + Math.sin(a) * r);
    }
    c.fill();
  });
}
function ginghamTex() {
  return canvasTexture(
    256,
    256,
    (c) => {
      c.fillStyle = '#fff8f0';
      c.fillRect(0, 0, 256, 256);
      c.fillStyle = 'rgba(214,52,58,0.55)';
      for (let i = 0; i < 8; i += 2) {
        c.fillRect(i * 32, 0, 32, 256);
        c.fillRect(0, i * 32, 256, 32);
      }
    },
    [3, 3],
  );
}
function checkerTex() {
  return canvasTexture(
    256,
    256,
    (c) => {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          c.fillStyle = (i + j) % 2 ? '#2a2a34' : '#f4efe2';
          c.fillRect(i * 64, j * 64, 64, 64);
        }
    },
    [6, 4],
  );
}
function roadTex() {
  return canvasTexture(
    256,
    1024,
    (c) => {
      c.fillStyle = '#4a4650';
      c.fillRect(0, 0, 256, 1024);
      const r = rng(8);
      for (let i = 0; i < 900; i++) {
        c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
        c.fillRect(r() * 256, r() * 1024, 3, 3);
      }
      c.fillStyle = '#f2f0e8';
      c.fillRect(6, 0, 10, 1024);
      c.fillRect(240, 0, 10, 1024);
      c.fillStyle = '#f2c230';
      c.fillRect(122, 0, 12, 520);
    },
    [1, 40],
  );
}
function thermoTex() {
  return canvasTexture(128, 512, (c) => {
    c.fillStyle = '#f8f4ea';
    c.beginPath();
    c.roundRect(4, 4, 120, 504, 26);
    c.fill();
    c.strokeStyle = '#1a1418';
    c.lineWidth = 6;
    c.stroke();
    c.fillStyle = '#1a1418';
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    c.font = '900 22px Inter';
    // the scale: 0 at y 430, 50 at y 70
    for (let v = 0; v <= 50; v += 10) {
      const y = 430 - (v / 50) * 360;
      c.fillRect(70, y - 2, 26, 4);
      c.fillText(String(v), 64, y);
    }
    for (let v = 0; v <= 50; v += 5) {
      const y = 430 - (v / 50) * 360;
      c.fillRect(82, y - 1.5, 14, 3);
    }
    c.font = '900 26px Inter';
    c.textAlign = 'center';
    c.fillText('°C', 64, 34);
    // the tube and the bulb
    c.fillStyle = '#e8e4dc';
    c.fillRect(98, 60, 16, 390);
    c.fillStyle = '#d8202a';
    c.beginPath();
    c.arc(106, 462, 20, 0, Math.PI * 2);
    c.fill();
  });
}
function dashTex() {
  return canvasTexture(1024, 256, (c) => {
    c.fillStyle = '#e9e2cf';
    c.fillRect(0, 0, 1024, 256);
    const chrome = c.createLinearGradient(0, 0, 0, 256);
    chrome.addColorStop(0, '#f4f6f8');
    chrome.addColorStop(0.5, '#8a9098');
    chrome.addColorStop(1, '#f4f6f8');
    c.fillStyle = chrome;
    c.fillRect(0, 20, 1024, 16);
    c.fillRect(0, 220, 1024, 12);
    // the speedometer: a wide arc
    c.fillStyle = '#1a2a3a';
    c.beginPath();
    c.roundRect(120, 60, 420, 140, 40);
    c.fill();
    c.strokeStyle = '#f4efe2';
    c.lineWidth = 4;
    c.font = '700 26px Inter';
    c.fillStyle = '#f4efe2';
    c.textAlign = 'center';
    for (let i = 0; i <= 6; i++) {
      const x = 160 + i * 57;
      c.beginPath();
      c.moveTo(x, 90);
      c.lineTo(x, 110);
      c.stroke();
      c.fillText(String(i * 20), x, 140);
    }
    c.fillStyle = '#e8302a';
    c.fillRect(150, 165, 300, 10);
    // the clock face (its hands are meshes)
    c.fillStyle = '#fbf8f0';
    c.beginPath();
    c.arc(700, 128, 78, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#1a1418';
    c.lineWidth = 8;
    c.stroke();
    c.fillStyle = '#1a1418';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.beginPath();
      c.arc(700 + Math.sin(a) * 62, 128 - Math.cos(a) * 62, i % 3 ? 4 : 8, 0, Math.PI * 2);
      c.fill();
    }
    // the knob that does nothing: AIR, crossed out
    c.fillStyle = '#c8ccd2';
    c.beginPath();
    c.arc(900, 128, 40, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#1a1418';
    c.lineWidth = 6;
    c.stroke();
    c.font = '900 30px Inter';
    c.fillStyle = '#1a1418';
    c.fillText('AIR', 900, 196);
    c.strokeStyle = '#e8302a';
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(856, 84);
    c.lineTo(944, 172);
    c.moveTo(944, 84);
    c.lineTo(856, 172);
    c.stroke();
  });
}
function journalTex() {
  return canvasTexture(768, 1024, (c) => {
    c.fillStyle = '#f2e6c8';
    c.fillRect(0, 0, 768, 1024);
    c.fillStyle = '#1f4a7a';
    c.fillRect(0, 0, 768, 250);
    c.fillStyle = '#f2e6c8';
    c.textAlign = 'center';
    c.font = '900 64px Inter';
    c.fillText('ORGANIZATIONAL', 384, 110);
    c.fillText('DYNAMICS', 384, 190);
    c.fillStyle = '#d8402a';
    c.fillRect(0, 250, 768, 90);
    c.fillStyle = '#ffffff';
    c.font = '900 64px Inter';
    c.fillText('SUMMER 1974', 384, 318);
    c.fillStyle = '#1a1418';
    c.font = '900 92px Inter';
    c.fillText('THE', 384, 500);
    c.fillText('ABILENE', 384, 610);
    c.fillText('PARADOX', 384, 720);
    c.font = '700 40px Inter';
    c.fillText('The Management of Agreement', 384, 810);
    c.font = '700 44px Inter';
    c.fillStyle = '#1f4a7a';
    c.fillText('Jerry B. Harvey', 384, 920);
  });
}
function chalkTex() {
  return canvasTexture(1024, 512, (c) => {
    c.fillStyle = '#2f4a3a';
    c.fillRect(0, 0, 1024, 512);
    c.strokeStyle = 'rgba(240,240,230,0.85)';
    c.fillStyle = 'rgba(240,240,230,0.85)';
    c.lineWidth = 6;
    c.lineCap = 'round';
    // four stick figures, each with a thought bubble pointing at the next
    for (let i = 0; i < 4; i++) {
      const x = 170 + i * 230;
      c.beginPath();
      c.arc(x, 300, 26, 0, Math.PI * 2);
      c.moveTo(x, 326);
      c.lineTo(x, 400);
      c.moveTo(x - 34, 350);
      c.lineTo(x + 34, 350);
      c.moveTo(x, 400);
      c.lineTo(x - 26, 450);
      c.moveTo(x, 400);
      c.lineTo(x + 26, 450);
      c.stroke();
      c.beginPath();
      c.ellipse(x + 60, 190, 58, 40, 0, 0, Math.PI * 2);
      c.stroke();
      c.font = '700 40px Inter';
      c.textAlign = 'center';
      c.fillText('?', x + 60, 205);
    }
    c.font = '900 64px Inter';
    c.textAlign = 'left';
    c.fillText('YES = NO ?', 60, 90);
  });
}

// ---------------------------------------------------------------- the Buick: a 1958 two-tone hardtop, left-hand drive
export interface Car {
  group: THREE.Group;
  wheels: THREE.Group[];
  steer: THREE.Group;
  clockH: THREE.Object3D;
  clockM: THREE.Object3D;
  /** seat spots in the car's own frame (forward +x, right +z) */
  seat: { driver: THREE.Vector3; front2: THREE.Vector3; back1: THREE.Vector3; back2: THREE.Vector3 };
  /** the dashboard clock's centre in the car's frame, and the plate's */
  dashClock: THREE.Vector3;
  plate: THREE.Vector3;
  set(p: THREE.Vector3, yaw: number, roll: number, steerA?: number): void;
  at(local: THREE.Vector3): THREE.Vector3;
}
function buildCar(scene: THREE.Scene): Car {
  const g = new THREE.Group();
  scene.add(g);
  const teal = flat('#3fb8b0', 0.3, 0.2);
  const cream = flat('#fbf6ea', 0.3, 0.1);
  const chrome = flat('#e6eaee', 0.15, 0.95);
  const black = flat('#16161a', 0.5, 0.1);
  const seatM = flat('#d8443a', 0.6);
  // the lower body, the hood and the trunk
  box(5.2, 0.62, 1.96, teal, g, 0, 0.72, 0);
  box(1.5, 0.16, 1.9, teal, g, 1.75, 1.1, 0); // hood
  box(1.3, 0.16, 1.9, teal, g, -1.9, 1.1, 0); // trunk deck
  // a cream sweep along each side
  for (const z of [0.99, -0.99]) box(3.6, 0.16, 0.02, cream, g, -0.3, 0.86, z);
  // the doors' top line, round the cabin
  for (const z of [0.93, -0.93]) box(2.4, 0.18, 0.1, teal, g, -0.3, 1.12, z);
  // the roof, cream, on thin chrome pillars (no glass: the four inside stay in plain sight)
  box(2.0, 0.1, 1.84, cream, g, -0.5, 1.92, 0);
  for (const [x, z] of [[0.62, 0.86], [0.62, -0.86], [-1.45, 0.86], [-1.45, -0.86]]) {
    const p = box(0.07, 0.85, 0.07, chrome, g, x, 1.5, z);
    p.rotation.z = x > 0 ? 0.35 : -0.3;
  }
  // the fins
  for (const z of [0.86, -0.86]) {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.lineTo(1.4, 0);
    sh.lineTo(1.5, 0.38);
    sh.quadraticCurveTo(0.6, 0.16, 0, 0.1);
    sh.closePath();
    const fg = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false });
    fg.translate(0, 0, -0.04);
    const f = mesh(fg, teal, g, -2.6, 1.08, z);
    f.rotation.y = Math.PI;
    f.position.x = -1.1;
    // a red tail light at the fin's end
    box(0.06, 0.16, 0.12, flat('#e8302a', 0.3, 0, '#c8201a', 0.6), g, -2.62, 1.0, z);
  }
  // the grille: chrome bars, a heavy bumper, round headlights
  box(0.06, 0.38, 1.6, chrome, g, 2.62, 0.78, 0);
  for (let i = 0; i < 5; i++) box(0.07, 0.03, 1.5, black, g, 2.64, 0.64 + i * 0.07, 0);
  box(0.22, 0.16, 2.06, chrome, g, 2.7, 0.48, 0);
  box(0.22, 0.16, 2.06, chrome, g, -2.66, 0.5, 0);
  for (const z of [0.72, -0.72]) {
    const l = new THREE.CylinderGeometry(0.16, 0.16, 0.12, 20);
    l.rotateZ(Math.PI / 2);
    mesh(l, chrome, g, 2.6, 0.98, z);
    const lens = new THREE.CircleGeometry(0.12, 20);
    lens.rotateY(Math.PI / 2);
    mesh(lens, flat('#fff6d8', 0.1, 0, '#ffeec0', 0.5), g, 2.67, 0.98, z, false);
  }
  // the plate on the back bumper: TEXAS 1958
  const plateTex = signTex([['TEXAS', 0.3, '#c8202e'], ['1958', 0.5]], '#f8f2dc', '#1a1418', 512, 256);
  const pl = panel(0.5, 0.25, texMat(plateTex, 0.5), g, -2.785, 0.72, 0, -Math.PI / 2);
  pl.castShadow = false;
  // the BUICK letters on the hood's nose
  const bt = signTex([['BUICK', 0.9]], '#3fb8b0', '#fbf6ea', 512, 128, false);
  panel(0.6, 0.15, texMat(bt, 0.4), g, 2.64, 1.06, 0, Math.PI / 2);
  // the seats: two benches
  box(0.6, 0.18, 1.7, seatM, g, 0.15, 0.95, 0);
  box(0.14, 0.55, 1.7, seatM, g, -0.18, 1.2, 0);
  box(0.6, 0.18, 1.7, seatM, g, -1.15, 0.95, 0);
  box(0.14, 0.55, 1.7, seatM, g, -1.5, 1.2, 0);
  // the dashboard, with its face turned to the people (towards -x)
  box(0.35, 0.3, 1.86, cream, g, 1.0, 1.08, 0);
  panel(1.8, 0.45, texMat(dashTex(), 0.5), g, 0.82, 1.22, 0, -Math.PI / 2);
  const dashClock = V(0.81, 1.22, 0.33); // the clock on the dash texture (x 700 of 1024 across 1.8 m, seen from the seats)
  const clockH = new THREE.Group();
  const clockM = new THREE.Group();
  for (const [h, len, w] of [[clockH, 0.045, 0.012], [clockM, 0.065, 0.008]] as [THREE.Group, number, number][]) {
    h.position.copy(dashClock).add(V(-0.01, 0, 0));
    h.rotation.set(0, -Math.PI / 2, 0);
    const hb = box(w, len, 0.005, black, h, 0, len / 2, 0, false);
    hb.castShadow = false;
    g.add(h);
  }
  // the windscreen's chrome frame
  box(0.05, 0.05, 1.8, chrome, g, 0.95, 1.25, 0);
  // the steering wheel in front of the left seat
  const tiltG = new THREE.Group();
  tiltG.position.set(0.62, 1.1, -0.45); // low and flat, clear of the faces through the windscreen
  tiltG.rotation.z = 0.95;
  g.add(tiltG);
  const steer = new THREE.Group();
  tiltG.add(steer);
  const rim = new THREE.TorusGeometry(0.2, 0.02, 10, 32);
  rim.rotateY(Math.PI / 2);
  mesh(rim, cream, steer);
  for (let i = 0; i < 2; i++) {
    const sp = box(0.02, 0.38, 0.02, chrome, steer, 0, 0, 0);
    sp.rotation.x = (i / 2) * Math.PI;
  }
  // wheels: black tyres with whitewalls and chrome caps
  const wheels: THREE.Group[] = [];
  for (const [x, z] of [[1.6, 0.92], [1.6, -0.92], [-1.6, 0.92], [-1.6, -0.92]]) {
    const w = new THREE.Group();
    w.position.set(x, 0.38, z);
    g.add(w);
    mesh(new THREE.TorusGeometry(0.3, 0.09, 10, 28), black, w);
    const ww = mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 28), cream, w);
    ww.position.z = z > 0 ? 0.06 : -0.06;
    const hub = new THREE.CylinderGeometry(0.15, 0.15, 0.2, 18);
    hub.rotateX(Math.PI / 2);
    mesh(hub, chrome, w);
    for (let i = 0; i < 3; i++) {
      const s = box(0.03, 0.42, 0.03, chrome, w, 0, 0, z > 0 ? 0.08 : -0.08);
      s.rotation.z = (i / 3) * Math.PI;
    }
    wheels.push(w);
  }
  const seat = { driver: V(0.18, 0.3, -0.45), front2: V(0.18, 0.3, 0.45), back1: V(-1.12, 0.3, -0.45), back2: V(-1.12, 0.3, 0.45) };
  return {
    group: g,
    wheels,
    steer,
    clockH,
    clockM,
    seat,
    dashClock,
    plate: V(-2.79, 0.72, 0),
    set(p, yaw, roll, steerA = 0) {
      g.position.copy(p);
      g.rotation.set(0, yaw, 0);
      for (const w of wheels) w.rotation.z = -roll / 0.38;
      steer.rotation.x = steerA;
    },
    at(local) {
      return local.clone().applyQuaternion(g.quaternion).add(g.position);
    },
  };
}

/** The car on the highway: s metres from z = -150, heading +z in the right lane. */
export function roadPath(s: number): { p: THREE.Vector3; yaw: number } {
  return { p: V(LANE_X, 0, -150 + s), yaw: -Math.PI / 2 };
}

// ---------------------------------------------------------------- the world
export interface World {
  car: Car;
  flags: { mesh: THREE.Mesh; base: Float32Array; len: number }[];
  fanBlades: THREE.Group;
  windWheel: THREE.Group;
  thermoCol: THREE.Mesh;
  storm: PuffSystem;
  roadDust: PuffSystem;
  carDust: PuffSystem;
  sun: THREE.Sprite;
  fly: THREE.Group;
  steam: PuffSystem;
  tile: THREE.Mesh;
  ice: THREE.Mesh[];
  /** the thermometer's red column, 0 to 50 degrees */
  setTemp(c: number): void;
  tick(t: number): void;
}

function glowSprite(color: string, size: number, core = 'rgba(255,250,230,1)') {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, core);
  g.addColorStop(0.16, core);
  g.addColorStop(0.2, 'rgba(255,230,150,0.85)');
  g.addColorStop(0.5, 'rgba(255,190,90,0.22)');
  g.addColorStop(1, 'rgba(255,160,60,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  const m = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), color: new THREE.Color(color), depthWrite: false, transparent: true, fog: false });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  s.layers.set(1);
  s.renderOrder = -5;
  s.visible = false;
  return s;
}

/** dust: soft tan puffs drifting with the wind */
function dustPuffs(origin: THREE.Vector3, spread: THREE.Vector3, n: number, t0: number, t1: number, size: number, wind: THREE.Vector3, seed: number, life = 6): Puff[] {
  const r = rng(seed);
  const out: Puff[] = [];
  for (let i = 0; i < n; i++) {
    out.push({
      birth: t0 + r() * (t1 - t0),
      life: life * (0.7 + r() * 0.6),
      origin: origin.clone().add(V((r() - 0.5) * spread.x, r() * spread.y, (r() - 0.5) * spread.z)),
      dir: V(r() - 0.5, 0.3 + r() * 0.4, r() - 0.5).normalize(),
      dist: size * 0.5,
      expand: 1.5,
      rise: 0.15 + r() * 0.3,
      buoy: 0.02,
      size: size * (0.6 + r() * 0.7),
      grow: 0.8,
      heat0: 0,
      cool: 1,
      spin: V(r(), r(), r()),
      shade: 0.85 + r() * 0.25,
      wind: wind.clone().multiplyScalar(0.8 + r() * 0.4),
    });
  }
  return out;
}

function tree(parent: THREE.Object3D, x: number, z: number, s = 1) {
  const trunk = flat('#6a4a32', 0.9);
  const leaf = flat(R() < 0.5 ? '#7fa84a' : '#8fb85a', 0.85);
  const t = box(0.28 * s, 2.2 * s, 0.28 * s, trunk, parent, x, 1.1 * s, z);
  t.rotation.z = (R() - 0.5) * 0.3;
  for (let i = 0; i < 5; i++) {
    const b = mesh(new THREE.IcosahedronGeometry(1, 1), leaf, parent, x + (R() - 0.5) * 2.2 * s, (2.4 + R() * 0.9) * s, z + (R() - 0.5) * 2.2 * s);
    b.scale.set((1.0 + R() * 0.6) * s, (0.6 + R() * 0.3) * s, (1.0 + R() * 0.6) * s);
  }
}
function cactus(parent: THREE.Object3D, x: number, z: number, s = 1) {
  const m = flat('#4f9a5a', 0.7);
  const body = new THREE.CapsuleGeometry(0.28 * s, 1.6 * s, 4, 10);
  mesh(body, m, parent, x, 1.1 * s, z);
  for (const side of [-1, 1]) {
    const arm = mesh(new THREE.CapsuleGeometry(0.18 * s, 0.6 * s, 4, 8), m, parent, x + side * 0.5 * s, (1.2 + R() * 0.4) * s, z);
    arm.rotation.z = 0;
    const elbow = mesh(new THREE.CapsuleGeometry(0.17 * s, 0.25 * s, 4, 8), m, parent, x + side * 0.3 * s, (0.9 + R() * 0.2) * s, z);
    elbow.rotation.z = Math.PI / 2;
  }
}
function mesa(parent: THREE.Object3D, x: number, z: number, w: number, h: number, d: number) {
  const g = new THREE.CylinderGeometry(w * 0.42, w * 0.55, h, 7, 1);
  const m = mesh(g, paint('stone', { base: '#efe8da', seed: 21, tint: '#d88a5a', grime: 0, scale: 4 }), parent, x, h / 2, z, false);
  m.scale.z = d / w;
  m.rotation.y = R() * 3;
  const cap = mesh(new THREE.CylinderGeometry(w * 0.44, w * 0.42, h * 0.08, 7, 1), flat('#e8a874', 0.9), parent, x, h + h * 0.03, z, false);
  cap.scale.z = d / w;
  cap.rotation.y = m.rotation.y;
}

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const flags: World['flags'] = [];
  const addFlag = (parent: THREE.Object3D, p: THREE.Vector3, w: number, h: number, ry: number, tex: THREE.Texture) => {
    const g = new THREE.PlaneGeometry(w, h, 16, 6);
    g.translate(w / 2, 0, 0);
    const m = mesh(g, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.85 }), parent, p.x, p.y, p.z, true);
    m.rotation.y = ry;
    flags.push({ mesh: m, base: Float32Array.from((g.attributes.position as THREE.BufferAttribute).array as Float32Array), len: w });
  };
  const sand = paint('stone', { base: '#efe8da', seed: 31, tint: '#ecc48c', grime: 0, bump: 0.6, scale: 3 });
  const wood = paint('wood', { base: '#f4ecdc', seed: 41, tint: '#f6efe2', grime: 0, rotate: true });
  const woodDark = paint('wood', { base: '#c89a6a', seed: 42, tint: '#a8784c', grime: 0 });
  const white = flat('#fbf8f0', 0.7);

  // ================================================================ THE PORCH
  const porch = new THREE.Group();
  root.add(porch);
  ground(500, 500, sand, porch, 0, 0, 0);
  // the house: clapboard walls, a tin roof, the porch across the front
  box(13, 3.4, 8, wood, porch, 0, DECK + 1.7, -4);
  box(13.2, 0.5, 8.2, flat('#b8a088', 0.9), porch, 0, 0.25, -4); // foundation
  {
    const sh = new THREE.Shape();
    sh.moveTo(-7.2, 0);
    sh.lineTo(7.2, 0);
    sh.lineTo(0, 2.8);
    sh.closePath();
    const rg = new THREE.ExtrudeGeometry(sh, { depth: 9.2, bevelEnabled: false });
    rg.translate(0, 0, -9.2 + 0.6);
    mesh(rg, flat('#5f9a8a', 0.5, 0.3), porch, 0, DECK + 3.4, -4.0 + 4);
    mesh(new THREE.BoxGeometry(14.4, 0.2, 0.3), white, porch, 0, DECK + 3.42, 0.6);
    box(0.8, 1.6, 0.8, flat('#b84a3a', 0.8), porch, 3.5, DECK + 4.8, -5); // the chimney
  }
  // windows and the screen door on the front wall
  const shutter = flat('#3f7ab8', 0.6);
  for (const x of [-4.2, 4.2]) {
    box(1.5, 1.6, 0.12, white, porch, x, DECK + 1.75, 0.04);
    box(1.2, 1.3, 0.14, flat('#2b4a6e', 0.15, 0.3), porch, x, DECK + 1.75, 0.04);
    for (const s of [-1, 1]) box(0.5, 1.7, 0.08, shutter, porch, x + s * 1.05, DECK + 1.75, 0.08);
  }
  box(1.2, 2.3, 0.12, flat('#e8d8b8', 0.7), porch, -1.0, DECK + 1.15, 0.04);
  box(1.0, 2.1, 0.14, flat('#6a5a4a', 0.8), porch, -1.0, DECK + 1.1, 0.05);
  // the deck, the porch roof on posts, rails at the ends, the steps
  box(13, DECK, 4.4, woodDark, porch, 0, DECK / 2, 2.2);
  box(13.6, 0.14, 4.9, flat('#5f9a8a', 0.5, 0.3), porch, 0, 3.55, 2.3).rotation.x = 0.06;
  for (const x of [-5.8, -2.2, 2.2, 5.8]) box(0.22, 3.1, 0.22, white, porch, x, DECK + 1.55, 4.0);
  for (const x of [-6.4, 6.4]) {
    box(0.08, 0.08, 4.0, white, porch, x, DECK + 0.9, 2.1);
    for (let z = 0.4; z < 4; z += 0.35) box(0.05, 0.9, 0.05, white, porch, x, DECK + 0.45, z);
  }
  for (let i = 0; i < 3; i++) box(2.4, 0.17, 0.35, woodDark, porch, 0, DECK - 0.085 - i * 0.17, 4.55 + i * 0.35);
  // the thermometer on the corner post, facing the yard
  const thermo = panel(0.28, 1.12, texMat(thermoTex(), 0.6), porch, THERMO.x, THERMO.y, THERMO.z);
  thermo.castShadow = false;
  const colG = new THREE.BoxGeometry(0.03, 1, 0.01);
  colG.translate(0, 0.5, 0);
  const thermoCol = mesh(colG, flat('#d8202a', 0.4, 0, '#a8101a', 0.3), porch, THERMO.x + 0.091, THERMO.y - 0.47, THERMO.z + 0.006, false);
  // the table: a red gingham cloth, four chairs behind it
  const cloth = texMat(ginghamTex(), 0.85);
  box(2.9, 0.06, 1.25, cloth, porch, TABLE.x, TABLE.y - 0.03, TABLE.z);
  box(2.95, 0.22, 0.02, cloth, porch, TABLE.x, TABLE.y - 0.14, TABLE.z + 0.63);
  for (const [x, z] of [[-1.3, 1.45], [1.3, 1.45], [-1.3, 2.45], [1.3, 2.45]]) box(0.07, 0.74, 0.07, woodDark, porch, x, DECK + 0.37, z);
  for (const p of Object.values(SEATS)) {
    box(0.06, 1.0, 0.5, woodDark, porch, p.x, DECK + 0.65, p.z - 0.32).rotation.y = Math.PI / 2;
    box(0.5, 0.06, 0.06, woodDark, porch, p.x, DECK + 1.12, p.z - 0.32);
  }
  // the dominoes: a line of tiles snaking over the cloth, and one in hand (moved by the film)
  const dotTex = canvasTexture(64, 128, (c) => {
    c.fillStyle = '#fbf8f0';
    c.fillRect(0, 0, 64, 128);
    c.fillStyle = '#1a1418';
    c.fillRect(4, 62, 56, 4);
    for (const [x, y] of [[16, 20], [48, 44], [32, 32], [16, 84], [48, 84], [16, 108], [48, 108]]) {
      c.beginPath();
      c.arc(x, y, 7, 0, Math.PI * 2);
      c.fill();
    }
  });
  const domM = texMat(dotTex, 0.4);
  const tileG = new THREE.BoxGeometry(0.06, 0.02, 0.12);
  const tops = (g: THREE.BoxGeometry) => {
    // every face shows the dots; enough for a cartoon tile
    return g;
  };
  for (let i = 0; i < 9; i++) {
    const a = i < 5 ? 0 : Math.PI / 2;
    const x = DOMINO.x - 0.9 + (i < 5 ? i * 0.13 : 0.6 + (i - 5) * 0.0);
    const z = DOMINO.z + (i < 5 ? 0 : (i - 4) * 0.13) - 0.1;
    const t = mesh(tops(tileG), domM, porch, x, DOMINO.y, z);
    t.rotation.y = a + Math.PI / 2;
  }
  const tile = mesh(tileG, domM, porch, DOMINO.x, DOMINO.y, DOMINO.z);
  // the lemonade: a sweating glass pitcher, ice, four glasses
  const glassM = new THREE.MeshStandardMaterial({ color: '#f8f0a0', roughness: 0.1, metalness: 0.0, transparent: true, opacity: 0.8 });
  mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.34, 20), glassM, porch, PITCHER.x, PITCHER.y + 0.17, PITCHER.z);
  const handle = mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 16, Math.PI), flat('#fbf8f0', 0.2), porch, PITCHER.x + 0.13, PITCHER.y + 0.2, PITCHER.z);
  handle.rotation.z = -Math.PI / 2;
  const ice: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) ice.push(box(0.05, 0.05, 0.05, flat('#eaf8ff', 0.1), porch, PITCHER.x + (i % 2) * 0.04 - 0.02, PITCHER.y + 0.3, PITCHER.z + (i > 1 ? 0.03 : -0.03), false));
  const lemon = flat('#f2d23a', 0.5);
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 16), lemon, porch, PITCHER.x + 0.05, PITCHER.y + 0.345, PITCHER.z).rotation.z = 0.3;
  for (const p of Object.values(SEATS)) mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.12, 14), glassM, porch, p.x + 0.2, TABLE.y + 0.06, TABLE.z - 0.35);
  // the fan: a round base, a pole, a motor, a wire cage and three blades turned towards the table
  const fanG = new THREE.Group();
  fanG.position.copy(FAN);
  fanG.rotation.y = -Math.PI / 2 - 0.5; // facing -x, a little towards the camera
  porch.add(fanG);
  const fanM = flat('#4fb8a8', 0.35, 0.3);
  mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.06, 24), fanM, fanG, 0, 0.03, 0);
  mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.25, 10), flat('#e6eaee', 0.2, 0.9), fanG, 0, 0.65, 0);
  const motor = mesh(new THREE.CapsuleGeometry(0.09, 0.14, 4, 12), fanM, fanG, 0, 1.35, -0.08);
  motor.rotation.x = Math.PI / 2;
  const cageM = flat('#e6eaee', 0.2, 0.9);
  for (let i = 0; i < 3; i++) mesh(new THREE.TorusGeometry(0.11 + i * 0.1, 0.006, 4, 32), cageM, fanG, 0, 1.35, 0.07 + (i === 2 ? 0 : 0.02));
  for (let i = 0; i < 8; i++) {
    const sp = box(0.006, 0.6, 0.006, cageM, fanG, 0, 1.35, 0.095);
    sp.rotation.z = (i / 8) * Math.PI;
  }
  const fanBlades = new THREE.Group();
  fanBlades.position.set(0, 1.35, 0.05);
  fanG.add(fanBlades);
  for (let i = 0; i < 3; i++) {
    const b = mesh(new THREE.SphereGeometry(0.12, 12, 8), flat('#f2d23a', 0.4), fanBlades, 0, 0, 0);
    b.scale.set(0.55, 1.2, 0.12);
    b.position.set(Math.sin((i / 3) * Math.PI * 2) * 0.13, Math.cos((i / 3) * Math.PI * 2) * 0.13, 0);
    b.rotation.z = -(i / 3) * Math.PI * 2;
  }
  // the yard: the windmill, mesquite, prickly pear, a fence, the flagpole, the drive out to the road
  const windWheel = new THREE.Group();
  {
    const W0 = WINDMILL;
    const steel = flat('#c8ccd2', 0.4, 0.6);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const l = box(0.12, 11, 0.12, steel, porch, W0.x + sx * 0.9, 5.4, W0.z + sz * 0.9);
      l.rotation.set(sz * 0.08, 0, -sx * 0.08);
    }
    for (let y = 2; y < 10; y += 2) {
      const w = 2.0 - y * 0.16;
      box(w, 0.06, 0.06, steel, porch, W0.x, y, W0.z + w / 2);
      box(w, 0.06, 0.06, steel, porch, W0.x, y, W0.z - w / 2);
    }
    windWheel.position.set(W0.x, 11.2, W0.z + 0.4);
    porch.add(windWheel);
    for (let i = 0; i < 16; i++) {
      const b = box(0.32, 1.7, 0.03, flat(i % 2 ? '#e8302a' : '#fbf8f0', 0.5), windWheel, 0, 0, 0);
      b.geometry.translate(0, 1.05, 0);
      b.rotation.z = (i / 16) * Math.PI * 2;
      b.rotation.y = 0.3;
    }
    box(0.6, 0.5, 2.2, steel, porch, W0.x, 11.2, W0.z - 1.2);
    box(0.04, 1.3, 1.6, flat('#e8302a', 0.5), porch, W0.x, 11.3, W0.z - 2.6);
    mesh(new THREE.CylinderGeometry(1.6, 1.6, 1.2, 20), flat('#a8b0b8', 0.4, 0.6), porch, W0.x + 4, 0.6, W0.z + 1); // the stock tank
  }
  for (const [x, z, s] of [[-11, -6, 1.2], [-14, 4, 1], [11, -2, 0.9], [-20, -18, 1.4], [22, 6, 1.1], [-6, 16, 0.8], [26, -20, 1.3]]) tree(porch, x, z, s);
  for (const [x, z, s] of [[-8, 10, 0.8], [5, 14, 0.7], [16, 12, 1], [-16, 13, 0.9], [12, 22, 0.8]]) cactus(porch, x, z, s);
  for (let x = -40; x <= 40; x += 2.5) box(0.12, 1.2, 0.12, woodDark, porch, x, 0.6, 19);
  box(80, 0.06, 0.04, woodDark, porch, 0, 1.0, 19);
  box(80, 0.06, 0.04, woodDark, porch, 0, 0.6, 19);
  box(0.1, 7, 0.1, flat('#e6eaee', 0.2, 0.9), porch, -9, 3.5, 6);
  addFlag(porch, V(-9, 6.3, 6), 1.8, 1.2, 0, texasFlag());
  ground(4, 20, paint('stone', { base: '#efe8da', seed: 32, tint: '#d8a870', grime: 0, scale: 3 }), porch, 6, 0.01, 14);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    mesa(porch, Math.cos(a) * (170 + R() * 60), Math.sin(a) * (170 + R() * 60), 40 + R() * 40, 14 + R() * 18, 30 + R() * 30);
  }

  // ================================================================ THE ROAD
  const road = new THREE.Group();
  root.add(road);
  ground(700, 900, sand, road, ROAD_X, -0.02, 0);
  const asphalt = texMat(roadTex(), 0.9);
  ground(7.5, 900, asphalt, road, ROAD_X, 0.01, 0);
  ground(2.5, 900, flat('#d8b07a', 0.95), road, ROAD_X + 5, 0.005, 0);
  ground(2.5, 900, flat('#d8b07a', 0.95), road, ROAD_X - 5, 0.005, 0);
  // telephone poles and their wire
  const poleM = flat('#7a5a40', 0.9);
  for (let z = -400; z < 400; z += 28) {
    box(0.22, 8, 0.22, poleM, road, ROAD_X + 8, 4, z);
    box(1.8, 0.14, 0.14, poleM, road, ROAD_X + 8, 7.4, z);
  }
  for (const dx of [-0.75, 0.75]) {
    const pts: THREE.Vector3[] = [];
    for (let z = -400; z <= 400; z += 7) pts.push(V(ROAD_X + 8 + dx, 7.55 - 0.45 * Math.sin((((z + 400) % 28) / 28) * Math.PI), z));
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 600, 0.015, 4), flat('#2a2a2a', 0.5), road, 0, 0, 0, false);
  }
  for (let i = 0; i < 60; i++) cactus(road, ROAD_X + (R() < 0.5 ? -1 : 1) * (12 + R() * 70), -380 + R() * 760, 0.7 + R() * 0.8);
  for (let i = 0; i < 12; i++) {
    const s = R() < 0.5 ? -1 : 1;
    mesa(road, ROAD_X + s * (120 + R() * 100), -400 + i * 70 + R() * 30, 50 + R() * 50, 18 + R() * 24, 30 + R() * 40);
  }
  // the roadside boards: each a group facing +z, turned to the oncoming traffic
  const board = (at: THREE.Vector3, ry: number) => {
    const g = new THREE.Group();
    g.position.copy(at);
    g.rotation.y = ry;
    road.add(g);
    return g;
  };
  const steelM = flat('#c8ccd2', 0.3, 0.7);
  // the green highway sign: ABILENE 85 km
  {
    const g = board(SIGN85, SIGN_RY);
    const sg = signTex([['ABILENE', 0.42], ['85 km', 0.36]], '#1f7a4a', '#ffffff', 1024, 640);
    for (const dx of [-1.3, 1.3]) box(0.14, 4.2, 0.14, steelM, g, dx, 2.1, -0.1);
    box(4.0, 2.5, 0.06, steelM, g, 0, 3.6, -0.06);
    panel(4.0, 2.5, texMat(sg, 0.5), g, 0, 3.6, -0.02).castShadow = true;
  }
  // the antacid billboard: a bottle, flames and "HEARTBURN?"
  {
    const g = board(BILLBOARD, BOARD_RY);
    const bb = canvasTexture(1536, 768, (c) => {
      c.fillStyle = '#ffd84a';
      c.fillRect(0, 0, 1536, 768);
      c.fillStyle = '#e8302a';
      c.font = '900 150px Inter';
      c.textAlign = 'left';
      c.fillText('HEARTBURN?', 560, 250);
      c.fillStyle = '#1a1418';
      c.font = '900 92px Inter';
      c.fillText('ONE SIP', 600, 420);
      c.fillText('AND IT\u2019S GONE!', 600, 530);
      for (let i = 0; i < 5; i++) {
        const x = 640 + i * 150;
        c.fillStyle = i % 2 ? '#ff8a1a' : '#e8302a';
        c.beginPath();
        c.moveTo(x - 50, 720);
        c.quadraticCurveTo(x - 60, 640, x, 580);
        c.quadraticCurveTo(x + 60, 640, x + 50, 720);
        c.fill();
      }
      c.fillStyle = '#ff6fa8';
      c.beginPath();
      c.roundRect(150, 220, 300, 480, 60);
      c.fill();
      c.fillRect(240, 120, 120, 120);
      c.fillStyle = '#ffffff';
      c.fillRect(220, 90, 160, 50);
      c.beginPath();
      c.roundRect(180, 360, 240, 180, 20);
      c.fill();
      c.fillStyle = '#e8302a';
      c.font = '900 64px Inter';
      c.textAlign = 'center';
      c.fillText('ANTI', 300, 435);
      c.fillText('ACID', 300, 505);
      c.strokeStyle = '#1a1418';
      c.lineWidth = 14;
      c.strokeRect(7, 7, 1522, 754);
    });
    for (const dx of [-3, 3]) box(0.3, 6, 0.3, poleM, g, dx, 3, -0.3);
    box(8.4, 4.3, 0.25, white, g, 0, 6.6, -0.15);
    panel(8.2, 4.1, texMat(bb, 0.6), g, 0, 6.6, 0.0);
  }
  // the city-limits sign, and a water tower beyond it
  {
    const g = board(TOWN, SIGN_RY);
    const cs = signTex([['ABILENE', 0.42], ['CITY LIMIT', 0.24]], '#ffffff', '#1a1418', 1024, 640);
    for (const dx of [-1.0, 1.0]) box(0.12, 3.6, 0.12, steelM, g, dx, 1.8, -0.1);
    box(3.0, 1.9, 0.06, steelM, g, 0, 3.0, -0.06);
    panel(3.0, 1.9, texMat(cs, 0.5), g, 0, 3.0, -0.02);
    mesh(new THREE.CylinderGeometry(3, 3, 3.2, 20), flat('#c8ccd2', 0.4, 0.6), road, ROAD_X - 30, 15, TOWN.z + 50);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.25, 14, 0.25, flat('#a8b0b8', 0.4, 0.6), road, ROAD_X - 30 + sx * 2, 7, TOWN.z + 50 + sz * 2);
  }

  // ================================================================ THE CAFETERIA
  const cafe = new THREE.Group();
  root.add(cafe);
  {
    const C = CAFE;
    ground(14, 10, texMat(checkerTex(), 0.4), cafe, C.x, 0, C.z);
    const wall = flat('#bfe2c8', 0.8);
    box(14, 4, 0.2, wall, cafe, C.x, 2, C.z - 5);
    box(0.2, 4, 10, wall, cafe, C.x - 7, 2, C.z);
    box(0.2, 4, 10, wall, cafe, C.x + 7, 2, C.z);
    box(14, 1.0, 0.22, flat('#f4efe2', 0.7), cafe, C.x, 0.5, C.z - 4.98); // a wainscot
    box(14, 0.2, 10, flat('#f8f6f0', 0.9), cafe, C.x, 4.1, C.z);
    // the neon sign over the counter
    const neon = signTex([['CAFETERIA', 0.5]], '#2a1830', '#ff6fb8', 1024, 256, true);
    panel(5.2, 1.3, texMat(neon, 0.4, 1.4), cafe, C.x, 3.1, C.z - 4.88);
    // the steam counter: chrome trays of food under a sneeze guard
    box(8, 1.0, 1.0, flat('#d8dde2', 0.25, 0.8), cafe, C.x, 0.5, C.z - 3.6);
    const foods = ['#9a9a7a', '#c8b47a', '#7a8a5a', '#b8a090', '#a8a8a0'];
    for (let i = 0; i < 5; i++) {
      box(1.3, 0.08, 0.7, flat('#c8ccd2', 0.2, 0.9), cafe, C.x - 3 + i * 1.5, 1.02, C.z - 3.6);
      const lump = mesh(new THREE.SphereGeometry(0.4, 12, 8), flat(foods[i], 0.9), cafe, C.x - 3 + i * 1.5, 1.05, C.z - 3.6);
      lump.scale.set(1.4, 0.25, 0.8);
    }
    box(8, 0.04, 0.5, new THREE.MeshStandardMaterial({ color: '#e8f8ff', transparent: true, opacity: 0.3, roughness: 0.05 }), cafe, C.x, 1.55, C.z - 3.4, false).rotation.x = -0.5;
    // the table, the plate of grey food, a fork, a glass of water
    box(1.4, 0.06, 0.9, flat('#f2c84a', 0.5), cafe, PLATE.x, PLATE.y - 0.04, PLATE.z);
    box(0.08, 0.74, 0.08, flat('#d8dde2', 0.25, 0.8), cafe, PLATE.x, 0.37, PLATE.z);
    mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.03, 28), white, cafe, PLATE.x, PLATE.y, PLATE.z);
    const mush = mesh(new THREE.SphereGeometry(0.1, 14, 10), flat('#9a9a82', 0.95), cafe, PLATE.x - 0.03, PLATE.y + 0.02, PLATE.z);
    mush.scale.set(1.2, 0.45, 1.0);
    const peas = mesh(new THREE.SphereGeometry(0.06, 12, 8), flat('#7a8a4a', 0.9), cafe, PLATE.x + 0.09, PLATE.y + 0.02, PLATE.z + 0.04);
    peas.scale.set(1, 0.4, 1);
    const meat = mesh(new THREE.BoxGeometry(0.11, 0.035, 0.08), flat('#8a6a5a', 0.95), cafe, PLATE.x + 0.04, PLATE.y + 0.03, PLATE.z - 0.08);
    meat.rotation.y = 0.4;
    box(0.02, 0.005, 0.2, flat('#e6eaee', 0.2, 0.9), cafe, PLATE.x + 0.28, PLATE.y + 0.0, PLATE.z);
    mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.14, 14), new THREE.MeshStandardMaterial({ color: '#e0f4ff', transparent: true, opacity: 0.5, roughness: 0.05 }), cafe, PLATE.x - 0.3, PLATE.y + 0.07, PLATE.z - 0.15);
    // the front outside: a flat-roofed diner, the big sign on poles, a striped awning, the street
    const E = CAFE_EXT;
    ground(60, 40, sand, cafe, E.x, -0.01, E.z);
    ground(60, 8, asphalt, cafe, E.x, 0.0, E.z + 8);
    box(14, 4.2, 6, flat('#f4e6c8', 0.8), cafe, E.x, 2.1, E.z - 3);
    box(14.4, 0.4, 6.4, flat('#e8302a', 0.6), cafe, E.x, 4.3, E.z - 3);
    for (let i = 0; i < 4; i++) {
      box(2.2, 1.6, 0.1, flat('#2b4a6e', 0.15, 0.3), cafe, E.x - 4.5 + i * 3, 2.0, E.z + 0.01);
      box(2.6, 0.12, 1.2, flat(i % 2 ? '#fbf8f0' : '#e8302a', 0.7), cafe, E.x - 4.5 + i * 3, 3.2, E.z + 0.5).rotation.x = 0.35;
    }
    const big = signTex([['CAFETERIA', 0.34], ['EAT HERE', 0.25, '#e8302a']], '#fbf6ea', '#1f4a7a', 1024, 512);
    for (const dx of [-2.6, 2.6]) box(0.18, 3.4, 0.18, flat('#c8ccd2', 0.3, 0.7), cafe, E.x + dx, 6.0, E.z - 1.5);
    panel(6.2, 3.1, texMat(big, 0.5, 0.25), cafe, E.x, 7.6, E.z - 1.45);
    box(6.4, 3.3, 0.12, flat('#e8302a', 0.6), cafe, E.x, 7.6, E.z - 1.55);
  }

  // ================================================================ THE STUDY
  const study = new THREE.Group();
  root.add(study);
  {
    const S = STUDY;
    ground(10, 8, woodDark, study, S.x, 0, S.z);
    const wall = flat('#e8c89a', 0.85);
    box(10, 3.6, 0.2, wall, study, S.x, 1.8, S.z - 2.6);
    box(0.2, 3.6, 8, wall, study, S.x - 4, 1.8, S.z);
    // the chalkboard
    box(3.6, 1.9, 0.08, woodDark, study, S.x - 0.3, 2.1, S.z - 2.48);
    panel(3.4, 1.7, texMat(chalkTex(), 0.95), study, S.x - 0.3, 2.1, S.z - 2.43);
    // a bookcase
    box(1.6, 2.6, 0.5, woodDark, study, S.x + 2.6, 1.3, S.z - 2.25);
    const bc = ['#c8443a', '#3f7ab8', '#f2c84a', '#5a9a5a', '#8a5aa8'];
    for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) box(0.16, 0.42, 0.34, flat(bc[(r * 3 + i) % 5], 0.7), study, S.x + 2.0 + i * 0.19, 0.4 + r * 0.6, S.z - 2.1);
    // the desk, the typewriter with a page in it, the journal
    box(2.2, 0.08, 1.1, woodDark, study, S.x, 0.76, S.z + 0.4);
    for (const [dx, dz] of [[-1.0, -0.05], [1.0, -0.05], [-1.0, 0.85], [1.0, 0.85]]) box(0.08, 0.76, 0.08, woodDark, study, S.x + dx, 0.38, S.z + dz);
    const T0 = TYPEWRITER;
    box(0.5, 0.14, 0.4, flat('#2a2a34', 0.4, 0.3), study, T0.x, T0.y + 0.07, T0.z);
    box(0.56, 0.08, 0.1, flat('#2a2a34', 0.4, 0.3), study, T0.x, T0.y + 0.18, T0.z - 0.14);
    const page = canvasTexture(256, 340, (c) => {
      c.fillStyle = '#fbf8f0';
      c.fillRect(0, 0, 256, 340);
      c.fillStyle = '#1a1418';
      c.font = '700 22px Courier';
      c.textAlign = 'left';
      for (const [i, l] of ['THE ABILENE', 'PARADOX', '', 'It was a July', 'afternoon in', 'Coleman, Texas...'].entries()) c.fillText(l, 20, 40 + i * 30);
    });
    panel(0.3, 0.38, texMat(page, 0.9), study, T0.x, T0.y + 0.36, T0.z - 0.16).rotation.x = -0.2;
    for (let i = 0; i < 24; i++) mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 8), white, study, T0.x - 0.18 + (i % 8) * 0.05, T0.y + 0.15, T0.z + 0.05 + Math.floor(i / 8) * 0.05);
    // the journal keeps its 0..1 UVs (box() scales UVs to metres, which shows only a corner of the cover)
    const jr = mesh(new THREE.BoxGeometry(0.3, 0.012, 0.4), [flat('#f2e6c8', 0.8), flat('#f2e6c8', 0.8), texMat(journalTex(), 0.7), flat('#f2e6c8', 0.8), flat('#f2e6c8', 0.8), flat('#f2e6c8', 0.8)], study, JOURNAL.x, JOURNAL.y, JOURNAL.z, true);
    jr.rotation.y = -0.15;
    // a desk lamp
    mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.03, 16), flat('#2f6a4a', 0.4, 0.3), study, S.x + 0.8, 0.81, S.z + 0.1);
    box(0.03, 0.4, 0.03, flat('#c8a050', 0.3, 0.8), study, S.x + 0.8, 1.0, S.z + 0.1);
    mesh(new THREE.ConeGeometry(0.14, 0.18, 16, 1, true), flat('#2f6a4a', 0.4, 0.3), study, S.x + 0.72, 1.2, S.z + 0.2).rotation.z = 0.6;
  }

  // ================================================================ dust, the sun, the fly, the steam
  const car = buildCar(scene);
  // the storm: a wall of dust rolling across the plain past the porch, from the west (-x)
  const storm = new PuffSystem(dustPuffs(V(-60, 0, -30), V(30, 4, 70), 140, -6, 70, 7, V(5.5, 0.05, 0.6), 501, 18), '#d8b07a', 501);
  porch.add(storm.mesh);
  // the road's dust: drifting low across the highway all the way
  const roadDust = new PuffSystem(dustPuffs(V(ROAD_X - 90, 0, 0), V(40, 2, 760), 160, -10, 70, 5, V(2.2, 0.02, 0.3), 502, 18), '#dcb888', 502);
  road.add(roadDust.mesh);
  // the car's own trail of dust: placed by the film each frame (puffs born behind the car)
  const carDust = new PuffSystem(dustPuffs(V(0, 0, 0), V(1.8, 0.3, 0.6), 500, -2, 70, 0.8, V(0, 0.25, -14), 503, 1.4), '#e2c08e', 503);
  scene.add(carDust.mesh);
  const steam = new PuffSystem(dustPuffs(V(PLATE.x, PLATE.y + 0.05, PLATE.z), V(0.12, 0.02, 0.12), 18, -2, 70, 0.03, V(0, 0.02, 0), 504, 1.1), '#f4f0e8', 504);
  // (no steam: at macro distance its puffs read as white blobs over the plate)
  for (const p of [storm, roadDust, carDust, steam]) {
    p.mat.uniforms.uSun.value.copy(SUN_DIR);
    p.mat.uniforms.uSunCol.value.setRGB(0.75, 0.66, 0.52);
    p.mat.uniforms.uAmb.value.setRGB(0.62, 0.56, 0.5);
  }
  const sun = glowSprite('#fff4d0', 90);
  scene.add(sun);
  const fly = new THREE.Group();
  {
    const fb = mesh(new THREE.SphereGeometry(0.012, 10, 8), flat('#141416', 0.4), fly, 0, 0, 0, false);
    fb.scale.set(1.5, 1, 1);
    const wm = new THREE.MeshStandardMaterial({ color: '#d8f0ff', transparent: true, opacity: 0.6, roughness: 0.1 });
    for (const s of [-1, 1]) {
      const w = mesh(new THREE.CircleGeometry(0.012, 10), wm, fly, 0, 0.008, s * 0.01, false);
      w.rotation.x = -Math.PI / 2 + s * 0.4;
      w.scale.set(1.4, 0.7, 1);
    }
    fly.scale.setScalar(1.7); // big enough to read at the plate's new distance
    scene.add(fly);
  }
  const lampLight = new THREE.PointLight('#ffb366', 0, 0, 2);
  scene.add(lampLight);

  const world: World = {
    car,
    flags,
    fanBlades,
    windWheel,
    thermoCol,
    storm,
    roadDust,
    carDust,
    sun,
    fly,
    steam,
    tile,
    ice,
    setTemp(c: number) {
      // 0 degrees sits 0.43 m under the face's centre, 50 degrees 0.36 m over it (thermoTex's 430 and 70 of 512)
      const y0 = THERMO.y + (0.5 - 430 / 512) * 1.12;
      const y1 = THERMO.y + (0.5 - 70 / 512) * 1.12;
      const top = y0 + ((y1 - y0) * Math.max(0.5, c)) / 50;
      const bottom = THERMO.y - 0.47;
      thermoCol.position.y = bottom;
      thermoCol.scale.y = top - bottom;
    },
    tick(t: number) {
      fanBlades.rotation.z = -t * 22;
      windWheel.rotation.z = t * 1.6;
      for (const f of flags) {
        const pos = f.mesh.geometry.attributes.position as THREE.BufferAttribute;
        const a = pos.array as Float32Array;
        for (let i = 0; i < pos.count; i++) {
          const x = f.base[i * 3];
          const y = f.base[i * 3 + 1];
          const u = Math.max(0, x / f.len);
          a[i * 3 + 2] = f.base[i * 3 + 2] + Math.sin(u * 7 - t * 6 + y * 0.8) * 0.12 * u * f.len * 0.4;
        }
        pos.needsUpdate = true;
        f.mesh.geometry.computeVertexNormals();
      }
      storm.update(t);
      roadDust.update(t);
      steam.update(t);
    },
  };
  void lampLight;
  return world;
}
