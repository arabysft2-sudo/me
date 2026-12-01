// "Three words saved the flight to the moon": Apollo 12's lightning strikes (14 Nov 1969), Arabic voice-over.
// Same engine and post chain as the bridge short (Bridge.tsx): InkPass -> lens blur pre + main -> bloom (emissive
// only) -> NEUTRAL tone map -> colour grade, MSAA 4. On top: rain over the storm shots, strike flashes, the sepia
// flashback, the end fade and the Arabic word captions (RTL, Cairo/Tajawal bold, lower middle).
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { World, loadKit, Kit } from "./world";
import { InkPass, noInkFallback } from "./ink";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "./grade";
import { TOTAL, FPS, SHOTS, layersAt, dofAt, FLASHES, STRIKES, CRACKLE, shotAt } from "./story";
import { WORDS } from "./words";

export const APOLLO12_FRAMES = TOTAL;

type PostToggles = { ink: boolean; lens: boolean; bloom: boolean; grade: boolean };
const toggles = (): PostToggles => ({ ink: true, lens: true, bloom: true, grade: true, ...((getInputProps() as { post?: Partial<PostToggles> }).post ?? {}) });
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.6, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass, setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();

const useKit = () => {
  const [kit, setKit] = useState<Kit | null>(null);
  const [handle] = useState(() => delayRender("apollo12 kit"));
  useEffect(() => {
    // captions use the system Cairo/Tajawal (installed by the render workflow); wait for them before the first frame
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    const ready = fonts ? Promise.all([fonts.load('900 96px "Cairo"', "أبولو"), fonts.load('700 96px "Tajawal"', "أبولو")]).catch(() => null) : Promise.resolve(null);
    Promise.all([loadKit(), ready]).then(([k]) => { setKit(k); continueRender(handle); });
  }, [handle]);
  return kit;
};

const Inner: React.FC<{ id: number; kit: Kit }> = ({ id, kit }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new World(kit), [kit]);
  const on = useMemo(toggles, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const post = useMemo(() => {
    const passes = [
      on.ink ? <primitive key="ink" object={fx.ink} dispose={null} /> : null,
      on.lens ? <primitive key="pre" object={fx.lens.pre} dispose={null} /> : null,
      on.lens ? <primitive key="main" object={fx.lens.main} dispose={null} /> : null,
      on.bloom ? <primitive key="bloom" object={fx.bloom} dispose={null} /> : null,
      <primitive key="tone" object={fx.tone} dispose={null} />,
      on.grade ? <primitive key="grade" object={fx.grade} dispose={null} /> : null,
    ].filter((e): e is React.ReactElement => e !== null);
    return <EffectComposer multisampling={4}>{passes}</EffectComposer>;
  }, [fx, on]);
  const cam = camera as THREE.PerspectiveCamera;
  const target = world.update(id, f, cam, scene);
  noInkFallback(world.root);
  const d = dofAt(f);
  cam.getWorldDirection(fwd);
  if (d.focus) fpt.set(...d.focus); else fpt.copy(target);
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd));
  fx.lens.cInf = SHOTS[id - 1].set === "pad" ? 0 : d.cInf;
  gradeFor(fx.grade, SHOTS[id - 1].light);
  return (
    <>
      <primitive object={world.root} dispose={null} />
      {post}
    </>
  );
};

const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
const ShotView: React.FC<{ id: number; kit: Kit; alpha: number }> = ({ id, kit, alpha }) => (
  <AbsoluteFill style={{ opacity: alpha, filter: SHOTS[id - 1].sepia ? "sepia(0.85) contrast(1.05) brightness(1.02)" : undefined }}>
    <ThreeCanvas width={1080} height={1920} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.1, far: 9000 }}>
      <Inner id={id} kit={kit} />
    </ThreeCanvas>
  </AbsoluteFill>
);

// ---------------- rain (storm shots) ----------------
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const Rain: React.FC<{ f: number; k: number }> = ({ f, k }) => {
  const lines = [];
  for (let i = 0; i < 140; i++) {
    const x = hh(i, 1) * 1180 - 50, sp = 70 + hh(i, 2) * 50, len = 60 + hh(i, 3) * 80, y = ((hh(i, 4) * 2200 + f * sp) % 2200) - 200;
    lines.push(<line key={i} x1={x} y1={y} x2={x - len * 0.18} y2={y + len} stroke="rgba(215,228,255,0.42)" strokeWidth={2 + hh(i, 5) * 2.5} strokeLinecap="round" />);
  }
  return <svg width={1080} height={1920} style={{ position: "absolute", opacity: k }}>{lines}</svg>;
};

