// Lights per place and time of day (from the style-short kit's looks, wing-v2), plus the factory's set looks.
import * as THREE from 'three';
import { Grade } from '../engine/core';


export const SUN_DIR = new THREE.Vector3(0.45, 0.78, 0.5).normalize();
export const MOON_DIR = new THREE.Vector3(0.35, 0.55, -0.76).normalize();

export type Mode = 'day' | 'night';
/** The image-based light: one per kind of light (skyLight below). 'warm' is for lamp-lit rooms. */
export type EnvKind = Mode | 'warm';

/** The sky dome (engine/sky.ts's uniforms). By day: a blue gradient and white clouds, stars, moon and bands at 0. At night:
 *  royal blue, stars, the moon's disc (placed by uMoonDir, set once in the constructor), thin pale bands near it.
 *  `bottom` is below the horizon: match it to the fog so the ground's far edge melts into the sky. sky.ts also has
 *  uRanges (far mountains with the worked example's castle drawn in at one bearing): left at 0 here. */
export interface SkyLook { top: string; horizon: string; bottom: string; clouds: number; cloudCol: string; stars: number; moon: number; bands: number }
export interface Look {
  hemiSky: string; hemiGround: string; hemi: number; // the fill: a hemisphere light, one colour from above, one from below
  envKind: EnvKind; env: number; // the image-based light (skyLight below) and its strength: soft fill and gloss
  key: number; keyColor: string; keyDir: THREE.Vector3; // the sun or the moon: the one light that casts shadows
  fog: string; fogDensity: number; clear: string; // clear: behind everything, where nothing is drawn
  tint: [number, number, number]; // the cast are unlit cartoons: this multiplies them so they sit in the place's light
  ink: number; bloom: number; bloomThreshold: number; // the set's ink lines (0 to 1); bloom on what's over the threshold
  grade: Partial<Grade>; // core.ts: exposure, lift (the black floor), liftTint, gain, sat, warm, contrast, gamma
  shadow: [number, number, number]; // the key's shadow box: centre x, z and half size in metres (keep it tight: sharper)
  sky: SkyLook;
  lamp: number; // the set's practical lights (the lamp post, the window): 0 off, 1 on
}
/** Daylight (as solved by a daylight test film built on this kit): a high warm sun, a pale blue fill and haze. The
 *  set's ink is lighter than at night (daylight reads as soft 3D); the cast keep their own outlines. */
export const DAY: Look = {
  hemiSky: '#cfe8f4', hemiGround: '#7a6a52', hemi: 1.1, envKind: 'day', env: 0.9,
  key: 2.6, keyColor: '#fff1dc', keyDir: SUN_DIR,
  fog: '#b4d8ea', fogDensity: 0.006, clear: '#9fcde6', tint: [1, 1, 1],
  ink: 0.5, bloom: 0.15, bloomThreshold: 1.2,
  grade: { exposure: 1.0, lift: 0.07, gain: 1.0, sat: 1.0, contrast: 1.0 },
  shadow: [0, 2, 12],
  sky: { top: '#2f86d0', horizon: '#9ccfe6', bottom: '#b4d8ea', clouds: 0.45, cloudCol: '#ffffff', stars: 0, moon: 0, bands: 0 },
  lamp: 0,
};
/** Moonlit night (the worked example's EXT): royal blue, a cool moon behind, warm practicals, blacks lifted to lavender. */
export const NIGHT: Look = {
  hemiSky: '#5a6cd0', hemiGround: '#3a3050', hemi: 0.8, envKind: 'night', env: 0.9,
  key: 1.6, keyColor: '#a9b8ff', keyDir: MOON_DIR,
  fog: '#3a4a9e', fogDensity: 0.012, clear: '#3a4a9e', tint: [0.8, 0.84, 1.04],
  ink: 0.9, bloom: 0.4, bloomThreshold: 0.95,
  // mill's EXT has exposure 1.15, set for its dark stone and snow: this pale plaster front read as a dull afternoon at
  // that. 0.8 here (x1.52 in TRIM). A light-coloured set wants less exposure at night, a dark one more
  grade: { exposure: 0.8, lift: 0.1, gain: 0.9, sat: 1.3, contrast: 1.0, liftTint: [0.85, 0.85, 1.15] },
  shadow: [0, 2, 12],
  sky: { top: '#16297e', horizon: '#4f63c4', bottom: '#3a4a9e', clouds: 0.3, cloudCol: '#3a4aa0', stars: 1, moon: 1, bands: 0.45 },
  lamp: 1,
};
/** A lamp-lit room at night (the worked example's INT_LIT): warm lamps, little fill, plum shadows (the reference's darks
 *  are plum, #3F323E, not brown), the cast warmed. Every film in this genre has a room like this. The starter has no
 *  room, so none of its shots use it: build the room in world.ts (point lights for the lamps, decay 2, so they pool)
 *  and give its shots ROOM in a night film, so the night TRIM, measured on mill's renders with rooms like this, applies.
 *  A lamp-lit room by day starts from it too ({ ...ROOM, hemiSky: '#ffe0bc', hemi: 1.0, env: 0.55 }, the
 *  candle-auction test film's sale room). The moon is the key, through the windows; the lamps do the work. */
