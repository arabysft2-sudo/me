// Lighting & grading looks for the "Wing" Short (bright saturated painted 3D sets, blue skies, clean ink).
import * as THREE from 'three';
import { Grade } from '../../engine/core';
import { SUN_DIR } from './world';

export type EnvKind = 'hangar' | 'tunnel' | 'explain';

export interface SkyLook {
  top: string;
  horizon: string;
  bottom: string;
  clouds: number;
  cloudCol: string;
  stars: number;
  moon: number;
  bands: number;
}

export interface Look {
  hemiSky: string;
  hemiGround: string;
  hemi: number;
  envKind: EnvKind;
  env: number;
  key: number;
  keyColor: string;
  keyDir: THREE.Vector3;
  fog: string;
  fogDensity: number;
  clear: string;
  tint: [number, number, number];
  ink: number;
  bloom: number;
  bloomThreshold: number;
  grade: Partial<Grade>;
  shadow: [number, number, number];
  sky: SkyLook;
  tunnelAlarm: number;
}

/** Bright daylight hangar & runway apron (matches channel-shorts-style bright saturated look). */
export const HANGAR: Look = {
  hemiSky: '#d4ecff',
  hemiGround: '#887b68',
  hemi: 1.15,
  envKind: 'hangar',
  env: 0.95,
  key: 2.7,
  keyColor: '#fff4e0',
  keyDir: SUN_DIR,
  fog: '#b2daf2',
  fogDensity: 0.0045,
  clear: '#95cce8',
  tint: [1, 1, 1],
  ink: 0.6,
  bloom: 0.18,
  bloomThreshold: 1.15,
  grade: { exposure: 1.02, lift: 0.06, gain: 1.02, sat: 1.12, contrast: 1.02 },
  shadow: [0, 0, 14],
  sky: { top: '#247fd1', horizon: '#9ad0ef', bottom: '#b2daf2', clouds: 0.5, cloudCol: '#ffffff', stars: 0, moon: 0, bands: 0 },
  tunnelAlarm: 0,
};

/** Industrial wind-tunnel test bay: cool steel daylight with high-contrast dramatic tension. */
export const TUNNEL: Look = {
  hemiSky: '#b7d6f5',
  hemiGround: '#4a5568',
  hemi: 0.95,
  envKind: 'tunnel',
  env: 0.9,
  key: 2.4,
  keyColor: '#e8f1ff',
  keyDir: new THREE.Vector3(0.35, 0.82, 0.45).normalize(),
  fog: '#7fa4c8',
  fogDensity: 0.006,
  clear: '#6f94b8',
  tint: [0.96, 0.98, 1.04],
  ink: 0.72,
  bloom: 0.28,
  bloomThreshold: 1.05,
  grade: { exposure: 1.0, lift: 0.065, gain: 1.02, sat: 1.14, contrast: 1.06 },
  shadow: [60, 0, 14],
  sky: { top: '#1d5fa3', horizon: '#7fa4c8', bottom: '#6f94b8', clouds: 0.2, cloudCol: '#dbe9f6', stars: 0, moon: 0, bands: 0 },
  tunnelAlarm: 1,
};

/** Clean bright graphic explainer stage for the chip bag & round-hole stress physics beat. */
export const EXPLAIN: Look = {
  hemiSky: '#e8f6ff',
  hemiGround: '#9cc8e6',
  hemi: 1.25,
  envKind: 'explain',
  env: 1.0,
  key: 2.3,
  keyColor: '#ffffff',
  keyDir: new THREE.Vector3(0.25, 0.85, 0.46).normalize(),
  fog: '#bde3fa',
  fogDensity: 0.0025,
  clear: '#a8d9f8',
  tint: [1, 1, 1],
  ink: 0.65,
  bloom: 0.22,
  bloomThreshold: 1.1,
  grade: { exposure: 1.04, lift: 0.07, gain: 1.0, sat: 1.15, contrast: 1.02 },
  shadow: [-60, 0, 10],
  sky: { top: '#2b8ee0', horizon: '#a8d9f8', bottom: '#bde3fa', clouds: 0.35, cloudCol: '#ffffff', stars: 0, moon: 0, bands: 0 },
  tunnelAlarm: 0,
};

export const TRIM: Partial<Grade> = {
  exposure: 1.0,
  gamma: 0.98,
  lift: 1.0,
  contrast: 1.02,
  sat: 1.05,
};

export function skyLight(renderer: THREE.WebGLRenderer): Record<EnvKind, THREE.Texture> {
  const env = (top: string, horizon: string, ground: string, glows: [THREE.Vector3, string, number, number][]) => {
    const s = new THREE.Scene();
    const dome = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(top) },
        uHor: { value: new THREE.Color(horizon) },
        uGround: { value: new THREE.Color(ground) },
      },
      vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uTop, uHor, uGround; varying vec3 vDir;
        void main(){ float y = normalize(vDir).y;
          vec3 c = y > 0.0 ? mix(uHor, uTop, pow(y, 0.55)) : mix(uHor, uGround, smoothstep(0.0, 0.12, -y));
          gl_FragColor = vec4(c, 1.0); }`,
    });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), dome));
    for (const [dir, color, size, i] of glows) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(size, 16, 8),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(i) })
      );
      m.position.copy(dir).setLength(40);
      s.add(m);
    }
    const pm = new THREE.PMREMGenerator(renderer);
    const tex = pm.fromScene(s, 0.02).texture;
    pm.dispose();
    return tex;
  };
  return {
    hangar: env('#3a94de', '#dff0fb', '#7a7a70', [[SUN_DIR, '#fff5e0', 4, 3.0]]),
    tunnel: env('#2a6cb0', '#b7d6f5', '#4c5766', [[new THREE.Vector3(0.3, 0.9, 0.3), '#e6f4ff', 5, 2.5]]),
    explain: env('#48a4eb', '#e8f6ff', '#8ac4e8', [[new THREE.Vector3(0.2, 0.9, 0.4), '#ffffff', 5, 2.6]]),
  };
}
