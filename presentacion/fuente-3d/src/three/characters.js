// Personajes del juego (mismos modelos con esqueleto de Blender, convertidos a GLB) y sus animaciones.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { heightAt, prepare, SWING } from './scene.js';

export const CAST = {
  Sam: {
    name: 'Sam', role: 'El hermano menor',
    desc: 'Lo encuentras en el columpio junto al río. Se pone de pie mirando al otro lado del agua, tiembla y grita cuando la ve.',
    clips: ['Idle', 'Walk', 'Run', 'Sit', 'Shiver', 'Scream'], start: 'Shiver',
    stats: [['En el juego', 'BrotherNPC'], ['Altura', '1,65 m']],
  },
  Emily: {
    name: 'Emily', role: 'La amiga',
    desc: 'Te dice dónde está Sam. Al volver del río, una voz igual a la suya te llama desde la orilla.',
    clips: ['Idle', 'Walk', 'Talk'], start: 'Talk',
    stats: [['En el juego', 'NpcLife'], ['Altura', '1,61 m']],
  },
  Tammy: {
    name: 'Tammy', role: 'La mamá de Emily',
    desc: '«La cena está lista, ¿puedes ir por tu hermano?». Su encargo empieza el relato, y de noche la cosa también imita su voz.',
    clips: ['Idle', 'Walk', 'Talk'], start: 'Talk',
    stats: [['En el juego', 'NpcLife'], ['Altura', '1,72 m']],
  },
  LaCosa: {
    name: 'La cosa', role: 'Al otro lado del río',
    desc: 'Algo parecido a un venado, de pie en dos patas. Respira, su cabeza sigue al jugador y la boca solo se mueve cuando no la miras. En el regreso te persigue por el campo.',
    clips: ['Idle', 'Walk', 'Run'], start: 'Idle',
    stats: [['En el juego', 'RiverCreature · Stalker'], ['Altura', '3,4 m'], ['Shaders', 'SG_Criatura · SG_OjosCriatura']],
  },
};

export const CLIP_LABEL = { Idle: 'Reposo', Walk: 'Caminar', Run: 'Correr', Sit: 'Sentado', Shiver: 'Temblar', Scream: 'Gritar', Talk: 'Hablar' };

// Lugar del "escenario" de la demo: claro en la orilla, con el río y la otra orilla detrás.
export const STAGE = new THREE.Vector3(9, 0, -12.5);

export class Characters {
  constructor(world) {
    this.world = world;
    this.src = {};
    this.actors = [];       // personajes del decorado (columpio, otra orilla, casa)
    this.eyeMats = [];
    this.stage = null;      // personaje mostrado en la demo
  }

  async load() {
    const names = Object.keys(CAST);
    const gltfs = await Promise.all(names.map((n) => this.world.loader.loadAsync(`/models/${n}.glb`)));
    names.forEach((n, i) => {
      const g = gltfs[i];
      prepare(g.scene, !this.world.low);
      this.#tuneMaterials(n, g.scene);
      this.src[n] = { scene: g.scene, clips: g.animations };
    });
  }

  #tuneMaterials(name, root) {
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;   // las mallas con esqueleto se recortan mal con la caja de reposo
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m.name.includes('Eyes') && name === 'LaCosa') {
          // M_CreatureEyes del juego: emisión ámbar (1, 0.72, 0.32)
          m.emissive = new THREE.Color(1, 0.72, 0.32);
          m.emissiveIntensity = 2;
          m.toneMapped = false;
          m.userData.eye = true;
        } else if (m.name.includes('Skin') || m.name.includes('Creature')) {
          m.roughness = 0.75;
        } else {
          m.roughness = Math.max(m.roughness, 0.8);
        }
      }
    });
  }

  spawn(name, clip) {
    const { scene, clips } = this.src[name];
    const obj = SkeletonUtils.clone(scene);
    obj.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) if (m.userData.eye && !this.eyeMats.includes(m)) this.eyeMats.push(m);
    });
    const mixer = new THREE.AnimationMixer(obj);
    const actor = { name, obj, mixer, clips, action: null };
    if (clip) this.play(actor, clip, 0);
    this.world.scene.add(obj);
    return actor;
  }

  play(actor, clipName, fade = 0.35) {
    const clip = THREE.AnimationClip.findByName(actor.clips, clipName);
    if (!clip) return;
    const next = actor.mixer.clipAction(clip);
    next.reset().setLoop(THREE.LoopRepeat, Infinity).play();
    if (actor.action && actor.action !== next) actor.action.crossFadeTo(next, fade, false);
    actor.action = next;
    actor.clip = clipName;
  }

  placeActors() {
    const at = (a, x, z, rotY) => {
      a.obj.position.set(x, heightAt(x, z), z);
      a.obj.rotation.y = rotY;
      return a;
    };
    // Sam en el columpio, de espaldas a nosotros, mirando al río
    const sam = this.spawn('Sam', 'Sit');
    at(sam, SWING.x - 0.62, SWING.z + 0.05, Math.PI);
    sam.obj.position.y = this.world.swing ? this.world.swing.position.y + 0.12 : sam.obj.position.y;
    // La cosa al otro lado, de pie, mirando hacia el columpio
    this.creature = at(this.spawn('LaCosa', 'Idle'), -3, -30.5, 0.1);
    this.creature.lookAtCamera = true;
    // Emily y Tammy junto a la casa
    at(this.spawn('Emily', 'Talk'), 2.5, 39, Math.PI * 0.9);
    at(this.spawn('Tammy', 'Idle'), 1.2, 40.2, Math.PI * 1.15);
    this.actors.push(sam, this.creature);
  }

  /** Personaje de la demo: se crea al vuelo y reemplaza al anterior. */
  showOnStage(name, clip) {
    if (this.stage) {
      this.world.scene.remove(this.stage.obj);
      this.stage.mixer.stopAllAction();
      this.stage = null;
    }
    const a = this.spawn(name, clip ?? CAST[name].start);
    a.obj.position.set(STAGE.x, heightAt(STAGE.x, STAGE.z), STAGE.z);
    a.obj.rotation.y = 0.35;   // de tres cuartos hacia la cámara
    this.stage = a;
    return a;
  }

  setStageVisible(v) {
    if (this.stage) this.stage.obj.visible = v;
  }

  setEyeGlow(k) {
    for (const m of this.eyeMats) m.emissiveIntensity = 0.4 + k * 3.2;
  }

  update(dt, camera) {
    for (const a of this.actors) a.mixer.update(dt);
    this.stage?.mixer.update(dt);
    // La cabeza de la cosa sigue al jugador en el juego; aquí gira el cuerpo despacio hacia la cámara.
    if (this.creature) {
      const o = this.creature.obj;
      const want = Math.atan2(camera.position.x - o.position.x, camera.position.z - o.position.z);
      let d = want - o.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      o.rotation.y += d * Math.min(1, dt * 0.6);
    }
  }
}
