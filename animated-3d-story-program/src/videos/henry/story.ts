// Henry Molaison (patient H.M.) short: shots keyed to the voice-over word timestamps (words.ts), camera paths, events.
// Three sets in one three.js scene, each at its own x offset (world.ts): the brain stage, the 1950s home, the hospital.
// Camera grammar follows the Apollo 12 short: every shot is a path of keys timed with warpU plus a creeping push-in,
// so no frame holds still; impact kicks flip sign every frame for 7 f.
export const FPS = 30;
export const VOICE_END = 49.21;
export const TOTAL = 1500; // 50.0 s
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const sec = (s: number) => Math.round(s * FPS);

// ---------------- set origins ----------------
export const BRAIN: V3 = [0, 0, 0];
export const HOME: V3 = [200, 0, 0];
export const HOSP: V3 = [400, 0, 0];
export const BC: V3 = [0, 1.95, 0]; // brain centre (front of the brain faces +x, the near hemisphere +z)
export const BULB: V3 = [1.0, 3.1, 0.5];
export const BATT: V3 = [-1.85, 0, 0.7]; // battery base (stands upright, 1.5 m)

// ---------------- story events (seconds, from the word timestamps) ----------------
export const T2PCT = 0.89; // "2%"
export const T20PCT = 5.32; // "20%"
export const T20W = 7.54; // "بـ20 وات"
export const TBULB = 9.23; // "لمبة"
export const T1953 = 10.58;
export const TNAME = 12.45; // "هنري مولايسون"
export const TSEIZE = 15.35; // "صرع"
export const TSCOV = 17.15; // "ويليام سكوفيل"
export const THART = 18.66; // "مستشفى هارتفورد"
export const TCUT = 19.89; // "يشيل"
export const THIPPO = 22.45; // "الحصين"
export const TOK = 24.33; // "والصرع راح"
export const TDOOM = 25.68; // "الكارثة"
export const TNOMEM = 27.78; // "تكوين"
export const TFORGET = 30.93; // "ينسى"
export const TWAKE = 32.33; // "بيصحى"
export const TDAY1 = 33.24; // "أول يوم"
export const TSTORE = 36.6; // "مخزن الذاكرة"
export const TPUZZLE = 38.72; // "مكنوش فاهمين"
export const T55 = 41.23;
export const TSTRANGE = 43.99; // "غربا"
export const T2008 = 45.48;
export const TWORLD = 47.61; // "العالم كله"
export const THOW = 48.28; // "الذاكرة بتشتغل إزاي"

