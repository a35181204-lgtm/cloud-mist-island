import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export type Gender = 'male' | 'female';
export type JobClass = 'novice' | 'swordsman' | 'mage' | 'assassin' | 'cleric';
export type HairStyleId = 'emo' | 'ahoge' | 'twintails' | 'afro' | 'ponytail' | 'long';
export type NoviceWeaponId = 'pillow' | 'stick' | 'pan' | 'woodsword';

export interface HairStyleDef {
  id: HairStyleId;
  label: string;
  bonus: string;
  flavor: string;
}

export interface HairColorDef {
  id: string;
  label: string;
  hex: string;
}

export interface JobDef {
  id: JobClass;
  label: string;
  skillName: string;
  attackName: string;
  accent: string;
  desc: string;
}

export interface NoviceWeaponDef {
  id: NoviceWeaponId;
  label: string;
  flavor: string;
}

export const HAIR_STYLES: HairStyleDef[] = [
  { id: 'emo', label: '遮單眼中二瀏海', bonus: '命中率 +0.1%', flavor: '遮住一隻眼反而更能看穿破綻！' },
  { id: 'ahoge', label: '元氣翹呆毛短髮', bonus: '閃避率 +0.1%', flavor: '危險靠近時呆毛會自動雷達感應' },
  { id: 'twintails', label: '活力雙馬尾', bonus: '移動速度 +0.1%', flavor: '雙尾空氣力學微幅加速！' },
  { id: 'afro', label: '蓬鬆自然捲爆炸頭', bonus: '物理防禦 +1', flavor: '自帶緩衝層，敲頭比較不痛' },
  { id: 'ponytail', label: '俐落高馬尾', bonus: '攻擊速度 +0.1%', flavor: '綁起來揮劍完全不擋視線' },
  { id: 'long', label: '飄逸中分長直髮', bonus: '魔力回復 +0.1%', flavor: '氣質加持讓魔力流動更順暢' },
];

export const HAIR_COLORS: HairColorDef[] = [
  { id: 'gold', label: '陽光金', hex: '#f4c430' },
  { id: 'chestnut', label: '栗子棕', hex: '#8c5230' },
  { id: 'sakura', label: '櫻花粉', hex: '#f472b6' },
  { id: 'sky', label: '天空藍', hex: '#38bdf8' },
  { id: 'mint', label: '薄荷綠', hex: '#4ade80' },
  { id: 'silver', label: '銀白', hex: '#e2e8f0' },
  { id: 'crimson', label: '緋紅', hex: '#ef4444' },
  { id: 'lavender', label: '薰衣草紫', hex: '#a78bfa' },
];

export const JOB_DEFS: JobDef[] = [
  { id: 'novice', label: '初心者', skillName: '全力揮擊', attackName: '新手連敲', accent: '#f59e0b', desc: '可自由裝備白枕頭／木棍／平底鍋／木劍！' },
  { id: 'swordsman', label: '劍士', skillName: '聖輝旋風斬', attackName: '騎士三連斬', accent: '#ef4444', desc: '亮銀輕鎧＋暖紅披風，大範圍近戰連斬' },
  { id: 'mage', label: '法師', skillName: '星光火球', attackName: '水晶魔彈', accent: '#6366f1', desc: '藍紫星空魔導服，完美發揮 PoE 投射寶石' },
  { id: 'assassin', label: '刺客', skillName: '翡翠飛刃雨', attackName: '雙匕高速連斬', accent: '#10b981', desc: '深翡翠兜帽＋雙匕首，極速揮斬與飛刃風暴' },
  { id: 'cleric', label: '牧師', skillName: '神聖星輝審判', attackName: '聖光魔彈', accent: '#eab308', desc: '象牙白金聖袍，降下聖光審判同時自療' },
];

export const NOVICE_WEAPONS: NoviceWeaponDef[] = [
  { id: 'pillow', label: '軟綿綿白枕頭', flavor: '打怪會噴出滿滿白色羽毛！' },
  { id: 'stick', label: '路邊木棍', flavor: '還帶著兩片剛發芽的嫩葉' },
  { id: 'pan', label: '新手平底鍋', flavor: '命中會發出清脆「咚！」金屬音' },
  { id: 'woodsword', label: '練習木劍', flavor: '繫著紅緞帶的冒險起點' },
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
      if (typeof std.metalness === 'number') std.metalness = Math.min(0.16, std.metalness);
      if (std.color && lightenAmount > 0.0) {
        std.color.lerp(warmWhite, Math.min(0.45, lightenAmount));
      }
    }
  });
}

