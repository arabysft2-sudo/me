// Apollo 12 "SCE to AUX" short: shots keyed to the voice-over word timestamps (words.ts), camera paths, story events.
// Every location lives in one three.js scene at its own x offset (world.ts); each shot shows one set.
// Camera grammar (SKILL.md metric 8): every shot is a path of keys timed with warpU (monotone cubic, non-zero speed
// at interior keys) plus a creeping push-in, so no frame holds still; impact kicks flip sign every frame for 7 f.
export const FPS = 30;
export const VOICE_END = 53.5;
export const TOTAL = Math.round((VOICE_END + 0.5) * FPS); // 1620
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const sec = (s: number) => Math.round(s * FPS);

// ---------------- set origins ----------------
export const PAD: V3 = [0, 0, 0]; // launch pad; the rocket stands on the mobile launcher (deck at y = 8)
export const DECK = 8;
export const CAPS: V3 = [300, 0, 0]; // capsule interior
export const MCC: V3 = [200, 0, 0]; // mission control room
export const MOON: V3 = [600, 0, 0];
export const SEA: V3 = [900, 0, 0];

// ---------------- story events (seconds, from the word timestamps) ----------------
export const STRIKE1 = 7.68; // "صاعقة ضربت"
export const STRIKE2 = 10.75; // "صاعقة تانية"
export const CRACKLE = [0.0, 1.35]; // hook: lightning crawling through the clouds above the pad
export const BRIDGE_ON = 16.86; // "كوبري كهربا"
export const ALARM = 19.74; // "ولعت"
export const GARBAGE = 24.59; // "تهييس"
export const SCE_AT = 37.73; // "SCE"
export const HUH = [40.79, 41.42]; // "اتخض إيه ده"
export const SENT = 42.54; // "اتنفذ"
export const FLIP = 43.92; // "المفتاح"
export const GREEN_DONE = 45.78; // "رجعت"
export const STRIKES = [STRIKE1, STRIKE2];
export const FLASHES = [STRIKE1, STRIKE2, BRIDGE_ON];

export type Light = "day" | "golden" | "storm" | "room" | "moon";
export type SetName = "pad" | "caps" | "mcc" | "moon" | "sea";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; rocketY?: (t: number) => number; sepia?: boolean; fog?: [number, number] };
// rocket base height per shot (cheated per shot: the sky shots put it where the framing needs it)
const lift = (t: number) => (t < 3.05 ? 0 : 3.2 * (t - 3.05) ** 2);
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: sec(2.88), light: "storm", set: "pad", rocketY: () => 0 },
  { id: 2, a: sec(2.88), b: sec(5.47), light: "storm", set: "pad", rocketY: lift },
  { id: 3, a: sec(5.47), b: sec(9.27), light: "storm", set: "pad", rocketY: (t) => 520 + 30 * (t - 5.47), fog: [60, 520] },
  { id: 4, a: sec(9.27), b: sec(11.9), light: "storm", set: "pad", rocketY: (t) => 640 + 30 * (t - 9.27), fog: [60, 520] },
  { id: 5, a: sec(11.9), b: sec(18.2), light: "storm", set: "pad", rocketY: (t) => 300 + 6 * (t - 11.9), fog: [300, 2200] },
  { id: 6, a: sec(18.2), b: sec(21.21), light: "room", set: "caps" },
  { id: 7, a: sec(21.21), b: sec(22.31), light: "room", set: "caps" },
  { id: 8, a: sec(22.31), b: sec(25.31), light: "room", set: "mcc" },
  { id: 9, a: sec(25.31), b: sec(27.77), light: "room", set: "mcc" },
  { id: 10, a: sec(27.77), b: sec(31.51), light: "room", set: "mcc" },
  { id: 11, a: sec(31.51), b: sec(32.74), light: "room", set: "mcc" },
  { id: 12, a: sec(32.74), b: sec(35.54), light: "room", set: "mcc", sepia: true },
  { id: 13, a: sec(35.54), b: sec(39.6), light: "room", set: "mcc" },
  { id: 14, a: sec(39.6), b: sec(43.27), light: "room", set: "mcc" },
  { id: 15, a: sec(43.27), b: sec(46.96), light: "room", set: "caps" },
  { id: 16, a: sec(46.96), b: sec(48.18), light: "day", set: "pad", rocketY: (t) => 2960 + 40 * (t - 46.96), fog: [400, 3000] },
  { id: 17, a: sec(48.18), b: sec(48.91), light: "moon", set: "moon" },
  { id: 18, a: sec(48.91), b: sec(50.5), light: "day", set: "sea" },
  { id: 19, a: sec(50.5), b: TOTAL, light: "room", set: "mcc" },
];
export const CLOUD_DECK = 2985; // shot 16: the rocket breaks out of the cloud tops into the sun
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
/** crossfades (frames) into a shot: only where time jumps (the flashback and the epilogue beats) */
export const XFADE: Record<number, number> = { 12: 8, 13: 8, 17: 6, 18: 6, 19: 8 };
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};
export const rocketY = (id: number, t: number) => SHOTS[id - 1].rocketY?.(t) ?? 0;

