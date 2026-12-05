import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import './styles/main.css';
import './styles/animations.css';
import './styles/responsive.css';

import * as THREE from 'three';
import { World } from './three/scene.js';
import { CAST, CLIP_LABEL, STAGE } from './three/characters.js';

// ───────────────────────── configuración de la exposición ─────────────────────────
// Tiempo sugerido por sección (segundos): 7 minutos en total, la demo se lleva 2.
const SECTIONS = {
  hero: { label: 'INTRO', budget: 20, time: 'PM 5:36', date: 'AUG.14 1998', preset: 'hero' },
  situation: { label: 'S · SITUATION', budget: 45, time: 'PM 6:12', date: 'AUG.14 1998', preset: 'situation' },
  pillars: { label: 'P · PILLARS', budget: 50, time: 'PM 7:22', date: 'AUG.14 1998', preset: 'pillars' },
  implementation: { label: 'I · IMPLEMENTATION', budget: 60, time: 'PM 7:58', date: 'AUG.14 1998', preset: 'implementation' },
  demo: { label: 'D · DEMO', budget: 120, time: 'PM 8:14', date: 'AUG.14 1998', preset: 'demoDusk' },
  evolution: { label: 'E · EVOLUTION', budget: 50, time: 'PM 11:20', date: 'AUG.14 1998', preset: 'evolution' },
  reflection: { label: 'R · REFLECTION', budget: 45, time: 'AM 3:07', date: 'AUG.15 1998', preset: 'reflection' },
  end: { label: 'FIN', budget: 0, time: 'AM 6:02', date: 'AUG.15 1998', preset: 'end' },
};
const ORDER = Object.keys(SECTIONS);

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);
if (params.has('clean')) document.documentElement.classList.add('clean');   // solo la escena 3D (para revisar encuadres)
const low = matchMedia('(max-width: 760px)').matches || (navigator.hardwareConcurrency || 8) <= 4
  || params.has('low');

// ───────────────────────── escena 3D ─────────────────────────
let world = null;
window.__world = () => world;   // acceso para depurar desde la consola
const loader = $('#loader');

async function boot() {
  try {
    world = new World($('#stage'), {
      low,
      onProgress: (p) => {
        $('#loader-bar').style.width = `${Math.round(p * 100)}%`;
        $('#loader-hint').textContent = `modelos del juego · ${Math.round(p * 100)} %`;
      },
    });
  } catch (err) {
    console.warn('WebGL no disponible, se usan las capturas del juego.', err);
    return fallback();
  }
  try {
    await world.load();
  } catch (err) {
    console.error('No se pudieron cargar los modelos:', err);
    $('#loader-hint').textContent = 'no se pudieron cargar los modelos · se muestran capturas';
    world.stop();
    return fallback();
  }
  world.setPreset(SECTIONS[current].preset, true);
  world.rig.setShot(current === 'demo' ? 'demo' : current, true);
  world.start();
  if (current === 'demo') enterDemo();
  document.addEventListener('visibilitychange', () => (document.hidden ? world.stop() : world.start()));
  loader.classList.add('is-done');
  document.body.classList.add('is-ready');
}

function fallback() {
  document.body.classList.add('no-webgl', 'is-ready');
  loader.classList.add('is-done');
  for (const s of $$('.sec')) s.style.setProperty('--fallback', `url(${s.dataset.fallback})`);
}

// ───────────────────────── OSD y cronómetro ─────────────────────────
const osd = { mode: $('#osd-mode'), counter: $('#osd-counter'), section: $('#osd-section'), budget: $('#osd-budget'),
  time: $('#osd-time'), date: $('#osd-date') };
let playing = false, elapsed = 0, sectionElapsed = 0, lastTick = performance.now();