function cloneAndTintMaterials(root: THREE.Object3D, tintHex: string, mixAmt: number, emissiveHex?: string): void {
  const tint = new THREE.Color(tintHex);
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const cloneOne = (m: THREE.Material) => {
      const c = m.clone() as THREE.MeshStandardMaterial;
      if (c.map) {
        c.map.magFilter = THREE.NearestFilter;
        c.map.minFilter = THREE.NearestMipmapNearestFilter;
      }
      if (c.color) c.color.lerp(tint, mixAmt);
      if (emissiveHex && c.emissive) {
        c.emissive.set(emissiveHex);
        c.emissiveIntensity = 0.14;
      }
      c.roughness = 0.84;
      c.metalness = 0.08;
      return c;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(cloneOne) : cloneOne(mesh.material);
  });
}

function normalizeModelHeight(model: THREE.Object3D, targetHeight: number): void {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const h = box.max.y - box.min.y;
  if (h > 0.0001) {
    const s = targetHeight / h;
    model.scale.multiplyScalar(s);
    model.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(model);
    model.position.y -= box2.min.y;
  }
}

function findBone(root: THREE.Object3D, names: string[]): THREE.Object3D | undefined {
  const lower = names.map((n) => n.toLowerCase());
  let found: THREE.Object3D | undefined;
  root.traverse((obj) => {
    if (found) return;
    const nm = obj.name.toLowerCase();
    if (lower.includes(nm)) found = obj;
  });
  return found;
}

/**
 * Build our 6 sculpted 3D low-poly chibi hairstyles (designed specifically to read cleanly at 270p!).
 */
function buildHairGroup(hairMat: THREE.MeshStandardMaterial, ribbonMat: THREE.MeshStandardMaterial): Map<HairStyleId, THREE.Group> {
  const map = new Map<HairStyleId, THREE.Group>();

  const makeCap = (g: THREE.Group, scaleY = 0.96) => {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    cap.position.set(0, 0.44, -0.02);
    cap.scale.set(1.04, scaleY, 1.04);
    cap.castShadow = true;
    g.add(cap);
    // Back hair volume so hair looks full and uniformly dyed from behind too
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.51, 12, 8), hairMat);
    back.position.set(0, 0.34, -0.18);
    back.scale.set(1.02, 0.96, 0.78);
    back.castShadow = true;
    g.add(back);
  };

  // 1. Emo side-swept bangs covering one eye (+0.1% Accuracy!)
  {
    const g = new THREE.Group();
    makeCap(g, 0.96);
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 6), hairMat);
    bang.position.set(0.18, 0.27, 0.34);
    bang.rotation.set(0.22, 0.15, -0.45);
    bang.scale.set(1.15, 1, 0.55);
    g.add(bang);
    const sideLock = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 6), hairMat);
    sideLock.position.set(-0.34, 0.22, 0.18);
    sideLock.rotation.set(0.1, 0, 0.25);
    g.add(sideLock);
    map.set('emo', g);
  }

  // 2. Spiky short hair with big bouncy Ahoge cowlick (+0.1% Dodge!)
  {
    const g = new THREE.Group();
    makeCap(g, 0.92);
    const ahoge = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 6, 10, Math.PI * 1.15), hairMat);
    ahoge.position.set(0.02, 0.78, 0.02);
    ahoge.rotation.set(0, 0.4, -0.35);
    g.add(ahoge);
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 5), hairMat);
      spike.position.set(i * 0.16, 0.52, 0.28 - Math.abs(i) * 0.06);
      spike.rotation.set(0.55, 0, -i * 0.25);
      g.add(spike);
    }
    map.set('ahoge', g);
  }

  // 3. Bouncy Twin-Tails with ribbons (+0.1% Move Speed!)
  {
    const g = new THREE.Group();
    makeCap(g, 0.94);
    for (const side of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.12), ribbonMat);
      rib.position.set(side * 0.48, 0.44, -0.05);
      rib.rotation.z = side * -0.3;
      g.add(rib);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.68, 7), hairMat);
      tail.position.set(side * 0.62, 0.16, -0.1);
      tail.rotation.set(0.15, 0, side * 0.38);
      tail.castShadow = true;
      g.add(tail);
    }
    map.set('twintails', g);
  }

  // 4. Giant Fluffy Cloud Afro (+1 Physical Defense!)
  {
    const g = new THREE.Group();
    const puffs: [number, number, number, number][] = [
      [0, 0.52, -0.05, 0.52],
      [-0.36, 0.42, -0.02, 0.36],
      [0.36, 0.42, -0.02, 0.36],
      [-0.22, 0.64, 0.12, 0.32],
      [0.22, 0.64, 0.12, 0.32],
      [0, 0.46, -0.34, 0.38],
      [-0.32, 0.26, -0.22, 0.30],
      [0.32, 0.26, -0.22, 0.30],
    ];
    for (const [x, y, z, r] of puffs) {
      const p = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), hairMat);
      p.position.set(x, y, z);
      p.castShadow = true;
      g.add(p);
    }
    map.set('afro', g);
  }

  // 5. Crisp High Ponytail (+0.1% Attack Speed!)
  {
    const g = new THREE.Group();
    makeCap(g, 0.94);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 6, 10), ribbonMat);
    band.position.set(0, 0.58, -0.36);
    band.rotation.x = 0.7;
    g.add(band);
    const pony = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.78, 7), hairMat);
    pony.position.set(0, 0.34, -0.62);
    pony.rotation.set(-0.75, 0, 0);
    pony.castShadow = true;
    g.add(pony);
    map.set('ponytail', g);
  }

  // 6. Flowing Center-Parted Long Straight Hair (+0.1% MP Regen!)
  {
    const g = new THREE.Group();
    makeCap(g, 0.96);
    const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.78, 10, 1, false, Math.PI * 0.6, Math.PI * 1.8), hairMat);
    curtain.position.set(0, 0.02, -0.06);
    curtain.castShadow = true;
    g.add(curtain);
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.48, 0.14), hairMat);
      lock.position.set(side * 0.38, 0.14, 0.22);
      g.add(lock);
    }
    map.set('long', g);
  }

  return map;
}

