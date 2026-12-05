// Escena 3D compartida: el campo, el río y la casa de Across the River con los modelos del juego.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PRESETS } from './presets.js';
import { Characters } from './characters.js';
import { CameraRig } from './controls.js';

const RIVER_Z = -20;          // eje del río (corre a lo largo de X)
const RIVER_HALF = 4.2;       // medio ancho del cauce
const SWING = new THREE.Vector3(0, 0, -11.5);

// Ruido de valor simple y determinista (mismo paisaje en cada carga).
function hash(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z) {
  let f = 0, amp = 0.5, fr = 1;
  for (let i = 0; i < 4; i++) { f += amp * noise(x * fr, z * fr); amp *= 0.5; fr *= 2.03; }
  return f;
}

/** Altura del terreno: plano cerca de la acción, cauce del río y lomas lejanas. */
export function heightAt(x, z) {
  const dRiver = Math.abs(z - RIVER_Z);
  const bed = 1 - THREE.MathUtils.smoothstep(dRiver, RIVER_HALF - 0.5, RIVER_HALF + 2.5);
  let h = -1.6 * bed;
  const far = THREE.MathUtils.smoothstep(Math.hypot(x, z - 10), 45, 140);
  h += (fbm(x * 0.02, z * 0.02) - 0.45) * 22 * far;      // lomas en el horizonte
  h += (fbm(x * 0.15, z * 0.15) - 0.5) * 0.35 * (1 - bed); // irregularidad del pasto
  // la colina detrás del campo (entre la casa y el río), suave para no tapar la vista
  h += 2.2 * Math.exp(-((z - 4) ** 2) / 90) * THREE.MathUtils.smoothstep(Math.abs(x), 6, 30);
  return h;
}

export class World {
  constructor(canvas, { low, onProgress }) {
    this.low = low;
    this.onProgress = onProgress;
    this.timer = new THREE.Timer();
    this.time = 0;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, low ? 1 : 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = !low;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 900);
    this.rig = new CameraRig(this.camera, canvas);

    // Estado de la atmósfera (se interpola hacia el preset objetivo)
    this.atmo = cloneAtmo(PRESETS.hero);
    this.atmoTarget = PRESETS.hero;

    this.#buildSky();
    this.#buildLights();
    this.#buildGround();
    this.#buildRiver();
    if (!low) this.#buildGrass();
    this.#buildFireflies();

    this.loader = new GLTFLoader(new THREE.LoadingManager());
    this.loader.manager.onProgress = (_, loaded, total) => this.onProgress?.(loaded / total);
    this.characters = new Characters(this);

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  async load() {
    const props = ['Casa', 'Columpio', 'Pino_A', 'Pino_B', 'Pino_C', 'Alamo_A', 'ArbolSeco_A', 'Roca_A', 'Roca_B',
      'Roca_Plana', 'Tronco_Caido', 'Cerca_Tramo', 'Poste_Luz', 'Juncos'];
    const [gltfs] = await Promise.all([
      Promise.all(props.map((n) => this.loader.loadAsync(`/models/${n}.glb`).then((g) => [n, g.scene]))),
      this.characters.load(),
    ]);
    this.props = Object.fromEntries(gltfs);
    for (const root of Object.values(this.props)) prepare(root, !this.low);
    this.#placeEnvironment();
    this.characters.placeActors();
  }