export type Light = "day" | "golden" | "storm" | "room" | "moon";
export type SetName = "brain" | "home" | "hosp";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; sepia?: boolean; xray?: boolean; red?: boolean; old?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: sec(2.55), light: "moon", set: "brain" },
  { id: 2, a: sec(2.55), b: sec(4.7), light: "moon", set: "brain" },
  { id: 3, a: sec(4.7), b: sec(7.1), light: "moon", set: "brain" },
  { id: 4, a: sec(7.1), b: sec(10.45), light: "moon", set: "brain" },
  { id: 5, a: sec(10.45), b: sec(14.55), light: "room", set: "home", sepia: true },
  { id: 6, a: sec(14.55), b: sec(16.6), light: "room", set: "home", sepia: true },
  { id: 7, a: sec(16.6), b: sec(19.55), light: "room", set: "hosp" },
  { id: 8, a: sec(19.55), b: sec(23.2), light: "moon", set: "brain", xray: true },
  { id: 9, a: sec(23.2), b: sec(25.2), light: "room", set: "hosp" },
  { id: 10, a: sec(25.2), b: sec(26.5), light: "moon", set: "brain", xray: true, red: true },
  { id: 11, a: sec(26.5), b: sec(29.15), light: "moon", set: "brain", xray: true },
  { id: 12, a: sec(29.15), b: sec(32.2), light: "room", set: "home" },
  { id: 13, a: sec(32.2), b: sec(34.65), light: "room", set: "home" },
  { id: 14, a: sec(34.65), b: sec(37.45), light: "moon", set: "brain", xray: true },
  { id: 15, a: sec(37.45), b: sec(40.3), light: "room", set: "hosp" },
  { id: 16, a: sec(40.3), b: sec(44.85), light: "room", set: "home", old: true },
  { id: 17, a: sec(44.85), b: sec(46.6), light: "room", set: "home", sepia: true, old: true },
  { id: 18, a: sec(46.6), b: TOTAL, light: "moon", set: "brain" },
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
/** crossfades (frames) into a shot where time jumps */
export const XFADE: Record<number, number> = { 5: 10, 12: 8, 16: 10, 17: 10, 18: 10 };
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- people ----------------
const H = HOME[0], Q = HOSP[0];
export const SEAT_Y = 0.45, BED_Y = 0.52, HBED_Y = 0.6;
export const PEOPLE: Record<string, V3> = {
  henry: [H - 0.8, SEAT_Y, -1.45], // on the sofa
  henryBed: [H + 5.0, BED_Y, -1.35], // on the edge of his bed
  visitor: [H - 0.2, 0, -0.9],
  mother: [H - 1.25, 0, -0.95],
  friend: [H - 0.35, 0, -0.95],
  henryHosp: [Q, HBED_Y, -1.25],
  scoville: [Q + 0.75, 0, -0.5],
  nurse: [Q - 0.6, 0, -2.3],
};
export const CAL: V3 = [H + 5.0, 2.25, -2.93]; // wall calendar above the bed
export const eyeOf = (p: V3, h = 1.45): V3 => [p[0], p[1] + h, p[2]];
const sitEye = (p: V3): V3 => [p[0], p[1] + 1.05, p[2]];
/** look point a little under the face so the face sits in the upper half, clear of the caption band */
const face = (p: V3, k = 0.28): V3 => [p[0], p[1] + 1.05 - k, p[2]];

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Key = { f: number; pos: V3; look: V3; fov?: number; roll?: number };
export function warpU(T: number[], t: number) {
  const n = T.length; if (n < 2 || t <= T[0]) return 0; if (t >= T[n - 1]) return 1;
  const s: number[] = []; for (let i = 0; i < n - 1; i++) s.push((1 / (n - 1)) / (T[i + 1] - T[i]));
  const m = [0]; for (let i = 1; i < n - 1; i++) m.push((2 * s[i - 1] * s[i]) / (s[i - 1] + s[i])); m.push(0);
  let i = 0; while (t > T[i + 1]) i++;
  const h = T[i + 1] - T[i], x = (t - T[i]) / h, x2 = x * x, x3 = x2 * x;
  return (2 * x3 - 3 * x2 + 1) * (i / (n - 1)) + (x3 - 2 * x2 + x) * h * m[i] + (-2 * x3 + 3 * x2) * ((i + 1) / (n - 1)) + (x3 - x2) * h * m[i + 1];
}
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
type Path = { keys: Key[]; creep?: number };
const B = BC, P = PEOPLE;
const fr = (s: number) => sec(s);
const PATHS: Record<number, Path> = {
  // 1 hook: the brain alone on its pedestal, slow arc + push
  1: { keys: [
    { f: 0, pos: [2.4, 2.4, 6.6], look: [0, 1.55, 0], fov: 44, roll: 0.03 },
    { f: fr(2.55), pos: [1.3, 2.2, 5.9], look: [0, 1.5, 0], fov: 42, roll: -0.01 },
  ] },
  // 2 the memories swirl in around it
  2: { keys: [
    { f: fr(2.55), pos: [-2.0, 2.6, 6.8], look: [0, 1.6, 0], fov: 46 },
    { f: fr(4.7), pos: [-0.8, 2.4, 6.2], look: [0, 1.55, 0], fov: 46, roll: 0.02 },
  ] },
  // 3 the battery alone: one segment of five
  3: { keys: [
    { f: fr(4.7), pos: [-1.95, 1.05, 4.4], look: [-2.0, 0.72, 0.7], fov: 40, roll: -0.02 },
    { f: fr(7.1), pos: [-2.0, 0.95, 3.9], look: [-2.0, 0.7, 0.7], fov: 38, roll: 0.02 },
  ] },
  // 4 brain + bulb in one frame: the bulb's warm light rims the brain
  4: { keys: [
    { f: fr(7.1), pos: [0.6, 2.2, 5.6], look: [0.3, 1.9, 0], fov: 48 },
    { f: fr(10.45), pos: [0.2, 2.3, 6.1], look: [0.3, 1.95, 0], fov: 48, roll: -0.02 },
  ] },
  // 5 1953: the living room, then in close on Henry
  5: { keys: [
    { f: fr(10.45), pos: [H - 0.3, 2.2, 4.6], look: [H - 0.6, 1.2, -1.4], fov: 46 },
    { f: fr(12.4), pos: [P.henry[0] + 0.1, 1.7, 1.4], look: face(P.henry), fov: 42, roll: 0.02 },
    { f: fr(14.55), pos: [P.henry[0] + 0.15, 1.65, 0.75], look: face(P.henry), fov: 40 },
  ] },
  // 6 the seizure: close and tilted, drifting
  6: { keys: [
    { f: fr(14.55), pos: [P.henry[0] - 0.25, 1.62, 0.7], look: face(P.henry, 0.3), fov: 40, roll: -0.06 },
    { f: fr(16.6), pos: [P.henry[0] - 0.1, 1.62, 0.55], look: face(P.henry, 0.3), fov: 40, roll: 0.07 },
  ] },
  // 7 the hospital: Dr Scoville, the nurse behind the bed, Henry
  7: { keys: [
    { f: fr(16.6), pos: [Q + 0.1, 1.95, 4.9], look: [Q + 0.1, 1.2, -1.2], fov: 48 },
    { f: fr(19.55), pos: [Q + 0.15, 1.85, 4.2], look: [Q + 0.12, 1.25, -1.1], fov: 48, roll: 0.02 },
  ] },
  // 8 x-ray: into the brain; the hippocampus lights up
  8: { keys: [
    { f: fr(19.55), pos: [0.6, 2.4, 6.6], look: B, fov: 44 },
    { f: fr(21.6), pos: [0.2, 1.9, 4.8], look: add(B, [0, -0.2, 0.3]), fov: 40, roll: 0.02 },
    { f: fr(23.2), pos: [0.0, 1.75, 3.9], look: add(B, [-0.05, -0.25, 0.33]), fov: 38 },
  ] },
  // 9 it worked: Henry close, the nurse behind him, the monitor calm
  9: { keys: [
    { f: fr(23.2), pos: [Q + 0.15, 1.6, 1.4], look: face(P.henryHosp, 0.2), fov: 44 },
    { f: fr(25.2), pos: [Q + 0.1, 1.6, 1.05], look: face(P.henryHosp, 0.2), fov: 44, roll: 0.02 },
  ] },
  // 10 the catastrophe: whip onto the empty slot, red
  10: { keys: [
    { f: fr(25.2), pos: [1.4, 2.6, 5.0], look: add(B, [0, -0.1, 0.2]), fov: 44, roll: 0.06 },
    { f: fr(25.7), pos: [0.3, 1.9, 4.0], look: add(B, [-0.05, -0.25, 0.33]), fov: 40, roll: -0.03 },
    { f: fr(26.5), pos: [0.2, 1.85, 3.8], look: add(B, [-0.05, -0.25, 0.33]), fov: 39, roll: -0.04 },
  ] },
  // 11 new memories fly at the brain and crumble before they reach it
  11: { keys: [
    { f: fr(26.5), pos: [2.4, 2.4, 6.8], look: [0.2, 1.6, 0.2], fov: 46 },
    { f: fr(29.15), pos: [1.7, 2.2, 6.1], look: [0.15, 1.6, 0.2], fov: 46, roll: 0.02 },
  ] },
  // 12 talking with a visitor... and then she is a stranger again
  12: { keys: [
    { f: fr(29.15), pos: [H - 0.45, 1.7, 3.5], look: [H - 0.5, 1.2, -1.1], fov: 46 },
    { f: fr(32.2), pos: [H - 0.5, 1.65, 3.0], look: [H - 0.5, 1.2, -1.15], fov: 46, roll: 0.02 },
  ] },
  // 13 he wakes on the edge of his bed under the calendar
  13: { keys: [
    { f: fr(32.2), pos: [P.henryBed[0] - 0.05, 1.7, 0.75], look: [P.henryBed[0], 1.6, -1.6], fov: 46 },
    { f: fr(34.65), pos: [P.henryBed[0] - 0.02, 1.7, 0.5], look: [P.henryBed[0], 1.62, -1.7], fov: 46, roll: -0.02 },
  ] },
  // 14 nobody knew: the slot was the memory store
  14: { keys: [
    { f: fr(34.65), pos: [-1.8, 2.2, 6.2], look: B, fov: 44 },
    { f: fr(37.45), pos: [-0.5, 1.85, 4.2], look: add(B, [-0.05, -0.25, 0.33]), fov: 40, roll: 0.02 },
  ] },
  // 15 the doctors did not know what the region did
  15: { keys: [
    { f: fr(37.45), pos: [Q + 0.15, 1.85, 4.0], look: [Q + 0.1, 1.25, -1.1], fov: 50 },
    { f: fr(40.3), pos: [Q + 0.15, 1.8, 3.5], look: [Q + 0.1, 1.3, -1.1], fov: 50, roll: -0.02 },
  ] },
  // 16 fifty-five years: the family visits, he does not know them
  16: { keys: [
    { f: fr(40.3), pos: [H - 0.8, 1.75, 3.8], look: [H - 0.8, 1.2, -1.2], fov: 48 },
    { f: fr(44.85), pos: [H - 0.8, 1.7, 3.2], look: [H - 0.8, 1.25, -1.25], fov: 48, roll: 0.02 },
  ] },
  // 17 2008: the empty sofa, his photo left on it
  17: { keys: [
    { f: fr(44.85), pos: [H - 0.6, 1.5, 1.6], look: [H - 0.8, 0.95, -1.6], fov: 44 },
    { f: fr(46.6), pos: [H - 0.7, 1.45, 1.2], look: [H - 0.8, 0.95, -1.6], fov: 42 },
  ] },
  // 18 the world learns: crane out from the glowing brain
  18: { keys: [
    { f: fr(46.6), pos: [0.9, 2.2, 5.6], look: [0, 1.6, 0], fov: 44 },
    { f: TOTAL, pos: [2.0, 3.2, 8.6], look: [0, 1.7, 0], fov: 46, roll: 0.03 },
  ] },
};

