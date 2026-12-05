// Pre-renderiza la escena 3D para la versión HTML+CSS: fondos por sección y personajes animados.
// Uso: (con `npx vite --port 5179` corriendo)  node tools/renderizar.mjs <carpeta_frames>
// Controla un navegador Chromium/Brave sin ventana por el protocolo DevTools.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const OUT = process.argv[2];
const BROWSER = process.env.BROWSER || '/opt/brave-origin-bin/brave';
const URL = 'http://localhost:5179/?clean';
fs.mkdirSync(OUT, { recursive: true });

const port = 9700 + Math.floor(Math.random() * 200);
const br = spawn(BROWSER, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${OUT}/.perfil`, '--no-first-run',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1920,1080', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl;
for (let i = 0; i < 80 && !wsUrl; i++) {
  await sleep(250);
  try { wsUrl = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch {}
}
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pend = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') console.log('[excepción]', m.params.exceptionDetails.exception?.description);
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description);
  return r.result?.result?.value;
};
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: URL });
for (let i = 0; i < 120; i++) { await sleep(500); if (await ev("document.body.classList.contains('is-ready')")) break; }

// Preparación: sin bucle de animación, tiempo controlado a mano y cámara sin vaivén.
await ev(`(() => {
  const w = __world(); w.stop();
  w.timer = { update() {}, getDelta() { return 0; } };
  w.rig.reduced = true; w.rig.pointer.set(0, 0);
  window.__size = (W, H, fov) => { w.renderer.setPixelRatio(1); w.renderer.setSize(W, H, false); w.camera.aspect = W / H; w.camera.fov = fov; w.camera.updateProjectionMatrix(); };
  window.__cam = (p, l) => { const r = w.rig; r.mode = 'shot'; r.controls.enabled = false; r.pos.set(...p); r.goalPos.set(...p); r.look.set(...l); r.goalLook.set(...l); };
  window.__grab = (q) => { w.frame(); return w.renderer.domElement.toDataURL('image/webp', q); };
  return 1; })()`);

const save = (file, dataUrl) => fs.writeFileSync(path.join(OUT, file), Buffer.from(dataUrl.split(',')[1], 'base64'));

// ── Fondos de cada sección ──
const BG = { hero: 'hero', situation: 'situation', pillars: 'pillars', implementation: 'implementation', evolution: 'evolution', reflection: 'reflection', end: 'end' };
if (!process.env.SOLO_PJ) for (const [shot, preset] of Object.entries(BG)) {
  const url = await ev(`(() => { const w = __world(); __size(1920, 1080, 40); w.characters.setStageVisible(false);
    w.rig.setShot('${shot}', true); w.setPreset('${preset}', true); w.time = 12; __grab(0.82); return __grab(0.82); })()`);
  save(`fondo_${shot}.webp`, url);
  console.log('fondo', shot);
}
// fondo de la demo: el claro de la orilla sin personaje, de día y de noche
if (!process.env.SOLO_PJ) for (const t of ['demoDusk', 'demoNight']) {
  const url = await ev(`(() => { const w = __world(); __size(1920, 1080, 40); w.characters.setStageVisible(false);
    __cam([9.6, 1.6, -5.5], [8.4, 1.6, -14]); w.setPreset('${t}', true); __grab(0.82); return __grab(0.82); })()`);
  save(`fondo_demo_${t === 'demoDusk' ? 'atardecer' : 'noche'}.webp`, url);
  console.log('fondo demo', t);
}

// ── Personajes: vuelta completa en reposo + clips de frente ──
const CHARS = {
  Sam: { h: 'low', clips: ['Shiver', 'Scream', 'Run', 'Sit'] },
  Emily: { h: 'low', clips: ['Talk', 'Walk'] },
  Tammy: { h: 'low', clips: ['Talk', 'Walk'] },
  LaCosa: { h: 'tall', clips: ['Walk', 'Run'] },
};
const W = 600, H = 760;
for (const [name, cfg] of Object.entries(CHARS)) {
  if (process.env.SOLO && process.env.SOLO !== name) continue;
  const tall = cfg.h === 'tall';
  const ty = tall ? 1.72 : 0.9, dist = tall ? 7.6 : 4.1;
  await ev(`(() => { const w = __world(); __size(${W}, ${H}, 31); const a = w.characters.showOnStage('${name}', 'Idle');
    w.characters.setStageVisible(true); window.__a = a;
    const S = a.obj.position; window.__tgt = [S.x, S.y + ${ty}, S.z];
    if (!w.__fl) { let v = 0; w.__fl = 1; Object.defineProperty(w.flashlight, 'intensity', { get() { return v * w.__flk; }, set(x) { v = x; } }); }
    w.__flk = ${tall ? 0.45 : 0.18};
    __cam([S.x + 0.35, S.y + ${ty} + 0.25, S.z + ${dist}], window.__tgt); return 1; })()`);
  for (const [time, preset] of [['atardecer', 'demoDusk'], ['noche', 'demoNight']]) {
    // vuelta: 36 cuadros, el personaje gira y respira (Idle)
    const frames = [];
    for (let f = 0; f < 36; f++) {
      frames.push(await ev(`(() => { const w = __world(); w.setPreset('${preset}', true); const a = __a;
        if (${f} === 0) { a.mixer.stopAllAction(); a.action = null; w.characters.play(a, 'Idle', 0); }
        a.obj.rotation.y = ${f} / 36 * Math.PI * 2; a.action.time = (${f} / 12) % a.action.getClip().duration; a.mixer.update(0); w.time = ${f} / 12; return __grab(0.86); })()`));
    }
    fs.mkdirSync(path.join(OUT, `${name}_vuelta_${time}`), { recursive: true });
    frames.forEach((d, i) => save(`${name}_vuelta_${time}/${String(i).padStart(3, '0')}.webp`, d));
    console.log(name, 'vuelta', time);
  }
  // clips de tres cuartos, al atardecer, 15 fps
  for (const clip of cfg.clips) {
    const dur = await ev(`(() => { const a = __a; a.mixer.stopAllAction(); a.action = null; __world().characters.play(a, '${clip}', 0); a.obj.rotation.y = 0.35;
      return a.action.getClip().duration; })()`);
    const n = Math.max(8, Math.round(dur * 15));
    const frames = [];
    for (let f = 0; f < n; f++) {
      frames.push(await ev(`(() => { const w = __world(); w.setPreset('demoDusk', true); const a = __a;
        a.action.time = ${f} / ${n} * ${dur}; a.action.weight = 1; a.mixer.update(0); w.time = ${f} / 15; return __grab(0.86); })()`));
    }
    fs.mkdirSync(path.join(OUT, `${name}_${clip}`), { recursive: true });
    frames.forEach((d, i) => save(`${name}_${clip}/${String(i).padStart(3, '0')}.webp`, d));
    console.log(name, clip, n, 'cuadros');
  }
}
ws.close(); br.kill(); process.exit(0);