const fmt = (s) => {
  s = Math.floor(s);
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
const fmtShort = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;

function tick(now) {
  const dt = (now - lastTick) / 1000;
  lastTick = now;
  if (playing) { elapsed += dt; sectionElapsed += dt; }
  osd.counter.textContent = fmt(elapsed);
  const b = SECTIONS[current].budget;
  if (playing && b) {
    osd.budget.textContent = `${fmtShort(sectionElapsed)} / ${fmtShort(b)}`;
    osd.budget.classList.toggle('is-over', sectionElapsed > b);
  } else {
    osd.budget.textContent = '';
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

function setPlaying(v) {
  playing = v;
  osd.mode.textContent = v ? 'PLAY ▶' : (elapsed > 0 ? 'PAUSE ❚❚' : 'STOP ■');
  osd.mode.classList.toggle('is-paused', !v && elapsed > 0);
}

// ───────────────────────── efecto de cinta ─────────────────────────
const vhs = $('.vhs');
function glitch() {
  if (reduced) return;
  vhs.classList.remove('is-glitch');
  void vhs.offsetWidth;
  vhs.classList.add('is-glitch');
}

(function grain() {
  const c = $('.vhs__grain'), ctx = c.getContext('2d');
  const img = ctx.createImageData(c.width, c.height);
  const draw = () => {
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  };
  draw();
  if (!reduced) setInterval(draw, 83);
})();

// ───────────────────────── secciones ─────────────────────────
let current = 'hero';

function activate(id) {
  if (id === current && document.body.dataset.section) return;
  const prev = current;
  current = id;
  sectionElapsed = 0;
  document.body.dataset.section = id;
  const cfg = SECTIONS[id];
  osd.section.textContent = cfg.label;
  osd.time.textContent = cfg.time;
  osd.date.textContent = cfg.date;
  if (id === 'end') { osd.mode.textContent = 'STOP ■'; }
  else setPlaying(playing);

  for (const a of $$('.spider a')) a.classList.toggle('is-active', a.dataset.nav === id);
  for (const s of $$('.sec')) s.classList.toggle('is-active', s.dataset.section === id);
  if (prev !== id) glitch();

  if (!world) return;
  if (id === 'demo') enterDemo();
  else {
    if (prev === 'demo') leaveDemo();
    world.setPreset(cfg.preset);
    world.rig.setShot(id);
  }
}

const io = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) activate(e.target.dataset.section);
}, { rootMargin: '-48% 0px -48% 0px' });
for (const s of $$('.sec')) io.observe(s);

// Las animaciones de entrada se disparan una sola vez por sección
const revealIO = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) e.target.classList.add('is-in');
}, { threshold: 0.2 });
for (const s of $$('.sec')) revealIO.observe(s);

function go(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}
const step = (d) => go(ORDER[Math.max(0, Math.min(ORDER.length - 1, ORDER.indexOf(current) + d))]);

$('#btn-start').addEventListener('click', () => {
  if (!playing && elapsed === 0) setPlaying(true);
  glitch();
  go('situation');
});

for (const a of $$('.spider a')) a.addEventListener('click', (e) => { e.preventDefault(); go(a.dataset.nav); });

window.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea')) return;
  const k = e.key;
  if (['ArrowRight', 'PageDown', ' '].includes(k)) { e.preventDefault(); if (!playing && elapsed === 0) setPlaying(true); step(1); }
  else if (['ArrowLeft', 'PageUp'].includes(k)) { e.preventDefault(); step(-1); }
  else if (k === 'Home') { e.preventDefault(); go('hero'); }
  else if (k === 'End') { e.preventDefault(); go('end'); }
  else if (k.toLowerCase() === 'p') setPlaying(!playing);
  else if (k.toLowerCase() === 'r') { elapsed = 0; sectionElapsed = 0; setPlaying(false); }
  else if (k.toLowerCase() === 'f') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
  else if ('123456'.includes(k) && k.length === 1) go(ORDER[Number(k)]);
  else if (current === 'demo' && (k === 'ArrowDown' || k === 'ArrowUp')) {
    e.preventDefault();
    const names = Object.keys(CAST);
    selectChar(names[(names.indexOf(demo.char) + (k === 'ArrowDown' ? 1 : names.length - 1)) % names.length]);
  }
});

