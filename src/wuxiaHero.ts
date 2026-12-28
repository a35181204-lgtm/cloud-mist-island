import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface WuxiaLoadout {
  id: string;
  label: string;
  weapon: 'katana' | 'sword' | 'axe';
  headgear: 'ponytail' | 'douli' | 'crown';
}

export const WUXIA_LOADOUTS: WuxiaLoadout[] = [
  { id: 'wanderer', label: '江湖浪人（竹編斗笠＋星輝太刀）', weapon: 'katana', headgear: 'douli' },
  { id: 'swordsman', label: '玄甲劍俠（高馬尾＋青鋒長劍）', weapon: 'sword', headgear: 'ponytail' },
  { id: 'general', label: '鎮岳武將（金冠＋黃金雙刃斧）', weapon: 'axe', headgear: 'crown' },
];

/**
 * Riteborn-architecture 3D-to-Pixel Eastern Wuxia Swordsman:
 * - Real 3D adult-heroic skeleton (~5 heads tall, smooth 360° Run/Idle/Slash/JumpSlash/Roll).
 * - Dynamically lit by the courtyard's 3D orange bonfire & lantern point lights BEFORE pixelation!
 * - Secondary motion: flowing crimson martial cloak & scarf that sways naturally with velocity & swings.
 * - Swappable Eastern weapons & headgear (Bamboo Douli hat / Wuxia ponytail / Jade-Gold Crown).
 */
export class WuxiaHero3D {
  public readonly root = new THREE.Group();
  public loadoutIdx = 0;
  public facingAngle = 0.65;
  public isBusy = false;

  private model!: THREE.Object3D;
  private mixer!: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private currentAnim = '';
  private busyTimer = 0;
  private comboStep = 0;

  private weapons = new Map<string, THREE.Object3D>();
  private headgears = new Map<string, THREE.Object3D>();
  private cloakPivot: THREE.Group | null = null;
  private scarfTail: THREE.Mesh | null = null;
  private swayPhase = 0;

  constructor() {
    // Contact shadow is drawn cleanly on the 2D courtyard layer to avoid outline artifacts
  }