const KICKS: [number, number][] = [[T2PCT, 0.6], [T20PCT, 0.6], [T20W, 0.7], [TSEIZE, 1.2], [15.9, 0.8], [TDOOM, 1.6], [TFORGET, 0.5], [T55, 0.5], [T2008, 0.4]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const p = PATHS[id], ks = p.keys, s = SHOTS[id - 1];
  const u = warpU(ks.map((k) => k.f), f), x = u * (ks.length - 1), i = Math.min(ks.length - 2, Math.floor(x)), k = x - i;
  const a = ks[i], b = ks[i + 1];
  let pos = lerp3(a.pos, b.pos, k), look = lerp3(a.look, b.look, k);
  const push = Math.exp(-(p.creep ?? 0.002) * (f - s.a));
  pos = lerp3(look, pos, push);
  const c: Cam = { pos, look, fov: (a.fov ?? 40) + ((b.fov ?? 40) - (a.fov ?? 40)) * k, roll: (a.roll ?? 0) + ((b.roll ?? 0) - (a.roll ?? 0)) * k };
  const kk = kickAt(f / FPS);
  if (!kk) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * kk;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + kk * 0.004 };
};

// ---------------- lens ----------------
const CINF: Record<number, number> = { 5: 8, 6: 14, 7: 8, 9: 10, 12: 10, 13: 8, 15: 6, 16: 8, 17: 6 };
export const dofAt = (f: number): { cInf: number; focus?: V3 } => {
  const s = shotAt(f);
  return { cInf: CINF[s.id] ?? 0 };
};
