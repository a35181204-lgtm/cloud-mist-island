import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { stylizeStorybookMaterials } from './heroRig';

export interface WorldCollider {
  x: number;
  z: number;
  r: number;
}

export interface EnemyUnit {
  id: number;
  kind: 'frog' | 'spider';
  name: string;
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
  currentAnim: string;
  hp: number;
  maxHp: number;
  homePos: THREE.Vector3;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  flashTimer: number;
  attackCooldown: number;
  dead: boolean;
  respawnTimer: number;
  hpFill: THREE.Mesh;
}

export interface LootDrop {
  id: number;
  pos: THREE.Vector3;
  rarity: 'magic' | 'rare' | 'legendary';
  label: string;
  group: THREE.Group;
  age: number;
}

const LOOT_NAMES: Record<LootDrop['rarity'], string[]> = {
  magic: ['晨露微光長劍', '翡翠草葉護盾', '微風精靈短靴'],
  rare: ['雲霧騎士大劍', '星輝織夢法杖', '日光鍛造羽盔'],
  legendary: ['★ 太陽花誓約聖劍', '★ 永晝晨星王冠', '★ 彩虹雙刃聖斧'],
};

function createFairytaleGroundTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Sunlit fairytale meadow base
  ctx.fillStyle = '#79be5b';
  ctx.fillRect(0, 0, size, size);

  // Pixel grass dither tufts (seeded deterministic)
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 2400; i++) {
    const x = Math.floor(rand() * 128) * 4;
    const y = Math.floor(rand() * 128) * 4;
    const r = rand();
    if (r < 0.42) ctx.fillStyle = '#6bb150';
    else if (r < 0.78) ctx.fillStyle = '#8ccf68';
    else if (r < 0.9) ctx.fillStyle = '#9dde76';
    else if (r < 0.96) ctx.fillStyle = '#fef08a'; // tiny buttercup flower
    else ctx.fillStyle = '#fbcfe8'; // tiny pink petal flower
    ctx.fillRect(x, y, 4, 4);
  }

  // Warm cream cobblestone plaza in the center
  const cx = size * 0.5;
  const cy = size * 0.5;
  const drawCobbleCircle = (centerX: number, centerY: number, radius: number) => {
    for (let y = Math.floor(centerY - radius); y < centerY + radius; y += 4) {
      for (let x = Math.floor(centerX - radius); x < centerX + radius; x += 4) {
        const dx = x - centerX;
        const dy = y - centerY;
        const dist = Math.hypot(dx, dy);
        if (dist > radius) continue;
        if (dist > radius - 8 && rand() < 0.45) continue;
        // Brick/cobble grid
        const row = Math.floor(y / 12);
        const col = Math.floor((x + (row % 2) * 8) / 16);
        const mortar = y % 12 < 4 || (x + (row % 2) * 8) % 16 < 4;
        if (mortar) {
          ctx.fillStyle = '#b49c7c';
        } else {
          const hash = ((row * 31 + col * 17) & 7) / 7;
          ctx.fillStyle = hash < 0.33 ? '#e8d7b7' : hash < 0.66 ? '#dfcaa5' : '#efe1c4';
        }
        ctx.fillRect(x, y, 4, 4);
      }
    }
  };
  drawCobbleCircle(cx, cy, 118);

  // Warm sandy fairytale paths radiating east (to hunting meadow) and north/south
  const drawPath = (x0: number, y0: number, x1: number, y1: number, halfW: number) => {
    for (let t = 0; t <= 1; t += 0.015) {
      const px = x0 + (x1 - x0) * t;
      const py = y0 + (y1 - y0) * t;
      for (let oy = -halfW; oy <= halfW; oy += 4) {
        for (let ox = -halfW; ox <= halfW; ox += 4) {
          if (ox * ox + oy * oy > halfW * halfW) continue;
          const gx = Math.floor((px + ox) / 4) * 4;
          const gy = Math.floor((py + oy) / 4) * 4;
          ctx.fillStyle = rand() < 0.5 ? '#e2c99b' : '#d8ba88';
          ctx.fillRect(gx, gy, 4, 4);
        }
      }
    }
  };
  drawPath(cx + 80, cy, size - 24, cy + 28, 22);
  drawPath(cx, cy - 88, cx - 28, 36, 20);
  drawPath(cx, cy + 88, cx + 10, size - 24, 18);

  // Sparkling azure fairy pond on the south-west corner
  const px = cx - 145;
  const py = cy + 125;
  for (let y = py - 52; y < py + 52; y += 4) {
    for (let x = px - 64; x < px + 64; x += 4) {
      const nx = (x - px) / 56;
      const ny = (y - py) / 42;
      const d = nx * nx + ny * ny;
      if (d > 1.0) continue;
      if (d > 0.8) ctx.fillStyle = '#c9b38c';
      else if (d > 0.62) ctx.fillStyle = '#7dd3fc';
      else ctx.fillStyle = rand() < 0.08 ? '#e0f2fe' : '#38bdf8';
      ctx.fillRect(x, y, 4, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function placeNormalized(
  scene: THREE.Scene,
  template: THREE.Object3D,
  targetHeight: number,
  x: number,
  z: number,
  rotY: number,
  colliders?: WorldCollider[],
  colliderRadius = 0
): THREE.Object3D {
  const clone = template.clone(true);
  stylizeStorybookMaterials(clone, 0.14);
  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial;
      if (std && std.color) {
        std.emissive.set('#2c251c');
        std.emissiveIntensity = 0.12;
      }
    }
  });
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const h = box.max.y - box.min.y;
  if (h > 0.0001) {
    const s = targetHeight / h;
    clone.scale.multiplyScalar(s);
    clone.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(clone);
    clone.position.set(x, -box2.min.y, z);
  } else {
    clone.position.set(x, 0, z);
  }
  clone.rotation.y = rotY;
  scene.add(clone);
  if (colliders && colliderRadius > 0) {
    colliders.push({ x, z, r: colliderRadius });
  }
  return clone;
}

