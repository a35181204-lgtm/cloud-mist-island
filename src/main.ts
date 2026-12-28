import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { WuxiaHero3D } from './wuxiaHero';
import { sfx } from './sfx';
import './style.css';

/**
 * RITEBORN ARCHITECTURE — EASTERN WUXIA EDITION
 * - Layer 1 (2D Painterly Pixel-Art World): Crisp 540x304 Eastern Blue-Tile & Red Lantern Courtyard
 *   with live flickering bonfire & forge light pools, drifting sakura petals, and glowing loot beams.
 * - Layer 2 (Real-Time 3D-to-Pixel Actors): True 3D-animated adult Wuxia Swordsman + Monsters rendered
 *   at exact 540x304 pixel resolution, dynamically illuminated by the courtyard's 3D orange bonfire &
 *   warm lantern point lights BEFORE soft painterly pixel quantization (ZERO stiff black sticker lines!).
 */

const VW = 540;
const VH = 304;
// World bounds mapped 1:1 to the open cobblestone courtyard in eastern_courtyard.png
const WORLD_HALF_X = 9.4;
const WORLD_HALF_Z = 5.6;

interface TalismanBolt {
  x: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  damage: number;
  frost: boolean;
  leech: boolean;
}

interface SlashWave {
  x: number;
  z: number;
  angle: number;
  age: number;
  dur: number;
  heavy: boolean;
}

interface NovaRing {
  x: number;
  z: number;
  age: number;
  dur: number;
  maxR: number;
  color: string;
}

interface LootBeam {
  id: number;
  x: number;
  z: number;
  rarity: 'rare' | 'legendary';
  name: string;
  age: number;
}

