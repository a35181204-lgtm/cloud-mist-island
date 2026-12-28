import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type ProportionKey = 'chibi' | 'tall';

export interface GearPreset {
  id: string;
  label: string;
  style: 'melee1h' | 'melee2h' | 'mage';
  accentColor: string;
}

export const CHIBI_PRESETS: GearPreset[] = [
  { id: 'knight_1h', label: '騎士長劍＋徽章盾', style: 'melee1h', accentColor: '#60a5fa' },
  { id: 'knight_2h', label: '雙手巨劍（露臉版）', style: 'melee2h', accentColor: '#f59e0b' },
  { id: 'knight_spike', label: '尖刺重盾＋鋼盔', style: 'melee1h', accentColor: '#f87171' },
  { id: 'mage_staff', label: '童話大法師＋法杖', style: 'mage', accentColor: '#c084fc' },
];

export const TALL_PRESETS: GearPreset[] = [
  { id: 'tall_sword', label: '騎士長劍＋羽飾盔', style: 'melee1h', accentColor: '#60a5fa' },
  { id: 'tall_katana', label: '星光太刀＋輕鋼盔', style: 'melee1h', accentColor: '#34d399' },
  { id: 'tall_axe', label: '黃金雙刃斧＋王冠', style: 'melee2h', accentColor: '#fbbf24' },
  { id: 'tall_short', label: '冒險短劍＋重鐵盔', style: 'melee1h', accentColor: '#f87171' },
];

export function stylizeStorybookMaterials(root: THREE.Object3D, lightenAmount = 0.0): void {
  const warmWhite = new THREE.Color('#fff9eb');
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial;
      if (!std) continue;
      if (std.map) {
        std.map.magFilter = THREE.NearestFilter;
        std.map.minFilter = THREE.NearestMipmapNearestFilter;
        std.map.needsUpdate = true;
      }
      if (typeof std.roughness === 'number') std.roughness = Math.max(0.78, std.roughness);
      if (typeof std.metalness === 'number') std.metalness = Math.min(0.18, std.metalness);
      if (std.color && lightenAmount > 0.0) {
        std.color.lerp(warmWhite, Math.min(0.45, lightenAmount));
      }
    }
  });
}

function normalizeModelHeight(model: THREE.Object3D, targetHeight: number): number {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const h = box.max.y - box.min.y;
  if (h > 0.0001) {
    const s = targetHeight / h;
    model.scale.multiplyScalar(s);
    model.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(model);
    model.position.y -= box2.min.y;
    return s;
  }
  return 1;
}

export class HeroActor {
  public readonly root = new THREE.Group();
  public readonly kind: ProportionKey;
  public presetIndex = 0;
  public isBusy = false;
  public facingAngle = 0;

  private knightScene!: THREE.Object3D;
  private knightMixer!: THREE.AnimationMixer;
  private knightActions = new Map<string, THREE.AnimationAction>();

  // Optional secondary rig for chibi mage loadout
  private mageScene: THREE.Object3D | null = null;
  private mageMixer: THREE.AnimationMixer | null = null;
  private mageActions = new Map<string, THREE.AnimationAction>();

  private activeIsMage = false;
  private currentAnimName = '';
  private busyTimer = 0;
  private comboStep = 0;
  private rollAnimTimer = 0;
  private rollAnimDuration = 0.44;
  private visualPivot = new THREE.Group();

  // Bone-attached gear for Option B (tall Quaternius knight)
  private handMount: THREE.Group | null = null;
  private headMount: THREE.Group | null = null;
  private tallWeapons = new Map<string, THREE.Object3D>();
  private tallHelmets = new Map<string, THREE.Object3D>();

  // Ground contact shadow
  private contactShadow: THREE.Mesh;

