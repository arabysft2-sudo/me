// The 3 painted 3D sets for "Why Mechanics Drill Holes in Cracked Wings":
//   Set A (x = 0):   Daylight Hangar & Runway — Hero cracked jet wing, power drill, 40,000 LBS gauge, welded wing
//   Set B (x = 60):  Wind Tunnel Test Bay — Spinning turbine fan, twin bending wings (drilled holds, welded snaps!), steam puffs
//   Set C (x = -60): Explainer Stage — Ripping chip bag + smooth round-hole stress-distribution plate
import * as THREE from 'three';
import { boxUVs, canvasTexture, paint, planeUVs } from '../../engine/paint';
import { rng } from '../../engine/util';

const R = rng(73);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const SUN_DIR = V(0.5, 0.8, 0.38).normalize();

// Key spots in Set A (Hangar, x = 0)
export const HANGAR_CENTER = V(0, 0, 0);
export const WING_A_POS = V(-0.6, 1.35, -0.5);
export const WING_B_POS = V(3.4, 1.35, -0.5);
export const GAUGE_POS = V(-3.8, 2.35, -3.4);
export const MECH_MARK = V(-1.4, 0, 1.25);
export const CHIEF_MARK = V(1.15, 0, 1.35);
export const CREW1_MARK = V(2.9, 0, 1.8);
export const CREW2_MARK = V(-3.1, 0, 1.85);

// Key spots in Set B (Wind Tunnel, x = 60)
export const TUNNEL_ORIGIN = V(60, 0, 0);
export const TUNNEL_DRILLED = V(58.4, 1.5, -0.6);
export const TUNNEL_WELDED = V(61.8, 1.5, -0.6);
export const TUNNEL_CHIEF = V(60.1, 0, 2.5);
export const TUNNEL_MECH = V(57.8, 0, 2.4);

// Key spots in Set C (Explainer Stage, x = -60)
export const EXPLAIN_ORIGIN = V(-60, 0, 0);
export const CHIP_POS = V(-60, 1.7, 0);
export const PLATE_POS = V(-60, 1.7, -6.5);

function mesh(
  g: THREE.BufferGeometry,
  m: THREE.Material | THREE.Material[],
  parent: THREE.Object3D,
  x = 0,
  y = 0,
  z = 0,
  shadow = true
) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}

function box(
  w: number,
  h: number,
  d: number,
  m: THREE.Material | THREE.Material[],
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number
) {
  const g = new THREE.BoxGeometry(w, h, d);
  boxUVs(g, w, h, d, R);
  return mesh(g, m, parent, x, y, z);
}

/** Painted 40,000 LBS pressure gauge & airline license sign. */
function gaugeTex() {
  return canvasTexture(512, 320, (c) => {
    c.fillStyle = '#1b2638';
    c.fillRect(0, 0, 512, 320);
    c.strokeStyle = '#f2c230';
    c.lineWidth = 14;
    c.strokeRect(10, 10, 492, 300);

    // Big red-orange warning bar
    c.fillStyle = '#d94436';
    c.fillRect(28, 28, 456, 72);
    c.fillStyle = '#ffffff';
    c.font = '900 44px Inter, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('TEST LIMIT', 256, 65);

    // Huge anchor number
    c.fillStyle = '#ffe156';
    c.font = '900 72px Inter, sans-serif';
    c.fillText('40,000 LBS', 256, 168);

    // Sub-label
    c.fillStyle = '#d4e4f7';
    c.font = '700 30px Inter, sans-serif';
    c.fillText('AIRLINE LICENSE', 256, 255);
  });
}