// ---------------- characters ----------------
// capsule: Conrad (left), Gordon (middle), Bean (right, next to the panel). Mission control: Griffin (flight
// director, back row centre), Aaron (EECOM, front row right), plus three controllers.
export const SEAT_Y = 0.45;
export const ASTRO: Record<"conrad" | "gordon" | "bean", V3> = {
  conrad: [CAPS[0] - 0.85, SEAT_Y, 0], gordon: [CAPS[0], SEAT_Y, 0.1], bean: [CAPS[0] + 0.85, SEAT_Y, 0],
};
export const PANEL_X = CAPS[0] + 2.35; // the instrument panel (right wall, facing -x)
export const SWITCH: V3 = [PANEL_X - 0.1, 1.55, 0.55]; // the SCE switch on the panel
export const ROW_A = 0.9, ROW_B = 4.9, RISER = 0.5; // controller z (standing behind their consoles) and the back-row riser
export const PEOPLE: Record<"griffin" | "aaron" | "c1" | "c2" | "c3", V3> = {
  griffin: [MCC[0] - 0.7, RISER, ROW_B],
  aaron: [MCC[0] + 1.9, 0, ROW_A],
  c1: [MCC[0] - 1.9, 0, ROW_A],
  c2: [MCC[0], 0, ROW_A + 0.1],
  c3: [MCC[0] + 1.2, RISER, ROW_B + 0.1],
};
export const eyeOf = (p: V3, h = 1.45): V3 => [p[0], p[1] + h, p[2]];

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Key = { f: number; pos: V3; look: V3; fov?: number; roll?: number };
/** monotone cubic timing over the key frames (SKILL.md warpU): returns path position 0..1 */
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
/** keys in a local frame: `o(f)` is added to every pos/look (the rocket's position for the flight shots) */
type Path = { keys: Key[]; o?: (f: number) => V3; creep?: number };
const R = (id: number) => (f: number): V3 => [0, rocketY(id, f / FPS), 0];
const C = CAPS, M = MCC;
const P = PEOPLE, A = ASTRO;
const PATHS: Record<number, Path> = {
  // 1 hook: start up in the crackling clouds, tilt down onto the rocket in the rain
  1: { keys: [
    { f: 0, pos: [70, 30, 150], look: [-5, 190, 0], fov: 46 },
    { f: 40, pos: [62, 24, 132], look: [0, 120, 0], fov: 44 },
    { f: 86, pos: [52, 20, 112], look: [0, 66, 0], fov: 42, roll: 0.02 },
  ] },
  // 2 liftoff: low near the flame trench, tilt up with the rising rocket
  2: { keys: [
    { f: 86, pos: [48, 6, 70], look: [0, 30, 0], fov: 44, roll: -0.03 },
    { f: 125, pos: [44, 5, 64], look: [0, 48, 0], fov: 44 },
    { f: 164, pos: [40, 4, 58], look: [0, 78, 0], fov: 46, roll: 0.04 },
  ] },
  // 3 T+36.5 s: flying beside the rocket in the cloud; punch-in on the strike
  3: { keys: [
    { f: 164, pos: [95, 70, 125], look: [0, 80, 0], fov: 42 },
    { f: 222, pos: [85, 78, 112], look: [0, 88, 0], fov: 42, roll: -0.03 },
    { f: 240, pos: [76, 86, 100], look: [0, 96, 0], fov: 40, roll: 0.04 },
    { f: 278, pos: [80, 84, 104], look: [0, 92, 0], fov: 41 },
  ], o: R(3) },
  // 4 T+52 s: other side, rocket climbing out of frame top; second bolt to the tail
  4: { keys: [
    { f: 278, pos: [-95, 50, 115], look: [0, 60, 0], fov: 44, roll: 0.03 },
    { f: 318, pos: [-88, 44, 106], look: [0, 55, 0], fov: 42 },
    { f: 357, pos: [-82, 40, 98], look: [0, 50, 0], fov: 40, roll: -0.04 },
  ], o: R(4) },
  // 5 wide: the rocket inside the charged cloud, then down the plume to the ground
  5: { keys: [
    { f: 357, pos: [-300, 360, 420], look: [0, 330, 0], fov: 40 },
    { f: 440, pos: [-330, 300, 470], look: [0, 280, 0], fov: 44 },
    { f: 500, pos: [-380, 230, 560], look: [0, 200, 0], fov: 50 },
    { f: 546, pos: [-400, 210, 600], look: [0, 180, 0], fov: 52, roll: 0.02 },
  ] },
  // 6 capsule: the three faces, whip to the panel as every light goes red, back to the shocked faces
  6: { keys: [
    { f: 546, pos: [C[0] - 0.4, 1.6, 5.6], look: [C[0], 1.2, 0], fov: 48 },
    { f: 580, pos: [C[0] - 0.2, 1.6, 5.1], look: [C[0] + 0.3, 1.2, 0], fov: 46 },
    { f: 596, pos: [C[0] - 0.3, 1.75, 2.4], look: [PANEL_X, 1.55, 0.2], fov: 44, roll: 0.05 },
    { f: 608, pos: [C[0] - 0.2, 1.75, 2.3], look: [PANEL_X, 1.55, 0.15], fov: 42, roll: 0.03 },
    { f: 624, pos: [C[0] + 0.2, 1.55, 4.8], look: [C[0] + 0.1, 1.2, 0], fov: 46, roll: -0.04 },
    { f: 636, pos: [C[0] + 0.25, 1.55, 4.6], look: [C[0] + 0.1, 1.2, 0], fov: 45, roll: -0.04 },
  ] },
  // 7 "FUEL CELLS OFFLINE": over Bean's shoulder at the red panel
  7: { keys: [
    { f: 636, pos: [C[0] + 0.4, 1.7, 2.2], look: [PANEL_X, 1.4, -0.1], fov: 46 },
    { f: 669, pos: [C[0] + 0.7, 1.65, 1.9], look: [PANEL_X, 1.4, -0.2], fov: 42, roll: 0.03 },
  ] },
  // 8 mission control: the wall screens over the room, push in as the data turns to garbage
  8: { keys: [
    { f: 669, pos: [M[0] + 1, 5.2, 10.5], look: [M[0], 3.6, -6], fov: 50 },
    { f: 720, pos: [M[0] + 0.5, 4.6, 7.0], look: [M[0], 4.0, -6], fov: 46 },
    { f: 759, pos: [M[0], 4.4, 4.2], look: [M[0], 4.4, -6], fov: 42, roll: 0.04 },
  ] },
  // 9 Griffin reaching for the abort
  9: { keys: [
    { f: 759, pos: [P.griffin[0] + 1.2, 2.1, ROW_B - 3.4], look: eyeOf(P.griffin, 1.3), fov: 40 },
    { f: 795, pos: [P.griffin[0] + 0.8, 2.15, ROW_B - 2.8], look: eyeOf(P.griffin, 1.35), fov: 38, roll: -0.03 },
    { f: 833, pos: [P.griffin[0] + 0.5, 2.25, ROW_B - 2.3], look: eyeOf(P.griffin, 1.45), fov: 36, roll: 0.03 },
  ] },
  // 10 the young engineer: dolly along the front row to Aaron
  10: { keys: [
    { f: 833, pos: [M[0] - 1.5, 1.9, -2.6], look: [M[0] + 0.5, 1.5, ROW_A], fov: 44 },
    { f: 880, pos: [P.aaron[0] - 0.8, 1.85, -2.4], look: eyeOf(P.aaron, 1.45), fov: 40 },
    { f: 945, pos: [P.aaron[0] - 0.3, 1.8, -1.9], look: eyeOf(P.aaron, 1.42), fov: 36, roll: 0.03 },
  ] },
  // 11 close-up: Aaron's eyes on the screen (lens behind his console)
  11: { keys: [
    { f: 945, pos: [P.aaron[0] + 0.05, 1.52, ROW_A - 1.25], look: eyeOf(P.aaron, 1.42), fov: 34 },
    { f: 982, pos: [P.aaron[0] - 0.02, 1.5, ROW_A - 1.0], look: eyeOf(P.aaron, 1.42), fov: 32, roll: -0.03 },
  ] },
  // 12 flashback 1968: same room in sepia, a slow side track
  12: { keys: [
    { f: 982, pos: [P.aaron[0] - 2.2, 2.0, -1.8], look: eyeOf(P.aaron, 1.4), fov: 42, roll: 0.03 },
    { f: 1066, pos: [P.aaron[0] - 1.2, 1.9, -1.9], look: eyeOf(P.aaron, 1.45), fov: 40, roll: -0.02 },
  ] },
  // 13 "SCE to AUX": push in on Aaron, punch on the ribbon
  13: { keys: [
    { f: 1066, pos: [P.aaron[0] + 1.3, 1.9, -2.6], look: eyeOf(P.aaron, 1.45), fov: 42 },
    { f: 1126, pos: [P.aaron[0] + 0.7, 1.85, -2.1], look: eyeOf(P.aaron, 1.42), fov: 38 },
    { f: 1140, pos: [P.aaron[0] + 0.45, 1.85, -1.75], look: eyeOf(P.aaron, 1.42), fov: 35, roll: 0.04 },
    { f: 1188, pos: [P.aaron[0] + 0.4, 1.82, -1.6], look: eyeOf(P.aaron, 1.42), fov: 34, roll: 0.02 },
  ] },
  // 14 the room is confused: wide over the rows, then onto Griffin's nod
  14: { keys: [
    { f: 1188, pos: [M[0] + 0.4, 2.9, -5.6], look: [M[0], 1.8, 3.0], fov: 54 },
    { f: 1250, pos: [M[0] + 0.2, 2.7, -4.8], look: [M[0], 1.9, 3.2], fov: 52, roll: -0.03 },
    { f: 1272, pos: [P.griffin[0] + 0.9, 2.3, ROW_B - 3.0], look: eyeOf(P.griffin, 1.4), fov: 40 },
    { f: 1298, pos: [P.griffin[0] + 0.6, 2.3, ROW_B - 2.5], look: eyeOf(P.griffin, 1.45), fov: 37, roll: 0.03 },
  ] },
  // 15 capsule: Bean flips the switch (insert), the panel goes green, relief
  15: { keys: [
    { f: 1298, pos: [C[0] + 0.6, 1.6, 4.0], look: [A.bean[0] + 0.2, 1.25, 0], fov: 46 },
    { f: 1314, pos: [SWITCH[0] - 1.0, 1.75, SWITCH[2] + 0.9], look: SWITCH, fov: 36, roll: 0.04 },
    { f: 1336, pos: [SWITCH[0] - 0.85, 1.72, SWITCH[2] + 0.75], look: SWITCH, fov: 34, roll: 0.02 },
    { f: 1372, pos: [C[0] - 0.5, 1.75, 2.4], look: [PANEL_X, 1.5, 0.1], fov: 46 },
    { f: 1409, pos: [C[0] - 0.2, 1.6, 5.4], look: [C[0] + 0.1, 1.2, 0], fov: 48, roll: -0.02 },
  ] },
  // 16 out of the clouds into the sun
  16: { keys: [
    { f: 1409, pos: [60, 32, 95], look: [0, 40, 0], fov: 46, roll: 0.04 },
    { f: 1446, pos: [64, 40, 88], look: [0, 75, 0], fov: 46, roll: -0.02 },
  ], o: R(16) },
  // 17 the moon: the flag beat
  17: { keys: [
    { f: 1446, pos: [MOON[0] + 3.4, 1.4, 6.0], look: [MOON[0], 1.4, 0], fov: 42 },
    { f: 1467, pos: [MOON[0] + 2.6, 1.3, 5.0], look: [MOON[0], 1.5, 0], fov: 40, roll: 0.03 },
  ] },
  // 18 splashdown: parachutes down onto the sea
  18: { keys: [
    { f: 1467, pos: [SEA[0] + 34, 10, 46], look: [SEA[0], 26, 0], fov: 44 },
    { f: 1515, pos: [SEA[0] + 28, 6, 38], look: [SEA[0], 6, 0], fov: 42, roll: -0.03 },
  ] },
  // 19 hero: Aaron at his console under the SCE TO AUX label, slow crane out
  19: { keys: [
    { f: 1515, pos: [P.aaron[0] + 0.3, 1.75, -1.6], look: eyeOf(P.aaron, 1.42), fov: 36 },
    { f: 1620, pos: [P.aaron[0] + 0.9, 2.5, -3.6], look: eyeOf(P.aaron, 1.35), fov: 42, roll: 0.03 },
  ] },
};

