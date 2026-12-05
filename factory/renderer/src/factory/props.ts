// The factory's prop library: generic, parametric, built from primitives in the house look (bright saturated paint,
// soft roughness, chunky simple shapes, the ink pass outlines them). Every builder returns a Group standing on y = 0,
// facing +z (the camera's usual side), with userData.size (its rough radius, metres) and userData.h (its height).
// Unknown types fall back to a labelled crate, so a job never fails on a prop name.
import * as THREE from 'three';
import { canvasTexture } from '../engine/paint';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, rough = 0.6, metal = 0, emissive?: string, ei = 0) {
  const key = `${color}|${rough}|${metal}|${emissive}|${ei}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    if (emissive) {
      m.emissive = new THREE.Color(emissive);
      m.emissiveIntensity = ei;
    }
    matCache.set(key, m);
  }
  return m;
}
function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  return o;
}
const box = (w: number, h: number, d: number, c: string | THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'string' ? mat(c) : c, x, y, z);
const cyl = (rt: number, rb: number, h: number, c: string | THREE.Material, x = 0, y = 0, z = 0, seg = 24) =>
  mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof c === 'string' ? mat(c) : c, x, y, z);
const sph = (r: number, c: string | THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(new THREE.SphereGeometry(r, 24, 16), typeof c === 'string' ? mat(c) : c, x, y, z);

export function isArabic(s: string) {
  return /[\u0600-\u06FF]/.test(s);
}

/** text on a plane (a stencil, a label, a screen's numbers): auto-fit, Arabic right-to-left, Cairo / Inter */
export function textPlane(text: string, w: number, h: number, o: { bg?: string; fg?: string; font?: string; pad?: number; border?: string; glow?: string } = {}) {
  const PX = 512;
  const cw = PX;
  const ch = Math.max(64, Math.round((PX * h) / w));
  const tex = canvasTexture(cw, ch, (c) => {
    if (o.bg) {
      c.fillStyle = o.bg;
      c.fillRect(0, 0, cw, ch);
    } else c.clearRect(0, 0, cw, ch);
    if (o.border) {
      c.strokeStyle = o.border;
      c.lineWidth = Math.max(6, ch * 0.05);
      c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, cw - c.lineWidth, ch - c.lineWidth);
    }
    fitText(c, text, cw, ch, o.fg ?? '#1a1414', o.font, o.pad ?? 0.1, o.glow);
  });
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: !o.bg, toneMapped: false });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  return p;
}

export function fitText(c: CanvasRenderingContext2D, text: string, cw: number, ch: number, fg: string, font?: string, pad = 0.1, glow?: string) {
  const ar = isArabic(text);
  const fam = font ?? (ar ? 'Cairo' : 'Inter');
  const lines = text.split('\n').slice(0, 3);
  let size = (ch * (1 - 2 * pad)) / lines.length / 1.15;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  (c as unknown as { direction: string }).direction = ar ? 'rtl' : 'ltr';
  const fit = () => {
    c.font = `900 ${size}px ${fam}`;
    return Math.max(...lines.map((l) => c.measureText(l).width));
  };
  while (fit() > cw * (1 - 2 * pad) && size > 8) size *= 0.92;
  c.fillStyle = fg;
  if (glow) {
    c.shadowColor = glow;
    c.shadowBlur = size * 0.35;
  }
  const lh = size * 1.15;
  lines.forEach((l, i) => c.fillText(l, cw / 2, ch / 2 + (i - (lines.length - 1) / 2) * lh + size * (ar ? 0.06 : 0.02)));
  c.shadowBlur = 0;
}

/** size: rough radius; h: height; fy: the height a camera aims at (default 55% of h); flat: seen best from above */
function finish(g: THREE.Group, size: number, h: number, fy?: number, flat = false) {
  g.userData.size = size;
  g.userData.h = h;
  g.userData.fy = fy ?? h * 0.55;
  g.userData.flat = flat;
  return g;
}

type Builder = (c: string | undefined, label: string | undefined) => THREE.Group;

const B: Record<string, Builder> = {
  crate: (c, label) => {
    const g = new THREE.Group();
    const wood = c ?? '#c98a45';
    g.add(box(0.7, 0.7, 0.7, wood, 0, 0.35, 0));
    for (const y of [0.06, 0.64]) g.add(box(0.74, 0.08, 0.74, '#8a5528', 0, y, 0));
    if (label) {
      const t = textPlane(label, 0.62, 0.3, { fg: '#2a1a10' });
      t.position.set(0, 0.36, 0.356);
      g.add(t);
    }
    return finish(g, 0.45, 0.7);
  },
  box: (c, label) => {
    const g = new THREE.Group();
    g.add(box(0.5, 0.36, 0.4, c ?? '#d9a86a', 0, 0.18, 0));
    g.add(box(0.52, 0.04, 0.12, '#c8a070', 0, 0.37, 0));
    if (label) {
      const t = textPlane(label, 0.44, 0.2, { fg: '#3a2a1a' });
      t.position.set(0, 0.18, 0.201);
      g.add(t);
    }
    return finish(g, 0.32, 0.38);
  },
  barrel: (c) => {
    const g = new THREE.Group();
    g.add(cyl(0.3, 0.3, 0.85, c ?? '#a0602e', 0, 0.425, 0));
    for (const y of [0.15, 0.7]) g.add(cyl(0.315, 0.315, 0.05, '#4a4a52', 0, y, 0));
    return finish(g, 0.4, 0.85);
  },
  table: (c) => {
    const g = new THREE.Group();
    g.add(box(1.6, 0.08, 0.9, c ?? '#b07840', 0, 0.78, 0));
    for (const [x, z] of [[-0.7, -0.35], [0.7, -0.35], [-0.7, 0.35], [0.7, 0.35]]) g.add(box(0.08, 0.76, 0.08, '#7a4f28', x, 0.38, z));
    return finish(g, 0.9, 0.82, 0.82, true);
  },
  desk: (c) => {
    const g = new THREE.Group();
    g.add(box(1.5, 0.07, 0.75, c ?? '#e8e2d6', 0, 0.76, 0));
    g.add(box(0.5, 0.72, 0.7, '#9aa6b8', -0.48, 0.36, 0));
    g.add(box(0.06, 0.72, 0.7, '#9aa6b8', 0.7, 0.36, 0));
    return finish(g, 0.85, 0.8, 0.8, true);
  },
  chair: (c) => {
    const g = new THREE.Group();
    const col = c ?? '#e2403a';
    g.add(box(0.48, 0.07, 0.48, col, 0, 0.46, 0));
    g.add(box(0.48, 0.55, 0.06, col, 0, 0.75, -0.21));
    for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) g.add(cyl(0.025, 0.025, 0.46, '#333', x, 0.23, z, 8));
    return finish(g, 0.4, 1.0);
  },
  computer: (c, label) => {
    const g = new THREE.Group();
    g.add(box(0.62, 0.42, 0.05, c ?? '#2a2f3a', 0, 0.36, 0));
    const s = textPlane(label ?? '', 0.56, 0.36, { bg: '#1e6fd0', fg: '#ffffff' });
    s.position.set(0, 0.36, 0.027);
    g.add(s);
    g.add(box(0.06, 0.16, 0.06, '#2a2f3a', 0, 0.08, 0));
    g.add(box(0.3, 0.02, 0.2, '#2a2f3a', 0, 0.01, 0));
    return finish(g, 0.35, 0.58);
  },
  screen: (c, label) => {
    const g = new THREE.Group();
    g.add(box(1.6, 0.95, 0.08, c ?? '#22262e', 0, 1.6, 0));
    const s = textPlane(label ?? '', 1.48, 0.83, { bg: '#0d2a4a', fg: '#7dffb0', glow: '#2aff8a' });
    s.position.set(0, 1.6, 0.045);
    g.add(s);
    g.add(cyl(0.04, 0.04, 1.1, '#555', 0, 0.55, -0.02, 8));
    return finish(g, 0.9, 2.1, 1.6);
  },
  phone: (c, label) => {
    const g = new THREE.Group();
    g.add(box(0.09, 0.18, 0.012, c ?? '#1a1a22', 0, 0.09, 0));
    const s = textPlane(label ?? '', 0.08, 0.16, { bg: '#3fa0ff', fg: '#fff' });
    s.position.set(0, 0.09, 0.007);
    g.add(s);
    return finish(g, 0.12, 0.18);
  },
  book: (c) => {
    const g = new THREE.Group();
    g.add(box(0.3, 0.06, 0.22, c ?? '#2f6fd8', 0, 0.03, 0));
    g.add(box(0.28, 0.05, 0.205, '#fbf6e8', 0.012, 0.03, 0));
    return finish(g, 0.2, 0.06, 0.06, true);
  },
  paper: (c, label) => {
    const g = new THREE.Group();
    const p = textPlane(label ?? '', 0.42, 0.56, { bg: c ?? '#fffaf0', fg: '#222', border: '#d8cfba', pad: 0.14 });
    p.position.set(0, 0.28, 0);
    g.add(p);
    return finish(g, 0.3, 0.56);
  },
  money: (c) => {
    const g = new THREE.Group();
    for (let i = 0; i < 5; i++) g.add(box(0.32, 0.05, 0.15, c ?? '#5cbf5a', (i % 2) * 0.03, 0.025 + i * 0.05, 0));
    const t = textPlane('$', 0.12, 0.12, { fg: '#1e5a24' });
    t.position.set(0.02, 0.13, 0.077);
    g.add(t);
    return finish(g, 0.2, 0.25, 0.15, true);
  },
  coin: (c) => {
    const g = new THREE.Group();
    const m = cyl(0.12, 0.12, 0.025, mat(c ?? '#ffc531', 0.3, 0.8), 0, 0.12, 0, 32);
    m.rotation.x = Math.PI / 2;
    g.add(m);
    return finish(g, 0.13, 0.24);
  },
  gold: (c) => {
    const g = new THREE.Group();
    const m = mat(c ?? '#ffc531', 0.3, 0.85);
    g.add(box(0.36, 0.12, 0.18, m, -0.19, 0.06, 0), box(0.36, 0.12, 0.18, m, 0.19, 0.06, 0), box(0.36, 0.12, 0.18, m, 0, 0.18, 0));
    return finish(g, 0.3, 0.24, 0.15, true);
  },
  moneybag: (c, label) => {
    const g = new THREE.Group();
    const s = sph(0.32, c ?? '#c8a46a', 0, 0.3, 0);
    s.scale.set(1, 0.95, 1);
    g.add(s, cyl(0.08, 0.16, 0.16, c ?? '#c8a46a', 0, 0.64, 0), cyl(0.1, 0.1, 0.04, '#7a4f28', 0, 0.6, 0));
    const t = textPlane(label ?? '$', 0.3, 0.26, { fg: '#2e7a2e' });
    t.position.set(0, 0.3, 0.33);
    g.add(t);
    return finish(g, 0.38, 0.72);
  },
  clock: (c, label) => {
    const g = new THREE.Group();
    const rim = cyl(0.36, 0.36, 0.08, c ?? '#e2403a', 0, 0.4, 0, 40);
    rim.rotation.x = Math.PI / 2;
    g.add(rim);
    const face = textPlane(label ?? '', 0.56, 0.56, { fg: '#222' });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.31, 40), mat('#fffaf0', 0.8));
    disc.position.set(0, 0.4, 0.042);
    face.position.set(0, 0.4, 0.045);
    g.add(disc, face);
    const hand = (len: number, w: number) => {
      const h = box(w, len, 0.01, '#1a1414', 0, len / 2, 0);
      const p = new THREE.Group();
      p.add(h);
      p.position.set(0, 0.4, 0.05);
      return p;
    };
    const hh = hand(0.17, 0.035);
    const mh = hand(0.26, 0.022);
    hh.rotation.z = -1;
    mh.userData.spin = true;
    g.add(hh, mh);
    return finish(g, 0.38, 0.8, 0.4);
  },
  lamp: (c) => {
    const g = new THREE.Group();
    g.add(cyl(0.16, 0.2, 0.04, '#333', 0, 0.02, 0), cyl(0.02, 0.02, 1.4, '#333', 0, 0.72, 0, 8));
    g.add(cyl(0.14, 0.3, 0.3, mat(c ?? '#ffd27a', 0.6, 0, '#ffcc66', 0.6), 0, 1.5, 0));
    return finish(g, 0.3, 1.65, 1.5);
  },
  drill: (c) => {
    const g = new THREE.Group();
    const col = c ?? '#ff8a1a';
    g.add(box(0.34, 0.12, 0.1, col, 0, 0.3, 0), box(0.08, 0.22, 0.08, col, -0.08, 0.16, 0));
    const bit = cyl(0.012, 0.012, 0.18, mat('#c8ccd4', 0.3, 0.9), 0.26, 0.3, 0, 8);
    bit.rotation.z = Math.PI / 2;
    g.add(bit);
    return finish(g, 0.22, 0.36);
  },
  hammer: (c) => {
    const g = new THREE.Group();
    g.add(cyl(0.025, 0.025, 0.45, c ?? '#b07840', 0, 0.22, 0, 10), box(0.2, 0.08, 0.08, mat('#8a8f98', 0.4, 0.8), 0, 0.46, 0));
    return finish(g, 0.2, 0.5);
  },
  wrench: (c) => {
    const g = new THREE.Group();
    const m = mat(c ?? '#a8aeb8', 0.35, 0.85);
    g.add(box(0.04, 0.42, 0.02, m, 0, 0.21, 0));
    const head = mesh(new THREE.TorusGeometry(0.06, 0.022, 8, 16, Math.PI * 1.5), m, 0, 0.46, 0);
    g.add(head);
    return finish(g, 0.2, 0.52);
  },
  gear: (c) => {
    const g = new THREE.Group();
    const inner = new THREE.Group();
    const m = mat(c ?? '#f2b233', 0.4, 0.6);
    const ring = cyl(0.3, 0.3, 0.1, m, 0, 0, 0, 32);
    ring.rotation.x = Math.PI / 2;
    inner.add(ring);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const tooth = box(0.1, 0.12, 0.1, m, Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0);
      tooth.rotation.z = a;
      inner.add(tooth);
    }
    const hub = cyl(0.07, 0.07, 0.14, '#555', 0, 0, 0, 16);
    hub.rotation.x = Math.PI / 2;
    inner.add(hub);
    inner.position.y = 0.45;
    inner.userData.spinZ = true;
    g.add(inner);
    return finish(g, 0.45, 0.9);
  },
  lever: (c) => {
    const g = new THREE.Group();
    g.add(box(0.36, 0.12, 0.24, '#5a5f6a', 0, 0.06, 0));
    const arm = new THREE.Group();
    arm.add(cyl(0.025, 0.025, 0.5, '#cfd3da', 0, 0.25, 0, 8), sph(0.06, c ?? '#e2403a', 0, 0.52, 0));
    arm.rotation.z = 0.5;
    arm.position.y = 0.1;
    arm.userData.lever = true;
    g.add(arm);
    return finish(g, 0.35, 0.65);
  },
  button: (c, label) => {
    const g = new THREE.Group();
    g.add(cyl(0.3, 0.34, 0.9, '#d8dce4', 0, 0.45, 0, 32));
    g.add(cyl(0.18, 0.2, 0.1, mat(c ?? '#e8302a', 0.35, 0, c ?? '#e8302a', 0.25), 0, 0.95, 0, 32));
    if (label) {
      const t = textPlane(label, 0.5, 0.18, { fg: '#e8302a' });
      t.position.set(0, 0.55, 0.345);
      g.add(t);
    }
    return finish(g, 0.4, 1.0, 0.9);
  },
  gauge: (c, label) => {
    const g = new THREE.Group();
    g.add(cyl(0.04, 0.04, 0.9, '#666', 0, 0.45, 0, 8));
    const rim = cyl(0.3, 0.3, 0.08, mat(c ?? '#c8ccd4', 0.35, 0.8), 0, 1.2, 0, 40);
    rim.rotation.x = Math.PI / 2;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.26, 40), mat('#fffaf0', 0.8));
    disc.position.set(0, 1.2, 0.042);
    g.add(rim, disc);
    if (label) {
      const t = textPlane(label, 0.36, 0.12, { fg: '#c8302a' });
      t.position.set(0, 1.1, 0.045);
      g.add(t);
    }
    const n = new THREE.Group();
    n.add(box(0.02, 0.22, 0.01, '#e8302a', 0, 0.11, 0));
    n.position.set(0, 1.2, 0.05);
    n.rotation.z = 2;
    n.userData.needle = true;
    g.add(n);
    return finish(g, 0.35, 1.5, 1.2);
  },
  dial: (c, label) => B.gauge(c, label),
  bottle: (c, label) => {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: c ?? '#3fbf6a', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 });
    g.add(cyl(0.09, 0.09, 0.32, m, 0, 0.16, 0), cyl(0.035, 0.08, 0.1, m, 0, 0.37, 0), cyl(0.036, 0.036, 0.06, '#c8302a', 0, 0.44, 0, 12));
    if (label) {
      const t = textPlane(label, 0.16, 0.1, { bg: '#fffaf0', fg: '#222' });
      t.position.set(0, 0.16, 0.092);
      g.add(t);
    }
    return finish(g, 0.15, 0.47);
  },
  jar: (c, label) => {
    const g = new THREE.Group();
    const body = sph(0.3, c ?? '#c46a3a', 0, 0.34, 0);
    body.scale.set(1, 1.15, 1);
    g.add(body, cyl(0.14, 0.2, 0.16, c ?? '#c46a3a', 0, 0.72, 0));
    if (label) {
      const t = textPlane(label, 0.32, 0.14, { fg: '#fffaf0' });
      t.position.set(0, 0.36, 0.31);
      g.add(t);
    }
    return finish(g, 0.36, 0.8);
  },
  bomb: (c) => {
    const g = new THREE.Group();
    g.add(sph(0.3, mat(c ?? '#25252c', 0.35, 0.3), 0, 0.3, 0), cyl(0.07, 0.07, 0.1, '#444', 0, 0.62, 0, 12), cyl(0.012, 0.012, 0.16, '#c8a46a', 0.03, 0.72, 0, 6));
    return finish(g, 0.35, 0.8);
  },
  rocket: (c) => {
    const g = new THREE.Group();
    g.add(cyl(0.35, 0.35, 2.2, c ?? '#f4f4f0', 0, 1.4, 0, 32), mesh(new THREE.ConeGeometry(0.35, 0.8, 32), mat('#e2403a'), 0, 2.9, 0));
    for (let i = 0; i < 3; i++) {
      const f = box(0.06, 0.6, 0.5, '#e2403a', Math.cos((i * Math.PI * 2) / 3) * 0.4, 0.4, Math.sin((i * Math.PI * 2) / 3) * 0.4);
      f.rotation.y = -(i * Math.PI * 2) / 3;
      g.add(f);
    }
    const w = cyl(0.14, 0.14, 0.05, mat('#7ac8ff', 0.1, 0.2), 0, 2.0, 0.34, 24);
    w.rotation.x = Math.PI / 2;
    g.add(w);
    return finish(g, 1.0, 3.3, 2.0);
  },
  car: (c, label) => {
    const g = new THREE.Group();
    const col = c ?? '#e2403a';
    g.add(box(1.9, 0.5, 0.95, col, 0, 0.45, 0), box(1.1, 0.42, 0.88, col, -0.1, 0.9, 0));
    g.add(box(1.0, 0.32, 0.9, mat('#9fd6ff', 0.1, 0.3), -0.1, 0.9, 0.0));
    for (const x of [-0.6, 0.6])
      for (const z of [-0.48, 0.48]) {
        const w = cyl(0.22, 0.22, 0.16, '#222', x, 0.22, z, 20);
        w.rotation.x = Math.PI / 2;
        w.userData.wheel = true;
        g.add(w);
      }
    if (label) {
      const t = textPlane(label, 0.8, 0.22, { fg: '#fff' });
      t.position.set(0.2, 0.45, 0.48);
      g.add(t);
    }
    return finish(g, 1.1, 1.1, 0.8);
  },
  truck: (c, label) => {
    const g = new THREE.Group();
    g.add(box(2.4, 1.3, 1.1, c ?? '#f2f2ec', -0.4, 1.05, 0), box(0.9, 0.95, 1.05, '#2f6fd8', 1.25, 0.85, 0));
    g.add(box(0.1, 0.4, 0.9, mat('#9fd6ff', 0.1, 0.3), 1.7, 1.05, 0));
    for (const x of [-1.2, 0.2, 1.3])
      for (const z of [-0.55, 0.55]) {
        const w = cyl(0.28, 0.28, 0.18, '#222', x, 0.28, z, 20);
        w.rotation.x = Math.PI / 2;
        w.userData.wheel = true;
        g.add(w);
      }
    if (label) {
      const t = textPlane(label, 2.0, 0.6, { fg: '#e2403a' });
      t.position.set(-0.4, 1.1, 0.56);
      g.add(t);
    }
    return finish(g, 1.6, 1.7, 1.1);
  },
  train: (c, label) => {
    const g = new THREE.Group();
    const col = c ?? '#2f6fd8';
    g.add(box(3.2, 1.3, 1.2, col, 0, 1.05, 0), box(3.3, 0.12, 1.3, '#333', 0, 1.76, 0));
    for (let i = 0; i < 4; i++) g.add(box(0.5, 0.45, 0.02, mat('#fff3b0', 0.4, 0, '#ffe38a', 0.3), -1.1 + i * 0.75, 1.25, 0.61));
    for (const x of [-1.1, -0.5, 0.5, 1.1]) {
      const w = cyl(0.25, 0.25, 0.14, '#333', x, 0.3, 0.55, 20);
      w.rotation.x = Math.PI / 2;
      w.userData.wheel = true;
      g.add(w);
    }
    if (label) {
      const t = textPlane(label, 1.6, 0.3, { fg: '#fff' });
      t.position.set(0, 0.7, 0.605);
      g.add(t);
    }
    return finish(g, 1.8, 1.8, 1.1);
  },
  plane: (c, label) => {
    const g = new THREE.Group();
    const col = c ?? '#f4f4f0';
    const body = cyl(0.42, 0.42, 5, col, 0, 1.6, 0, 32);
    body.rotation.z = Math.PI / 2;
    const nose = sph(0.42, col, 2.5, 1.6, 0);
    nose.scale.set(1.4, 1, 1);
    const tail = mesh(new THREE.ConeGeometry(0.42, 1.2, 32), mat(col), -3.1, 1.6, 0);
    tail.rotation.z = Math.PI / 2;
    g.add(body, nose, tail);
    g.add(box(1.2, 0.08, 6.4, col, 0.1, 1.45, 0), box(0.6, 1.1, 0.08, '#2f6fd8', -3.2, 2.2, 0), box(0.5, 0.06, 1.8, col, -3.2, 1.7, 0));
    for (let i = 0; i < 7; i++) g.add(box(0.18, 0.16, 0.02, '#26405a', 1.8 - i * 0.5, 1.75, 0.41));
    g.add(box(4.8, 0.08, 0.02, '#2f6fd8', 0, 1.45, 0.42));
    if (label) {
      const t = textPlane(label, 1.8, 0.3, { fg: '#2f6fd8' });
      t.position.set(-0.4, 1.95, 0.4);
      g.add(t);
    }
    for (const [x, z] of [[1.8, 0], [-0.3, -0.9], [-0.3, 0.9]]) g.add(cyl(0.03, 0.03, 1.1, '#666', x, 0.62, z, 8), cyl(0.16, 0.16, 0.12, '#222', x, 0.16, z, 16));
    return finish(g, 3.2, 2.8, 1.7);
  },
  boat: (c, label) => {
    const g = new THREE.Group();
    const hull = box(3.0, 0.8, 1.3, c ?? '#e2403a', 0, 0.4, 0);
    g.add(hull, box(3.05, 0.12, 1.35, '#f4f4f0', 0, 0.84, 0), box(1.1, 0.7, 0.9, '#f4f4f0', -0.4, 1.25, 0));
    g.add(cyl(0.04, 0.04, 2.0, '#7a4f28', 0.6, 1.9, 0, 8));
    const bow = mesh(new THREE.ConeGeometry(0.65, 0.8, 4), mat(c ?? '#e2403a'), 1.85, 0.4, 0);
    bow.rotation.z = -Math.PI / 2;
    bow.rotation.x = Math.PI / 4;
    g.add(bow);
    if (label) {
      const t = textPlane(label, 1.4, 0.3, { fg: '#fff' });
      t.position.set(0, 0.45, 0.66);
      g.add(t);
    }
    return finish(g, 1.8, 2.9, 1.0);
  },
  tree: (c) => {
    const g = new THREE.Group();
    g.add(cyl(0.12, 0.16, 1.4, '#8a5a30', 0, 0.7, 0, 10));
    const col = c ?? '#4cae3e';
    g.add(sph(0.75, col, 0, 1.9, 0), sph(0.5, col, 0.45, 1.6, 0.2), sph(0.5, col, -0.45, 1.7, -0.1));
    return finish(g, 0.9, 2.6, 1.8);
  },
  house: (c, label) => {
    const g = new THREE.Group();
    g.add(box(2.2, 1.8, 1.8, c ?? '#ffd27a', 0, 0.9, 0));
    const roof = mesh(new THREE.ConeGeometry(1.75, 1.1, 4), mat('#c8402a'), 0, 2.35, 0);
    roof.rotation.y = Math.PI / 4;
    g.add(roof, box(0.5, 0.9, 0.04, '#7a4f28', 0, 0.45, 0.91), box(0.45, 0.45, 0.04, '#9fd6ff', -0.65, 1.15, 0.91), box(0.45, 0.45, 0.04, '#9fd6ff', 0.65, 1.15, 0.91));
    if (label) {
      const t = textPlane(label, 1.4, 0.32, { bg: '#fffaf0', fg: '#222' });
      t.position.set(0, 1.62, 0.92);
      g.add(t);
    }
    return finish(g, 1.5, 2.9, 1.3);
  },
  tower: (c, label) => {
    const g = new THREE.Group();
    g.add(box(1.4, 5, 1.4, c ?? '#c8ccd4', 0, 2.5, 0), box(1.7, 0.3, 1.7, '#8a8f98', 0, 5.1, 0));
    for (let i = 0; i < 6; i++) g.add(box(0.9, 0.35, 0.02, '#9fd6ff', 0, 0.8 + i * 0.7, 0.71));
    if (label) {
      const t = textPlane(label, 1.2, 0.4, { bg: '#fffaf0', fg: '#222' });
      t.position.set(0, 4.7, 0.72);
      g.add(t);
    }
    return finish(g, 2.6, 5.3, 4.2);
  },
  door: (c, label) => {
    const g = new THREE.Group();
    g.add(box(1.1, 2.2, 0.12, '#7a4f28', 0, 1.1, 0), box(0.9, 2.0, 0.08, c ?? '#2f6fd8', 0, 1.0, 0.04), sph(0.05, mat('#ffc531', 0.3, 0.8), 0.32, 1.0, 0.1));
    if (label) {
      const t = textPlane(label, 0.7, 0.3, { bg: '#fffaf0', fg: '#222' });
      t.position.set(0, 1.6, 0.09);
      g.add(t);
    }
    return finish(g, 1.1, 2.2);
  },
  bed: (c) => {
    const g = new THREE.Group();
    g.add(box(1.0, 0.35, 2.0, '#7a4f28', 0, 0.18, 0), box(0.95, 0.18, 1.95, '#ffffff', 0, 0.44, 0), box(0.98, 0.12, 1.2, c ?? '#2f6fd8', 0, 0.55, 0.35), box(0.6, 0.14, 0.35, '#fffaf0', 0, 0.6, -0.72), box(1.0, 0.8, 0.08, '#7a4f28', 0, 0.55, -1.0));
    return finish(g, 1.1, 0.95, 0.6, true);
  },
  globe: (c) => {
    const g = new THREE.Group();
    g.add(cyl(0.18, 0.22, 0.06, '#7a4f28', 0, 0.03, 0), cyl(0.02, 0.02, 0.3, '#7a4f28', 0, 0.18, 0, 8));
    const s = sph(0.32, c ?? '#3f8fe0', 0, 0.62, 0);
    s.userData.spin = true;
    const land = sph(0.325, mat('#5cbf5a', 0.6), 0, 0.62, 0);
    land.scale.set(0.6, 0.5, 0.8);
    land.position.x = 0.08;
    g.add(s, land);
    return finish(g, 0.38, 0.95);
  },
  chart: (c, label) => {
    const g = new THREE.Group();
    g.add(box(1.4, 1.0, 0.05, '#fffaf0', 0, 1.4, 0), cyl(0.025, 0.025, 1.0, '#555', -0.5, 0.5, 0, 8), cyl(0.025, 0.025, 1.0, '#555', 0.5, 0.5, 0, 8));
    const h = [0.25, 0.4, 0.55, 0.8];
    h.forEach((v, i) => g.add(box(0.22, v, 0.03, c ?? (i === 3 ? '#e2403a' : '#2f6fd8'), -0.45 + i * 0.3, 0.95 + v / 2, 0.035)));
    if (label) {
      const t = textPlane(label, 1.2, 0.18, { fg: '#222' });
      t.position.set(0, 1.78, 0.03);
      g.add(t);
    }
    return finish(g, 0.8, 1.9, 1.4);
  },
  trophy: (c) => {
    const g = new THREE.Group();
    const m = mat(c ?? '#ffc531', 0.25, 0.9);
    g.add(box(0.3, 0.1, 0.3, '#5a3a20', 0, 0.05, 0), cyl(0.04, 0.06, 0.2, m, 0, 0.2, 0, 12), cyl(0.2, 0.08, 0.3, m, 0, 0.45, 0, 24));
    return finish(g, 0.22, 0.6);
  },
  key: (c) => {
    const g = new THREE.Group();
    const m = mat(c ?? '#ffc531', 0.3, 0.85);
    const ring = mesh(new THREE.TorusGeometry(0.08, 0.025, 8, 24), m, -0.15, 0.2, 0);
    g.add(ring, box(0.28, 0.035, 0.02, m, 0.04, 0.2, 0), box(0.03, 0.06, 0.02, m, 0.14, 0.17, 0), box(0.03, 0.05, 0.02, m, 0.08, 0.17, 0));
    return finish(g, 0.2, 0.3);
  },
  lock: (c) => {
    const g = new THREE.Group();
    g.add(box(0.3, 0.26, 0.12, mat(c ?? '#ffc531', 0.3, 0.8), 0, 0.13, 0), mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 24, Math.PI), mat('#c8ccd4', 0.3, 0.9), 0, 0.26, 0));
    return finish(g, 0.2, 0.38);
  },
  ladder: (c) => {
    const g = new THREE.Group();
    const col = c ?? '#d9a86a';
    g.add(box(0.06, 2.4, 0.06, col, -0.25, 1.2, 0), box(0.06, 2.4, 0.06, col, 0.25, 1.2, 0));
    for (let i = 0; i < 7; i++) g.add(box(0.5, 0.05, 0.05, col, 0, 0.25 + i * 0.32, 0));
    return finish(g, 1.2, 2.4, 1.3);
  },
  wheel: (c) => {
    const g = new THREE.Group();
    const w = new THREE.Group();
    const t = mesh(new THREE.TorusGeometry(0.42, 0.08, 12, 32), mat(c ?? '#222', 0.7), 0, 0, 0);
    w.add(t);
    for (let i = 0; i < 6; i++) {
      const s = box(0.04, 0.8, 0.04, '#c8ccd4', 0, 0, 0);
      s.rotation.z = (i / 6) * Math.PI;
      w.add(s);
    }
    w.position.y = 0.5;
    w.userData.spinZ = true;
    g.add(w);
    return finish(g, 0.5, 1.0);
  },
  pipe: (c) => {
    const g = new THREE.Group();
    const p = cyl(0.14, 0.14, 2.4, mat(c ?? '#7a8a9a', 0.4, 0.6), 0, 0.5, 0, 20);
    p.rotation.z = Math.PI / 2;
    g.add(p, cyl(0.18, 0.18, 0.1, '#5a6a7a', -0.6, 0.5, 0, 20), cyl(0.18, 0.18, 0.1, '#5a6a7a', 0.6, 0.5, 0, 20));
    g.children[1].rotation.z = g.children[2].rotation.z = Math.PI / 2;
    return finish(g, 1.2, 0.7);
  },
  magnifier: (c) => {
    const g = new THREE.Group();
    const ring = mesh(new THREE.TorusGeometry(0.16, 0.03, 10, 28), mat(c ?? '#222', 0.4), 0, 0.45, 0);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.15, 28), new THREE.MeshStandardMaterial({ color: '#cfefff', transparent: true, opacity: 0.4, roughness: 0.05 }));
    lens.position.set(0, 0.45, 0);
    const h = cyl(0.03, 0.03, 0.28, '#7a4f28', 0.16, 0.2, 0, 8);
    h.rotation.z = 0.6;
    g.add(ring, lens, h);
    return finish(g, 0.25, 0.62);
  },
  flag: (c, label) => {
    const g = new THREE.Group();
    g.add(cyl(0.025, 0.025, 2.2, '#ddd', 0, 1.1, 0, 8));
    const f = textPlane(label ?? '', 0.9, 0.55, { bg: c ?? '#e2403a', fg: '#fff' });
    f.position.set(0.47, 1.9, 0);
    (f.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
    f.userData.wave = true;
    g.add(f);
    return finish(g, 0.6, 2.2, 1.9);
  },
  bag: (c, label) => {
    const g = new THREE.Group();
    const b = box(0.36, 0.48, 0.12, c ?? '#ffcc33', 0, 0.24, 0);
    g.add(b);
    const t = textPlane(label ?? '', 0.3, 0.2, { fg: '#c8302a' });
    t.position.set(0, 0.26, 0.061);
    g.add(t);
    return finish(g, 0.3, 0.48);
  },
  cup: (c) => {
    const g = new THREE.Group();
    g.add(cyl(0.07, 0.055, 0.14, c ?? '#ffffff', 0, 0.07, 0, 20), mesh(new THREE.TorusGeometry(0.035, 0.012, 8, 16), mat(c ?? '#ffffff'), 0.075, 0.08, 0));
    return finish(g, 0.1, 0.14);
  },
  pizza: (c) => {
    const g = new THREE.Group();
    g.add(cyl(0.35, 0.35, 0.04, c ?? '#f2b233', 0, 0.02, 0, 32), cyl(0.31, 0.31, 0.045, '#e2502a', 0, 0.025, 0, 32));
    for (let i = 0; i < 6; i++) g.add(cyl(0.04, 0.04, 0.05, '#a8202a', Math.cos(i) * 0.18, 0.03, Math.sin(i * 1.7) * 0.18, 12));
    return finish(g, 0.36, 0.06, 0.04, true);
  },
  toilet: (c) => {
    const g = new THREE.Group();
    const col = c ?? '#ffffff';
    g.add(cyl(0.2, 0.15, 0.4, col, 0, 0.2, 0.05), cyl(0.24, 0.22, 0.06, col, 0, 0.43, 0.05), box(0.45, 0.5, 0.18, col, 0, 0.62, -0.2));
    return finish(g, 0.35, 0.9);
  },
  wing: (c, label) => {
    const g = new THREE.Group();
    const w = box(3.2, 0.14, 1.3, c ?? '#e8ecf2', 0, 1.0, 0);
    w.scale.z = 1;
    g.add(w, box(3.2, 0.04, 0.2, '#2f6fd8', 0, 1.08, 0.5), cyl(0.04, 0.04, 0.95, '#555', -1.0, 0.47, 0, 8), cyl(0.04, 0.04, 0.95, '#555', 1.0, 0.47, 0, 8));
    if (label) {
      const t = textPlane(label, 1.0, 0.3, { fg: '#2f6fd8' });
      t.rotation.x = -Math.PI / 2;
      t.position.set(0, 1.075, -0.1);
      g.add(t);
    }
    return finish(g, 1.7, 1.1, 1.07, true);
  },
  rock: (c) => {
    const g = new THREE.Group();
    const r = mesh(new THREE.DodecahedronGeometry(0.45, 0), mat(c ?? '#9a948a', 0.9), 0, 0.35, 0);
    r.scale.set(1.2, 0.8, 1);
    g.add(r);
    return finish(g, 0.5, 0.7);
  },
  fire: () => {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) g.add(box(0.5, 0.08, 0.08, '#6a4020', 0, 0.05, 0).rotateY(i * 0.8));
    const f1 = mesh(new THREE.ConeGeometry(0.28, 0.8, 12), mat('#ff8a1a', 0.8, 0, '#ff7a10', 1.4), 0, 0.45, 0);
    const f2 = mesh(new THREE.ConeGeometry(0.16, 0.5, 12), mat('#ffe14a', 0.8, 0, '#ffd23a', 1.6), 0, 0.35, 0.05);
    f1.userData.flicker = true;
    f2.userData.flicker = true;
    g.add(f1, f2);
    return finish(g, 0.4, 0.9);
  },
  ball: (c) => {
    const g = new THREE.Group();
    g.add(sph(0.2, c ?? '#e2403a', 0, 0.2, 0));
    return finish(g, 0.22, 0.4);
  },
};

export const PROP_TYPES = Object.keys(B);

export function buildProp(type: string, color?: string, label?: string): THREE.Group {
  const f = B[type];
  if (f) return f(color, label);
  // unknown: a labelled crate carrying the name, so the idea still reads
  return B.crate(color, label ?? type.toUpperCase());
}

void V;