  constructor(kind: ProportionKey) {
    this.kind = kind;
    const shadowGeo = new THREE.CircleGeometry(kind === 'chibi' ? 0.62 : 0.68, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: '#1b2c25',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadow.position.y = 0.03;
    this.root.add(this.contactShadow);
    this.root.add(this.visualPivot);
  }

  public async load(loader: GLTFLoader): Promise<void> {
    if (this.kind === 'chibi') {
      const [knightGltf, mageGltf] = await Promise.all([
        loader.loadAsync('./models/heroes/kaykit_knight.glb'),
        loader.loadAsync('./models/heroes/kaykit_mage.glb'),
      ]);

      this.knightScene = knightGltf.scene;
      stylizeStorybookMaterials(this.knightScene, 0.04);
      normalizeModelHeight(this.knightScene, 1.72);
      this.visualPivot.add(this.knightScene);

      this.knightMixer = new THREE.AnimationMixer(this.knightScene);
      for (const clip of knightGltf.animations) {
        this.knightActions.set(clip.name, this.knightMixer.clipAction(clip));
      }

      this.mageScene = mageGltf.scene;
      stylizeStorybookMaterials(this.mageScene, 0.04);
      normalizeModelHeight(this.mageScene, 1.72);
      this.mageScene.visible = false;
      this.visualPivot.add(this.mageScene);

      this.mageMixer = new THREE.AnimationMixer(this.mageScene);
      for (const clip of mageGltf.animations) {
        this.mageActions.set(clip.name, this.mageMixer.clipAction(clip));
      }
    } else {
      const [heroGltf, swordGltf, shortGltf, katanaGltf, axeGltf, h1Gltf, h2Gltf, h3Gltf, crownGltf] =
        await Promise.all([
          loader.loadAsync('./models/heroes/quaternius_knight.glb'),
          loader.loadAsync('./models/weapons/q_sword.glb'),
          loader.loadAsync('./models/weapons/q_shortsword.glb'),
          loader.loadAsync('./models/weapons/q_katana.glb'),
          loader.loadAsync('./models/weapons/q_axe_golden.glb'),
          loader.loadAsync('./models/weapons/q_helmet1.glb'),
          loader.loadAsync('./models/weapons/q_helmet2.glb'),
          loader.loadAsync('./models/weapons/q_helmet3.glb'),
          loader.loadAsync('./models/weapons/q_crown.glb'),
        ]);

      this.knightScene = heroGltf.scene;
      stylizeStorybookMaterials(this.knightScene, 0.0);
      // Recolor dark iron base materials into a bright fairytale silver-blue adventurer palette
      this.knightScene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std) continue;
          const nm = (std.name || '').toLowerCase();
          if (nm.includes('armor')) {
            std.color.set('#5fa4e6'); // bright fairytale sky-blue knight tunic/armor
            std.emissive.set('#1f3b5c');
            std.emissiveIntensity = 0.2;
          } else if (nm.includes('boot')) {
            std.color.set('#9e6b47'); // warm chestnut leather boots
          } else if (nm.includes('skin')) {
            std.color.set('#f6c9a6'); // warm bright skin
          }
          std.roughness = 0.82;
          std.metalness = 0.08;
        }
      });
      // Tall 4.5-head adventurer stands taller than the 3-head chibi hero
      normalizeModelHeight(this.knightScene, 2.08);
      this.visualPivot.add(this.knightScene);

      this.knightMixer = new THREE.AnimationMixer(this.knightScene);
      for (const clip of heroGltf.animations) {
        this.knightActions.set(clip.name, this.knightMixer.clipAction(clip));
      }

      // Attach bone mounts for real 3D paper-doll equipment swapping
      // Three.js GLTFLoader strips dots from bone names ("MiddleHand.R" -> "MiddleHandR")!
      let handBone: THREE.Object3D | undefined;
      let headBone: THREE.Object3D | undefined;
      this.knightScene.traverse((obj) => {
        const nm = obj.name.toLowerCase();
        if (!handBone && (nm === 'middlehand.r' || nm === 'middlehandr' || nm === 'hand.r' || nm === 'handr')) {
          handBone = obj;
        }
        if (!headBone && nm === 'head') {
          headBone = obj;
        }
      });

      if (handBone) {
        this.handMount = new THREE.Group();
        this.handMount.position.set(0.0, 0.0018, 0.0);
        this.handMount.rotation.set(Math.PI * 0.5, 0, 0);
        handBone.add(this.handMount);

        const addWeapon = (key: string, gltf: { scene: THREE.Group }, scaleFactor: number, rotFix: [number, number, number]) => {
          const obj = gltf.scene;
          stylizeStorybookMaterials(obj, 0.2);
          obj.traverse((o) => {
            const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
            if (m && m.color) {
              if (m.color.r < 0.35 && m.color.g < 0.35 && m.color.b < 0.35) {
                m.color.set('#e2ecf5');
              }
              m.emissive.set('#2c3347');
              m.emissiveIntensity = 0.18;
            }
          });
          obj.scale.setScalar(scaleFactor);
          obj.rotation.set(rotFix[0], rotFix[1], rotFix[2]);
          obj.visible = false;
          this.handMount!.add(obj);
          this.tallWeapons.set(key, obj);
        };
        addWeapon('sword', swordGltf, 0.0125, [0, 0, 0]);
        addWeapon('shortsword', shortGltf, 0.013, [0, 0, 0]);
        addWeapon('katana', katanaGltf, 0.0125, [0, 0, 0]);
        addWeapon('axe', axeGltf, 0.016, [0, Math.PI * 0.5, 0]);
      }

      if (headBone) {
        this.headMount = new THREE.Group();
        // Head bone spans y=0..0.0127; mount at y=0.0082 so helmets sit cleanly over the crown of the head
        this.headMount.position.set(0, 0.0082, 0.0005);
        headBone.add(this.headMount);

        const addHelmet = (key: string, gltf: { scene: THREE.Group }, scaleFactor: number, yOff: number) => {
          const obj = gltf.scene;
          stylizeStorybookMaterials(obj, 0.22);
          obj.traverse((o) => {
            const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
            if (m && m.color) {
              if (m.color.r < 0.35 && m.color.g < 0.35 && m.color.b < 0.35) {
                m.color.set('#dce8f5');
              }
              m.emissive.set('#2d3748');
              m.emissiveIntensity = 0.2;
            }
          });
          obj.scale.setScalar(scaleFactor);
          obj.position.set(0, yOff, 0);
          obj.visible = false;
          this.headMount!.add(obj);
          this.tallHelmets.set(key, obj);
        };
        addHelmet('h1', h1Gltf, 0.0118, 0.0);
        addHelmet('h2', h2Gltf, 0.0118, 0.0);
        addHelmet('h3', h3Gltf, 0.0118, 0.0);
        addHelmet('crown', crownGltf, 0.0115, 0.0046);
      }
    }

    this.applyPreset(0);
    this.playIdle(true);
  }

  public getPresets(): GearPreset[] {
    return this.kind === 'chibi' ? CHIBI_PRESETS : TALL_PRESETS;
  }

  public getCurrentPreset(): GearPreset {
    const list = this.getPresets();
    return list[this.presetIndex % list.length];
  }

  public cyclePreset(): GearPreset {
    const list = this.getPresets();
    this.presetIndex = (this.presetIndex + 1) % list.length;
    this.applyPreset(this.presetIndex);
    return this.getCurrentPreset();
  }

  public applyPreset(idx: number): void {
    const list = this.getPresets();
    this.presetIndex = ((idx % list.length) + list.length) % list.length;
    const preset = list[this.presetIndex];

    if (this.kind === 'chibi') {
      const useMage = preset.id === 'mage_staff';
      this.activeIsMage = useMage;
      this.knightScene.visible = !useMage;
      if (this.mageScene) this.mageScene.visible = useMage;

      if (!useMage) {
        const setVis = (name: string, v: boolean) => {
          const node = this.knightScene.getObjectByName(name);
          if (node) node.visible = v;
        };
        // Reset all weapon & shield slots
        ['1H_Sword', '2H_Sword', '1H_Sword_Offhand', 'Badge_Shield', 'Rectangle_Shield', 'Round_Shield', 'Spike_Shield'].forEach(
          (n) => setVis(n, false)
        );
        if (preset.id === 'knight_1h') {
          setVis('1H_Sword', true);
          setVis('Badge_Shield', true);
          setVis('Knight_Helmet', true);
          setVis('Knight_Cape', true);
        } else if (preset.id === 'knight_2h') {
          setVis('2H_Sword', true);
          setVis('Knight_Helmet', false);
          setVis('Knight_Cape', true);
        } else if (preset.id === 'knight_spike') {
          setVis('1H_Sword', true);
          setVis('Spike_Shield', true);
          setVis('Knight_Helmet', true);
          setVis('Knight_Cape', false);
        }
      }
      this.currentAnimName = '';
      this.playIdle(true);
    } else {
      this.tallWeapons.forEach((w) => (w.visible = false));
      this.tallHelmets.forEach((h) => (h.visible = false));

      const showW = (k: string) => {
        const w = this.tallWeapons.get(k);
        if (w) w.visible = true;
      };
      const showH = (k: string) => {
        const h = this.tallHelmets.get(k);
        if (h) h.visible = true;
      };

      if (preset.id === 'tall_sword') {
        showW('sword');
        showH('h1');
      } else if (preset.id === 'tall_katana') {
        showW('katana');
        showH('h2');
      } else if (preset.id === 'tall_axe') {
        showW('axe');
        showH('crown');
      } else {
        showW('shortsword');
        showH('h3');
      }
    }
  }

  private getActiveActions(): Map<string, THREE.AnimationAction> {
    return this.activeIsMage && this.mageActions.size > 0 ? this.mageActions : this.knightActions;
  }

  private playClip(name: string, loop: boolean, speed = 1.0, fade = 0.12): boolean {
    const actions = this.getActiveActions();
    const next = actions.get(name);
    if (!next) return false;
    if (this.currentAnimName === name && loop) {
      next.timeScale = speed;
      return true;
    }

    const prev = actions.get(this.currentAnimName);
    next.reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.timeScale = speed;
    if (prev && prev !== next) {
      next.crossFadeFrom(prev, fade, false);
    }
    next.play();
    this.currentAnimName = name;
    return true;
  }

  public playIdle(force = false): void {
    if (this.isBusy && !force) return;
    if (this.kind === 'chibi') {
      const preset = this.getCurrentPreset();
      const name = preset.style === 'melee2h' ? '2H_Melee_Idle' : 'Idle';
      if (!this.playClip(name, true, 1.0, 0.14)) {
        this.playClip('Idle', true, 1.0, 0.14);
      }
    } else {
      this.playClip('HumanArmature|Idle_swordRight', true, 1.0, 0.14);
    }
  }

  public playRun(): void {
    if (this.isBusy) return;
    if (this.kind === 'chibi') {
      this.playClip('Running_A', true, 1.15, 0.1);
    } else {
      this.playClip('HumanArmature|Run_swordRight', true, 1.12, 0.1);
    }
  }

  public playAttack(): { duration: number; heavy: boolean; style: GearPreset['style'] } {
    const preset = this.getCurrentPreset();
    this.comboStep = (this.comboStep + 1) % 3;
    let duration = 0.38;
    let heavy = false;

    if (this.kind === 'chibi') {
      if (preset.style === 'mage') {
        this.playClip('Spellcast_Shoot', false, 1.45, 0.06);
        duration = 0.34;
      } else if (preset.style === 'melee2h') {
        const seq = ['2H_Melee_Attack_Slice', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin'];
        const pick = seq[this.comboStep];
        heavy = this.comboStep === 2;
        this.playClip(pick, false, heavy ? 1.35 : 1.55, 0.05);
        duration = heavy ? 0.48 : 0.38;
      } else {
        const seq = [
          '1H_Melee_Attack_Slice_Horizontal',
          '1H_Melee_Attack_Slice_Diagonal',
          '1H_Melee_Attack_Chop',
        ];
        heavy = this.comboStep === 2;
        this.playClip(seq[this.comboStep], false, 1.65, 0.05);
        duration = heavy ? 0.4 : 0.32;
      }
    } else {
      heavy = this.comboStep === 2;
      const pick = heavy ? 'HumanArmature|swordAttackJump' : 'HumanArmature|Run_swordAttack';
      this.playClip(pick, false, heavy ? 1.55 : 1.75, 0.05);
      duration = heavy ? 0.44 : 0.34;
    }

    this.isBusy = true;
    this.busyTimer = duration;
    return { duration, heavy, style: preset.style };
  }

  public playCast(): number {
    const duration = 0.36;
    if (this.kind === 'chibi') {
      this.playClip('Spellcast_Raise', false, 1.6, 0.05);
    } else {
      this.playClip('HumanArmature|swordAttackJump', false, 1.8, 0.05);
    }
    this.isBusy = true;
    this.busyTimer = duration;
    return duration;
  }

  public playDodge(): number {
    const duration = 0.44;
    this.rollAnimDuration = duration;
    this.rollAnimTimer = duration;
    if (this.kind === 'chibi') {
      // Combine KayKit crouch/jump tuck with a crisp 360° forward somersault on visualPivot
      if (!this.playClip('Jump_Full_Short', false, 1.85, 0.04)) {
        this.playClip('Dodge_Forward', false, 1.5, 0.04);
      }
    } else {
      const actions = this.getActiveActions();
      const rollAct = actions.get('HumanArmature|Roll_sword') || actions.get('HumanArmature|Roll');
      const clipDur = rollAct ? rollAct.getClip().duration : 0.9;
      // Time the clip so the entire 360° somersault completes cleanly inside `duration`
      this.playClip('HumanArmature|Roll_sword', false, Math.max(1.2, clipDur / duration), 0.04);
    }
    this.isBusy = true;
    this.busyTimer = duration;
    return duration;
  }

  public update(dt: number): void {
    if (this.activeIsMage && this.mageMixer) {
      this.mageMixer.update(dt);
    } else if (this.knightMixer) {
      this.knightMixer.update(dt);
    }

    // Drive physical 360° forward somersault arc for Option A (KayKit has no built-in somersault clip)
    if (this.rollAnimTimer > 0) {
      this.rollAnimTimer = Math.max(0, this.rollAnimTimer - dt);
      const t = 1 - this.rollAnimTimer / this.rollAnimDuration;
      if (this.kind === 'chibi') {
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const spin = ease * Math.PI * 2;
        const pivotY = 0.72;
        const hop = Math.sin(t * Math.PI) * 0.28;
        this.visualPivot.rotation.x = spin;
        // Rotate cleanly around torso center instead of feet so hero rolls forward on the ground
        this.visualPivot.position.y = pivotY - Math.cos(spin) * pivotY + hop;
        this.visualPivot.position.z = -Math.sin(spin) * pivotY * 0.45;
        const squash = t > 0.82 ? 1 - Math.sin(((t - 0.82) / 0.18) * Math.PI) * 0.14 : 1;
        this.visualPivot.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
      } else {
        const hop = Math.sin(t * Math.PI) * 0.12;
        this.visualPivot.position.y = hop;
      }
      if (this.rollAnimTimer <= 0) {
        this.visualPivot.rotation.set(0, 0, 0);
        this.visualPivot.position.set(0, 0, 0);
        this.visualPivot.scale.set(1, 1, 1);
      }
    }

    if (this.isBusy) {
      this.busyTimer -= dt;
      if (this.busyTimer <= 0) {
        this.isBusy = false;
      }
    }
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
}