// impact kicks: image offset flips sign every frame, decays over 7 f
const KICKS: [number, number][] = [[STRIKE1, 1.6], [STRIKE2, 1.3], [BRIDGE_ON, 0.8], [ALARM, 0.6], [SCE_AT, 0.5], [FLIP, 0.5], [CRACKLE[1], 0.5]];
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
  const a = ks[i], b = ks[i + 1], o: V3 = p.o ? p.o(f) : [0, 0, 0];
  let pos = add(lerp3(a.pos, b.pos, k), o), look = add(lerp3(a.look, b.look, k), o);
  // creeping push-in: 0.2 %/f toward the look point (never a frozen hold)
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
export type Dof = { f: number; cInf: number; focus?: V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
  { f: SHOTS[5].a, cInf: 12, focus: [CAPS[0], 1.4, 0] }, // capsule faces
  { f: 592, cInf: 8 }, // the panel (focus = look)
  { f: 620, cInf: 12, focus: [CAPS[0], 1.4, 0] },
  { f: SHOTS[6].a, cInf: 10 },
  { f: SHOTS[7].a, cInf: 0 }, // room wide
  { f: SHOTS[8].a, cInf: 12, focus: eyeOf(PEOPLE.griffin) },
  { f: SHOTS[9].a, cInf: 10, focus: eyeOf(PEOPLE.aaron) },
  { f: SHOTS[10].a, cInf: 15, focus: eyeOf(PEOPLE.aaron) },
  { f: SHOTS[11].a, cInf: 10, focus: eyeOf(PEOPLE.aaron) },
  { f: SHOTS[12].a, cInf: 12, focus: eyeOf(PEOPLE.aaron) },
  { f: SHOTS[13].a, cInf: 0 },
  { f: 1272, cInf: 12, focus: eyeOf(PEOPLE.griffin) },
  { f: SHOTS[14].a, cInf: 12, focus: [CAPS[0] + 0.5, 1.4, 0] },
  { f: 1314, cInf: 16 }, // switch insert (focus = look)
  { f: 1372, cInf: 8 },
  { f: SHOTS[15].a, cInf: 0 },
  { f: SHOTS[18].a, cInf: 12, focus: eyeOf(PEOPLE.aaron) },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  return DOF[i];
};