  // ───────────────────────────── cielo ─────────────────────────────
  #buildSky() {
    this.skyUniforms = {
      uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGround: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color() }, uSunSize: { value: 0 },
      uMoonDir: { value: new THREE.Vector3() }, uMoon: { value: 0 }, uStars: { value: 0 }, uTime: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() {
          vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
          vec4 p = projectionMatrix * viewMatrix * vec4((modelMatrix * vec4(position, 1.0)).xyz, 1.0);
          gl_Position = p.xyww;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uTop, uHorizon, uGround, uSunDir, uSunColor, uMoonDir;
        uniform float uSunSize, uMoon, uStars, uTime;
        varying vec3 vDir;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vDir);
          float y = d.y;
          vec3 col = mix(uHorizon, uTop, pow(clamp(y, 0.0, 1.0), 0.55));
          col = mix(col, uGround, smoothstep(0.0, -0.12, y));
          float s = max(dot(d, uSunDir), 0.0);
          col += uSunColor * (pow(s, 6.0) * 0.35 + pow(s, 48.0) * 0.6);            // halo
          col += uSunColor * smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.6, s) * 3.0; // disco
          float m = max(dot(d, uMoonDir), 0.0);
          col += vec3(0.75, 0.82, 1.0) * uMoon * (smoothstep(0.9993, 0.9996, m) * 1.6 + pow(m, 64.0) * 0.18);
          if (uStars > 0.0 && y > 0.0) {
            vec2 g = vec2(atan(d.z, d.x) * 140.0, asin(y) * 140.0);
            vec2 id = floor(g);
            float r = h21(id);
            float tw = 0.6 + 0.4 * sin(uTime * (1.0 + r * 3.0) + r * 40.0);
            float star = step(0.9965, r) * smoothstep(0.5, 0.0, length(fract(g) - 0.5)) * tw;
            col += vec3(star) * uStars * smoothstep(0.02, 0.25, y);
          }
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), mat);
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    this.scene.fog = new THREE.FogExp2(0x000000, 0.01);
  }

  #buildLights() {
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = !this.low;
    this.sun.shadow.mapSize.set(2048, 2048);
    const c = this.sun.shadow.camera;
    c.left = -45; c.right = 45; c.top = 45; c.bottom = -45; c.near = 1; c.far = 260;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    this.sun.target.position.set(0, 0, -8);
    this.scene.add(this.sun, this.sun.target);

    this.moon = new THREE.DirectionalLight(0x9fb4e0, 0);
    this.moon.target.position.set(0, 0, -8);
    this.scene.add(this.moon, this.moon.target);

    // Luz cálida de las ventanas: la casa es el refugio
    this.houseGlow = new THREE.PointLight(0xffb15e, 0, 30, 1.6);
    this.scene.add(this.houseGlow);

    // Linterna (la del juego): sigue a la cámara de noche
    this.flashlight = new THREE.SpotLight(0xfff2d8, 0, 40, THREE.MathUtils.degToRad(19), 0.55, 1.4);
    this.scene.add(this.flashlight, this.flashlight.target);
  }

  // ───────────────────────────── terreno ─────────────────────────────
  #buildGround() {
    const size = 520, seg = this.low ? 120 : 220;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const dry = new THREE.Color('#7a6237'), green = new THREE.Color('#4d5a2c'), mud = new THREE.Color('#3a2c1e'), tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = heightAt(x, z);
      pos.setY(i, y);
      const n = fbm(x * 0.06, z * 0.06);
      tmp.copy(dry).lerp(green, THREE.MathUtils.clamp(n * 1.4 - 0.25, 0, 1));
      const wet = 1 - THREE.MathUtils.smoothstep(Math.abs(z - RIVER_Z), RIVER_HALF, RIVER_HALF + 3);
      tmp.lerp(mud, wet * 0.9);
      tmp.multiplyScalar(0.85 + hash(x, z) * 0.15);
      colors.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  #buildRiver() {
    this.waterUniforms = {
      uTime: { value: 0 }, uDeep: { value: new THREE.Color('#0d1419') }, uSky: { value: new THREE.Color() },
      uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() },
      fogColor: { value: new THREE.Color() }, fogDensity: { value: 0.01 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.waterUniforms, transparent: true, fog: true,
      vertexShader: /* glsl */`
        varying vec3 vWorld; varying float vFogDepth;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vWorld = w.xyz;
          vec4 mv = viewMatrix * w;
          vFogDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      // Inspirado en SG_Agua del juego: dos capas de ruido que se desplazan forman las ondas y un Fresnel mezcla los colores.
      fragmentShader: /* glsl */`
        uniform float uTime, fogDensity; uniform vec3 uDeep, uSky, uSun, uSunDir, fogColor;
        varying vec3 vWorld; varying float vFogDepth;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
          return mix(mix(h(i),h(i+vec2(1,0)),u.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x), u.y); }
        void main() {
          vec2 p = vWorld.xz;
          float a = n(p * vec2(0.35, 0.9) + vec2(uTime * 0.35, 0.0));
          float b = n(p * vec2(0.7, 1.6) - vec2(uTime * 0.22, uTime * 0.05));
          vec3 N = normalize(vec3((a - 0.5) * 0.35 + (b - 0.5) * 0.25, 1.0, (b - 0.5) * 0.3));
          vec3 V = normalize(cameraPosition - vWorld);
          float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
          vec3 col = mix(uDeep, uSky, 0.15 + fres * 0.45);
          vec3 R = reflect(-V, N);
          col += uSun * (pow(max(dot(R, uSunDir), 0.0), 60.0) * 2.5 + pow(max(dot(R, uSunDir), 0.0), 8.0) * 0.1);
          float fog = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          gl_FragColor = vec4(mix(col, fogColor, fog), 0.92);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const river = new THREE.Mesh(new THREE.PlaneGeometry(520, RIVER_HALF * 2 + 1.5, 1, 1), mat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, -0.55, RIVER_Z);
    this.scene.add(river);
  }

  // Pasto instanciado con viento en el vertex shader (el juego usa detalles de terreno instanciados)
  #buildGrass() {
    const blade = new THREE.PlaneGeometry(0.07, 0.5, 1, 3);
    blade.translate(0, 0.25, 0);
    const p = blade.attributes.position;
    for (let i = 0; i < p.count; i++) {   // afinar hacia la punta
      const t = p.getY(i) / 0.5;
      p.setX(i, p.getX(i) * (1 - t * 0.85));
    }
    const mat = new THREE.MeshStandardMaterial({ color: '#8a7342', roughness: 1, side: THREE.DoubleSide });
    this.grassUniforms = { uTime: { value: 0 } };
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.grassUniforms.uTime;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sway = sin(uTime * 1.6 + wp.x * 0.35 + wp.z * 0.22) * 0.5 + sin(uTime * 3.1 + wp.x) * 0.15;
        transformed.x += sway * 0.18 * pow(position.y / 0.5, 2.0);
        transformed.z += sway * 0.08 * pow(position.y / 0.5, 2.0);`);
    };
    const count = 14000;
    const mesh = new THREE.InstancedMesh(blade, mat, count);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color();
    let k = 0, guard = 0;
    while (k < count && guard++ < count * 4) {
      const x = (hash(k * 1.3, guard) - 0.5) * 110;
      const z = (hash(guard, k * 0.7) - 0.5) * 95 + 8;
      if (Math.abs(z - RIVER_Z) < RIVER_HALF + 0.6) continue;
      if (Math.hypot(x - 9, z + 12.5) < 2.2 || Math.hypot(x, z - SWING.z) < 2) continue;   // escenario de la demo y columpio
      v.set(x, heightAt(x, z) - 0.02, z);
      q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, hash(x, z) * Math.PI * 2);
      const sc = 0.55 + hash(z, x) * 0.6;
      s.set(sc, sc * (0.7 + hash(x + 3, z) * 0.8), sc);
      m.compose(v, q, s);
      mesh.setMatrixAt(k, m);
      c.setHSL(0.11 + hash(x, z + 9) * 0.04, 0.35 + hash(z, 4) * 0.2, 0.3 + hash(x + 7, z) * 0.15);
      mesh.setColorAt(k, c);
      k++;
    }
    mesh.count = k;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  // Luciérnagas y polvo en el aire, como en el menú principal del juego
  #buildFireflies() {
    const n = this.low ? 60 : 160;
    const geo = new THREE.BufferGeometry();
    const pts = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pts.set([(hash(i, 1) - 0.5) * 40, 0.4 + hash(i, 2) * 3, -14 + (hash(i, 3) - 0.5) * 22], i * 3);
      seed[i] = hash(i, 4) * 100;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.flyUniforms = { uTime: { value: 0 }, uAlpha: { value: 0 }, uScale: { value: 1 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.flyUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        uniform float uTime, uScale; attribute float seed; varying float vBlink;
        void main() {
          vec3 p = position + vec3(sin(uTime * 0.3 + seed) * 1.5, sin(uTime * 0.5 + seed * 2.0) * 0.4, cos(uTime * 0.25 + seed) * 1.5);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vBlink = smoothstep(0.2, 1.0, sin(uTime * 1.3 + seed * 7.0));
          gl_PointSize = uScale * 26.0 / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform float uAlpha; varying float vBlink;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(1.0, 0.82, 0.45, smoothstep(0.5, 0.0, d) * vBlink * uAlpha);
        }`,
    });
    this.fireflies = new THREE.Points(geo, mat);
    this.fireflies.frustumCulled = false;
    this.scene.add(this.fireflies);
  }

  // ───────────────────────────── escenario ─────────────────────────────
  #placeEnvironment() {
    const P = this.props;
    const put = (name, x, z, rotY = 0, scale = 1, sink = 0) => {
      const o = P[name].clone();
      o.position.set(x, heightAt(x, z) - sink, z);
      o.rotation.y = rotY;
      o.scale.setScalar(scale);
      this.scene.add(o);
      return o;
    };

    // La casa (con las camionetas y el cobertizo) detrás del campo
    this.house = put('Casa', -4, 52, Math.PI, 1, 0.1);
    this.houseGlow.position.set(-4, 3, 44);

    // El columpio de metal oxidado junto a la orilla, mirando al río
    this.swing = put('Columpio', SWING.x, SWING.z, 0, 1, 0.05);

    // Árboles: línea densa en la otra orilla, dispersos de este lado (sin tapar la vista al río)
    const trees = ['Pino_A', 'Pino_B', 'Pino_C', 'Alamo_A'];
    const farCount = this.low ? 22 : 46;
    for (let i = 0; i < farCount; i++) {
      const x = -110 + (220 * i) / farCount + (hash(i, 11) - 0.5) * 6;
      const z = -40 - hash(i, 12) * 34;
      if (Math.abs(x + 3) < 14 && z > -60) continue;   // claro detrás de la cosa: silueta contra el sol
      put(trees[i % trees.length], x, z, hash(i, 13) * 6.28, 0.55 + hash(i, 14) * 0.4);
    }
    const nearCount = this.low ? 10 : 22;
    for (let i = 0; i < nearCount; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (20 + hash(i, 21) * 55);
      const z = -12 + hash(i, 22) * 60;
      put(trees[(i + 2) % trees.length], x, z, hash(i, 23) * 6.28, 0.7 + hash(i, 24) * 0.45);
    }
    put('ArbolSeco_A', -14, -9, 0.6, 1.0);
    put('ArbolSeco_A', 25, -27, 2.1, 0.9);
    put('Alamo_A', -26, -3, 1.0, 0.85);

    // Sendero de rocas, troncos y juncos en la orilla
    const rocks = [['Roca_B', -6, -6, 0.3, 0.8], ['Roca_A', -3.5, -2.5, 1.2, 0.9], ['Roca_A', 4.5, -5, 2.5, 0.7],
      ['Roca_Plana', -1.5, 1, 0.4, 1], ['Roca_B', 15.5, -14.8, 1.9, 0.7], ['Roca_A', -9, -15, 0.8, 0.8], ['Roca_B', 7, -29, 0.2, 1.1],
      ['Roca_A', -12, -27, 2.2, 1.0]];
    for (const [n, x, z, r, s] of rocks) put(n, x, z, r, s, 0.1);
    put('Tronco_Caido', 14, -9, 0.4, 1);
    put('Tronco_Caido', -17, -30, 2.0, 1);
    for (let i = 0; i < 40; i++) {
      const x = (hash(i, 31) - 0.5) * 80;
      const z = RIVER_Z + (i % 2 ? 1 : -1) * (RIVER_HALF + 0.3 + hash(i, 32) * 1.2);
      if (Math.abs(x) < 3) continue;
      put('Juncos', x, z, hash(i, 33) * 6.28, 0.8 + hash(i, 34) * 0.6, 0.05);
    }

    // Cerca y poste de luz camino a la casa
    for (let i = 0; i < 9; i++) put('Cerca_Tramo', 10 + i * 2.6, 30, 0, 1);
    put('Poste_Luz', 16, 46, 0.2, 1);
  }

  // ───────────────────────────── atmósfera ─────────────────────────────
  setPreset(name, instant = false) {
    this.atmoTarget = PRESETS[name] ?? PRESETS.hero;
    if (instant) this.atmo = cloneAtmo(this.atmoTarget);
  }

  #applyAtmosphere(dt) {
    const a = this.atmo, t = this.atmoTarget;
    const k = 1 - Math.exp(-dt * 1.6);
    for (const key of ['top', 'horizon', 'ground', 'sunColor', 'hemiSky', 'hemiGround', 'fog']) a[key].lerp(t[key], k);
    for (const key of ['sunElev', 'sunAz', 'sunIntensity', 'sunSize', 'hemi', 'fogDensity', 'exposure', 'moon', 'stars',
      'houseGlow', 'flashlight', 'fireflies', 'eyes']) a[key] += (t[key] - a[key]) * k;

    const sunDir = dirFrom(a.sunElev, a.sunAz);
    const moonDir = dirFrom(32, a.sunAz + 150);
    const u = this.skyUniforms;
    u.uTop.value.copy(a.top); u.uHorizon.value.copy(a.horizon); u.uGround.value.copy(a.ground);
    u.uSunDir.value.copy(sunDir); u.uSunColor.value.copy(a.sunColor); u.uSunSize.value = a.sunSize;
    u.uMoonDir.value.copy(moonDir); u.uMoon.value = a.moon; u.uStars.value = a.stars; u.uTime.value = this.time;

    this.sun.color.copy(a.sunColor);
    this.sun.intensity = a.sunIntensity;
    this.sun.position.copy(this.sun.target.position).addScaledVector(sunDir, 120);
    this.moon.intensity = a.moon * 0.9;
    this.moon.position.copy(this.moon.target.position).addScaledVector(moonDir, 120);
    this.hemi.color.copy(a.hemiSky); this.hemi.groundColor.copy(a.hemiGround); this.hemi.intensity = a.hemi;
    this.scene.fog.color.copy(a.fog); this.scene.fog.density = a.fogDensity;
    this.renderer.toneMappingExposure = a.exposure;
    this.houseGlow.intensity = a.houseGlow * 60;

    const w = this.waterUniforms;
    w.uSky.value.copy(a.horizon).lerp(a.top, 0.3); w.uSun.value.copy(a.sunColor).multiplyScalar(Math.min(a.sunIntensity, 1.6));
    w.uSunDir.value.copy(sunDir); w.fogColor.value.copy(a.fog); w.fogDensity.value = a.fogDensity;

    this.flashlight.intensity = a.flashlight * 90;
    this.flyUniforms.uAlpha.value = a.fireflies;
    this.characters.setEyeGlow(a.eyes);
  }

  // ───────────────────────────── ciclo ─────────────────────────────
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 58 : 40;   // en vertical se abre el encuadre
    this.camera.updateProjectionMatrix();
    this.flyUniforms.uScale.value = this.renderer.getPixelRatio() * (h / 900);
  }

  start() {
    this.renderer.setAnimationLoop(() => this.frame());
  }

  stop() {
    this.renderer.setAnimationLoop(null);
  }

  frame() {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.05);
    this.time += dt;
    this.rig.update(dt);
    this.#applyAtmosphere(dt);
    this.characters.update(dt, this.camera);
    if (this.grassUniforms) this.grassUniforms.uTime.value = this.time;
    this.waterUniforms.uTime.value = this.time;
    this.flyUniforms.uTime.value = this.time;
    // linterna: desde la cámara hacia donde mira
    this.flashlight.position.copy(this.camera.position);
    this.camera.getWorldDirection(this.flashlight.target.position).multiplyScalar(10).add(this.camera.position);
    this.sky.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
  }
}

// ───────────────────────────── utilidades ─────────────────────────────
function dirFrom(elevDeg, azDeg) {
  const e = THREE.MathUtils.degToRad(elevDeg), a = THREE.MathUtils.degToRad(azDeg);
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize();
}

function cloneAtmo(p) {
  const o = {};
  for (const [k, v] of Object.entries(p)) o[k] = v?.isColor ? v.clone() : v;
  return o;
}

/** Sombras y materiales: los modelos traen colores planos de Blender; se ajustan al look del juego. */
export function prepare(root, shadows) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = shadows;
    o.receiveShadow = shadows;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.name.includes('Vidrio')) { m.transparent = true; m.opacity = 0.35; m.roughness = 0.05; m.depthWrite = false; }
      if (m.name.includes('Follaje') || m.name.includes('Pasto') || m.name.includes('Juncos')) m.side = THREE.DoubleSide;
      if (m.metalness > 0.6) m.metalness = 0.6;
      m.envMapIntensity = 0.6;
    }
  });
  return root;
}

export { SWING, RIVER_Z };
