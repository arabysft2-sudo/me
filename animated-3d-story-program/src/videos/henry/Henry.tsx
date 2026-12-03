// Henry Molaison (patient H.M.): the man who could not make new memories. Arabic voice-over, 3D toon.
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
import { TOTAL, FPS, SHOTS, layersAt, dofAt, shotAt, TSEIZE, TDOOM } from "./story";
import { WORDS } from "./words";

export const HENRY_FRAMES = TOTAL;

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
  const [handle] = useState(() => delayRender("henry kit"));
  useEffect(() => {
    // captions use the system Cairo/Tajawal (installed by the render workflow); wait for them before the first frame
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    const ready = fonts ? Promise.all([fonts.load('900 96px "Cairo"', "هنري"), fonts.load('700 96px "Tajawal"', "هنري")]).catch(() => null) : Promise.resolve(null);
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
  fx.lens.cInf = d.cInf;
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
    <div style={{ position: "absolute", left: 60, right: 60, top: 1560, display: "flex", justifyContent: "center" }}>
      <div dir={c.ltr ? "ltr" : "rtl"} style={{
        fontFamily: '"Cairo", "Tajawal", "Noto Sans Arabic", sans-serif', fontWeight: 900, fontSize: size, lineHeight: 1.25, color: "#ffffff",
        textAlign: "center", WebkitTextStroke: "14px #1a1220", paintOrder: "stroke fill", textShadow: "0 8px 0 rgba(20,12,30,0.55)",
        transform: `scale(${pop})`, whiteSpace: "nowrap", maxWidth: 960, unicodeBidi: "isolate",
      }}>{c.text}</div>
    </div>
  );
};

export const HenryShort: React.FC = () => {
  const f = useCurrentFrame();
  const kit = useKit();
  if (!kit) return null;
  const t = f / FPS, s = shotAt(f);
  // the seizure: hard white flickers; the catastrophe: one red slam
  let flash = 0, redFlash = 0;
  if (t >= TSEIZE - 2 / FPS && t < TSEIZE + 0.9) { const n = f - Math.round(TSEIZE * FPS) + 2; flash = [0.4, 0.15, 0.3, 0.05, 0.2, 0, 0.15, 0, 0.08][n] ?? (n % 5 === 0 ? 0.06 : 0); }
  { const n = f - Math.round(TDOOM * FPS) + 2; if (n >= 0 && n < 8) redFlash = [0.8, 0.6, 0.45, 0.32, 0.22, 0.14, 0.08, 0.03][n]; }
  const vign = s.red ? 0.55 + 0.15 * Math.sin(t * 14) : 0;
  const fade = Math.max(0, Math.min(1, (f - (TOTAL - 22)) / 20));
  return (
    <AbsoluteFill style={{ background: "#141832" }}>
      {layersAt(f).map((l, i) => <ShotView key={i ? "over" : "base"} id={l.id} kit={kit} alpha={l.alpha} />)}
      {vign > 0 && <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(255,40,40,0) 45%, rgba(200,10,20,0.85) 100%)", opacity: vign }} />}
      {flash > 0 && <AbsoluteFill style={{ background: "#fffbe8", opacity: flash }} />}
      {redFlash > 0 && <AbsoluteFill style={{ background: "#e0202a", opacity: redFlash }} />}
      <Caption t={t} />
      {fade > 0 && <AbsoluteFill style={{ background: "#000000", opacity: fade }} />}
    </AbsoluteFill>
  );
};
