// Cámara: planos fijos por sección (con un leve movimiento de cámara en mano, como la camcorder del juego)
// y órbita libre en la demo.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// pos = dónde está la cámara, look = a dónde mira. Coordenadas en metros (río en z = −20).
export const SHOTS = {
  hero: { pos: V(3.4, 2.4, -2.2), look: V(-1.4, 1.2, -26) },
  situation: { pos: V(16, 4.2, 14), look: V(-2, 3.4, 48) },
  pillars: { pos: V(3.2, 1.6, -15.2), look: V(-2.6, 2.7, -30.5) },
  implementation: { pos: V(-9, 30, 30), look: V(0, 0, -14) },
  demo: { pos: V(9.6, 1.5, -6.6), look: V(9, 1.05, -12.5) },
  evolution: { pos: V(-14, 2.4, 22), look: V(-3, 3.2, 50) },
  reflection: { pos: V(1.6, 1.45, -3.5), look: V(-2.2, 2.2, -30) },
  end: { pos: V(1.2, 2.1, -6.8), look: V(-2.6, 2.5, -30) },
};

export class CameraRig {
  constructor(camera, dom) {
    this.camera = camera;
    this.controls = new OrbitControls(camera, dom);
    this.controls.enabled = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.maxPolarAngle = THREE.MathUtils.degToRad(88);
    this.controls.rotateSpeed = 0.7;

    this.pos = SHOTS.hero.pos.clone();
    this.look = SHOTS.hero.look.clone();
    this.goalPos = this.pos.clone();
    this.goalLook = this.look.clone();
    this.mode = 'shot';
    this.speed = 1.1;
    this.t = 0;
    this.pointer = new THREE.Vector2();
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.addEventListener('pointermove', (e) => {
      this.pointer.set(e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5);
    });
    camera.position.copy(this.pos);
    camera.lookAt(this.look);
  }

  setShot(name, instant = false) {
    const s = SHOTS[name];
    if (!s) return;
    this.#leaveOrbit();
    this.goalPos.copy(s.pos);
    this.goalLook.copy(s.look);
    this.speed = 1.1;
    if (instant) { this.pos.copy(s.pos); this.look.copy(s.look); }
  }

  /** Lleva la cámara a un punto y luego cede el control al usuario (OrbitControls). */
  orbit(target, from, { min = 1.5, max = 9, autoRotate = false } = {}) {
    this.#leaveOrbit();
    this.mode = 'toOrbit';
    this.goalLook.copy(target);
    this.goalPos.copy(from);
    this.speed = 2.2;
    this.controls.minDistance = min;
    this.controls.maxDistance = max;
    this.controls.autoRotate = autoRotate;
    this.controls.autoRotateSpeed = 0.6;
  }

  #leaveOrbit() {
    if (this.mode === 'orbit') {
      this.pos.copy(this.camera.position);
      this.look.copy(this.controls.target);
    }
    this.controls.enabled = false;
    this.mode = 'shot';
  }

  update(dt) {
    this.t += dt;
    if (this.mode === 'orbit') {
      this.controls.update(dt);
      return;
    }
    const k = 1 - Math.exp(-dt * this.speed);
    this.pos.lerp(this.goalPos, k);
    this.look.lerp(this.goalLook, k);

    if (this.mode === 'toOrbit') {
      this.camera.position.copy(this.pos);
      this.camera.lookAt(this.look);
      if (this.pos.distanceTo(this.goalPos) < 0.04 && this.look.distanceTo(this.goalLook) < 0.04) {
        this.controls.target.copy(this.goalLook);
        this.camera.position.copy(this.goalPos);
        this.controls.enabled = true;
        this.controls.update();
        this.mode = 'orbit';
      }
      return;
    }

    // Plano fijo: cámara en mano (vaivén lento) y un poco de paralaje con el ratón.
    const sway = this.reduced ? 0 : 1;
    const right = new THREE.Vector3().subVectors(this.look, this.pos).cross(THREE.Object3D.DEFAULT_UP).normalize();
    this.camera.position.copy(this.pos)
      .addScaledVector(right, (Math.sin(this.t * 0.31) * 0.06 + this.pointer.x * 0.35) * sway)
      .add(new THREE.Vector3(0, (Math.sin(this.t * 0.47) * 0.04 - this.pointer.y * 0.18) * sway, 0));
    this.camera.lookAt(this.look);
  }
}
