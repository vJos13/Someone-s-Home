// Atmósfera por sección. Sigue la progresión del juego (Atmosphere.cs): tarde dorada → atardecer rojizo → noche con luna.
// sunElev/sunAz en grados; az 0 = hacia el río (−Z), donde se pone el sol detrás de la cosa.
import { Color } from 'three';

const C = (hex) => new Color(hex);

const base = {
  top: C('#2a2340'), horizon: C('#e3895a'), ground: C('#1b130d'),
  sunColor: C('#ffb070'), sunElev: 3, sunAz: -8, sunIntensity: 2.2, sunSize: 0.0007,
  hemi: 0.55, hemiSky: C('#b9826a'), hemiGround: C('#2a1f17'),
  fog: C('#c27c5e'), fogDensity: 0.012, exposure: 0.95,
  moon: 0, stars: 0, houseGlow: 0.25, flashlight: 0, fireflies: 0.6, eyes: 0.55,
};

const night = {
  ...base,
  top: C('#070b17'), horizon: C('#1a2740'), ground: C('#04060a'),
  sunColor: C('#000000'), sunElev: -12, sunIntensity: 0, sunSize: 0.0007,
  hemi: 0.42, hemiSky: C('#506590'), hemiGround: C('#0e1118'),
  fog: C('#131c2d'), fogDensity: 0.016, exposure: 1.15,
  moon: 1, stars: 1, houseGlow: 1, flashlight: 0, fireflies: 0.9, eyes: 1,
};

export const PRESETS = {
  hero: { ...base },
  situation: {
    ...base,
    top: C('#4b6890'), horizon: C('#f0c48e'), ground: C('#2a2016'),
    sunColor: C('#ffd8a0'), sunElev: 13, sunAz: 28, sunIntensity: 3.0, sunSize: 0.0006,
    hemi: 0.7, hemiSky: C('#c9b39a'), hemiGround: C('#3a2c1d'),
    fog: C('#d3b089'), fogDensity: 0.0075, exposure: 1.0, houseGlow: 0, fireflies: 0, eyes: 0.15,
  },
  pillars: {
    ...base,
    top: C('#352d4c'), horizon: C('#e6926c'), sunColor: C('#ff9b62'), sunElev: 5, sunAz: -4, sunIntensity: 2.4,
    fog: C('#c48468'), fogDensity: 0.011, eyes: 0.85,
  },
  implementation: {
    ...base,
    top: C('#24223f'), horizon: C('#b96a58'), sunColor: C('#ff8a55'), sunElev: 9, sunAz: 40, sunIntensity: 2.2,
    hemi: 0.5, hemiSky: C('#9c6f6c'), fog: C('#87595a'), fogDensity: 0.0085, exposure: 1.05, houseGlow: 0.5, fireflies: 0.3,
  },
  demoDusk: {
    ...base,
    top: C('#342c4b'), horizon: C('#e48a62'), sunColor: C('#ffa86c'), sunElev: 7, sunAz: 150, sunIntensity: 2.6,
    hemi: 0.75, hemiSky: C('#c59683'), fog: C('#b97a63'), fogDensity: 0.012, exposure: 1.0, fireflies: 0.7, eyes: 0.8,
  },
  demoNight: { ...night, flashlight: 1, hemi: 0.5 },
  evolution: { ...night, eyes: 0, fireflies: 0.6 },
  reflection: { ...night, fogDensity: 0.02, houseGlow: 0.6, eyes: 1 },
  end: { ...night, fogDensity: 0.026, hemi: 0.3, houseGlow: 0.4, eyes: 1, fireflies: 0.4 },
};