export class FairytaleWorld {
  public readonly colliders: WorldCollider[] = [];
  public readonly enemies: EnemyUnit[] = [];
  public readonly loots: LootDrop[] = [];
  public readonly bonfireLight: THREE.PointLight;

  private petalParticles: THREE.Points;
  private emberParticles: THREE.Points;
  private emberBase = new THREE.Vector3(0, 0.7, -3.2);
  private nextEnemyId = 1;
  private nextLootId = 1;
  private enemyTemplates: { frog?: { scene: THREE.Group; anims: THREE.AnimationClip[] }; spider?: { scene: THREE.Group; anims: THREE.AnimationClip[] } } = {};
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // Bright fairytale sky & gentle atmospheric haze
    scene.background = new THREE.Color('#a7e4f8');
    scene.fog = new THREE.Fog('#c7f0f9', 36, 72);

    // Warm sunlit lighting (Key Sun + Sky Hemisphere + Soft Fill)
    const hemi = new THREE.HemisphereLight('#fffdf0', '#69a667', 1.15);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff4d4', 1.95);
    sun.position.set(16, 28, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 65;
    sun.shadow.camera.left = -24;
    sun.shadow.camera.right = 24;
    sun.shadow.camera.top = 24;
    sun.shadow.camera.bottom = -24;
    sun.shadow.bias = -0.0012;
    scene.add(sun);

    // Subtle cool sky rim light from opposite side for crisp storybook shading
    const fill = new THREE.DirectionalLight('#93c5fd', 0.45);
    fill.position.set(-14, 12, -14);
    scene.add(fill);

    // Warm flickering village bonfire light
    this.bonfireLight = new THREE.PointLight('#ff9b3d', 3.4, 11, 1.6);
    this.bonfireLight.position.set(this.emberBase.x, 1.6, this.emberBase.z);
    scene.add(this.bonfireLight);

    // Ground plane with handcrafted sunlit pixel meadow + cobblestone plaza
    const groundTex = createFairytaleGroundTexture();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(52, 52),
      new THREE.MeshStandardMaterial({
        map: groundTex,
        roughness: 0.96,
        metalness: 0.0,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Floating sunlit blossom petals
    const petalCount = 70;
    const petalPos = new Float32Array(petalCount * 3);
    for (let i = 0; i < petalCount; i++) {
      petalPos[i * 3] = (Math.random() - 0.5) * 34;
      petalPos[i * 3 + 1] = 0.6 + Math.random() * 6.5;
      petalPos[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    const petalGeo = new THREE.BufferGeometry();
    petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
    this.petalParticles = new THREE.Points(
      petalGeo,
      new THREE.PointsMaterial({ color: '#ffe4ef', size: 0.22, sizeAttenuation: false })
    );
    scene.add(this.petalParticles);

    // Bonfire pixel embers
    const emberCount = 18;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3] = this.emberBase.x + (Math.random() - 0.5) * 0.9;
      emberPos[i * 3 + 1] = 0.5 + Math.random() * 2.2;
      emberPos[i * 3 + 2] = this.emberBase.z + (Math.random() - 0.5) * 0.9;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    this.emberParticles = new THREE.Points(
      emberGeo,
      new THREE.PointsMaterial({ color: '#fde047', size: 0.26, sizeAttenuation: false })
    );
    scene.add(this.emberParticles);
  }

  public async loadProps(loader: GLTFLoader): Promise<void> {
    const [
      inn,
      house1,
      house2,
      blacksmith,
      mill,
      bonfire,
      market,
      gazebo,
      barrel,
      fence,
      tree1,
      tree2,
      bush1,
      rock1,
      frogGltf,
      spiderGltf,
    ] = await Promise.all([
      loader.loadAsync('./models/town/Inn.glb'),
      loader.loadAsync('./models/town/House_1.glb'),
      loader.loadAsync('./models/town/House_2.glb'),
      loader.loadAsync('./models/town/Blacksmith.glb'),
      loader.loadAsync('./models/town/Mill.glb'),
      loader.loadAsync('./models/town/Bonfire_Lit.glb'),
      loader.loadAsync('./models/town/MarketStand_1.glb'),
      loader.loadAsync('./models/town/Gazebo.glb'),
      loader.loadAsync('./models/town/Barrel.glb'),
      loader.loadAsync('./models/town/Fence.glb'),
      loader.loadAsync('./models/town/Tree1.glb'),
      loader.loadAsync('./models/town/Tree2.glb'),
      loader.loadAsync('./models/town/Bush1.glb'),
      loader.loadAsync('./models/town/Rock1.glb'),
      loader.loadAsync('./models/enemies/Frog.glb'),
      loader.loadAsync('./models/enemies/Spider.glb'),
    ]);

    // Cozy fairytale town perimeter framing the open cobblestone square
    placeNormalized(this.scene, inn.scene, 6.2, -9.2, -9.2, Math.PI * 0.18, this.colliders, 3.2);
    placeNormalized(this.scene, house1.scene, 5.2, -13.2, -2.5, Math.PI * 0.45, this.colliders, 2.6);
    placeNormalized(this.scene, blacksmith.scene, 5.4, 2.8, -11.4, -Math.PI * 0.08, this.colliders, 2.8);
    placeNormalized(this.scene, mill.scene, 8.2, 11.4, -10.8, -Math.PI * 0.25, this.colliders, 2.8);
    placeNormalized(this.scene, house2.scene, 5.0, -11.8, 7.6, Math.PI * 0.72, this.colliders, 2.5);

    // Plaza centerpiece & market charm
    placeNormalized(this.scene, bonfire.scene, 1.35, this.emberBase.x, this.emberBase.z, 0, this.colliders, 0.95);
    placeNormalized(this.scene, market.scene, 2.9, -5.8, -3.4, Math.PI * 0.25, this.colliders, 1.5);
    placeNormalized(this.scene, gazebo.scene, 4.1, -7.2, 6.4, Math.PI * 0.1, this.colliders, 1.7);

    // Barrels & cozy wooden fences
    placeNormalized(this.scene, barrel.scene, 1.0, -4.1, -4.6, 0.4, this.colliders, 0.5);
    placeNormalized(this.scene, barrel.scene, 0.92, -3.5, -4.1, 1.1, this.colliders, 0.45);
    placeNormalized(this.scene, fence.scene, 1.25, 4.4, -5.6, 0.0);
    placeNormalized(this.scene, fence.scene, 1.25, 6.9, -5.6, 0.0);

    // Lush fairytale trees framing the square & eastern monster meadow
    const treeSpots: [boolean, number, number, number, number][] = [
      [true, -14.5, -10.5, 6.4, 0.3],
      [false, -4.5, -13.0, 5.6, 1.2],
      [true, 7.5, -13.5, 6.2, 2.1],
      [false, 16.5, -6.0, 5.8, 0.8],
      [true, 17.5, 4.5, 6.6, 1.9],
      [false, 14.2, 12.2, 5.5, 0.4],
      [true, 4.2, 13.8, 6.1, 2.7],
      [false, -5.5, 13.5, 5.7, 1.1],
      [true, -15.0, 2.2, 6.0, 0.6],
      [false, -15.5, 11.8, 5.8, 2.3],
    ];
    for (const [isT1, tx, tz, th, rot] of treeSpots) {
      placeNormalized(this.scene, isT1 ? tree1.scene : tree2.scene, th, tx, tz, rot, this.colliders, 0.85);
    }

    // Bushes & mossy rocks
    const bushSpots: [number, number, number][] = [
      [-6.8, -6.2, 1.2],
      [5.6, -7.5, 1.3],
      [8.2, 8.8, 1.35],
      [-2.2, 10.6, 1.25],
      [13.0, -1.8, 1.4],
    ];
    for (const [bx, bz, bh] of bushSpots) {
      placeNormalized(this.scene, bush1.scene, bh, bx, bz, bx * 0.7);
    }
    placeNormalized(this.scene, rock1.scene, 1.4, -10.2, 3.8, 0.5, this.colliders, 0.85);
    placeNormalized(this.scene, rock1.scene, 1.2, 12.6, 6.8, 1.7, this.colliders, 0.75);

    this.enemyTemplates.frog = { scene: frogGltf.scene, anims: frogGltf.animations };
    this.enemyTemplates.spider = { scene: spiderGltf.scene, anims: spiderGltf.animations };

    // Spawn 4 lively fairytale monsters in the eastern sunlit meadow (outside peaceful town square)
    this.spawnEnemy('frog', '翠綠跳跳蛙', new THREE.Vector3(10.6, 0, 1.8));
    this.spawnEnemy('frog', '露珠跳跳蛙', new THREE.Vector3(13.2, 0, -2.4));
    this.spawnEnemy('spider', '森林毛蜘蛛', new THREE.Vector3(12.2, 0, 6.2));
    this.spawnEnemy('frog', '草帽蛙王', new THREE.Vector3(14.8, 0, 2.2));
  }

  private spawnEnemy(kind: 'frog' | 'spider', name: string, homePos: THREE.Vector3): void {
    const tmpl = kind === 'frog' ? this.enemyTemplates.frog : this.enemyTemplates.spider;
    if (!tmpl) return;

    const root = new THREE.Group();
    root.position.copy(homePos);

    // Clone via SkeletonUtils-like clean clone: since Frog/Spider have simple armatures, clone works or use SkeletonUtils
    // Note: we import SkeletonUtils dynamically? Actually let's build a clean fresh instance using SkeletonUtils!
    const model = cloneSkinned(tmpl.scene);
    stylizeStorybookMaterials(model, 0.08);
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const h = box.max.y - box.min.y;
    const targetH = kind === 'frog' ? 1.08 : 0.95;
    if (h > 0.0001) {
      model.scale.multiplyScalar(targetH / h);
      model.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(model);
      model.position.y -= b2.min.y;
    }
    root.add(model);

    // Contact shadow
    const sh = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 16).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#1b2c25', transparent: true, opacity: 0.3, depthWrite: false })
    );
    sh.position.y = 0.03;
    root.add(sh);

    // Crisp overhead HP bar
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.14),
      new THREE.MeshBasicMaterial({ color: '#1e1b2e', side: THREE.DoubleSide })
    );
    hpBg.position.set(0, targetH + 0.45, 0);
    hpBg.rotation.set(-0.55, Math.PI * 0.25, 0);
    root.add(hpBg);

    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.07, 0.09),
      new THREE.MeshBasicMaterial({ color: '#ef4444', side: THREE.DoubleSide })
    );
    hpFill.position.set(0, 0, 0.01);
    hpBg.add(hpFill);

    this.scene.add(root);

    const mixer = new THREE.AnimationMixer(model);
    const actions = new Map<string, THREE.AnimationAction>();
    for (const clip of tmpl.anims) {
      actions.set(clip.name, mixer.clipAction(clip));
    }

    const idleName = kind === 'frog' ? 'FrogArmature|Frog_Idle' : 'SpiderArmature|Spider_Idle';
    const idleAct = actions.get(idleName);
    if (idleAct) idleAct.play();

    const maxHp = name.includes('王') ? 140 : 80;
    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      name,
      root,
      mixer,
      actions,
      currentAnim: idleName,
      hp: maxHp,
      maxHp,
      homePos: homePos.clone(),
      pos: homePos.clone(),
      vel: new THREE.Vector3(),
      flashTimer: 0,
      attackCooldown: 0,
      dead: false,
      respawnTimer: 0,
      hpFill,
    });
  }

  public spawnLoot(pos: THREE.Vector3): LootDrop {
    const r = Math.random();
    const rarity: LootDrop['rarity'] = r < 0.28 ? 'legendary' : r < 0.65 ? 'rare' : 'magic';
    const colorHex = rarity === 'legendary' ? '#ef4444' : rarity === 'rare' ? '#facc15' : '#38bdf8';
    const pool = LOOT_NAMES[rarity];
    const label = pool[Math.floor(Math.random() * pool.length)];

    const group = new THREE.Group();
    group.position.set(pos.x, 0, pos.z);

    // Riteborn-style tall glowing loot beam!
    const beamH = rarity === 'legendary' ? 6.2 : rarity === 'rare' ? 4.6 : 3.4;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.24, beamH, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: rarity === 'legendary' ? 0.62 : 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = beamH * 0.5;
    group.add(beam);

    // Floating sparkling crystal/chest icon on ground
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.75,
        roughness: 0.3,
      })
    );
    gem.position.y = 0.45;
    gem.name = 'lootGem';
    group.add(gem);

    // Ground glow ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.26, 0.46, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.position.y = 0.04;
    group.add(ring);

    this.scene.add(group);
    const drop: LootDrop = { id: this.nextLootId++, pos: pos.clone(), rarity, label, group, age: 0 };
    this.loots.push(drop);
    return drop;
  }

  public removeLoot(drop: LootDrop): void {
    this.scene.remove(drop.group);
    const idx = this.loots.indexOf(drop);
    if (idx >= 0) this.loots.splice(idx, 1);
  }

  public resolveCollisions(pos: THREE.Vector3, radius: number): void {
    // Keep within sunlit village + meadow bounds
    pos.x = THREE.MathUtils.clamp(pos.x, -16.5, 16.5);
    pos.z = THREE.MathUtils.clamp(pos.z, -14.5, 14.5);
    for (const c of this.colliders) {
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const minDist = radius + c.r;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = minDist - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      }
    }
  }

  public update(dt: number, time: number, playerPos: THREE.Vector3): void {
    // Flicker town bonfire warmly
    this.bonfireLight.intensity = 3.2 + Math.sin(time * 9.3) * 0.45 + Math.cos(time * 15.1) * 0.25;

    // Drift blossom petals gently in the fairytale breeze
    const pArr = this.petalParticles.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pArr.count; i++) {
      let x = pArr.getX(i) + dt * 0.65;
      let y = pArr.getY(i) - dt * 0.35 + Math.sin(time * 2.2 + i) * dt * 0.12;
      let z = pArr.getZ(i) + dt * 0.28;
      if (y < 0.2 || x > 18) {
        x = -17 + Math.random() * 28;
        y = 5.5 + Math.random() * 2.5;
        z = -16 + Math.random() * 32;
      }
      pArr.setXYZ(i, x, y, z);
    }
    pArr.needsUpdate = true;

    // Rise bonfire embers
    const eArr = this.emberParticles.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < eArr.count; i++) {
      let y = eArr.getY(i) + dt * 1.1;
      const x = this.emberBase.x + Math.sin(time * 3.1 + i * 1.7) * 0.35;
      const z = this.emberBase.z + Math.cos(time * 2.7 + i * 1.3) * 0.35;
      if (y > 2.9) y = 0.45 + Math.random() * 0.3;
      eArr.setXYZ(i, x, y, z);
    }
    eArr.needsUpdate = true;

    // Bob loot crystals
    for (const drop of this.loots) {
      drop.age += dt;
      const gem = drop.group.getObjectByName('lootGem');
      if (gem) {
        gem.position.y = 0.48 + Math.sin(time * 4.2 + drop.id) * 0.12;
        gem.rotation.y += dt * 2.4;
      }
    }

    // Update fairytale monsters
    for (const e of this.enemies) {
      e.mixer.update(dt);
      if (e.dead) {
        e.respawnTimer -= dt;
        if (e.respawnTimer <= 0) {
          e.dead = false;
          e.hp = e.maxHp;
          e.pos.copy(e.homePos);
          e.root.position.copy(e.pos);
          e.root.visible = true;
          e.hpFill.scale.x = 1;
          e.hpFill.position.x = 0;
        }
        continue;
      }

      if (e.flashTimer > 0) {
        e.flashTimer -= dt;
        e.root.scale.setScalar(1 + Math.sin(e.flashTimer * 40) * 0.08);
        if (e.flashTimer <= 0) e.root.scale.setScalar(1);
      }

      // Apply knockback decay
      e.pos.addScaledVector(e.vel, dt);
      e.vel.multiplyScalar(Math.exp(-8 * dt));

      const toPlayer = playerPos.clone().sub(e.pos);
      toPlayer.y = 0;
      const distPlayer = toPlayer.length();
      const distHome = e.pos.distanceTo(e.homePos);

      let desiredAnim = e.kind === 'frog' ? 'FrogArmature|Frog_Idle' : 'SpiderArmature|Spider_Idle';

      if (distPlayer < 7.2 && distPlayer > 1.5 && distHome < 9.5) {
        toPlayer.normalize();
        const moveSpd = e.kind === 'frog' ? 2.1 : 2.55;
        e.pos.addScaledVector(toPlayer, moveSpd * dt);
        e.root.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
        desiredAnim = e.kind === 'frog' ? 'FrogArmature|Frog_Jump' : 'SpiderArmature|Spider_Walk';
      } else if (distHome > 2.2) {
        const toHome = e.homePos.clone().sub(e.pos).setY(0).normalize();
        e.pos.addScaledVector(toHome, 1.8 * dt);
        e.root.rotation.y = Math.atan2(toHome.x, toHome.z);
        desiredAnim = e.kind === 'frog' ? 'FrogArmature|Frog_Jump' : 'SpiderArmature|Spider_Walk';
      } else {
        // Gentle idle look-around
        e.root.rotation.y += Math.sin(time * 0.8 + e.id) * dt * 0.25;
      }

      this.resolveCollisions(e.pos, 0.55);
      e.root.position.copy(e.pos);

      if (e.currentAnim !== desiredAnim) {
        const prev = e.actions.get(e.currentAnim);
        const next = e.actions.get(desiredAnim);
        if (next) {
          next.reset().play();
          if (prev) next.crossFadeFrom(prev, 0.14, false);
          e.currentAnim = desiredAnim;
        }
      }
    }
  }
}

/**
 * Proper SkeletonUtils.clone equivalent without extra bundle imports:
 * Rebinds SkinnedMesh skeletons to cloned bone hierarchy so multiple monsters animate independently!
 */
function cloneSkinned(source: THREE.Object3D): THREE.Object3D {
  return SkeletonUtils.clone(source);
}