/**
 * Build our 4 whimsical Novice Easter-Egg 3D weapons (mounted cleanly in handslot.r!).
 */
function buildNoviceWeapons(): Map<NoviceWeaponId, THREE.Group> {
  const map = new Map<NoviceWeaponId, THREE.Group>();

  // 1. Fluffy White Pillow (sprays white feathers on swing & hit!)
  {
    const g = new THREE.Group();
    const pillowMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, emissive: '#e0f2fe', emissiveIntensity: 0.14 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#7dd3fc', roughness: 0.85 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.26), pillowMat);
    body.position.set(0, 0.44, 0.05);
    body.castShadow = true;
    g.add(body);
    // Cute corner ears
    for (const sx of [-0.28, 0.28]) {
      for (const sy of [0.1, 0.78]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), trimMat);
        ear.position.set(sx, sy, 0.05);
        g.add(ear);
      }
    }
    map.set('pillow', g);
  }

  // 2. Rustic Roadside Wooden Stick with 2 bright green sprouting leaves
  {
    const g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: '#8b5a2b', roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.8, emissive: '#166534', emissiveIntensity: 0.18 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.32, 6), wood);
    shaft.position.set(0, 0.56, 0);
    shaft.castShadow = true;
    g.add(shaft);
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.34, 5), wood);
    twig.position.set(0.12, 0.92, 0);
    twig.rotation.z = -0.65;
    g.add(twig);
    const leaf1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), leafMat);
    leaf1.position.set(0.24, 1.06, 0.03);
    leaf1.scale.set(1.4, 0.6, 0.8);
    g.add(leaf1);
    const leaf2 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), leafMat);
    leaf2.position.set(0.18, 0.98, -0.06);
    leaf2.scale.set(1.2, 0.55, 0.7);
    g.add(leaf2);
    map.set('stick', g);
  }

  // 3. Shiny Cast-Iron Frying Pan ("BONK!")
  {
    const g = new THREE.Group();
    const iron = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.35, emissive: '#1e293b', emissiveIntensity: 0.15 });
    const rim = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.4, metalness: 0.3 });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.52, 6), iron);
    handle.position.set(0, 0.22, 0);
    g.add(handle);
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.14, 12), iron);
    pan.rotation.x = Math.PI * 0.5;
    pan.position.set(0, 0.72, 0.04);
    pan.castShadow = true;
    g.add(pan);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 6, 12), rim);
    ring.position.set(0, 0.72, 0.11);
    g.add(ring);
    map.set('pan', g);
  }

  // 4. Classic Wooden Training Sword with red ribbon
  {
    const g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: '#c88c4b', roughness: 0.85 });
    const grip = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.8 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.92, 0.06), wood);
    blade.position.set(0, 0.66, 0);
    blade.castShadow = true;
    g.add(blade);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.1), wood);
    guard.position.set(0, 0.2, 0);
    g.add(guard);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.26, 6), grip);
    hilt.position.set(0, 0.04, 0);
    g.add(hilt);
    map.set('woodsword', g);
  }

  return map;
}