// ───────────────────────── demo ─────────────────────────
const demo = { char: 'Sam', time: 'dusk', scene: false };

function framing(name) {
  // encuadre según la altura del personaje (la cosa mide 3,4 m)
  const tall = name === 'LaCosa';
  const target = new THREE.Vector3(STAGE.x, STAGE.y + (tall ? 1.75 : 0.95), STAGE.z);
  const from = target.clone().add(new THREE.Vector3(tall ? 2.2 : 1.1, tall ? 0.6 : 0.35, tall ? 6.8 : 3.7));
  return { target, from, min: tall ? 3.5 : 1.6, max: tall ? 12 : 8 };
}

function enterDemo() {
  document.body.classList.add('demo-active');
  world.setPreset(demo.time === 'night' ? 'demoNight' : 'demoDusk');
  if (!world.characters.stage || world.characters.stage.name !== demo.char) world.characters.showOnStage(demo.char);
  world.characters.setStageVisible(true);
  if (demo.scene) orbitScene(); else orbitChar();
  renderInfo();
}

function leaveDemo() {
  document.body.classList.remove('demo-active');
  world.characters.setStageVisible(false);
}

function orbitChar() {
  const f = framing(demo.char);
  world.rig.orbit(f.target, f.from, { min: f.min, max: f.max });
}

function orbitScene() {
  world.rig.orbit(new THREE.Vector3(0, 1.5, -14), new THREE.Vector3(-22, 11, 14), { min: 8, max: 70, autoRotate: true });
}

function selectChar(name) {
  demo.char = name;
  for (const b of $$('[data-char]')) b.setAttribute('aria-selected', String(b.dataset.char === name));
  renderInfo();
  if (!world) return;
  glitch();
  world.characters.showOnStage(name);
  demo.scene = false;
  $('#btn-scene').setAttribute('aria-pressed', 'false');
  if (current === 'demo') orbitChar();
}

function renderInfo() {
  const c = CAST[demo.char];
  $('#char-role').textContent = c.role;
  $('#char-name').textContent = c.name;
  $('#char-desc').textContent = c.desc;
  const playingClip = world?.characters.stage?.name === demo.char ? world.characters.stage.clip : c.start;
  $('#char-clips').replaceChildren(...c.clips.map((clip) => {
    const b = document.createElement('button');
    b.textContent = CLIP_LABEL[clip] ?? clip;
    b.dataset.clip = clip;
    b.setAttribute('aria-pressed', String(clip === playingClip));
    b.addEventListener('click', () => {
      if (!world?.characters.stage) return;
      world.characters.play(world.characters.stage, clip);
      for (const x of $$('#char-clips button')) x.setAttribute('aria-pressed', String(x === b));
    });
    return b;
  }));
  const stats = [['Animaciones', String(c.clips.length)], ...c.stats];
  $('#char-stats').replaceChildren(...stats.map(([k, v]) => {
    const d = document.createElement('div');
    d.innerHTML = '<dt></dt><dd></dd>';
    d.children[0].textContent = k;
    d.children[1].textContent = v;
    return d;
  }));
}

for (const b of $$('[data-char]')) b.addEventListener('click', () => selectChar(b.dataset.char));

for (const b of $$('[data-time]')) {
  b.addEventListener('click', () => {
    demo.time = b.dataset.time;
    for (const x of $$('[data-time]')) x.setAttribute('aria-pressed', String(x === b));
    osd.time.textContent = demo.time === 'night' ? 'PM 11:48' : SECTIONS.demo.time;
    glitch();
    world?.setPreset(demo.time === 'night' ? 'demoNight' : 'demoDusk');
  });
}

$('#btn-scene').addEventListener('click', (e) => {
  demo.scene = !demo.scene;
  e.currentTarget.setAttribute('aria-pressed', String(demo.scene));
  if (!world) return;
  if (demo.scene) orbitScene(); else orbitChar();
});

renderInfo();
activate('hero');
boot();