export const ROOM: Look = {
  hemiSky: '#6a4a3a', hemiGround: '#1e1418', hemi: 0.3, envKind: 'warm', env: 0.35,
  key: 1.0, keyColor: '#a9b8ff', keyDir: MOON_DIR,
  fog: '#3a2228', fogDensity: 0.015, clear: '#3a2228', tint: [1.04, 0.95, 0.86],
  ink: 0.9, bloom: 0.35, bloomThreshold: 1.1,
  grade: { exposure: 0.95, lift: 0.115, gain: 0.9, sat: 1.06, contrast: 0.97, warm: -0.015, liftTint: [1.02, 0.84, 1.04] },
  shadow: [0, 0, 8],
  sky: NIGHT.sky,
  lamp: 1,
};

/** The image-based light (soft fill and gloss on every surface): a gradient sky with a glow where the sun or the moon
 *  is, blurred into an environment map, one per kind of light. Look.envKind picks one, Look.env sets its strength.
 *  'warm' (mill's, for ROOM): an orange dome with lantern glows overhead and to either side. */
export function skyLight(renderer: THREE.WebGLRenderer) {
  const env = (top: string, horizon: string, ground: string, glows: [THREE.Vector3, string, number, number][]) => {
    const s = new THREE.Scene();
    const dome = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color(top) }, uHor: { value: new THREE.Color(horizon) }, uGround: { value: new THREE.Color(ground) } },
      vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uTop, uHor, uGround; varying vec3 vDir;
        void main(){ float y = normalize(vDir).y;
          vec3 c = y > 0.0 ? mix(uHor, uTop, pow(y, 0.55)) : mix(uHor, uGround, smoothstep(0.0, 0.12, -y));
          gl_FragColor = vec4(c, 1.0); }`,
    });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), dome));
    for (const [dir, color, size, i] of glows) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(i) }));
      m.position.copy(dir).setLength(40);
      s.add(m);
    }
    const pm = new THREE.PMREMGenerator(renderer);
    const tex = pm.fromScene(s, 0.02).texture;
    pm.dispose();
    return tex;
  };
  return {
    day: env('#4a9ad8', '#e2f0f8', '#6a7458', [[SUN_DIR, '#fff2d8', 4, 3.0]]),
    night: env('#16204a', '#3a4880', '#1a1a2a', [[MOON_DIR, '#dfe6ff', 2.5, 3.0], [new THREE.Vector3(1, 0.1, 0.4), '#ffc27a', 2.0, 1.4]]),
    warm: env('#3a2418', '#7a4a28', '#20140e', [[new THREE.Vector3(0, 0.6, 0), '#ffb066', 6, 3.0], [new THREE.Vector3(1, 0.3, 0.3), '#ffc27a', 4, 2.0], [new THREE.Vector3(-1, 0.3, -0.4), '#ffb066', 4, 2.0]]),
  };
}

// ---------------------------------------------------------------- the factory's looks
/** a bright sunny exterior: deep blue sky, warm sun, saturated paint (wing-v2's apron) */
export const EXT_DAY: Look = {
  ...DAY,
  hemiSky: '#dff0fb', hemiGround: '#a89a80', hemi: 1.15, env: 0.95, key: 2.9, keyColor: '#fff3dc',
  fog: '#bfe0f2', fogDensity: 0.004, clear: '#bfe0f2',
  ink: 0.55, bloom: 0.14, bloomThreshold: 1.2,
  grade: { exposure: 1.02, lift: 0.04, gain: 1.0, sat: 1.25, contrast: 1.05, warm: 0.005 },
  shadow: [0, 0, 12],
  sky: { top: '#1f78d8', horizon: '#b8e2f6', bottom: '#bfe0f2', clouds: 0.4, cloudCol: '#ffffff', stars: 0, moon: 0, bands: 0 },
};
/** a bright interior by day: soft warm fill, a sun through the windows */
export const INT_DAY: Look = {
  ...EXT_DAY,
  hemiSky: '#fff4e4', hemiGround: '#9a8670', hemi: 1.3, envKind: 'day', env: 0.8, key: 2.0,
  fog: '#e8dcc8', fogDensity: 0.004, clear: '#e8dcc8',
  grade: { exposure: 1.04, lift: 0.05, gain: 1.0, sat: 1.18, contrast: 1.03, warm: 0.01 },
  shadow: [0, 0, 9],
};
export const EXT_NIGHT: Look = { ...NIGHT, grade: { ...NIGHT.grade, exposure: 1.2, gamma: 0.88 } };
export const INT_NIGHT: Look = { ...ROOM, grade: { ...ROOM.grade, exposure: 1.4, gamma: 0.86 } };
export const SPACE_LOOK: Look = {
  ...EXT_NIGHT,
  hemiSky: '#8090ff', hemiGround: '#202040', hemi: 0.9, key: 2.6, keyColor: '#ffffff', keyDir: SUN_DIR,
  fog: '#05061a', fogDensity: 0.001, clear: '#05061a',
  sky: { top: '#02030f', horizon: '#141a4a', bottom: '#05061a', clouds: 0, cloudCol: '#000000', stars: 1, moon: 0, bands: 0.2 },
  grade: { exposure: 1.15, lift: 0.04, gain: 1.0, sat: 1.25, contrast: 1.05 },
};