/** Painted chip bag front texture (bright red/yellow snack bag with bold graphic). */
function chipBagTex(side: 'left' | 'right') {
  return canvasTexture(256, 512, (c) => {
    c.fillStyle = '#e53935';
    c.fillRect(0, 0, 256, 512);
    // Top & bottom silver crimp bands
    c.fillStyle = '#cfd8dc';
    c.fillRect(0, 0, 256, 36);
    c.fillRect(0, 476, 256, 36);
    // Yellow sunburst center
    c.fillStyle = '#ffd54f';
    c.beginPath();
    c.arc(side === 'left' ? 256 : 0, 240, 150, 0, Math.PI * 2);
    c.fill();
    // Bold stripes
    c.fillStyle = '#b71c1c';
    c.fillRect(0, 44, 256, 16);
    c.fillRect(0, 452, 256, 16);
    // Crisp "CHIPS" halves
    c.fillStyle = '#1d1d24';
    c.font = '900 72px Inter, sans-serif';
    c.textAlign = side === 'left' ? 'right' : 'left';
    c.textBaseline = 'middle';
    c.fillText(side === 'left' ? 'CHI' : 'PS!', side === 'left' ? 252 : 4, 242);
    // Small sharp notch mark on top-inner seam
    if (side === 'left') {
      c.fillStyle = '#111111';
      c.beginPath();
      c.moveTo(256, 55);
      c.lineTo(222, 74);
      c.lineTo(256, 92);
      c.closePath();
      c.fill();
    }
  });
}