interface RigSlot {
  scene: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
  hairGroups: Map<HairStyleId, THREE.Group>;
  skirtMesh: THREE.Mesh;
  tiaraGroup: THREE.Group;
  noviceWeapons?: Map<NoviceWeaponId, THREE.Group>;
}

/**
 * Option A (3-Head Q-Chibi) Modular Fairytale Hero:
 * - 5 Classes (Novice / Swordsman / Mage / Assassin / Cleric) x 2 Genders (Male / Female)
 * - 6 sculpted 3D Easter-Egg Hairstyles + 8 dynamic Hair Dye colors
 * - 4 whimsical Novice Easter-Egg Weapons (Fluffy Pillow, Roadside Stick, Frying Pan, Wooden Sword)
 * - True 360° somersault dodge roll + Roll-Cancel + Input-Buffered smooth combos
 */
export class FairytaleHero {
  public readonly root = new THREE.Group();
  public gender: Gender = 'female';
  public job: JobClass = 'novice';
  public hairStyle: HairStyleId = 'twintails';
  public hairColorHex = '#8c5230';
  public noviceWeapon: NoviceWeaponId = 'pillow';
  public showClassHat = false;
  public use2HSword = false;

  public isBusy = false;
  public facingAngle = 0;

  private visualPivot = new THREE.Group();
  private rigs = new Map<JobClass, RigSlot>();
  private hairMat = new THREE.MeshStandardMaterial({ color: '#8c5230', roughness: 0.78, metalness: 0.05 });
  private ribbonMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.75 });
  private currentAnimName = '';
  private busyTimer = 0;
  private comboStep = 0;
  private rollAnimTimer = 0;
  private rollAnimDuration = 0.42;

  constructor() {
    const shadowGeo = new THREE.CircleGeometry(0.64, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: '#1b2c25',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.position.y = 0.03;
    this.root.add(contactShadow);
    this.root.add(this.visualPivot);
  }

  public async load(loader: GLTFLoader): Promise<void> {
    const [knightGltf, mageGltf, rogueGltf] = await Promise.all([
      loader.loadAsync('./models/heroes/kaykit_knight.glb'),
      loader.loadAsync('./models/heroes/kaykit_mage.glb'),
      loader.loadAsync('./models/heroes/kaykit_rogue.glb'),
    ]);

    const registerRig = (
      job: JobClass,
      sourceScene: THREE.Object3D,
      clips: THREE.AnimationClip[],
      tintHex: string,
      tintMix: number,
      skirtHex: string,
      withNoviceWeapons = false,
      emissiveHex?: string
    ) => {
      const scene = SkeletonUtils.clone(sourceScene);
      stylizeStorybookMaterials(scene, 0.06);
      cloneAndTintMaterials(scene, tintHex, tintMix, emissiveHex);
      normalizeModelHeight(scene, 1.72);
      scene.visible = false;
      this.visualPivot.add(scene);

      const mixer = new THREE.AnimationMixer(scene);
      const actions = new Map<string, THREE.AnimationAction>();
      for (const clip of clips) {
        actions.set(clip.name, mixer.clipAction(clip));
      }

      // Attach 6 custom 3D hairstyles & feminine tiara/halo to the `head` bone
      const headBone = findBone(scene, ['head']);
      const hairGroups = buildHairGroup(this.hairMat, this.ribbonMat);
      const tiaraGroup = new THREE.Group();
      if (headBone) {
        hairGroups.forEach((hg) => {
          hg.visible = false;
          headBone.add(hg);
        });
        // Winged circlet / Cleric golden halo ornament
        const gold = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4, metalness: 0.2, emissive: '#ca8a04', emissiveIntensity: 0.25 });
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 6, 16), gold);
        halo.rotation.x = Math.PI * 0.5;
        halo.position.set(0, 0.72, 0);
        tiaraGroup.add(halo);
        for (const s of [-1, 1]) {
          const wing = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 4), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, emissive: '#e0f2fe', emissiveIntensity: 0.2 }));
          wing.position.set(s * 0.44, 0.48, 0.02);
          wing.rotation.z = s * -0.45;
          tiaraGroup.add(wing);
        }
        tiaraGroup.visible = false;
        headBone.add(tiaraGroup);
      }

      // Attach feminine pleated fairytale battle skirt cleanly at waist
      const hipsBone = findBone(scene, ['hips']);
      const skirtMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.48, 0.36, 12, 1, true),
        new THREE.MeshStandardMaterial({ color: skirtHex, roughness: 0.82, side: THREE.DoubleSide })
      );
      skirtMesh.position.set(0, 0.14, 0);
      skirtMesh.castShadow = true;
      skirtMesh.visible = false;
      if (hipsBone) hipsBone.add(skirtMesh);

      // Optional 4 whimsical Novice Easter-Egg weapons on `handslot.r`
      let noviceWeapons: Map<NoviceWeaponId, THREE.Group> | undefined;
      if (withNoviceWeapons) {
        const handR = findBone(scene, ['handslot.r', 'handslotr']);
        if (handR) {
          noviceWeapons = buildNoviceWeapons();
          noviceWeapons.forEach((wg) => {
            wg.visible = false;
            handR.add(wg);
          });
        }
      }

      this.rigs.set(job, { scene, mixer, actions, hairGroups, skirtMesh, tiaraGroup, noviceWeapons });
    };

    // 5 Classes matching our approved bright fairytale concept sheet!
    registerRig('novice', rogueGltf.scene, rogueGltf.animations, '#fff3dc', 0.62, '#efe0c0', true, '#3a2e1f');
    registerRig('swordsman', knightGltf.scene, knightGltf.animations, '#f8fafc', 0.14, '#dc2626', false, '#1e2433');
    registerRig('mage', mageGltf.scene, mageGltf.animations, '#6366f1', 0.22, '#4338ca', false, '#261e4a');
    registerRig('assassin', rogueGltf.scene, rogueGltf.animations, '#14b8a6', 0.34, '#0f766e', false, '#0f2926');
    registerRig('cleric', mageGltf.scene, mageGltf.animations, '#fffbeb', 0.62, '#fef3c7', false, '#423615');

    this.applyAppearance();
    this.playIdle(true);
  }

  public getJobDef(): JobDef {
    return JOB_DEFS.find((j) => j.id === this.job) || JOB_DEFS[0];
  }

  public getHairDef(): HairStyleDef {
    return HAIR_STYLES.find((h) => h.id === this.hairStyle) || HAIR_STYLES[0];
  }

  public getNoviceWeaponDef(): NoviceWeaponDef {
    return NOVICE_WEAPONS.find((w) => w.id === this.noviceWeapon) || NOVICE_WEAPONS[0];
  }

  public setJob(job: JobClass): void {
    this.job = job;
    // Default showClassHat on Mage so the starry witch/wizard hat pops, off on others so hair shines!
    this.showClassHat = job === 'mage';
    this.currentAnimName = '';
    this.applyAppearance();
    this.playIdle(true);
  }

  public setGender(gender: Gender): void {
    this.gender = gender;
    this.applyAppearance();
  }

  public setHairStyle(style: HairStyleId): void {
    this.hairStyle = style;
    // Automatically reveal hair when user explicitly picks a hairstyle
    this.showClassHat = false;
    this.applyAppearance();
  }

  public setHairColor(hex: string): void {
    this.hairColorHex = hex;
    this.hairMat.color.set(hex);
    this.hairMat.emissive.set(hex);
    this.hairMat.emissiveIntensity = 0.08;
  }

  public setNoviceWeapon(weapon: NoviceWeaponId): void {
    this.noviceWeapon = weapon;
    if (this.job !== 'novice') {
      this.job = 'novice';
      this.currentAnimName = '';
    }
    this.applyAppearance();
    this.playIdle(true);
  }

  public cycleGearVariant(): string {
    if (this.job === 'novice') {
      const idx = NOVICE_WEAPONS.findIndex((w) => w.id === this.noviceWeapon);
      const next = NOVICE_WEAPONS[(idx + 1) % NOVICE_WEAPONS.length];
      this.noviceWeapon = next.id;
      this.applyAppearance();
      return `初心者裝備：【${next.label}】— ${next.flavor}`;
    }
    if (this.job === 'swordsman') {
      this.use2HSword = !this.use2HSword;
      this.applyAppearance();
      return this.use2HSword ? '劍士換裝：【雙手大劍】' : '劍士換裝：【騎士長劍＋徽章盾】';
    }
    this.showClassHat = !this.showClassHat;
    this.applyAppearance();
    return this.showClassHat ? '已戴上職業專屬頭飾／帽子' : '已隱藏頭飾，展示創角髮型！';
  }

  public applyAppearance(): void {
    this.hairMat.color.set(this.hairColorHex);
    this.hairMat.emissive.set(this.hairColorHex);
    this.hairMat.emissiveIntensity = 0.08;

    this.rigs.forEach((slot, jobKey) => {
      const isActive = jobKey === this.job;
      slot.scene.visible = isActive;
      if (!isActive) return;

      const setVis = (name: string, v: boolean) => {
        const node = slot.scene.getObjectByName(name);
        if (node) node.visible = v;
      };

      // Toggle feminine skirt & winged tiara/halo
      slot.skirtMesh.visible = this.gender === 'female';
      slot.tiaraGroup.visible =
        jobKey === 'cleric' || (jobKey === 'swordsman' && this.gender === 'female' && !this.showClassHat);

      // Class-specific built-in KayKit gear visibility
      if (jobKey === 'novice') {
        ['Knife', 'Knife_Offhand', '1H_Crossbow', '2H_Crossbow', 'Rogue_Cape'].forEach((n) => setVis(n, false));
        slot.noviceWeapons?.forEach((wg, wid) => {
          wg.visible = wid === this.noviceWeapon;
        });
      } else if (jobKey === 'swordsman') {
        ['1H_Sword', '2H_Sword', '1H_Sword_Offhand', 'Badge_Shield', 'Rectangle_Shield', 'Round_Shield', 'Spike_Shield'].forEach((n) =>
          setVis(n, false)
        );
        setVis('Knight_Helmet', this.showClassHat);
        setVis('Knight_Cape', true);
        if (this.use2HSword) {
          setVis('2H_Sword', true);
        } else {
          setVis('1H_Sword', true);
          setVis('Badge_Shield', true);
        }
      } else if (jobKey === 'mage') {
        setVis('Mage_Hat', this.showClassHat);
        setVis('Mage_Cape', true);
        setVis('2H_Staff', true);
        setVis('1H_Wand', false);
        setVis('Spellbook', false);
        setVis('Spellbook_open', true);
      } else if (jobKey === 'assassin') {
        setVis('Knife', true);
        setVis('Knife_Offhand', true);
        setVis('1H_Crossbow', false);
        setVis('2H_Crossbow', false);
        setVis('Rogue_Cape', true);
      } else if (jobKey === 'cleric') {
        setVis('Mage_Hat', false);
        setVis('Mage_Cape', true);
        setVis('2H_Staff', true);
        setVis('1H_Wand', false);
        setVis('Spellbook', false);
        setVis('Spellbook_open', true);
      }

      // Show selected 3D easter-egg hairstyle whenever class helmet/hat is off
      const hideHair = (jobKey === 'swordsman' || jobKey === 'mage') && this.showClassHat;
      slot.hairGroups.forEach((hg, hid) => {
        hg.visible = !hideHair && hid === this.hairStyle;
      });
    });
  }

  private getActiveSlot(): RigSlot | undefined {
    return this.rigs.get(this.job);
  }

  private playClip(name: string, loop: boolean, speed = 1.0, fade = 0.09): boolean {
    const slot = this.getActiveSlot();
    if (!slot) return false;
    const next = slot.actions.get(name);
    if (!next) return false;
    if (this.currentAnimName === name && loop) {
      next.timeScale = speed;
      return true;
    }
    const prev = slot.actions.get(this.currentAnimName);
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
    const name = this.job === 'swordsman' && this.use2HSword ? '2H_Melee_Idle' : 'Idle';
    if (!this.playClip(name, true, 1.0, 0.12)) {
      this.playClip('Idle', true, 1.0, 0.12);
    }
  }

  public playRun(): void {
    if (this.isBusy) return;
    const spd = this.job === 'assassin' ? 1.32 : 1.18;
    this.playClip('Running_A', true, spd, 0.08);
  }

  public playAttack(): { duration: number; heavy: boolean; ranged: boolean } {
    this.comboStep = (this.comboStep + 1) % 3;
    let duration = 0.3;
    let heavy = this.comboStep === 2;
    let ranged = false;

    if (this.job === 'mage' || this.job === 'cleric') {
      this.playClip('Spellcast_Shoot', false, 1.55, 0.05);
      duration = 0.3;
      ranged = true;
      heavy = false;
    } else if (this.job === 'assassin') {
      const seq = ['Dualwield_Melee_Attack_Slice', 'Dualwield_Melee_Attack_Chop', 'Dualwield_Melee_Attack_Stab'];
      this.playClip(seq[this.comboStep], false, 1.9, 0.04);
      duration = heavy ? 0.28 : 0.22;
    } else if (this.job === 'swordsman' && this.use2HSword) {
      const seq = ['2H_Melee_Attack_Slice', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin'];
      this.playClip(seq[this.comboStep], false, heavy ? 1.45 : 1.65, 0.05);
      duration = heavy ? 0.42 : 0.34;
    } else {
      const seq = [
        '1H_Melee_Attack_Slice_Horizontal',
        '1H_Melee_Attack_Slice_Diagonal',
        '1H_Melee_Attack_Chop',
      ];
      this.playClip(seq[this.comboStep], false, 1.75, 0.04);
      duration = heavy ? 0.34 : 0.27;
    }

    this.isBusy = true;
    this.busyTimer = duration;
    return { duration, heavy, ranged };
  }

  public playSkillCast(): number {
    let duration = 0.36;
    if (this.job === 'swordsman') {
      this.playClip('2H_Melee_Attack_Spin', false, 1.55, 0.04);
      duration = 0.42;
    } else if (this.job === 'assassin') {
      this.playClip('Throw', false, 1.85, 0.04);
      duration = 0.28;
    } else if (this.job === 'novice') {
      this.playClip('1H_Melee_Attack_Chop', false, 1.6, 0.04);
      duration = 0.34;
    } else {
      this.playClip('Spellcast_Raise', false, 1.65, 0.04);
      duration = 0.34;
    }
    this.isBusy = true;
    this.busyTimer = duration;
    return duration;
  }

  /**
   * Instant Roll-Cancel: cancels any attack/cast recovery into a crisp 360° forward somersault!
   */
  public playDodge(): number {
    const duration = 0.4;
    this.rollAnimDuration = duration;
    this.rollAnimTimer = duration;
    if (!this.playClip('Jump_Full_Short', false, 1.95, 0.03)) {
      this.playClip('Dodge_Forward', false, 1.6, 0.03);
    }
    this.isBusy = true;
    this.busyTimer = duration;
    return duration;
  }

  public playCheer(): void {
    this.playClip('Cheer', false, 1.25, 0.06);
    this.isBusy = true;
    this.busyTimer = 0.52;
  }

  public update(dt: number): void {
    const slot = this.getActiveSlot();
    if (slot) slot.mixer.update(dt);

    if (this.rollAnimTimer > 0) {
      this.rollAnimTimer = Math.max(0, this.rollAnimTimer - dt);
      const t = 1 - this.rollAnimTimer / this.rollAnimDuration;
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const spin = ease * Math.PI * 2;
      const pivotY = 0.72;
      const hop = Math.sin(t * Math.PI) * 0.28;
      this.visualPivot.rotation.x = spin;
      this.visualPivot.position.y = pivotY - Math.cos(spin) * pivotY + hop;
      this.visualPivot.position.z = -Math.sin(spin) * pivotY * 0.45;
      const squash = t > 0.82 ? 1 - Math.sin(((t - 0.82) / 0.18) * Math.PI) * 0.14 : 1;
      this.visualPivot.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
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
      this.facingAngle += diff * Math.min(1, dt * 20);
    }
    this.root.rotation.y = this.facingAngle;
  }
}