  public async load(loader: GLTFLoader): Promise<void> {
    const [heroGltf, swordGltf, katanaGltf, axeGltf, crownGltf] = await Promise.all([
      loader.loadAsync('./models/heroes/quaternius_knight.glb'),
      loader.loadAsync('./models/weapons/q_sword.glb'),
      loader.loadAsync('./models/weapons/q_katana.glb'),
      loader.loadAsync('./models/weapons/q_axe_golden.glb'),
      loader.loadAsync('./models/weapons/q_crown.glb'),
    ]);

    this.model = heroGltf.scene;
    // Dress the 5-head heroic skeleton in atmospheric Riteborn-harmonized Eastern Wuxia slate-jade & dark leather
    this.model.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (!std) continue;
        const nm = (std.name || '').toLowerCase();
        if (nm.includes('armor')) {
          // Deep atmospheric slate-jade martial tunic/armor — lets warm orange bonfire rim-light & crimson cloak POP!
          std.color.set('#4c6066');
          std.roughness = 0.78;
          std.metalness = 0.16;
        } else if (nm.includes('boot')) {
          std.color.set('#3d2c22');
          std.roughness = 0.85;
          std.metalness = 0.08;
        } else if (nm.includes('skin')) {
          std.color.set('#ebb991');
          std.roughness = 0.82;
          std.metalness = 0.0;
        }
      }
    });

    // Normalize exact height to 2.32m for commanding Riteborn hero presence
    this.model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.model);
    const h = box.max.y - box.min.y;
    if (h > 0.0001) {
      this.model.scale.multiplyScalar(2.32 / h);
      this.model.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(this.model);
      this.model.position.y -= b2.min.y;
    }
    this.root.add(this.model);

    this.mixer = new THREE.AnimationMixer(this.model);
    for (const clip of heroGltf.animations) {
      this.actions.set(clip.name, this.mixer.clipAction(clip));
    }

    // Locate sanitized Three.js bones (MiddleHandR, Head, Torso)
    let handBone: THREE.Object3D | undefined;
    let headBone: THREE.Object3D | undefined;
    let torsoBone: THREE.Object3D | undefined;
    this.model.traverse((obj) => {
      const nm = obj.name.toLowerCase();
      if (!handBone && (nm === 'middlehand.r' || nm === 'middlehandr')) handBone = obj;
      if (!headBone && nm === 'head') headBone = obj;
      if (!torsoBone && (nm === 'torso' || nm === 'chest' || nm === 'spine')) torsoBone = obj;
    });

    // 1. Add dynamic swaying Crimson Wuxia Scarf + Layered Flowing Cloak + Gold Belt Sash (Secondary Motion!)
    if (torsoBone) {
      const crimsonMat = new THREE.MeshStandardMaterial({
        color: '#c9382e',
        roughness: 0.78,
        metalness: 0.05,
        side: THREE.DoubleSide,
      });
      const goldTrimMat = new THREE.MeshStandardMaterial({
        color: '#c89b46',
        roughness: 0.55,
        metalness: 0.35,
      });

      // Collar scarf wrap + bronze-gold sash belt
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.0048, 0.0015, 6, 12), crimsonMat);
      collar.rotation.x = Math.PI * 0.5;
      collar.position.set(0, 0.0115, 0.0002);
      torsoBone.add(collar);

      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.0022, 0.0062), goldTrimMat);
      belt.position.set(0, 0.0032, 0.0002);
      torsoBone.add(belt);

      // Flowing crimson back cloak/ribbon pivot (sways dynamically in update()!)
      this.cloakPivot = new THREE.Group();
      this.cloakPivot.position.set(0, 0.0112, -0.0028);
      torsoBone.add(this.cloakPivot);

      const cloakMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.0125, 0.023, 2, 3), crimsonMat);
      cloakMesh.position.set(0, -0.0115, -0.0012);
      cloakMesh.rotation.x = 0.24;
      this.cloakPivot.add(cloakMesh);

      this.scarfTail = new THREE.Mesh(new THREE.PlaneGeometry(0.0042, 0.02), crimsonMat);
      this.scarfTail.position.set(0.004, -0.0095, -0.0022);
      this.scarfTail.rotation.set(0.35, 0.2, 0.18);
      this.cloakPivot.add(this.scarfTail);
    }

    // 2. Attach oversized Riteborn-readable gleaming Eastern weapons onto raised right hand (MiddleHandR)
    if (handBone) {
      const handMount = new THREE.Group();
      handMount.position.set(0.0, 0.0018, 0.0);
      handMount.rotation.set(Math.PI * 0.5, 0, 0);
      handBone.add(handMount);

      const prepWeapon = (key: string, gltf: { scene: THREE.Group }, scaleFactor: number, rotY = 0) => {
        const obj = gltf.scene;
        obj.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          if (m && m.color) {
            // Pale gleaming forged steel with subtle starlight-jade reflection (reads instantly against dusk stones!)
            if (m.name?.toLowerCase().includes('metal') || m.color.r > 0.25) {
              m.color.set('#e8f4fa');
              m.emissive.set('#4c7c89');
              m.emissiveIntensity = 0.28;
            }
            m.roughness = 0.4;
            m.metalness = 0.35;
          }
        });
        obj.scale.setScalar(scaleFactor);
        obj.rotation.y = rotY;
        obj.visible = false;
        handMount.add(obj);
        this.weapons.set(key, obj);
      };
      // Bold Riteborn-proportioned sword/katana (~82% of hero height!)
      prepWeapon('sword', swordGltf, 0.0148, 0);
      prepWeapon('katana', katanaGltf, 0.016, 0);
      prepWeapon('axe', axeGltf, 0.0185, Math.PI * 0.5);
    }

    // 3. Attach Eastern Wuxia Headgear onto Head bone (Iconic Bamboo Douli Hat / Ponytail / Jade-Gold Crown)
    if (headBone) {
      const headMount = new THREE.Group();
      headMount.position.set(0, 0.0075, 0);
      headBone.add(headMount);

      // (a) Iconic Wide Woven Wuxia Bamboo Hat (竹編斗笠) with dark bamboo rim & crimson silk crown band!
      const douliGroup = new THREE.Group();
      const bambooMat = new THREE.MeshStandardMaterial({ color: '#cfa35e', roughness: 0.85, side: THREE.DoubleSide });
      const rimMat = new THREE.MeshStandardMaterial({ color: '#5c3f26', roughness: 0.88 });
      const tieMat = new THREE.MeshStandardMaterial({ color: '#c9382e', roughness: 0.75 });
      const brim = new THREE.Mesh(new THREE.ConeGeometry(0.0165, 0.0066, 18, 1, true), bambooMat);
      brim.position.set(0, 0.0046, 0);
      douliGroup.add(brim);
      const outerRim = new THREE.Mesh(new THREE.TorusGeometry(0.0164, 0.0007, 6, 18), rimMat);
      outerRim.rotation.x = Math.PI * 0.5;
      outerRim.position.set(0, 0.0014, 0);
      douliGroup.add(outerRim);
      const crownTie = new THREE.Mesh(new THREE.TorusGeometry(0.0052, 0.0009, 6, 12), tieMat);
      crownTie.rotation.x = Math.PI * 0.5;
      crownTie.position.set(0, 0.0064, 0);
      douliGroup.add(crownTie);
      const topKnob = new THREE.Mesh(new THREE.ConeGeometry(0.0034, 0.0028, 10), rimMat);
      topKnob.position.set(0, 0.0085, 0);
      douliGroup.add(topKnob);
      douliGroup.visible = false;
      headMount.add(douliGroup);
      this.headgears.set('douli', douliGroup);

      // (b) Sleek Black Wuxia Topknot & High Ponytail + Crimson Headband
      const hairMat = new THREE.MeshStandardMaterial({ color: '#1b1d28', roughness: 0.85 });
      const ponyGroup = new THREE.Group();
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.0058, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
      cap.position.set(0, 0.0012, -0.0002);
      ponyGroup.add(cap);
      const headband = new THREE.Mesh(new THREE.TorusGeometry(0.0056, 0.0009, 6, 14), tieMat);
      headband.rotation.x = Math.PI * 0.5;
      headband.position.set(0, 0.0026, 0);
      ponyGroup.add(headband);
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 8, 8), hairMat);
      bun.position.set(0, 0.0072, -0.0012);
      ponyGroup.add(bun);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.0026, 0.0115, 7), hairMat);
      tail.position.set(0, 0.0044, -0.0055);
      tail.rotation.x = -0.82;
      ponyGroup.add(tail);
      ponyGroup.visible = false;
      headMount.add(ponyGroup);
      this.headgears.set('ponytail', ponyGroup);

      // (c) Golden Martial Crown
      const crown = crownGltf.scene;
      crown.scale.setScalar(0.0118);
      crown.position.set(0, 0.0048, 0);
      crown.visible = false;
      headMount.add(crown);
      this.headgears.set('crown', crown);
    }

    this.applyLoadout(0);
    this.playIdle(true);
  }

  public getLoadout(): WuxiaLoadout {
    return WUXIA_LOADOUTS[this.loadoutIdx % WUXIA_LOADOUTS.length];
  }

  public cycleLoadout(): WuxiaLoadout {
    this.loadoutIdx = (this.loadoutIdx + 1) % WUXIA_LOADOUTS.length;
    this.applyLoadout(this.loadoutIdx);
    return this.getLoadout();
  }

  public applyLoadout(idx: number): void {
    this.loadoutIdx = ((idx % WUXIA_LOADOUTS.length) + WUXIA_LOADOUTS.length) % WUXIA_LOADOUTS.length;
    const l = this.getLoadout();
    this.weapons.forEach((w, k) => (w.visible = k === l.weapon));
    this.headgears.forEach((h, k) => (h.visible = k === l.headgear));
  }

  private playClip(name: string, loop: boolean, speed = 1.0, fade = 0.09): boolean {
    const next = this.actions.get(name);
    if (!next) return false;
    if (this.currentAnim === name && loop) {
      next.timeScale = speed;
      return true;
    }
    const prev = this.actions.get(this.currentAnim);
    next.reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.timeScale = speed;
    if (prev && prev !== next) next.crossFadeFrom(prev, fade, false);
    next.play();
    this.currentAnim = name;
    return true;
  }

  public playIdle(force = false): void {
    if (this.isBusy && !force) return;
    this.playClip('HumanArmature|Idle_swordRight', true, 1.0, 0.12);
  }

  public playRun(): void {
    if (this.isBusy) return;
    this.playClip('HumanArmature|Run_swordRight', true, 1.18, 0.08);
  }

  public playAttack(): { duration: number; heavy: boolean } {
    this.comboStep = (this.comboStep + 1) % 3;
    const heavy = this.comboStep === 2;
    const pick = heavy ? 'HumanArmature|swordAttackJump' : 'HumanArmature|Run_swordAttack';
    this.playClip(pick, false, heavy ? 1.5 : 1.8, 0.04);
    const duration = heavy ? 0.42 : 0.3;
    this.isBusy = true;
    this.busyTimer = duration;
    return { duration, heavy };
  }

  public playDodge(): number {
    const duration = 0.44;
    const act = this.actions.get('HumanArmature|Roll_sword') || this.actions.get('HumanArmature|Roll');
    const clipDur = act ? act.getClip().duration : 0.9;
    this.playClip('HumanArmature|Roll_sword', false, Math.max(1.2, clipDur / duration), 0.04);
    this.isBusy = true;
    this.busyTimer = duration;
    return duration;
  }

  public setFacing(angle: number, dt: number, instant = false): void {
    if (instant) {
      this.facingAngle = angle;
    } else {
      let diff = angle - this.facingAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facingAngle += diff * Math.min(1, dt * 18);
    }
    this.root.rotation.y = this.facingAngle;
  }

  public update(dt: number, speedRatio: number): void {
    if (this.mixer) this.mixer.update(dt);
    this.swayPhase += dt * (4.2 + speedRatio * 9.5);

    // Living secondary motion: cloak & crimson scarf billow smoothly with breeze & sprint!
    if (this.cloakPivot) {
      const targetLift = 0.22 + speedRatio * 0.58 + (this.isBusy ? 0.42 : 0);
      this.cloakPivot.rotation.x = targetLift + Math.sin(this.swayPhase) * (0.08 + speedRatio * 0.14);
      this.cloakPivot.rotation.z = Math.cos(this.swayPhase * 0.7) * (0.06 + speedRatio * 0.08);
    }
    if (this.scarfTail) {
      this.scarfTail.rotation.x = 0.35 + speedRatio * 0.45 + Math.sin(this.swayPhase * 1.3 + 0.8) * 0.18;
    }

    if (this.isBusy) {
      this.busyTimer -= dt;
      if (this.busyTimer <= 0) this.isBusy = false;
    }
  }
}