/** Painted stress-flow metal plate around a smooth circular hole. */
function stressPlateTex() {
  return canvasTexture(512, 512, (c) => {
    c.fillStyle = '#d7e2ec';
    c.fillRect(0, 0, 512, 512);
    c.strokeStyle = '#334155';
    c.lineWidth = 10;
    c.strokeRect(8, 8, 496, 496);

    // Crack arriving from left edge to center hole
    c.strokeStyle = '#18181b';
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(10, 256);
    c.lineTo(90, 246);
    c.lineTo(155, 264);
    c.lineTo(205, 256);
    c.stroke();

    // Smooth green/cyan force-flow rings around the center hole
    for (let r = 82; r <= 190; r += 34) {
      c.strokeStyle = r < 120 ? '#10b981' : '#0ea5e9';
      c.lineWidth = 7;
      c.setLineDash([20, 14]);
      c.beginPath();
      c.arc(256, 256, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.setLineDash([]);

    // The smooth round drilled hole
    c.fillStyle = '#111827';
    c.beginPath();
    c.arc(256, 256, 58, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#facc15';
    c.lineWidth = 8;
    c.stroke();
  });
}

export interface World {
  // Set A animated handles
  hole1: THREE.Mesh;
  hole2: THREE.Mesh;
  hole3: THREE.Mesh;
  drill: THREE.Group;
  weldGlow: THREE.Mesh;
  weldLight: THREE.PointLight;
  wingB: THREE.Group;

  // Set B animated handles
  fan: THREE.Group;
  windLines: THREE.Mesh[];
  drilledWingRoot: THREE.Group;
  weldedWingRoot: THREE.Group;
  weldedWingTip: THREE.Group;
  tunnelBeacon: THREE.MeshStandardMaterial;
  steamL: THREE.Group;
  steamR: THREE.Group;

  // Set C animated handles
  chipLeft: THREE.Group;
  chipRight: THREE.Group;
  stressRing: THREE.Mesh;
}

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);

  const metalLight = new THREE.MeshStandardMaterial({ color: '#dce6f0', metalness: 0.35, roughness: 0.32 });
  const metalDark = new THREE.MeshStandardMaterial({ color: '#455366', metalness: 0.45, roughness: 0.45 });
  const yellowSteel = new THREE.MeshStandardMaterial({ color: '#f2b824', roughness: 0.45 });
  const redAccent = new THREE.MeshStandardMaterial({ color: '#d94436', roughness: 0.45 });
  const holeMat = new THREE.MeshStandardMaterial({ color: '#10141c', roughness: 0.9 });
  const crackMat = new THREE.MeshStandardMaterial({ color: '#141218', roughness: 0.95 });

  // ============================================================================
  // SET A: DAYLIGHT HANGAR & RUNWAY (x = 0)
  // ============================================================================
  const hangar = new THREE.Group();
  root.add(hangar);

  const floorG = new THREE.PlaneGeometry(46, 46);
  planeUVs(floorG, 46, 46);
  floorG.rotateX(-Math.PI / 2);
  mesh(floorG, paint('slabs', { base: '#c8d0d8', seed: 11, grime: 0.15 }), hangar, 0, 0, 0, false);

  // Yellow safety stripe on hangar floor
  mesh(new THREE.BoxGeometry(16, 0.02, 0.28), yellowSteel, hangar, 0, 0.015, 2.8, false);

  // Back hangar wall + open blue-sky bay frame
  const wallMat = paint('plaster', { base: '#e4ecf2', seed: 12, grime: 0.15 });
  box(4.5, 6.2, 0.5, wallMat, hangar, -7.2, 3.1, -4.5);
  box(4.5, 6.2, 0.5, wallMat, hangar, 7.2, 3.1, -4.5);
  box(19.0, 1.4, 0.6, metalDark, hangar, 0, 5.6, -4.5);

  // Spec / 40,000 LBS Gauge Board on wall
  const board = new THREE.Group();
  board.position.copy(GAUGE_POS);
  hangar.add(board);
  mesh(new THREE.BoxGeometry(2.6, 1.65, 0.14), metalDark, board, 0, 0, 0);
  mesh(
    new THREE.PlaneGeometry(2.48, 1.54),
    new THREE.MeshBasicMaterial({ map: gaugeTex() }),
    board,
    0,
    0,
    0.08,
    false
  );

  // Hero Jet Wing A (Cracked + 3 animated stop-drill holes)
  const wingA = new THREE.Group();
  wingA.position.copy(WING_A_POS);
  hangar.add(wingA);
  // Trestle stand
  box(0.22, 1.25, 0.9, yellowSteel, wingA, -1.1, -0.72, 0);
  box(0.22, 1.25, 0.9, yellowSteel, wingA, 1.1, -0.72, 0);
  // Wing slab (bright aluminum airfoil)
  box(3.8, 0.24, 1.45, metalLight, wingA, 0, 0, 0);
  box(3.82, 0.06, 0.22, redAccent, wingA, 0, 0.11, -0.58); // sporty red leading-edge stripe
  // Jagged dark crack on top surface
  const crack1 = mesh(new THREE.BoxGeometry(0.95, 0.03, 0.06), crackMat, wingA, -0.25, 0.125, 0.12, false);
  crack1.rotation.y = 0.22;
  const crack2 = mesh(new THREE.BoxGeometry(0.55, 0.03, 0.055), crackMat, wingA, 0.35, 0.125, 0.02, false);
  crack2.rotation.y = -0.28;

  // Three animated circular drilled holes (scaled 0 -> 1 on beat)
  const makeHole = (x: number, z: number) => {
    const h = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.27, 24), holeMat, wingA, x, 0.005, z, false);
    h.scale.setScalar(0.001);
    return h;
  };
  const hole1 = makeHole(0.62, 0.08);
  const hole2 = makeHole(-0.08, -0.18);
  const hole3 = makeHole(0.95, -0.22);

  // Animated Power Drill prop
  const drill = new THREE.Group();
  drill.position.set(WING_A_POS.x + 0.62, WING_A_POS.y + 0.55, WING_A_POS.z + 0.08);
  hangar.add(drill);
  mesh(new THREE.BoxGeometry(0.22, 0.18, 0.34), yellowSteel, drill, 0, 0.22, 0);
  mesh(new THREE.BoxGeometry(0.1, 0.24, 0.12), metalDark, drill, 0, 0.06, -0.08);
  mesh(new THREE.CylinderGeometry(0.025, 0.015, 0.34, 12), metalDark, drill, 0, -0.04, 0.02);

  // Second Wing B (Chief's shiny welded wing)
  const wingB = new THREE.Group();
  wingB.position.copy(WING_B_POS);
  hangar.add(wingB);
  box(0.22, 1.25, 0.9, yellowSteel, wingB, -1.0, -0.72, 0);
  box(0.22, 1.25, 0.9, yellowSteel, wingB, 1.0, -0.72, 0);
  box(3.4, 0.24, 1.4, metalLight, wingB, 0, 0, 0);
  box(3.42, 0.06, 0.22, new THREE.MeshStandardMaterial({ color: '#1e88e5', roughness: 0.4 }), wingB, 0, 0.11, -0.56);
  // Smooth weld seam + animated welding spark glow
  const weldGlow = mesh(
    new THREE.SphereGeometry(0.22, 14, 10),
    new THREE.MeshBasicMaterial({ color: '#fff3a1' }),
    wingB,
    0.1,
    0.2,
    0.05,
    false
  );
  weldGlow.visible = false;
  const weldLight = new THREE.PointLight('#ffdf80', 0, 8, 2);
  weldLight.position.set(0.1, 0.5, 0.1);
  wingB.add(weldLight);

  // ============================================================================
  // SET B: WIND TUNNEL TEST BAY (x = 60)
  // ============================================================================
  const tunnel = new THREE.Group();
  tunnel.position.copy(TUNNEL_ORIGIN);
  root.add(tunnel);

  const tFloorG = new THREE.PlaneGeometry(36, 36);
  planeUVs(tFloorG, 36, 36);
  tFloorG.rotateX(-Math.PI / 2);
  mesh(tFloorG, paint('slabs', { base: '#99a8b8', seed: 22, grime: 0.2 }), tunnel, 0, 0, 0, false);

  // Tunnel cylindrical casing frame & giant turbine fan at back (z = -6)
  mesh(new THREE.TorusGeometry(4.4, 0.45, 16, 40), metalDark, tunnel, 0, 3.6, -5.8);
  const fan = new THREE.Group();
  fan.position.set(0, 3.6, -6.0);
  tunnel.add(fan);
  mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.5, 20), redAccent, fan, 0, 0, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.7, 0.12), metalLight);
    const a = (i * Math.PI * 2) / 6;
    blade.position.set(Math.cos(a) * 1.9, Math.sin(a) * 1.9, 0);
    blade.rotation.z = a - Math.PI / 2;
    blade.rotation.x = 0.28;
    fan.add(blade);
  }

  // Animated wind stream ribbons
  const windLines: THREE.Mesh[] = [];
  const windMat = new THREE.MeshBasicMaterial({ color: '#e6f7ff', transparent: true, opacity: 0.65 });
  for (let i = 0; i < 14; i++) {
    const line = mesh(
      new THREE.BoxGeometry(0.06, 0.06, 2.2),
      windMat,
      tunnel,
      -4.5 + (i % 7) * 1.5,
      1.1 + Math.floor(i / 7) * 1.7 + (i % 3) * 0.35,
      -4 + (i % 5) * 1.8,
      false
    );
    windLines.push(line);
  }

  // Warning beacon above tunnel
  const tunnelBeacon = new THREE.MeshStandardMaterial({
    color: '#ff3b30',
    emissive: '#ff3b30',
    emissiveIntensity: 2.0,
  });
  mesh(new THREE.SphereGeometry(0.28, 14, 10), tunnelBeacon, tunnel, 0, 5.6, -4.6, false);

  // Twin Test Wings mounted on pedestals inside wind tunnel
  // 1) Drilled Wing (left, x = -1.6 -> world 58.4): bends smoothly & HOLDS
  box(0.55, 1.5, 0.55, yellowSteel, tunnel, -1.6, 0.75, -0.6);
  const drilledWingRoot = new THREE.Group();
  drilledWingRoot.position.set(-1.6, 1.5, -0.6);
  tunnel.add(drilledWingRoot);
  box(2.5, 0.2, 1.0, metalLight, drilledWingRoot, -1.0, 0, 0);
  mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 20), holeMat, drilledWingRoot, -0.6, 0.01, 0.05, false);
  mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 20), holeMat, drilledWingRoot, -1.15, 0.01, -0.15, false);
  mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 20), holeMat, drilledWingRoot, -1.6, 0.01, 0.12, false);

  // 2) Welded Wing (right, x = +1.8 -> world 61.8): bends & SNAPS in two!
  box(0.55, 1.5, 0.55, yellowSteel, tunnel, 1.8, 0.75, -0.6);
  const weldedWingRoot = new THREE.Group();
  weldedWingRoot.position.set(1.8, 1.5, -0.6);
  tunnel.add(weldedWingRoot);
  box(1.2, 0.2, 1.0, metalLight, weldedWingRoot, 0.5, 0, 0);
  const weldedWingTip = new THREE.Group();
  weldedWingTip.position.set(1.1, 0, 0);
  weldedWingRoot.add(weldedWingTip);
  box(1.35, 0.2, 1.0, metalLight, weldedWingTip, 0.68, 0, 0);
  box(1.36, 0.05, 0.18, new THREE.MeshStandardMaterial({ color: '#1e88e5' }), weldedWingTip, 0.68, 0.09, -0.38);

  // Cartoon steam puffs for Chief's red-faced shock!
  const steamMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
  const makeSteam = (sx: number) => {
    const g = new THREE.Group();
    g.position.set(TUNNEL_CHIEF.x - TUNNEL_ORIGIN.x + sx * 0.42, 1.48, TUNNEL_CHIEF.z);
    for (let i = 0; i < 3; i++) {
      mesh(new THREE.SphereGeometry(0.12 + i * 0.05, 12, 10), steamMat, g, sx * (0.14 + i * 0.18), i * 0.18, 0, false);
    }
    g.visible = false;
    tunnel.add(g);
    return g;
  };
  const steamL = makeSteam(-1);
  const steamR = makeSteam(1);

  // ============================================================================
  // SET C: EXPLAINER STAGE (x = -60)
  // ============================================================================
  const explain = new THREE.Group();
  explain.position.copy(EXPLAIN_ORIGIN);
  root.add(explain);

  const eFloorG = new THREE.PlaneGeometry(36, 36);
  planeUVs(eFloorG, 36, 36);
  eFloorG.rotateX(-Math.PI / 2);
  mesh(eFloorG, new THREE.MeshStandardMaterial({ color: '#cce8fa', roughness: 0.85 }), explain, 0, 0, 0, false);

  // Giant Chip Bag (two hinged halves that rip apart along the sharp notch!)
  const chipLeft = new THREE.Group();
  chipLeft.position.set(0, 1.7, 0);
  explain.add(chipLeft);
  mesh(
    new THREE.BoxGeometry(0.95, 2.2, 0.36),
    new THREE.MeshStandardMaterial({ map: chipBagTex('left'), roughness: 0.35 }),
    chipLeft,
    -0.475,
    0,
    0
  );

  const chipRight = new THREE.Group();
  chipRight.position.set(0, 1.7, 0);
  explain.add(chipRight);
  mesh(
    new THREE.BoxGeometry(0.95, 2.2, 0.36),
    new THREE.MeshStandardMaterial({ map: chipBagTex('right'), roughness: 0.35 }),
    chipRight,
    0.475,
    0,
    0
  );

  // Round-hole Stress Distribution Plate (at z = -6.5)
  const plateGroup = new THREE.Group();
  plateGroup.position.set(0, 1.7, -6.5);
  explain.add(plateGroup);
  mesh(new THREE.BoxGeometry(2.45, 2.45, 0.16), metalDark, plateGroup, 0, 0, 0);
  mesh(
    new THREE.PlaneGeometry(2.35, 2.35),
    new THREE.MeshBasicMaterial({ map: stressPlateTex() }),
    plateGroup,
    0,
    0,
    0.09,
    false
  );
  const stressRing = mesh(
    new THREE.TorusGeometry(0.62, 0.045, 12, 36),
    new THREE.MeshBasicMaterial({ color: '#10b981' }),
    plateGroup,
    0,
    0,
    0.13,
    false
  );

  return {
    hole1,
    hole2,
    hole3,
    drill,
    weldGlow,
    weldLight,
    wingB,
    fan,
    windLines,
    drilledWingRoot,
    weldedWingRoot,
    weldedWingTip,
    tunnelBeacon,
    steamL,
    steamR,
    chipLeft,
    chipRight,
    stressRing,
  };
}