// ---------------- captions ----------------
// one word, or a short phrase where a tiny word leans on the next one; each chunk holds until the next starts
const SMALL = new Set(["في", "ما", "إن", "هو", "اللي", "دي", "بس", "to", "ده", "كل", "وفي", "كان", "لحد", "على", "بص"]);
type Chunk = { text: string; a: number; b: number; ltr: boolean };
const CHUNKS: Chunk[] = (() => {
  const out: Chunk[] = [];
  for (let i = 0; i < WORDS.length; i++) {
    const w = WORDS[i];
    const prev = out[out.length - 1];
    const last = prev ? prev.text.split(" ").pop()! : "";
    const joinPrev = !!prev && w.a - prev.b < 0.15 && prev.text.split(" ").length < 3 && (SMALL.has(last) || w.w === "to" || last === "to");
    if (joinPrev) { prev.text += " " + w.w; prev.b = w.b; prev.ltr = /^[A-Za-z]/.test(prev.text); }
    else out.push({ text: w.w, a: w.a, b: w.b, ltr: /^[A-Za-z]/.test(w.w) });
  }
  for (let i = 0; i < out.length; i++) { const nx = out[i + 1]; out[i].b = nx ? Math.min(nx.a, out[i].b + 0.6) : out[i].b + 0.5; }
  return out;
})();
const Caption: React.FC<{ t: number }> = ({ t }) => {
  const c = CHUNKS.find((k) => t >= k.a - 1 / FPS && t < k.b);
  if (!c) return null;
  const age = (t - c.a) * FPS, pop = age < 4 ? 0.82 + 0.18 * (1 - (1 - age / 4) ** 3) + (age >= 2 ? 0.04 * Math.sin((age / 4) * Math.PI) : 0) : 1;
  const size = c.text.length > 12 ? 104 : 124;
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 1250, display: "flex", justifyContent: "center" }}>
      <div dir={c.ltr ? "ltr" : "rtl"} style={{
        fontFamily: '"Cairo", "Tajawal", "Noto Sans Arabic", sans-serif', fontWeight: 900, fontSize: size, lineHeight: 1.25, color: "#ffffff",
        textAlign: "center", WebkitTextStroke: "14px #1a1220", paintOrder: "stroke fill", textShadow: "0 8px 0 rgba(20,12,30,0.55)",
        transform: `scale(${pop})`, whiteSpace: "nowrap", maxWidth: 960, unicodeBidi: "isolate",
      }}>{c.text}</div>
    </div>
  );
};

export const Apollo12Short: React.FC = () => {
  const f = useCurrentFrame();
  const kit = useKit();
  if (!kit) return null;
  const t = f / FPS, s = shotAt(f);
  // white flash on each strike and the bridge (4 frames), a softer one on the hook's crackle
  let flash = 0;
  for (const t0 of FLASHES) { const n = f - Math.round(t0 * FPS) + 2; if (n >= 0 && n < 6) flash = Math.max(flash, [0.95, 0.8, 0.35, 0.6, 0.25, 0.1][n] * (STRIKES.includes(t0) ? 1 : 0.6)); }
  for (const t0 of CRACKLE) { const n = f - Math.round(t0 * FPS); if (n >= 0 && n < 4) flash = Math.max(flash, [0.45, 0.25, 0.35, 0.1][n]); }
  const rain = s.set === "pad" && s.id <= 5 ? 1 : 0;
  const fade = Math.max(0, Math.min(1, (f - (TOTAL - 22)) / 20));
  return (
    <AbsoluteFill style={{ background: "#1c2238" }}>
      {layersAt(f).map((l, i) => <ShotView key={i ? "over" : "base"} id={l.id} kit={kit} alpha={l.alpha} />)}
      {rain > 0 && <Rain f={f} k={rain} />}
      {flash > 0 && <AbsoluteFill style={{ background: "#f4f7ff", opacity: flash }} />}
      <Caption t={t} />
      {fade > 0 && <AbsoluteFill style={{ background: "#000000", opacity: fade }} />}
    </AbsoluteFill>
  );
};