interface Enemy3D {
  id: number;
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
  curAnim: string;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  dead: boolean;
  respawn: number;
  flash: number;
  warnTimer: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatDmg {
  x: number;
  z: number;
  yOff: number;
  text: string;
  color: string;
  age: number;
  dur: number;
}

async function bootstrap(): Promise<void> {
  const app = document.getElementById('app')!;
  app.innerHTML = `
    <div id="loading-screen">
      <div class="load-title">青瓦燈海 · Riteborn 原版架構實機驗證</div>
      <div class="load-sub">正在載入 2D 繪本像素庭院、3D 動態火光武俠劍客與紅燈籠光影...</div>
    </div>

    <div id="hud-top">
      <div class="top-pill">
        <span class="tag">東方武俠 × Riteborn 實機架構</span>
        <span id="loadout-label">江湖浪人（竹編斗笠＋星輝太刀）</span>
      </div>
      <div class="top-pill">
        <button class="mini-btn" id="btn-swap">E 換斗笠／兵器</button>
        <button class="mini-btn" id="btn-spawn-loot">掉落光柱測試</button>
        <button class="mini-btn" id="btn-mute">🔊</button>
      </div>
    </div>

    <div id="toast"></div>

    <div id="viewport-frame">
      <div id="game-stage">
        <canvas id="bg-canvas" width="${VW}" height="${VH}"></canvas>
        <canvas id="gl-canvas" width="${VW}" height="${VH}"></canvas>
        <canvas id="fx-canvas" width="${VW}" height="${VH}"></canvas>
      </div>
    </div>

    <div id="hud-bottom">
      <div class="orb">
        <div class="orb-fill hp" id="hp-fill" style="height: 100%"></div>
        <div class="orb-val" id="hp-val">100</div>
      </div>

      <div class="slot-group">
        <button class="skill-slot" id="act-atk"><span class="slot-k">左鍵</span><span class="slot-n">青鋒連斬</span></button>
        <button class="skill-slot" id="act-roll"><span class="slot-k">Space</span><span class="slot-n">翻滾閃避</span></button>
        <button class="skill-slot" id="act-skill"><span class="slot-k">Q</span><span class="slot-n">符咒劍氣</span></button>
        <button class="skill-slot" id="act-gear"><span class="slot-k">E</span><span class="slot-n">即時換裝</span></button>
      </div>

      <div class="gem-sockets">
        <button class="gem-pill on jade" data-gem="multi"><span class="dot"></span>1 多重飛符</button>
        <button class="gem-pill on frost" data-gem="frost"><span class="dot"></span>2 冰霜連鎖</button>
        <button class="gem-pill on gold" data-gem="leech"><span class="dot"></span>3 吸血靈氣</button>
      </div>

      <div class="orb">
        <div class="orb-fill mp" id="mp-fill" style="height: 100%"></div>
        <div class="orb-val" id="mp-val">100</div>
      </div>
    </div>
  `;

  const stage = document.getElementById('game-stage')!;
  const bgCanvas = document.getElementById('bg-canvas') as HTMLCanvasElement;
  const glCanvas = document.getElementById('gl-canvas') as HTMLCanvasElement;
  const fxCanvas = document.getElementById('fx-canvas') as HTMLCanvasElement;
  const bgCtx = bgCanvas.getContext('2d')!;
  const fxCtx = fxCanvas.getContext('2d')!;
  bgCtx.imageSmoothingEnabled = false;
  fxCtx.imageSmoothingEnabled = false;

  const loadingScreen = document.getElementById('loading-screen')!;
  const toastEl = document.getElementById('toast')!;
  const loadoutLabel = document.getElementById('loadout-label')!;
  const hpFill = document.getElementById('hp-fill')!;
  const hpVal = document.getElementById('hp-val')!;
  const mpFill = document.getElementById('mp-fill')!;
  const mpVal = document.getElementById('mp-val')!;

  // Load crisp 540x304 2D painterly Eastern Blue-Tile & Lantern courtyard map
  const mapImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = './maps/eastern_courtyard.png';
  });

  // Setup Three.js transparent 3D-to-Pixel layer at exact 540x304 Riteborn resolution
  const renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    alpha: true,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.setSize(VW, VH, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const scene = new THREE.Scene();

  // Orthographic camera angled at ~35° matching the 2D courtyard's exact perspective!
  const frustumH = 11.4;
  const frustumW = frustumH * (VW / VH);
  const camera = new THREE.OrthographicCamera(
    -frustumW * 0.5,
    frustumW * 0.5,
    frustumH * 0.5,
    -frustumH * 0.5,
    0.5,
    80
  );
  // Straight-ahead angled view (+Z toward viewer, +Y up) so screen X/Y maps directly to courtyard X/Z!
  camera.position.set(0, 14.2, 19.6);
  camera.lookAt(0, 0.4, 0);
  camera.updateMatrixWorld();

  // Offscreen linear RT + Riteborn soft painterly pixel post-pass (true filmic tone-map + sRGB gamma!)
  const rt = new THREE.WebGLRenderTarget(VW, VH, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    type: THREE.HalfFloatType,
  });

  const postScene = new THREE.Scene();
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      tDiffuse: { value: rt.texture },
      uRes: { value: new THREE.Vector2(VW, VH) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform vec2 uRes;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(tDiffuse, vUv);
        vec2 px = 1.0 / uRes;
        float aL = texture2D(tDiffuse, vUv + vec2(-px.x, 0.0)).a;
        float aR = texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).a;
        float aU = texture2D(tDiffuse, vUv + vec2(0.0, px.y)).a;
        float aD = texture2D(tDiffuse, vUv + vec2(0.0, -px.y)).a;
        float neighborA = max(max(aL, aR), max(aU, aD));

        if (c.a > 0.45) {
          // ACES filmic tone mapping + true linear->sRGB gamma encoding so armor, cloak & bonfire glow vividly!
          vec3 lin = max(c.rgb * 1.18, vec3(0.0));
          vec3 mapped = (lin * (2.51 * lin + 0.03)) / (lin * (2.43 * lin + 0.59) + 0.14);
          vec3 srgb = pow(clamp(mapped, 0.0, 1.0), vec3(1.0 / 2.2));
          // Soft 18-level painterly pixel quantization (preserves warm firelight gradients organically!)
          vec3 q = floor(srgb * 18.0 + 0.5) / 18.0;
          gl_FragColor = vec4(q, c.a);
        } else if (neighborA > 0.55) {
          // Selective, subtle dark-indigo silhouette rim (Riteborn style — never a harsh black sticker!)
          gl_FragColor = vec4(0.09, 0.075, 0.14, 0.68);
        } else {
          discard;
        }
      }
    `,
  });
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

  // === DYNAMIC RITEBORN 3D LIGHTING (This is what makes the 3D hero feel ALIVE on the 2D courtyard!) ===
  // Cool dusk twilight ambient matching the blue-slate stones
  const hemi = new THREE.HemisphereLight('#92b0e6', '#33364f', 1.15);
  scene.add(hemi);

  const moon = new THREE.DirectionalLight('#b8d2f8', 0.92);
  moon.position.set(6, 15, 13);
  scene.add(moon);

  // LIVE 3D ORANGE COURTYARD BONFIRE LIGHT (aligned to the exact bonfire pixel on eastern_courtyard.png!)
  const bonfireWorld = new THREE.Vector3(-2.65, 1.35, -2.95);
  const bonfireLight = new THREE.PointLight('#ff8424', 24.0, 15.0, 1.25);
  bonfireLight.position.copy(bonfireWorld);
  scene.add(bonfireLight);

  // Blacksmith forge warm hearth light (left side)
  const forgeLight = new THREE.PointLight('#ff6e1a', 14.0, 12.0, 1.3);
  forgeLight.position.set(-7.6, 1.4, -3.4);
  scene.add(forgeLight);

  // Tea-house & hanging red lantern warm amber lights (right-upper side)
  const lanternLight = new THREE.PointLight('#ffaa44', 15.0, 14.0, 1.25);
  lanternLight.position.set(4.5, 2.4, -1.6);
  scene.add(lanternLight);

  // Helper: project 3D world point (x, y, z) to 540x304 virtual screen pixel!
  const tmpV = new THREE.Vector3();
  function worldToPx(x: number, y: number, z: number): { px: number; py: number } {
    tmpV.set(x, y, z).project(camera);
    return {
      px: (tmpV.x * 0.5 + 0.5) * VW,
      py: (-tmpV.y * 0.5 + 0.5) * VH,
    };
  }

  // Helper: unproject virtual screen pixel (px, py) to ground y=0 world (x, z)
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const tmpHit = new THREE.Vector3();
  function pxToWorld(px: number, py: number): { x: number; z: number } {
    raycaster.setFromCamera(new THREE.Vector2((px / VW) * 2 - 1, -(py / VH) * 2 + 1), camera);
    if (raycaster.ray.intersectPlane(groundPlane, tmpHit)) {
      return { x: tmpHit.x, z: tmpHit.z };
    }
    return { x: 0, z: 0 };
  }

  // Load Hero & Courtyard Shadow-Spider Enemies
  const loader = new GLTFLoader();
  const hero = new WuxiaHero3D();
  scene.add(hero.root);
  const [, spiderGltf] = await Promise.all([
    hero.load(loader),
    loader.loadAsync('./models/enemies/Spider.glb'),
  ]);

  const enemies: Enemy3D[] = [];
  const spawnEnemy = (id: number, hx: number, hz: number) => {
    const root = new THREE.Group();
    const model = SkeletonUtils.clone(spiderGltf.scene);
    model.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && m.color) {
        // Eastern bronze-jade shadow spider that catches warm lantern & bonfire highlights cleanly!
        m.color.set('#5a6d6b');
        m.emissive.set('#3b1c14');
        m.emissiveIntensity = 0.25;
        m.roughness = 0.68;
      }
    });
    model.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(model);
    const h = b.max.y - b.min.y;
    if (h > 0.0001) {
      model.scale.multiplyScalar(0.76 / h);
      model.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(model);
      model.position.y -= b2.min.y;
    }
    root.add(model);
    root.position.set(hx, 0, hz);
    scene.add(root);

    const mixer = new THREE.AnimationMixer(model);
    const actions = new Map<string, THREE.AnimationAction>();
    for (const clip of spiderGltf.animations) {
      actions.set(clip.name, mixer.clipAction(clip));
    }
    actions.get('SpiderArmature|Spider_Idle')?.play();
    enemies.push({
      id,
      root,
      mixer,
      actions,
      curAnim: 'SpiderArmature|Spider_Idle',
      x: hx,
      z: hz,
      homeX: hx,
      homeZ: hz,
      vx: 0,
      vz: 0,
      hp: 110,
      maxHp: 110,
      dead: false,
      respawn: 0,
      flash: 0,
      warnTimer: 0,
    });
  };
  spawnEnemy(1, 3.6, 0.3);
  spawnEnemy(2, 5.2, 2.5);

  // Initial Riteborn Loot Beams on the courtyard floor so player sees the glow immediately!
  let nextLootId = 1;
  const loots: LootBeam[] = [
    { id: nextLootId++, x: 0.9, z: -1.4, rarity: 'rare', name: '青玉鍛鋒長劍', age: 1.0 },
    { id: nextLootId++, x: 2.2, z: -0.9, rarity: 'legendary', name: '★ 燈海赤霄聖刀', age: 1.0 },
  ];

  // Player state (starts right next to the roaring courtyard bonfire so firelight illuminates his armor!)
  let px = -1.1;
  let pz = -0.35;
  let hp = 100;
  let mp = 100;
  let dodgeTimer = 0;
  let dodgeDur = 0.44;
  let dodgeDx = 1;
  let dodgeDz = 0;
  let atkCd = 0;
  let skillCd = 0;
  let atkBuf = 0;
  let atkBufCursor = false;
  let hitStop = 0;
  let toastTimer = 0;

  let mousePx = 330;
  let mousePy = 175;
  let aimX = 2.5;
  let aimZ = 0.2;
  let pointerAimActive = false;
  let pointerOverHud = false;

  const gems = { multi: true, frost: true, leech: true };
  const keys = new Set<string>();
  const bolts: TalismanBolt[] = [];
  const slashes: SlashWave[] = [];
  const novas: NovaRing[] = [];
  const sparks: Spark[] = [];
  const floatDmgs: FloatDmg[] = [];

  // Ambient falling cherry blossom petals + rising bonfire embers
  interface AmbientBit {
    x: number;
    y: number;
    vx: number;
    vy: number;
    kind: 'petal' | 'ember';
    phase: number;
  }
  const ambients: AmbientBit[] = [];
  for (let i = 0; i < 36; i++) {
    ambients.push({
      x: Math.random() * VW,
      y: Math.random() * VH,
      vx: 7 + Math.random() * 10,
      vy: 6 + Math.random() * 8,
      kind: 'petal',
      phase: Math.random() * 6.28,
    });
  }
  const firePx = worldToPx(bonfireWorld.x, 0.3, bonfireWorld.z);
  for (let i = 0; i < 18; i++) {
    ambients.push({
      x: firePx.px + (Math.random() - 0.5) * 14,
      y: firePx.py - Math.random() * 26,
      vx: (Math.random() - 0.5) * 6,
      vy: -(12 + Math.random() * 16),
      kind: 'ember',
      phase: Math.random() * 6.28,
    });
  }

  function showToast(msg: string): void {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    toastTimer = 2.6;
  }

  function updateOrbs(): void {
    hpFill.style.height = `${Math.max(0, Math.min(100, hp))}%`;
    hpVal.textContent = `${Math.round(hp)}`;
    mpFill.style.height = `${Math.max(0, Math.min(100, mp))}%`;
    mpVal.textContent = `${Math.round(mp)}`;
  }

  function spawnSparks(wx: number, wz: number, count: number, color: string): void {
    const p = worldToPx(wx, 0.9, wz);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 55;
      sparks.push({
        x: p.px,
        y: p.py,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        life: 0,
        maxLife: 0.25 + Math.random() * 0.25,
        color,
        size: Math.random() < 0.4 ? 2 : 1.5,
      });
    }
  }

  function getMove(): { dx: number; dz: number } {
    let dx = 0;
    let dz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) dz -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) dz += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
    const len = Math.hypot(dx, dz);
    if (len > 0.01) {
      dx /= len;
      dz /= len;
    }
    return { dx, dz };
  }

  function getCastAngle(forceCursor: boolean): number {
    if (forceCursor || (pointerAimActive && !pointerOverHud)) {
      const dx = aimX - px;
      const dz = aimZ - pz;
      if (dx * dx + dz * dz > 0.04) return Math.atan2(dx, dz);
    }
    const mv = getMove();
    if (mv.dx * mv.dx + mv.dz * mv.dz > 0.01) return Math.atan2(mv.dx, mv.dz);
    return hero.facingAngle;
  }

  function hitEnemy(e: Enemy3D, baseDmg: number, fromX: number, fromZ: number, frost: boolean, leech: boolean): void {
    if (e.dead) return;
    const crit = Math.random() < 0.28;
    const dmg = Math.round(baseDmg * (crit ? 1.5 : 1.0));
    e.hp -= dmg;
    e.flash = 0.14;
    const dx = e.x - fromX;
    const dz = e.z - fromZ;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    e.vx += (dx / len) * (crit ? 6.5 : 4.2);
    e.vz += (dz / len) * (crit ? 6.5 : 4.2);

    sfx.hit(crit);
    spawnSparks(e.x, e.z, crit ? 9 : 5, frost ? '#7dd3fc' : '#fde047');
    floatDmgs.push({
      x: e.x,
      z: e.z,
      yOff: 1.5,
      text: crit ? `${dmg}!` : `${dmg}`,
      color: frost ? '#7dd3fc' : crit ? '#fde047' : '#ffffff',
      age: 0,
      dur: 0.72,
    });

    if (leech && hp < 100) {
      const heal = Math.max(3, Math.round(dmg * 0.2));
      hp = Math.min(100, hp + heal);
      updateOrbs();
    }

    if (e.hp <= 0) {
      e.dead = true;
      e.root.visible = false;
      e.respawn = 5.5;
      const leg = Math.random() < 0.45;
      const nm = leg ? '★ 青瓦傳說赤霄劍' : '翡翠靈紋護甲';
      loots.push({ id: nextLootId++, x: e.x, z: e.z, rarity: leg ? 'legendary' : 'rare', name: nm, age: 0 });
      sfx.lootChime(leg);
      showToast(`✨ 擊敗影蛛！掉落光柱【${nm}】`);
    }
  }

  function executeAttack(forceCursor: boolean): void {
    const angle = getCastAngle(forceCursor);
    hero.setFacing(angle, 1, true);
    const res = hero.playAttack();
    atkCd = res.duration * 0.7;
    sfx.slash(res.heavy);
    slashes.push({ x: px, z: pz, angle, age: 0, dur: res.heavy ? 0.26 : 0.18, heavy: res.heavy });

    const fx = Math.sin(angle);
    const fz = Math.cos(angle);
    let hitAny = false;
    for (const e of enemies) {
      if (e.dead) continue;
      const dx = e.x - px;
      const dz = e.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist <= (res.heavy ? 3.5 : 2.9)) {
        const dot = dist < 0.7 ? 1 : (dx * fx + dz * fz) / dist;
        if (dot > 0.1 || res.heavy) {
          hitEnemy(e, res.heavy ? 38 : 25, px, pz, false, gems.leech);
          hitAny = true;
        }
      }
    }
    if (hitAny) hitStop = res.heavy ? 0.036 : 0.02;
  }

  function requestAttack(forceCursor = true): void {
    if (dodgeTimer > 0) return;
    if (atkCd > 0) {
      atkBuf = 0.18;
      atkBufCursor = forceCursor;
      return;
    }
    executeAttack(forceCursor);
  }

  function triggerTalismanSkill(forceCursor = false): void {
    if (skillCd > 0 || dodgeTimer > 0) return;
    if (mp < 14) return;
    mp = Math.max(0, mp - 14);
    updateOrbs();

    const angle = getCastAngle(forceCursor);
    hero.setFacing(angle, 1, true);
    hero.playAttack();
    skillCd = 0.45;
    sfx.fireball();
    slashes.push({ x: px, z: pz, angle, age: 0, dur: 0.42, heavy: true });

    const angles = gems.multi ? [angle - 0.26, angle, angle + 0.26] : [angle];
    for (const a of angles) {
      bolts.push({
        x: px + Math.sin(a) * 0.85,
        z: pz + Math.cos(a) * 0.85,
        vx: Math.sin(a) * 9.8,
        vz: Math.cos(a) * 9.8,
        life: 1.4,
        damage: gems.multi ? 28 : 38,
        frost: gems.frost,
        leech: gems.leech,
      });
    }
  }

  function triggerDodge(): void {
    if (dodgeTimer > 0) return;
    atkBuf = 0;
    atkCd = 0;
    const mv = getMove();
    if (mv.dx * mv.dx + mv.dz * mv.dz > 0.01) {
      dodgeDx = mv.dx;
      dodgeDz = mv.dz;
    } else {
      const a = getCastAngle(false);
      dodgeDx = Math.sin(a);
      dodgeDz = Math.cos(a);
    }
    hero.setFacing(Math.atan2(dodgeDx, dodgeDz), 1, true);
    dodgeDur = hero.playDodge();
    dodgeTimer = dodgeDur;
    sfx.dodge();
    spawnSparks(px, pz, 6, '#e8d8b7');
  }

  function swapGear(): void {
    const l = hero.cycleLoadout();
    sfx.equip();
    loadoutLabel.textContent = l.label;
    spawnSparks(px, pz, 10, '#fde047');
    showToast(`即時換裝：【${l.label}】`);
  }

  // Clamp player inside walkable stone courtyard boundaries
  function clampCourtyard(x: number, z: number): { x: number; z: number } {
    // Keep away from upper tea-house/forge walls and foreground stone balustrade
    return {
      x: THREE.MathUtils.clamp(x, -7.2, 7.6),
      z: THREE.MathUtils.clamp(z, -2.5, 4.1),
    };
  }

  // Input listeners
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      pointerAimActive = false;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      triggerDodge();
    } else if (e.code === 'KeyQ') {
      triggerTalismanSkill(false);
    } else if (e.code === 'KeyE') {
      swapGear();
    } else if (e.code === 'Digit1') {
      toggleGem('multi');
    } else if (e.code === 'Digit2') {
      toggleGem('frost');
    } else if (e.code === 'Digit3') {
      toggleGem('leech');
    }
  });

  window.addEventListener('keyup', (e) => keys.delete(e.code));

  window.addEventListener('pointermove', (e) => {
    const target = e.target as HTMLElement | null;
    const overHud = Boolean(target && (target.closest('#hud-top') || target.closest('#hud-bottom')));
    pointerOverHud = overHud;
    if (overHud) return;
    const rect = stage.getBoundingClientRect();
    mousePx = ((e.clientX - rect.left) / rect.width) * VW;
    mousePy = ((e.clientY - rect.top) / rect.height) * VH;
    const w = pxToWorld(mousePx, mousePy);
    aimX = w.x;
    aimZ = w.z;
    pointerAimActive = true;
  });

  stage.addEventListener('pointerdown', (e) => {
    const rect = stage.getBoundingClientRect();
    mousePx = ((e.clientX - rect.left) / rect.width) * VW;
    mousePy = ((e.clientY - rect.top) / rect.height) * VH;
    const w = pxToWorld(mousePx, mousePy);
    aimX = w.x;
    aimZ = w.z;
    pointerOverHud = false;
    pointerAimActive = true;
    if (e.button === 0) requestAttack(true);
    else if (e.button === 2) triggerDodge();
  });
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  document.getElementById('btn-swap')!.addEventListener('click', swapGear);
  document.getElementById('btn-spawn-loot')!.addEventListener('click', () => {
    const leg = Math.random() < 0.5;
    loots.push({
      id: nextLootId++,
      x: px + (Math.random() - 0.5) * 3.2,
      z: pz + (Math.random() - 0.5) * 2.0,
      rarity: leg ? 'legendary' : 'rare',
      name: leg ? '★ 赤霄龍泉聖劍' : '青玉行者斗笠',
      age: 0,
    });
    sfx.lootChime(leg);
  });
  const btnMute = document.getElementById('btn-mute')!;
  btnMute.addEventListener('click', () => {
    sfx.muted = !sfx.muted;
    btnMute.textContent = sfx.muted ? '🔇' : '🔊';
  });

  document.getElementById('act-atk')!.addEventListener('click', () => requestAttack(false));
  document.getElementById('act-roll')!.addEventListener('click', triggerDodge);
  document.getElementById('act-skill')!.addEventListener('click', () => triggerTalismanSkill(false));
  document.getElementById('act-gear')!.addEventListener('click', swapGear);

  function toggleGem(k: keyof typeof gems): void {
    gems[k] = !gems[k];
    document.querySelector<HTMLButtonElement>(`[data-gem="${k}"]`)?.classList.toggle('on', gems[k]);
    sfx.equip();
  }
  document.querySelectorAll<HTMLButtonElement>('[data-gem]').forEach((b) => {
    b.addEventListener('click', () => toggleGem(b.dataset.gem as keyof typeof gems));
  });

  hero.root.position.set(px, 0, pz);
  hero.setFacing(0.85, 1, true);
  loadingScreen.classList.add('hidden');
  showToast('青瓦燈海庭院已載入！試試靠近篝火看 3D 暖光打在鎧甲與紅披風上，按 E 換江湖斗笠！');

  let prev = performance.now();

  function frame(now: number): void {
    requestAnimationFrame(frame);
    const rawDt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (hitStop > 0) {
      hitStop -= rawDt;
      return;
    }
    const dt = rawDt;
    const tSec = now * 0.001;

    if (mp < 100) {
      mp = Math.min(100, mp + dt * 11);
      updateOrbs();
    }
    if (atkCd > 0) atkCd -= dt;
    if (skillCd > 0) skillCd -= dt;
    if (atkBuf > 0) {
      atkBuf -= dt;
      if (atkCd <= 0 && dodgeTimer <= 0) {
        atkBuf = 0;
        executeAttack(atkBufCursor);
      }
    }
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.classList.remove('show');
    }

    // Flicker 3D bonfire & forge lights so hero armor catches real living firelight!
    const flicker = Math.sin(tSec * 10.2) * 0.12 + Math.cos(tSec * 17.3) * 0.08;
    bonfireLight.intensity = 18.5 * (1 + flicker);
    forgeLight.intensity = 11.0 * (1 - flicker * 0.8);

    // Hero movement & secondary cloak velocity
    let speedRatio = 0;
    if (dodgeTimer > 0) {
      dodgeTimer = Math.max(0, dodgeTimer - dt);
      const prog = 1 - dodgeTimer / dodgeDur;
      const spd = 9.8 * Math.sin(Math.min(1, prog) * Math.PI * 0.85 + 0.15);
      const nextP = clampCourtyard(px + dodgeDx * spd * dt, pz + dodgeDz * spd * dt);
      px = nextP.x;
      pz = nextP.z;
      speedRatio = 1.25;
    } else if (!hero.isBusy) {
      const mv = getMove();
      if (mv.dx * mv.dx + mv.dz * mv.dz > 0.01) {
        const nextP = clampCourtyard(px + mv.dx * 4.8 * dt, pz + mv.dz * 4.1 * dt);
        px = nextP.x;
        pz = nextP.z;
        hero.setFacing(Math.atan2(mv.dx, mv.dz), dt);
        hero.playRun();
        speedRatio = 1.0;
      } else {
        if (pointerAimActive && !pointerOverHud) {
          const dx = aimX - px;
          const dz = aimZ - pz;
          if (dx * dx + dz * dz > 0.09) hero.setFacing(Math.atan2(dx, dz), dt * 0.65);
        }
        hero.playIdle();
      }
    }
    hero.root.position.set(px, 0, pz);
    hero.update(dt, speedRatio);

    // Update enemies
    for (const e of enemies) {
      e.mixer.update(dt);
      if (e.dead) {
        e.respawn -= dt;
        if (e.respawn <= 0) {
          e.dead = false;
          e.hp = e.maxHp;
          e.x = e.homeX;
          e.z = e.homeZ;
          e.root.visible = true;
        }
        continue;
      }
      if (e.flash > 0) {
        e.flash -= dt;
        e.root.scale.setScalar(1 + Math.sin(e.flash * 45) * 0.09);
        if (e.flash <= 0) e.root.scale.setScalar(1);
      }
      e.x += e.vx * dt;
      e.z += e.vz * dt;
      e.vx *= Math.exp(-8 * dt);
      e.vz *= Math.exp(-8 * dt);

      const dx = px - e.x;
      const dz = pz - e.z;
      const dist = Math.hypot(dx, dz);
      let wantAnim = 'SpiderArmature|Spider_Idle';
      if (dist < 4.8 && dist > 1.7) {
        e.x += (dx / dist) * 1.45 * dt;
        e.z += (dz / dist) * 1.25 * dt;
        e.root.rotation.y = Math.atan2(dx, dz);
        wantAnim = 'SpiderArmature|Spider_Walk';
      } else {
        e.root.rotation.y = Math.atan2(dx, dz);
      }
      e.warnTimer = (e.warnTimer + dt * 0.45) % 1.0;
      const cl = clampCourtyard(e.x, e.z);
      e.x = cl.x;
      e.z = cl.z;
      e.root.position.set(e.x, 0, e.z);
      if (e.curAnim !== wantAnim) {
        const prevA = e.actions.get(e.curAnim);
        const nextA = e.actions.get(wantAnim);
        if (nextA) {
          nextA.reset().play();
          if (prevA) nextA.crossFadeFrom(prevA, 0.14, false);
          e.curAnim = wantAnim;
        }
      }
    }

    // Collect loot beams
    for (let i = loots.length - 1; i >= 0; i--) {
      const l = loots[i];
      l.age += dt;
      if (l.age > 0.5 && Math.hypot(l.x - px, l.z - pz) < 1.15) {
        loots.splice(i, 1);
        swapGear();
        showToast(`🎁 拾取並裝備【${l.name}】！`);
      }
    }

    // Update flying golden talisman projectiles
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      let hitE: Enemy3D | null = null;
      for (const e of enemies) {
        if (!e.dead && Math.hypot(e.x - b.x, e.z - b.z) < 0.95) {
          hitE = e;
          break;
        }
      }
      if (hitE || b.life <= 0) {
        if (hitE) {
          hitEnemy(hitE, b.damage, b.x, b.z, b.frost, b.leech);
          if (b.frost) {
            sfx.iceBurst();
            novas.push({ x: hitE.x, z: hitE.z, age: 0, dur: 0.34, maxR: 38, color: '#7dd3fc' });
          }
        }
        bolts.splice(i, 1);
      }
    }

    // === RENDER LAYER 1: 2D PAINTERLY PIXEL COURTYARD + DYNAMIC LIGHT POOLS ===
    bgCtx.drawImage(mapImg, 0, 0, VW, VH);

    // Flickering warm additive firelight & red lantern pools (Riteborn atmosphere!)
    bgCtx.save();
    bgCtx.globalCompositeOperation = 'lighter';
    const drawGlow = (gx: number, gy: number, r: number, rgba: string) => {
      const grad = bgCtx.createRadialGradient(gx, gy, 1, gx, gy, r);
      grad.addColorStop(0, rgba);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      bgCtx.fillStyle = grad;
      bgCtx.fillRect(gx - r, gy - r, r * 2, r * 2);
    };
    const bf = worldToPx(bonfireWorld.x, 0.2, bonfireWorld.z);
    drawGlow(bf.px, bf.py, 58 + flicker * 14, `rgba(255, 138, 42, ${0.24 + flicker * 0.08})`);
    drawGlow(54, 94, 42 - flicker * 8, 'rgba(255, 118, 32, 0.22)');
    // Warm red lantern string glow across tea house
    for (const [lx, ly] of [
      [165, 38],
      [205, 36],
      [373, 110],
      [402, 128],
      [457, 146],
    ]) {
      drawGlow(lx, ly, 26 + Math.sin(tSec * 2.5 + lx) * 3, 'rgba(255, 160, 62, 0.14)');
    }
    bgCtx.restore();

    // Draw soft painterly ground contact shadows under hero and living enemies (grounds 3D actors onto wet flagstones!)
    bgCtx.save();
    const hpPx = worldToPx(px, 0.02, pz);
    bgCtx.fillStyle = 'rgba(10, 9, 20, 0.52)';
    bgCtx.beginPath();
    bgCtx.ellipse(hpPx.px, hpPx.py + 1, 13, 6.5, 0, 0, Math.PI * 2);
    bgCtx.fill();

    for (const e of enemies) {
      if (e.dead) continue;
      const ep = worldToPx(e.x, 0.04, e.z);
      bgCtx.fillStyle = 'rgba(10, 9, 20, 0.48)';
      bgCtx.beginPath();
      bgCtx.ellipse(ep.px, ep.py + 1, 17, 8.5, 0, 0, Math.PI * 2);
      bgCtx.fill();
      bgCtx.strokeStyle = `rgba(251, 146, 60, ${0.32 + Math.sin(tSec * 4 + e.id) * 0.14})`;
      bgCtx.lineWidth = 1.2;
      bgCtx.beginPath();
      bgCtx.ellipse(ep.px, ep.py, 19, 10, 0, 0, Math.PI * 2);
      bgCtx.stroke();
    }
    bgCtx.restore();

    // === RENDER LAYER 2: 3D-TO-PIXEL HERO & ENEMIES ===
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(postScene, postCam);

    // === RENDER LAYER 3: CRISP PIXEL VFX, LOOT BEAMS, SWORD ARCS, TALISMANS, PETALS ===
    fxCtx.clearRect(0, 0, VW, VH);

    // Ground aim reticle
    if (pointerAimActive && !pointerOverHud) {
      const rp = worldToPx(aimX, 0.05, aimZ);
      fxCtx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
      fxCtx.lineWidth = 1;
      fxCtx.beginPath();
      fxCtx.ellipse(rp.px, rp.py, 8, 4.5, 0, 0, Math.PI * 2);
      fxCtx.stroke();
    }

    // Glowing Riteborn Loot Beams!
    for (const l of loots) {
      const lp = worldToPx(l.x, 0.05, l.z);
      const isLeg = l.rarity === 'legendary';
      const beamH = isLeg ? 115 : 80;
      const colMain = isLeg ? '255, 92, 56' : '250, 214, 78';
      const pulse = 0.8 + Math.sin(tSec * 4.5 + l.id) * 0.2;

      // Ground reflection pool
      const rg = fxCtx.createRadialGradient(lp.px, lp.py, 1, lp.px, lp.py, isLeg ? 18 : 13);
      rg.addColorStop(0, `rgba(${colMain}, ${0.58 * pulse})`);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      fxCtx.fillStyle = rg;
      fxCtx.fillRect(lp.px - 20, lp.py - 12, 40, 24);

      // Vertical luminous beam
      const bgGrad = fxCtx.createLinearGradient(lp.px, lp.py, lp.px, lp.py - beamH);
      bgGrad.addColorStop(0, `rgba(255, 250, 220, ${0.88 * pulse})`);
      bgGrad.addColorStop(0.25, `rgba(${colMain}, ${0.7 * pulse})`);
      bgGrad.addColorStop(1, `rgba(${colMain}, 0)`);
      fxCtx.fillStyle = bgGrad;
      fxCtx.fillRect(Math.round(lp.px - (isLeg ? 2.5 : 2)), Math.round(lp.py - beamH), isLeg ? 5 : 4, beamH);

      // Sparkling item icon pixel at base
      fxCtx.fillStyle = isLeg ? '#ffedd5' : '#fef9c3';
      fxCtx.fillRect(Math.round(lp.px - 3), Math.round(lp.py - 3), 6, 4);
    }

    // Enemy HP bars (compact pixel bars)
    for (const e of enemies) {
      if (e.dead) continue;
      const ep = worldToPx(e.x, 1.15, e.z);
      fxCtx.fillStyle = 'rgba(14, 12, 22, 0.85)';
      fxCtx.fillRect(Math.round(ep.px - 13), Math.round(ep.py - 4), 26, 4);
      fxCtx.fillStyle = '#ef4444';
      fxCtx.fillRect(Math.round(ep.px - 12), Math.round(ep.py - 3), Math.round(24 * (e.hp / e.maxHp)), 2);
    }

    // Sweeping Two-Layer Luminous Jade-Gold Crescent Sword Waves!
    for (let i = slashes.length - 1; i >= 0; i--) {
      const s = slashes[i];
      s.age += dt;
      const k = s.age / s.dur;
      if (k >= 1) {
        slashes.splice(i, 1);
        continue;
      }
      const sp = worldToPx(s.x, 0.9, s.z);
      const sx = Math.sin(s.angle);
      const sy = Math.cos(s.angle) * 0.62;
      const screenAng = Math.atan2(sy, sx);
      const rad = (s.heavy ? 32 : 24) + k * 18;
      fxCtx.save();
      fxCtx.translate(sp.px, sp.py);
      fxCtx.scale(1, 0.66);
      // Outer jade/amber spiritual energy halo
      fxCtx.strokeStyle = s.heavy
        ? `rgba(251, 191, 36, ${(1 - k) * 0.55})`
        : `rgba(52, 211, 153, ${(1 - k) * 0.55})`;
      fxCtx.lineWidth = s.heavy ? 12 * (1 - k * 0.35) : 9 * (1 - k * 0.35);
      fxCtx.beginPath();
      fxCtx.arc(0, 0, rad, screenAng - 1.05, screenAng + 1.05);
      fxCtx.stroke();
      // Razor-sharp glowing inner blade edge
      fxCtx.strokeStyle = s.heavy
        ? `rgba(255, 251, 220, ${(1 - k) * 0.96})`
        : `rgba(167, 243, 208, ${(1 - k) * 0.95})`;
      fxCtx.lineWidth = s.heavy ? 4 * (1 - k * 0.4) : 3 * (1 - k * 0.4);
      fxCtx.beginPath();
      fxCtx.arc(0, 0, rad + 1.5, screenAng - 0.92, screenAng + 0.92);
      fxCtx.stroke();
      fxCtx.restore();
    }

    // Flying Golden Paper Talismans (東方符咒飛刃 — always golden paper with vermilion seal + frost rim if linked!)
    for (const b of bolts) {
      const bp = worldToPx(b.x, 0.95, b.z);
      const ang = Math.atan2(b.vz * 0.62, b.vx);
      fxCtx.save();
      fxCtx.translate(bp.px, bp.py);
      fxCtx.rotate(ang);
      // Luminous energy halo (icy cyan outer glow when Frost Chain linked, warm gold otherwise)
      fxCtx.fillStyle = b.frost ? 'rgba(56, 189, 248, 0.42)' : 'rgba(251, 191, 36, 0.45)';
      fxCtx.fillRect(-8, -5.5, 16, 11);
      // Crisp glowing golden talisman paper card
      fxCtx.fillStyle = '#fef08a';
      fxCtx.fillRect(-5.5, -3, 11, 6);
      // Vermilion Taoist cinnabar seal runes
      fxCtx.fillStyle = '#dc2626';
      fxCtx.fillRect(-3, -1, 2, 2);
      fxCtx.fillRect(0.5, -1.5, 2.5, 3);
      fxCtx.restore();
    }

    // Frost/Golden Nova shockwave rings
    for (let i = novas.length - 1; i >= 0; i--) {
      const n = novas[i];
      n.age += dt;
      const k = n.age / n.dur;
      if (k >= 1) {
        novas.splice(i, 1);
        continue;
      }
      const np = worldToPx(n.x, 0.1, n.z);
      fxCtx.strokeStyle = n.color;
      fxCtx.globalAlpha = (1 - k) * 0.85;
      fxCtx.lineWidth = 2;
      fxCtx.beginPath();
      fxCtx.ellipse(np.px, np.py, n.maxR * k, n.maxR * k * 0.56, 0, 0, Math.PI * 2);
      fxCtx.stroke();
      fxCtx.globalAlpha = 1;
    }

    // Hit sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 90 * dt;
      fxCtx.fillStyle = sp.color;
      fxCtx.globalAlpha = 1 - sp.life / sp.maxLife;
      fxCtx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.size, sp.size);
      fxCtx.globalAlpha = 1;
    }

    // Ambient falling pink cherry blossoms & rising bonfire embers
    for (const a of ambients) {
      a.x += (a.vx + Math.sin(tSec * 2.2 + a.phase) * 5) * dt;
      a.y += a.vy * dt;
      if (a.kind === 'petal') {
        if (a.x > VW + 4 || a.y > VH + 4) {
          a.x = Math.random() * VW - 40;
          a.y = -4;
        }
        fxCtx.fillStyle = 'rgba(251, 207, 232, 0.82)';
        fxCtx.fillRect(Math.round(a.x), Math.round(a.y), 2, 1.5);
      } else {
        if (a.y < bf.py - 46) {
          a.x = bf.px + (Math.random() - 0.5) * 12;
          a.y = bf.py - 4;
        }
        fxCtx.fillStyle = 'rgba(253, 224, 71, 0.9)';
        fxCtx.fillRect(Math.round(a.x), Math.round(a.y), 1.5, 1.5);
      }
    }

    // Floating pixel damage numbers
    fxCtx.font = 'bold 10px monospace';
    fxCtx.textAlign = 'center';
    for (let i = floatDmgs.length - 1; i >= 0; i--) {
      const f = floatDmgs[i];
      f.age += dt;
      if (f.age >= f.dur) {
        floatDmgs.splice(i, 1);
        continue;
      }
      f.yOff += dt * 1.3;
      const fp = worldToPx(f.x, f.yOff, f.z);
      fxCtx.globalAlpha = 1 - Math.pow(f.age / f.dur, 1.5);
      fxCtx.fillStyle = '#0c0a14';
      fxCtx.fillText(f.text, Math.round(fp.px + 1), Math.round(fp.py + 1));
      fxCtx.fillStyle = f.color;
      fxCtx.fillText(f.text, Math.round(fp.px), Math.round(fp.py));
      fxCtx.globalAlpha = 1;
    }
  }

  requestAnimationFrame(frame);
}

bootstrap().catch((err) => {
  console.error(err);
  const el = document.getElementById('loading-screen');
  if (el) el.innerHTML = `<div class="load-title">載入錯誤</div><div class="load-sub">${String(err)}</div>`;
});
