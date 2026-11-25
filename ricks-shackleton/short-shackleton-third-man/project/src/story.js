// RicksClips-Engine 3.0.1 — "ظاهرة الرجل الثالث" (إرنست شاكلتون 1916)
// 26 dynamic camera shots (~2.43s average interval) across 6 richly dressed 3D sets.
import words from "./words.js";

export default {
  seed: 1916,
  words,
  light: "glacier_dusk",
  captionStyle: {
    font: "Cairo, Tajawal, Noto Sans Arabic, Nunito",
    sizePx: 82,
    strokePx: 16,
  },
  lights: {},

  build({ W, kit, mat, glow, cast, fx, makeLook, rand, aim, aerial, THREE, makePalette, tintLight, buildSet, prop, dress, lights, LIGHTS }) {
    // =========================================================================
    // 1. PALETTES & LIGHTING PRESETS (high-chroma warm-vs-cool contrast)
    // =========================================================================
    const palIce = makePalette(rand.fork(1), { family: "blue", accent: "orange" });
    const palOcean = makePalette(rand.fork(2), { family: "indigo", accent: "amber" });
    const palStation = makePalette(rand.fork(3), { family: "amber", accent: "teal" });

    this.lights.glacier_dusk = {
      ...LIGHTS.day,
      sun: { az: 58, el: 28, color: [1.0, 0.86, 0.64], intensity: 3.1 },
      hemi: { sky: "#7bb6ff", ground: "#6f86a8", intensity: 1.4 },
      sky: { top: "#1d6ff2", mid: "#63a4f5", horizon: "#cbe3f8" },
      fog: { near: 32, far: 260 },
      grade: { lift: [0.032, 0.03, 0.044], shadowTint: [0.88, 0.95, 1.14], highTint: [1.08, 1.01, 0.91], sat: 1.24, contrast: 1.06, vignette: 0.42 },
    };
    this.lights.ocean_storm = {
      ...LIGHTS.night,
      sun: { az: 64, el: 34, color: [0.85, 0.92, 1.0], intensity: 2.1 },
      hemi: { sky: "#4b7be0", ground: "#1f4e78", intensity: 1.45 },
      sky: { top: "#14246b", mid: "#27489e", horizon: "#5d84cc" },
      fog: { near: 26, far: 210 },
      card: [0.92, 0.95, 1.0],
      grade: { lift: [0.03, 0.032, 0.052], shadowTint: [0.86, 0.94, 1.18], highTint: [1.06, 1.0, 0.92], sat: 1.22, contrast: 1.08, vignette: 0.48 },
    };
    this.lights.island_cold = {
      ...LIGHTS.day,
      sun: { az: 52, el: 38, color: [0.98, 0.93, 0.84], intensity: 2.9 },
      hemi: { sky: "#82c2ff", ground: "#5c7a96", intensity: 1.35 },
      sky: { top: "#1e64b8", mid: "#5da2d8", horizon: "#c4dff2" },
      fog: { near: 36, far: 280 },
    };
    this.lights.gear_spotlight = {
      ...LIGHTS.golden,
      sun: { az: 48, el: 24, color: [1.0, 0.8, 0.52], intensity: 3.3 },
      hemi: { sky: "#7da8eb", ground: "#7e6854", intensity: 1.4 },
      sky: { top: "#1b56b8", mid: "#548ad6", horizon: "#c8d9f0" },
      fog: { near: 30, far: 220 },
    };
    this.lights.blizzard_night = {
      ...LIGHTS.night,
      sun: { az: 54, el: 36, color: [0.78, 0.88, 1.0], intensity: 1.9 },
      hemi: { sky: "#567ce6", ground: "#3c4b7a", intensity: 1.4 },
      sky: { top: "#182874", mid: "#2f4ca8", horizon: "#6e8cd4" },
      fog: { near: 24, far: 180 },
      card: [0.9, 0.93, 1.0],
      windowsGlow: true,
    };
    this.lights.station_warm = tintLight({
      ...LIGHTS.interior,
      sun: { az: 46, el: 50, color: [1.0, 0.84, 0.58], intensity: 2.4 },
      hemi: { sky: "#ffdfb4", ground: "#785842", intensity: 2.5 },
      windowsGlow: true,
    }, palStation);
    this.lights.mind_climax = {
      ...LIGHTS.night,
      sun: { az: 60, el: 32, color: [0.92, 0.95, 1.0], intensity: 2.2 },
      hemi: { sky: "#5a82eb", ground: "#354a7e", intensity: 1.5 },
      sky: { top: "#15256e", mid: "#2d52ad", horizon: "#6f98df" },
      fog: { near: 28, far: 230 },
      card: [0.95, 0.97, 1.0],
      grade: { lift: [0.032, 0.034, 0.056], shadowTint: [0.85, 0.93, 1.2], highTint: [1.09, 1.02, 0.92], sat: 1.25, contrast: 1.08, vignette: 0.45 },
    };

    // =========================================================================
    // 2. HELPERS FOR CUSTOM 3D PROPS & ARCTIC ENVIRONMENT
    // =========================================================================
    const snowMat = (seed = 1, col = "#eaf3fc") => mat("stone", { color: col, seed });
    const iceMat = (seed = 2, col = "#7db8e8") => mat("stone", { color: col, seed });
    const rockMat = (seed = 3, col = "#4d5c72") => mat("stone", { color: col, seed });
    const woodMat = (seed = 4, col = "#9c6234") => mat("planks", { color: col, seed });
    const brassMat = (seed = 5) => mat("flat", { color: "#e0ad48", seed });
    const steelMat = (seed = 6) => mat("flat", { color: "#b8c8d8", seed });

    function addPeak(x, z, w, h, d, seed, { collide = true, name = "peak", foreground = false } = {}) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.add(kit.cyl(w * 0.14, w * 0.62, h, rockMat(seed, "#4b5c74"), { y: h * 0.5, seg: 7 }));
      g.add(kit.cyl(w * 0.06, w * 0.44, h * 0.58, snowMat(seed + 10, "#eef5fc"), { y: h * 0.72, seg: 7 }));
      g.add(kit.cyl(w * 0.08, w * 0.32, h * 0.48, iceMat(seed + 20, "#85bce8"), { x: w * 0.24, y: h * 0.24, z: d * 0.16, seg: 6 }));
      W.add(g, { collide, name, foreground });
      return g;
    }

    function addIceStake(x, z, ry = 0, flagCol = "#d94b38") {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      g.add(kit.cyl(0.035, 0.045, 1.5, woodMat(11, "#7d4f2a"), { y: 0.75, seg: 8 }));
      g.add(kit.box(0.46, 0.26, 0.03, mat("flat", { color: flagCol }), { x: 0.24, y: 1.32 }));
      g.add(kit.ball(0.22, snowMat(12), { y: 0.08, detail: 1 }));
      W.add(g, { collide: false, name: "stake" });
      return g;
    }

    function addSnowDrift(x, z, sx, sy, sz, seed = 1) {
      const b = kit.ball(1, snowMat(seed, "#eef5fc"), { x, y: -sy * 0.35, z, detail: 2 });
      b.scale.set(sx, sy, sz);
      W.add(b, { collide: false, name: "drift" });
      return b;
    }

    function addLantern(x, y, z, withLight = false, name = "lantern") {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.add(kit.cyl(0.11, 0.14, 0.08, brassMat(1), { y: 0.04 }));
      g.add(kit.cyl(0.09, 0.09, 0.22, glow([3.2, 2.2, 0.95]), { y: 0.19 }));
      g.add(kit.cyl(0.05, 0.13, 0.09, brassMat(2), { y: 0.34 }));
      g.add(kit.box(0.025, 0.24, 0.025, brassMat(3), { x: 0.105, y: 0.19 }));
      g.add(kit.box(0.025, 0.24, 0.025, brassMat(4), { x: -0.105, y: 0.19 }));
      W.add(g, { collide: false, name });
      if (withLight) {
        lights.practical({ kind: "desk", x, y: y + 0.22, z, color: "#ffbe6b", light: true, intensity: 3.4, distance: 11 });
      }
      return g;
    }

    // =========================================================================
    // 3. GLOBAL GROUND & DISTANT HORIZON MOUNTAINS
    // =========================================================================
    kit.ground(W, { kind: "stone", color: "#dde9f5", size: 520, uv: 5 });
    kit.hills(W, { count: 11, dist: 165, color: "#7ba7d4", seed: 19 });

    // =========================================================================
    // SET A (0, 0) — SOUTH GEORGIA UNMAPPED GLACIAL RIDGE
    // =========================================================================
    kit.path(W, [-10, 8], [14, -12], { width: 3.8, kind: "stone", color: "#c2d7ec", y: 0.03 });
    addPeak(-9.5, -10.5, 6.2, 11.5, 5.5, 101, { name: "sg_peak_nw" });
    addPeak(2.5, -14.5, 7.8, 15.0, 6.8, 102, { name: "sg_peak_n" });
    addPeak(12.5, -9.0, 6.4, 12.2, 5.8, 103, { name: "sg_peak_ne" });
    addPeak(-13.5, 1.5, 5.5, 9.2, 5.0, 104, { name: "sg_peak_w" });
    addPeak(13.5, 4.5, 5.2, 8.8, 4.8, 105, { name: "sg_peak_e" });
    addPeak(-7.5, -4.5, 2.4, 3.6, 2.2, 106, { name: "sg_crag_l" });
    addPeak(6.5, -4.8, 2.6, 4.1, 2.2, 107, { name: "sg_crag_r" });
    // Foreground snow rocks & trail stakes for 3 depth layers
    addSnowDrift(-4.2, 2.4, 2.2, 0.7, 1.6, 111);
    addSnowDrift(4.6, 2.0, 2.5, 0.8, 1.7, 112);
    addSnowDrift(-2.8, -3.5, 2.4, 0.85, 1.8, 113);
    addSnowDrift(3.4, -2.8, 2.2, 0.75, 1.5, 114);
    addIceStake(-3.6, 1.8, 0.3, "#d94b38");
    addIceStake(3.8, -1.5, -0.4, "#e38c2d");
    addIceStake(-1.8, -6.2, 0.2, "#d94b38");
    kit.rock(W, { x: -4.8, z: -1.2, s: 1.1 });
    kit.rock(W, { x: 5.2, z: -1.8, s: 1.25 });
    kit.rock(W, { x: 1.8, z: -7.5, s: 1.4 });
    kit.crate(W, { x: -4.2, z: -2.6, ry: 0.4, s: 0.7 });

    // Wooden expedition signpost on ridge (readable period sign)
    const sgSign = kit.signBoard("SOUTH GEORGIA\n1916", { w: 1.8, h: 0.85, bg: "#e6cfa8", color: "#261b18", border: "#5c3c24" });
    sgSign.position.set(4.5, 1.15, -3.2);
    sgSign.rotation.y = -0.35;
    W.add(sgSign, { collide: false, name: "sg_sign" });

    // Volumetric god-rays for climax (Set A)
    lights.shaft({ from: [4.5, 11.5, -3.0], dir: [-0.32, -0.88, 0.25], w: 3.4, h: 3.4, length: 14, color: "#cde2ff", strength: 0.28 });
    lights.shaft({ from: [-2.0, 12.0, -4.5], dir: [0.18, -0.92, 0.22], w: 2.8, h: 2.8, length: 14, color: "#ffe5b5", strength: 0.22 });

    // =========================================================================
    // SET B (80, 0) — JAMES CAIRD LIFEBOAT ON THE SOUTHERN OCEAN
    // =========================================================================
    kit.water(W, { x: 80, z: 0, w: 68, d: 68, color: "#0e74bc", y: 0.04 });
    // Sculpted wave crests & icebergs around the lifeboat
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const dist = 6.5 + (i % 3) * 3.2;
      const wv = kit.box(3.4 + (i % 2) * 1.4, 0.65, 1.3, mat("water", { color: i % 2 ? "#1e96db" : "#cbe6fa", seed: 200 + i }), {
        x: 80 + Math.cos(ang) * dist, y: 0.28, z: Math.sin(ang) * dist, ry: ang + 0.4, rx: 0.14,
      });
      W.add(wv, { collide: false, name: "wave" });
    }
    addPeak(70, -13, 5.5, 9.0, 4.8, 211, { name: "berg_l" });
    addPeak(91, -11, 6.0, 10.5, 5.2, 212, { name: "berg_r" });
    addPeak(82, -18, 7.2, 12.5, 6.0, 213, { name: "berg_back" });

    // Detailed multi-part 3D Wooden Lifeboat ("James Caird")
    const boat = new THREE.Group();
    boat.position.set(80, 0.15, 0);
    // Hull keel + side planks + bow/stern decks
    boat.add(kit.box(5.6, 0.55, 2.2, woodMat(220, "#9e6231"), { y: 0.35 }));
    boat.add(kit.box(5.8, 0.55, 0.16, woodMat(221, "#c78542"), { y: 0.78, z: 1.08 }));
    boat.add(kit.box(5.8, 0.55, 0.16, woodMat(222, "#c78542"), { y: 0.78, z: -1.08 }));
    boat.add(kit.box(0.22, 0.65, 2.24, woodMat(223, "#8a5226"), { x: -2.85, y: 0.82 }));
    boat.add(kit.box(0.22, 0.65, 2.24, woodMat(224, "#8a5226"), { x: 2.85, y: 0.82 }));
    // Three benches (thwarts)
    boat.add(kit.box(0.45, 0.09, 2.04, woodMat(225, "#d49852"), { x: -1.4, y: 0.74 }));
    boat.add(kit.box(0.45, 0.09, 2.04, woodMat(226, "#d49852"), { x: 0.0, y: 0.74 }));
    boat.add(kit.box(0.45, 0.09, 2.04, woodMat(227, "#d49852"), { x: 1.4, y: 0.74 }));
    // Mast + canvas sail + boom + oars
    boat.add(kit.cyl(0.06, 0.085, 4.4, woodMat(228, "#7d4920"), { x: -0.6, y: 2.35 }));
    boat.add(kit.box(2.3, 2.5, 0.08, mat("plaster", { color: "#f2e8d4", seed: 229 }), { x: 0.55, y: 2.85, z: 0.18, ry: -0.18 }));
    boat.add(kit.cyl(0.035, 0.04, 3.2, woodMat(230, "#a86b36"), { x: 0.6, y: 1.55, z: 0.22, rz: Math.PI / 2 }));
    boat.add(kit.cyl(0.03, 0.03, 3.0, woodMat(231, "#b57a40"), { x: -0.4, y: 0.92, z: 1.25, rx: 0.22, rz: 1.38 }));
    boat.add(kit.cyl(0.03, 0.03, 3.0, woodMat(232, "#b57a40"), { x: 0.5, y: 0.92, z: -1.25, rx: -0.22, rz: 1.42 }));
    // Supply crate & water barrel inside boat
    boat.add(kit.box(0.62, 0.45, 0.55, woodMat(233, "#7a4c28"), { x: 2.1, y: 0.85, z: -0.35 }));
    W.add(boat, { collide: false, name: "james_caird" });
    addLantern(81.8, 1.08, 0.65, true, "boat_lantern"); // Practical light #1

    // =========================================================================
    // SET C (160, 0) — ELEPHANT ISLAND CAMP (22 STRANDED MEN)
    // =========================================================================
    kit.water(W, { x: 160, z: 12, w: 66, d: 28, color: "#1279c2", y: 0.03 });
    addSnowDrift(160, -2.5, 11.5, 0.7, 8.5, 301);
    addPeak(150, -13, 6.2, 11.0, 5.5, 302, { name: "ei_cliff_l" });
    addPeak(161, -16, 7.6, 13.5, 6.5, 303, { name: "ei_cliff_c" });
    addPeak(171, -12, 5.8, 10.2, 5.2, 304, { name: "ei_cliff_r" });
    // Two overturned wooden boat huts on Elephant Island
    for (const [bx, bz, ry] of [[156.2, -5.2, 0.35], [163.8, -4.8, -0.3]]) {
      const hut = new THREE.Group();
      hut.position.set(bx, 0, bz);
      hut.rotation.y = ry;
      hut.add(kit.box(4.6, 0.9, 2.2, rockMat(310, "#5c6878"), { y: 0.45 }));
      hut.add(kit.cyl(0.45, 1.35, 4.8, woodMat(311, "#7c4c29"), { y: 1.32, rz: Math.PI / 2, seg: 10 }));
      hut.add(kit.box(0.9, 0.85, 0.12, mat("flat", { color: "#2b1d19" }), { x: 0, y: 0.55, z: 1.12 }));
      W.add(hut, { collide: true, name: "boat_hut" });
    }
    // Glowing blubber stove / barrel fire (Practical light #2)
    kit.barrel(W, { x: 160.0, z: -2.2 });
    const fireGlow = kit.ball(0.28, glow([3.5, 1.7, 0.55]), { x: 160.0, y: 1.05, z: -2.2, detail: 1 });
    W.add(fireGlow, { collide: false, name: "camp_fire" });
    lights.practical({ kind: "desk", x: 160.0, y: 1.25, z: -2.2, color: "#ff9b42", light: true, intensity: 3.6, distance: 12 });
    kit.crate(W, { x: 158.2, z: -1.6, ry: 0.4 });
    kit.crate(W, { x: 162.1, z: -1.8, ry: -0.3 });
    addIceStake(164.8, -1.2, 0.1, "#d94b38");
    const eiSign = kit.signBoard("ELEPHANT ISLAND\n22 MEN", { w: 2.0, h: 0.85, bg: "#e8d6b8", color: "#231a18", border: "#4d3422" });
    eiSign.position.set(155.8, 1.1, -1.4);
    eiSign.rotation.y = 0.25;
    W.add(eiSign, { collide: false, name: "ei_sign" });

    // =========================================================================
    // SET D (0, 65) — HERO GEAR MACRO LEDGE (ROPE, ICE AXE, SCREWED BOOT)
    // =========================================================================
    addPeak(-6.5, 56, 4.8, 8.2, 4.2, 401, { name: "gear_bg_l" });
    addPeak(5.8, 55, 5.2, 9.0, 4.5, 402, { name: "gear_bg_r" });
    // Sculpted ice/rock tabletop ledge
    const ledge = new THREE.Group();
    ledge.position.set(0, 0, 65);
    ledge.add(kit.box(4.8, 0.9, 2.4, snowMat(403, "#e8f2fc"), { y: 0.45 }));
    ledge.add(kit.box(4.6, 0.35, 2.2, iceMat(404, "#8fc2ea"), { y: 0.15 }));
    W.add(ledge, { collide: false, name: "gear_ledge" });

    // Hero Prop 1: Coiled Hemp Rope (at x = -0.85, y = 0.92, z = 65.0)
    const ropeG = new THREE.Group();
    ropeG.position.set(-0.92, 0.92, 65.05);
    for (let i = 0; i < 4; i++) {
      const coil = new THREE.Mesh(
        new THREE.TorusGeometry(0.32 - i * 0.015, 0.055, 10, 24),
        mat("planks", { color: i % 2 ? "#d6a456" : "#bf8c40", seed: 410 + i })
      );
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 0.055 + i * 0.088;
      ropeG.add(coil);
    }
    ropeG.add(kit.box(0.14, 0.36, 0.18, mat("flat", { color: "#8c5726" }), { x: 0.3, y: 0.18 }));
    W.add(ropeG, { collide: false, name: "hero_rope" });

    // Hero Prop 2: Forged Steel Ice Axe (at x = 0.15, y = 0.94, z = 65.1)
    const axeG = new THREE.Group();
    axeG.position.set(0.08, 0.98, 65.12);
    axeG.rotation.set(0.18, 0.32, -0.42);
    axeG.add(kit.cyl(0.032, 0.036, 1.15, woodMat(420, "#a86932"), { y: 0 }));
    axeG.add(kit.cyl(0.02, 0.04, 0.18, steelMat(421), { y: -0.64 })); // bottom spike
    axeG.add(kit.box(0.56, 0.09, 0.07, steelMat(422), { x: 0.06, y: 0.56 })); // steel head
    axeG.add(kit.box(0.26, 0.05, 0.06, steelMat(423), { x: 0.34, y: 0.51, rz: -0.38 })); // curved pick
    axeG.add(kit.box(0.16, 0.04, 0.12, steelMat(424), { x: -0.22, y: 0.57, rz: 0.12 })); // adze
    W.add(axeG, { collide: false, name: "hero_ice_axe" });

    // Hero Prop 3: Upturned Leather Boot with Brass Wood Screws (at x = 1.15, y = 0.92, z = 65.05)
    const bootG = new THREE.Group();
    bootG.position.set(1.18, 1.12, 65.05);
    bootG.rotation.set(-0.35, -0.35, 0.18);
    // Leather upper resting upside down
    bootG.add(kit.box(0.34, 0.28, 0.56, mat("plaster", { color: "#5e3824", seed: 430 }), { y: -0.14 }));
    bootG.add(kit.cyl(0.15, 0.17, 0.34, mat("plaster", { color: "#4e2d1c", seed: 431 }), { y: -0.26, z: -0.16 }));
    // Thick stacked sole facing UP toward the camera!
    bootG.add(kit.box(0.36, 0.08, 0.68, mat("planks", { color: "#362116", seed: 432 }), { y: 0.04 }));
    bootG.add(kit.box(0.32, 0.09, 0.24, mat("planks", { color: "#2b1910", seed: 433 }), { y: 0.1, z: -0.22 }));
    // 8 gleaming brass wood screws protruding from the sole!
    const screwCoords = [
      [-0.1, 0.24], [0.1, 0.24],
      [-0.12, 0.10], [0.12, 0.10],
      [-0.1, -0.04], [0.1, -0.04],
      [-0.08, -0.22], [0.08, -0.22],
    ];
    for (const [sx, sz] of screwCoords) {
      const sy = sz < -0.1 ? 0.18 : 0.11;
      bootG.add(kit.cyl(0.028, 0.022, 0.075, glow([2.5, 1.9, 0.85]), { x: sx, y: sy, z: sz, seg: 8 }));
      bootG.add(kit.cyl(0.042, 0.042, 0.022, brassMat(435), { x: sx, y: sy + 0.04, z: sz, seg: 8 }));
    }
    W.add(bootG, { collide: false, name: "hero_boot" });

    // =========================================================================
    // SET E (-80, 0) — SNOW COLLAPSE & 5-MINUTE POCKET WATCH LIE
    // =========================================================================
    addPeak(-90, -10, 6.0, 10.5, 5.2, 501, { name: "col_peak_l" });
    addPeak(-78, -14, 7.2, 12.8, 6.2, 502, { name: "col_peak_c" });
    addPeak(-69, -9, 5.5, 9.5, 4.8, 503, { name: "col_peak_r" });
    addSnowDrift(-82.5, 1.8, 2.6, 0.85, 1.9, 504);
    addSnowDrift(-77.2, 2.2, 2.4, 0.75, 1.7, 505);
    addSnowDrift(-80.0, -3.2, 3.2, 0.9, 2.0, 506);
    addIceStake(-83.5, -1.5, 0.2, "#d94b38");
    kit.rock(W, { x: -76.5, z: -2.0, s: 1.3 });
    kit.crate(W, { x: -82.8, z: -2.8, ry: 0.5, s: 0.75 });
    addLantern(-79.2, 0.28, -0.4, true, "collapse_lantern"); // Practical light #3

    // Hero 3D Brass Pocket Watch (positioned at -80.0, 1.15, 2.8 for macro insert)
    const watchG = new THREE.Group();
    watchG.position.set(-80.0, 1.12, 2.9);
    watchG.rotation.set(-0.18, 0.12, 0);
    // Brass body + crown + bow ring
    watchG.add(kit.cyl(0.42, 0.42, 0.14, brassMat(510), { rx: Math.PI / 2, seg: 24 }));
    watchG.add(kit.cyl(0.07, 0.07, 0.14, brassMat(511), { y: 0.46, seg: 10 }));
    const watchFace = kit.signBoard("12\n5 MIN", { w: 0.66, h: 0.66, bg: "#fffaf0", color: "#1c1824", border: "#d99b38" });
    watchFace.position.set(0, 0, 0.085);
    watchG.add(watchFace);
    // Hour & Minute hands (showing 5 minutes past!)
    watchG.add(kit.box(0.028, 0.22, 0.02, mat("flat", { color: "#1c1824" }), { x: 0.0, y: 0.09, z: 0.105 }));
    watchG.add(kit.box(0.022, 0.28, 0.02, mat("flat", { color: "#d93b2b" }), { x: 0.07, y: 0.11, z: 0.115, rz: -0.52 }));
    W.add(watchG, { collide: false, name: "pocket_watch" });

    // =========================================================================
    // SET F (-80, 80) — STROMNESS WHALING STATION CABIN (CONFESSION SCENE)
    // =========================================================================
    const stationSet = buildSet(W, {
      palette: palStation,
      rooms: [{
        id: "cabin",
        x: -80, z: 80, w: 9.2, d: 7.4, h: 3.6,
        floor: { kind: "planks", color: "#7d5232" },
        wall: { kind: "planks", color: "#c99660" },
        ceiling: true,
        open: ["s"],
        openings: [{ side: "e", kind: "window", at: 0, w: 1.8, h: 1.5, sill: 1.0 }],
      }],
    });
    dress(W, stationSet.rooms.cabin, "home", {
      pal: palStation,
      set: stationSet,
      keepClear: [[-80, 80, 2.5], [-80, 83.2, 2.2]],
    });
    // Center confession table + mugs + warm lantern (Practical light #4)
    kit.table(W, { x: -80.0, z: 80.2, w: 2.2, d: 1.2, h: 0.82, cloth: "#b84b39" });
    prop.mug(W, { pal: palStation, x: -80.6, y: 0.83, z: 80.1 });
    prop.mug(W, { pal: palStation, x: -79.4, y: 0.83, z: 80.3 });
    prop.mug(W, { pal: palStation, x: -80.0, y: 0.83, z: 79.85 });
    addLantern(-80.0, 0.83, 80.25, true, "cabin_lantern"); // Practical light #4 (total = 4!)
    // Snowy pines & rocks outside the east window so the 4th presence appears in snow!
    kit.tree(W, { x: -73.0, z: 78.5, s: 1.2, kind: "pine", color: "#3d6b5e" });
    kit.tree(W, { x: -72.2, z: 81.8, s: 1.35, kind: "pine", color: "#355e54" });
    addSnowDrift(-73.5, 80.0, 2.6, 0.7, 2.6, 601);

    // =========================================================================
    // SET F2 (-80, 140) — GLOBAL SURVIVORS MONTAGE (MOUNTAINEER + SAILOR)
    // =========================================================================
    // Vignette 1 (-94, 140): Alpine Mountaineer Peak
    addPeak(-94, 134, 5.2, 9.5, 4.5, 701, { name: "mont_peak_1" });
    addPeak(-100, 138, 4.2, 7.2, 3.8, 702, { name: "mont_peak_2" });
    addSnowDrift(-94, 140, 3.4, 0.8, 2.8, 703);
    addIceStake(-92.2, 139.2, -0.3, "#e38c2d");
    kit.rock(W, { x: -95.8, z: 141.0, s: 1.1 });

    // Vignette 2 (-66, 140): Stormy Ship Deck & Helm
    kit.water(W, { x: -66, z: 140, w: 28, d: 28, color: "#0f6eb5", y: 0.03 });
    const deckG = new THREE.Group();
    deckG.position.set(-66, 0.25, 140);
    deckG.add(kit.box(5.6, 0.4, 4.4, woodMat(710, "#8f592c"), { y: 0.2 }));
    deckG.add(kit.box(5.6, 0.85, 0.16, woodMat(711, "#b5743c"), { y: 0.82, z: -2.1 }));
    deckG.add(kit.cyl(0.14, 0.18, 1.05, woodMat(712, "#6e401c"), { y: 0.92, z: -0.6 }));
    // Ship helm wheel
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 8, 18), woodMat(713, "#c98b44"));
    wheel.position.set(0, 1.32, -0.45);
    deckG.add(wheel);
    for (let s = 0; s < 4; s++) {
      deckG.add(kit.cyl(0.022, 0.022, 1.15, woodMat(714, "#b07134"), { y: 1.32, z: -0.45, rz: (s * Math.PI) / 4 }));
    }
    W.add(deckG, { collide: false, name: "ship_deck" });

    // =========================================================================
    // 4. CAST & ACTING TIMELINES (exact sync to Voiceover Transcript.txt)
    // =========================================================================
    const shackleton = cast.add({
      name: "shackleton",
      look: makeLook(rand.fork(10), "adult", {
        outfit: "coat", top: "#2c4a6b", accent: "#c94a38",
        hat: "cap", hatColor: "#3a2d28", mustache: true, build: 1.08,
      }),
      pos: [-2.2, 1.8], h: 1.76, face: "determined",
    });

    const worsley = cast.add({
      name: "worsley",
      look: makeLook(rand.fork(11), "adult", {
        outfit: "coat", top: "#1f3b5c", accent: "#d99b52",
        hat: "cap", hatColor: "#1a2740", beard: true, build: 0.98,
      }),
      pos: [-3.8, 0.6], h: 1.72, face: "worried",
    });

    const crean = cast.add({
      name: "crean",
      look: makeLook(rand.fork(12), "adult", {
        outfit: "shirt", top: "#6b5335", accent: "#8c3b2b",
        hat: "beret", hatColor: "#783226", mustache: true, build: 1.14,
      }),
      pos: [-5.1, -0.3], h: 1.78, face: "determined",
    });

    // Ethereal Fourth Man Presence ("الكيان الرابع / الرجل الثالث")
    const fourth = cast.add({
      name: "fourth",
      look: makeLook(rand.fork(13), "adult", {
        skin: "#dbe9ff", outfit: "coat", top: "#7ba4eb", accent: "#c4ddff",
        hat: "none", hairStyle: "none", build: 1.0,
      }),
      pos: [-1.4, -2.8], h: 1.82, face: "neutral", visible: false,
    });

    // Radiant aura pillar following the Fourth Man (subtle, glowing bloom)
    const auraG = new THREE.Group();
    const auraCore = kit.cyl(0.32, 0.52, 2.35, glow([1.45, 1.85, 2.8]), { y: 1.18, seg: 14 });
    auraCore.material.transparent = true;
    auraCore.material.opacity = 0.26;
    auraCore.userData.ink = "none";
    auraG.add(auraCore);
    auraG.visible = false;
    W.add(auraG, { collide: false, name: "fourth_aura" });

    // Montage characters (Set F2)
    const climber = cast.add({
      name: "climber",
      look: makeLook(rand.fork(14), "adult", {
        outfit: "coat", top: "#d95b38", accent: "#f2c14e",
        hat: "beret", hatColor: "#2b3b5c", build: 1.0,
      }),
      pos: [-94.0, 140.2], h: 1.72, face: "determined",
    });
    const sailor = cast.add({
      name: "sailor",
      look: makeLook(rand.fork(15), "adult", {
        outfit: "coat", top: "#e0a526", accent: "#223b5e",
        hat: "cap", hatColor: "#1d2b44", beard: true, build: 1.05,
      }),
      pos: [-66.0, 140.4], h: 1.74, face: "worried",
    });

    // Antarctic seabirds on Elephant Island (Set C)
    const bird1 = cast.animal({ name: "bird1", species: "bird", pos: [158.6, 0.6], h: 0.52, color: "#2b3545", belly: "#f5f7fa" });
    const bird2 = cast.animal({ name: "bird2", species: "bird", pos: [161.4, 0.9], h: 0.48, color: "#2b3545", belly: "#f5f7fa" });
    bird1.walk(18.1, 22.8, [[159.8, 1.0]]).act(18.2, 20.4, "peck");
    bird2.act(19.0, 22.5, "flap");

    // --- ACT 1: South Georgia Opening & 4th Man Sense (0.00 - 12.95) ---
    shackleton.walk(0.0, 7.2, [[1.8, -0.4]]).arms(0.2, "hold").face(0.0, "determined");
    worsley.walk(0.0, 7.2, [[0.1, -1.3]]).arms(0.2, "idle").face(0.0, "worried");
    crean.walk(0.0, 7.2, [[-1.2, -2.0]]).arms(0.2, "hold").face(0.0, "determined");
    // 7.35: Suddenly senses something strange
    shackleton.face(7.28, "surprised").arms(7.35, "think").turn(7.6, "left");
    // 9.66: Fourth man appears behind Worsley & Crean in the mist (on cut!)
    fourth.place(9.66, [-2.4, -2.8]).show(9.66).face(9.66, "neutral").arms(9.66, "idle");
    shackleton.face(9.7, "shocked").arms(9.8, "point");

    // --- ACT 2: James Caird Lifeboat (12.95 - 18.09) ---
    fourth.hide(12.95);
    shackleton.place(12.95, [80.0, 0.1]).face(12.95, "determined").arms(13.0, "point").turn(13.0, "right");
    worsley.place(12.95, [78.8, -0.2]).face(12.95, "worried").arms(13.0, "hold").turn(13.0, "right");
    crean.place(12.95, [81.2, -0.1]).face(12.95, "determined").arms(13.0, "hold").turn(13.0, "left");
    shackleton.face(15.73, "worried").talk(15.8, 17.8);
    worsley.face(16.4, "determined");
    crean.face(17.1, "determined");

    // --- ACT 3: South Georgia Wall Return (23.11 - 26.03) ---
    shackleton.place(23.11, [0.0, 2.2]).walk(23.2, 25.9, [[0.8, 0.2]]).face(23.11, "determined").arms(23.2, "point");
    worsley.place(23.11, [-1.4, 2.6]).walk(23.2, 25.9, [[-0.6, 0.8]]).face(23.11, "worried");
    crean.place(23.11, [1.5, 2.8]).walk(23.2, 25.9, [[2.0, 1.0]]).face(23.11, "determined");

    // --- ACT 4: Snow Collapse & 5-Minute Lie (30.01 - 39.71) ---
    shackleton.place(30.01, [-79.8, -0.2]).face(30.01, "worried").arms(30.1, "reach");
    worsley.place(30.01, [-81.3, 0.3]).walk(30.05, 32.4, [[-80.8, 0.5]]).face(30.01, "sleepy").arms(30.1, "facepalm");
    crean.place(30.01, [-78.4, 0.4]).walk(30.05, 32.4, [[-78.9, 0.6]]).face(30.01, "sad").arms(30.1, "shrug");
    // 32.48: Collapse into snow
    worsley.face(32.48, "sleepy").arms(32.48, "idle");
    crean.face(32.48, "sleepy").arms(32.48, "idle");
    // 36.19: Shackleton wakes them & lies about 30 minutes
    shackleton.place(36.19, [-80.0, 0.0]).face(36.19, "determined").arms(36.2, "point").talk(36.3, 39.2);
    shackleton.face(37.6, "smug").arms(37.7, "hips");
    worsley.face(36.5, "surprised").hop(36.6, 0.18).arms(36.7, "armsUp");
    crean.face(36.7, "surprised").hop(36.8, 0.18).arms(36.9, "shrug");

    // --- ACT 5: Stromness Station Confession (39.71 - 51.50) ---
    shackleton.place(39.71, [-80.0, 79.1]).face(39.71, "thinking").arms(39.75, "think").turn(39.75, "right");
    worsley.place(39.71, [-81.4, 80.2]).face(39.71, "worried").arms(39.75, "idle").turn(39.75, "right");
    crean.place(39.71, [-78.6, 80.2]).face(39.71, "thinking").arms(39.75, "cross").turn(39.75, "left");
    // 41.98: Fourth presence outside the east window!
    fourth.place(41.98, [-73.8, 80.0]).show(41.98);
    // 44.00: Worsley confesses
    worsley.face(44.0, "surprised").arms(44.1, "point").talk(44.1, 46.8);
    shackleton.face(44.4, "shocked");
    // 47.14: Crean confirms!
    crean.face(47.14, "shocked").arms(47.2, "armsUp").talk(47.2, 48.8);
    // 49.14: All three stunned together
    shackleton.face(49.14, "shocked").arms(49.2, "think");
    worsley.face(49.14, "shocked").arms(49.2, "facepalm");
    crean.face(49.14, "shocked").arms(49.2, "point");

    // --- ACT 6: Global Survivors Montage & Final Climax (51.50 - 63.17) ---
    // 51.50: Back on South Georgia ridge with the Fourth Man standing right beside them
    shackleton.place(51.50, [0.4, 0.2]).face(51.50, "surprised").arms(51.55, "idle");
    worsley.place(51.50, [-1.1, 0.4]).face(51.50, "surprised").arms(51.55, "idle");
    crean.place(51.50, [1.8, 0.5]).face(51.50, "surprised").arms(51.55, "idle");
    fourth.place(51.50, [-0.3, -1.1]).show(51.50).face(51.50, "neutral");

    // 53.31 - 59.78: Mountaineer & Sailor with invisible companion
    climber.face(53.31, "surprised").arms(53.4, "point");
    sailor.face(55.02, "shocked").arms(55.1, "hold");
    fourth.place(53.31, [-95.1, 139.2]).place(55.02, [-67.2, 139.6]).place(56.95, [-94.0, 140.0]);

    // 59.78 - 63.17: Grand Finale on South Georgia Ridge under God-Rays
    shackleton.place(59.78, [0.5, 0.6]).walk(59.8, 63.1, [[1.1, -1.6]]).face(59.78, "determined");
    worsley.place(59.78, [-1.0, 0.9]).walk(59.8, 63.1, [[-0.4, -1.3]]).face(59.78, "determined");
    crean.place(59.78, [2.0, 1.0]).walk(59.8, 63.1, [[2.5, -1.2]]).face(59.78, "determined");
    fourth.place(59.78, [-0.2, -0.6]).walk(59.8, 63.1, [[0.4, -2.8]]).show(59.78);

    // =========================================================================
    // 5. SIGNATURE EFFECTS (SNOW DRIFT, SPLASHES, CROWD, SMOKE, RINGS)
    // =========================================================================
    // Blowing snow puffs on South Georgia ridge
    fx.emit("dust", 0.0, 12.9, [0, 0.4, 0], { size: 0.45, rise: 1.8, spread: 5.0, count: 14, color: "#eef6ff" });
    fx.add("question", 7.45, 9.5, [1.8, 2.35, -0.4], { size: 0.55, color: "#ffe074" });
    // Ocean wave splashes around James Caird
    fx.emit("splash", 13.0, 18.0, [80, 0.4, 1.3], { size: 0.65, count: 18, color: "#d6eeff" });
    fx.emit("splash", 15.8, 18.0, [82.6, 0.4, 0.0], { size: 0.55, count: 14, color: "#d6eeff" });
    // Elephant Island: 22 stranded men crowd + rising stove smoke
    fx.emit("crowd", 18.0, 23.2, [160.0, 0.0, -2.0], { area: [6.4, 3.2], count: 22, colors: ["#2b4566", "#5c4a38", "#8a3b2c", "#3e5e52"] });
    fx.emit("smoke", 18.0, 23.2, [160.0, 1.15, -2.2], { size: 0.55, rise: 3.2, spread: 0.8, count: 12, color: "#d8e0eb" });
    // Gleaming brass screw sparkle on macro boot
    fx.emit("sparkle", 28.2, 30.0, [1.18, 1.28, 65.05], { spread: 0.45, count: 10, color: "#ffe58a" });
    // Snow collapse impact dust + waking exclaim
    fx.emit("dust", 32.48, 33.9, [-79.9, 0.2, 0.5], { size: 0.6, rise: 1.4, spread: 2.2, count: 14, color: "#e8f2fc" });
    fx.add("exclaim", 36.4, 38.6, [-80.0, 2.35, 0.0], { size: 0.55, color: "#ffcf54" });
    // Climax & Montage glowing rings + sparkles
    fx.emit("ring", 51.5, 53.3, [-0.3, 0.3, -1.1], { size: 2.2, glow: [1.6, 2.2, 3.2] });
    fx.emit("ring", 56.95, 59.78, [-94.0, 0.4, 140.0], { size: 3.4, glow: [1.8, 2.3, 3.4] });
    fx.emit("sparkle", 56.95, 59.78, [-94.0, 1.5, 140.0], { spread: 2.4, count: 16, color: "#cde4ff" });
    fx.emit("dust", 59.78, 63.17, [0.4, 0.5, -0.5], { size: 0.45, rise: 2.0, spread: 4.5, count: 14, color: "#e8f3ff" });

    // =========================================================================
    // 6. CAMERA PLAN — 26 SHOTS (~2.43s AVERAGE CHANGE FOR HIGH RETENTION)
    // =========================================================================
    const camera = [
      // Shot 1 (0.00 - 2.45): Hook medium close-up on Shackleton marching
      { t: 0.00, ...aim([-1.8, 1.32, 1.5], { dist: 2.85, yaw: 0.28, height: 0.1, fov: 36 }), roll: -5, move: "push", light: "glacier_dusk", lens: { focus: "shackleton", px: 10 } },
      // Shot 2 (2.45 - 4.78): Low-angle side track as they trudge 36 hours
      { t: 2.45, ...aim([-0.3, 1.25, 0.8], { dist: 3.6, yaw: -0.62, height: -0.25, fov: 38 }), roll: 6, move: "push", lens: { focus: "shackleton", px: 8 } },
      // Shot 3 (4.78 - 7.35): Sweeping aerial over unmapped South Georgia mountains
      { t: 4.78, ...aerial([0.2, 0.0, -1.0], { height: 15.5, fov: 44, tilt: 0.35, yaw: 0.2 }), aerial: true },
      // Shot 4 (7.35 - 9.66): Tight close-up on Shackleton sensing something strange
      { t: 7.35, ...aim([1.8, 1.48, -0.4], { dist: 2.15, yaw: 0.18, height: 0.05, fov: 34 }), roll: -4, move: "push", lens: { focus: "shackleton", px: 14 } },
      // Shot 5 (9.66 - 12.95): Over-the-shoulder reveal of the Fourth Man in the mist
      { t: 9.66, pos: [2.3, 1.65, 1.6], look: [-1.4, 1.35, -2.3], fov: 40, roll: -7, move: "pull", lens: { focus: "fourth", px: 9 } },

      // Shot 6 (12.95 - 15.73): Whip to James Caird lifeboat on stormy Southern Ocean
      { t: 12.95, pos: [74.8, 2.4, 6.2], look: [80.0, 1.3, 0.0], fov: 42, roll: 9, move: "push", transition: "whip", whipDir: 1, light: "ocean_storm" },
      // Shot 7 (15.73 - 18.09): Tight 3-shot inside the lifeboat by brass lantern
      { t: 15.73, pos: [80.2, 1.65, 3.8], look: [80.0, 1.38, 0.0], fov: 36, roll: -5, move: "push", lens: { focus: "shackleton", px: 10 } },

      // Shot 8 (18.09 - 20.42): Flash to Elephant Island camp (22 stranded men)
      { t: 18.09, pos: [160.2, 2.2, 5.4], look: [160.0, 1.2, -2.2], fov: 42, move: "push", transition: "flash", light: "island_cold" },
      // Shot 9 (20.42 - 23.11): High-angle pull-back showing isolation at end of the world
      { t: 20.42, pos: [166.5, 5.4, 6.8], look: [160.0, 1.0, -2.5], fov: 44, roll: 4, move: "pull" },

      // Shot 10 (23.11 - 26.03): Whip back to South Georgia towering glacier wall
      { t: 23.11, pos: [0.4, 1.35, 6.8], look: [0.6, 2.2, -3.5], fov: 44, roll: -4, move: "push", transition: "whip", whipDir: -1, light: "glacier_dusk" },

      // Shot 11 (26.03 - 28.18): Macro insert on coiled hemp rope & forged ice axe
      { t: 26.03, pos: [-0.55, 1.65, 67.35], look: [-0.42, 1.12, 65.08], fov: 34, roll: -5, move: "push", light: "gear_spotlight", lens: { focus: [-0.42, 1.12, 65.08], px: 14 } },
      // Shot 12 (28.18 - 30.01): Smooth macro glide onto upturned boot with brass screws
      { t: 28.18, pos: [1.35, 1.78, 67.15], look: [1.18, 1.18, 65.05], fov: 32, roll: 6, glide: 18, move: "push", lens: { focus: [1.18, 1.18, 65.05], px: 16 } },

      // Shot 13 (30.01 - 32.48): Exhausted Worsley & Crean stumbling in blizzard night
      { t: 30.01, pos: [-79.8, 1.55, 4.2], look: [-79.9, 1.32, 0.3], fov: 38, roll: -6, move: "push", light: "blizzard_night", lens: { focus: "worsley", px: 10 } },
      // Shot 14 (32.48 - 33.92): Low-angle impact shot as they collapse into snow
      { t: 32.48, pos: [-77.4, 0.85, 3.2], look: [-79.9, 1.05, 0.4], fov: 40, roll: 7, move: "locked" },
      // Shot 15 (33.92 - 36.19): Macro insert on Shackleton's brass pocket watch (5 min)
      { t: 33.92, pos: [-79.9, 1.25, 4.65], look: [-80.0, 1.12, 2.9], fov: 32, roll: -4, move: "push", lens: { focus: [-80.0, 1.12, 2.9], px: 15 } },
      // Shot 16 (36.19 - 39.71): Tight shot of Shackleton waking them with the 30-min lie
      { t: 36.19, ...aim([-80.0, 1.42, 0.0], { dist: 2.75, yaw: 0.22, height: 0.08, fov: 36 }), roll: 4, move: "push", lens: { focus: "shackleton", px: 11 } },

      // Shot 17 (39.71 - 41.98): Flash into warm golden Stromness Station cabin
      { t: 39.71, pos: [-80.0, 1.58, 82.8], look: [-80.0, 1.35, 79.4], fov: 38, move: "push", transition: "flash", light: "station_warm", lens: { focus: "shackleton", px: 10 } },
      // Shot 18 (41.98 - 44.00): Side angle toward east window revealing 4th silhouette outside
      { t: 41.98, pos: [-81.2, 1.55, 81.2], look: [-74.5, 1.4, 80.0], fov: 38, roll: 5, move: "push", lens: { focus: "fourth", px: 8 } },
      // Shot 19 (44.00 - 47.14): Over-the-shoulder close-up on Worsley confessing
      { t: 44.00, pos: [-79.3, 1.52, 82.0], look: [-81.4, 1.42, 80.2], fov: 34, roll: -4, move: "push", lens: { focus: "worsley", px: 13 } },
      // Shot 20 (47.14 - 49.14): Reverse close-up on Crean confirming the exact same feeling
      { t: 47.14, pos: [-80.7, 1.52, 82.0], look: [-78.6, 1.45, 80.2], fov: 34, roll: 5, move: "locked", lens: { focus: "crean", px: 13 } },
      // Shot 21 (49.14 - 51.50): Tense 3-man reaction around the lantern table
      { t: 49.14, pos: [-80.0, 1.75, 83.2], look: [-80.0, 1.32, 79.8], fov: 40, move: "push" },

      // Shot 22 (51.50 - 53.31): Dramatic return to ridge — 3 men + glowing 4th presence
      { t: 51.50, pos: [0.3, 1.55, 4.8], look: [0.2, 1.38, -0.6], fov: 40, roll: -6, move: "push", light: "mind_climax", lens: { focus: "fourth", px: 8 } },

      // Shot 23 (53.31 - 55.02): Quick-cut 1 — Lone mountaineer on snow peak with 4th shadow
      { t: 53.31, pos: [-93.2, 1.65, 143.6], look: [-94.4, 1.38, 139.8], fov: 38, roll: 6, move: "locked", lens: { focus: "climber", px: 10 } },
      // Shot 24 (55.02 - 56.95): Quick-cut 2 — Lone sailor at ship helm in storm
      { t: 55.02, pos: [-64.8, 1.75, 143.8], look: [-66.4, 1.4, 140.0], fov: 38, roll: -8, move: "push", light: "ocean_storm", lens: { focus: "sailor", px: 9 } },
      // Shot 25 (56.95 - 59.78): Aerial over the unseen companion's glowing expanding ring
      { t: 56.95, ...aerial([-94.0, 0.2, 140.0], { height: 12.0, fov: 42, tilt: 0.25, yaw: 0.4 }), aerial: true, light: "mind_climax" },

      // Shot 26 (59.78 - 63.17): Grand pull-back finale under volumetric god-rays ("ظاهرة الرجل الثالث")
      { t: 59.78, pos: [0.6, 2.05, 5.6], look: [0.4, 1.45, -1.2], fov: 42, roll: 0, move: "pull", light: "mind_climax" },
    ];

    // Impact camera kicks on key story punches
    const kicks = [
      { t: 9.66, amp: 0.055 },  // 4th man reveal
      { t: 32.48, amp: 0.08 },  // Collapse on snow
      { t: 51.50, amp: 0.065 }, // 4th entity confirmation
    ];

    // Subtle per-frame living motion (floating boat pitch, pulsing aura, glowing fire)
    function onFrame(t) {
      // Gentle storm roll & heave on James Caird lifeboat
      boat.position.y = 0.15 + Math.sin(t * 2.4) * 0.12;
      boat.rotation.z = Math.sin(t * 1.9) * 0.075;
      boat.rotation.x = Math.cos(t * 1.5) * 0.04;
      // Camp fire pulse
      const fp = 0.92 + Math.sin(t * 9.0) * 0.12;
      fireGlow.scale.set(fp, fp * 1.15, fp);
      // Fourth Man ethereal aura sync & pulse
      const fourthOn = (t >= 9.66 && t < 12.95) || (t >= 41.98 && t < 51.5) || (t >= 51.5);
      auraG.visible = fourthOn;
      if (fourthOn) {
        const [fxPos, fzPos] = fourth.posAt(t);
        auraG.position.set(fxPos, 0.08 + Math.sin(t * 3.0) * 0.08, fzPos);
        const s = 0.94 + Math.sin(t * 4.2) * 0.08;
        auraG.scale.set(s, 1.0, s);
      }
    }

    return { camera, kicks, onFrame };
  },
};
