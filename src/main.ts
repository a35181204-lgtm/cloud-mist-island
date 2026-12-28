import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PixelMode, PixelPipeline, TimeOfDay } from './pixelPipeline';
import {
  FairytaleHero,
  Gender,
  HAIR_COLORS,
  HAIR_STYLES,
  HairStyleId,
  JOB_DEFS,
  JobClass,
  NOVICE_WEAPONS,
  NoviceWeaponId,
} from './heroRig';
import { EnemyUnit, FairytaleWorld } from './fairytaleWorld';
import { sfx } from './sfx';
import './style.css';

interface Projectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  speed: number;
  life: number;
  damage: number;
  iceChain: boolean;
  leech: boolean;
  color: string;
}

interface SlashVFX {
  mesh: THREE.Mesh;
  age: number;
  duration: number;
  baseScale: number;
}

interface FloatText {
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
  age: number;
  duration: number;
}

interface ParticlePiece {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  gravity: number;
  age: number;
  duration: number;
}

async function bootstrap(): Promise<void> {
  const app = document.getElementById('app')!;
  app.innerHTML = `
    <div id="stage"></div>
    <div id="overlay-layer"></div>

    <div id="loading-screen">
      <div class="load-title">雲霧島之歌 · 270p 經典明亮奇幻 ARPG</div>
      <div class="load-sub">正在載入 Q 版 3 頭身全職業模型（初心者／劍士／法師／刺客／牧師）與童話廣場...</div>
    </div>

    <div id="hud-top">
      <div class="hud-panel">
        <button class="pill-btn active" id="btn-creator">🎨 創角／轉職 (C)</button>
        <span class="status-chip" id="hero-status">初心者（女）<em>移動速度 +0.1%</em></span>
      </div>
      <div class="hud-panel">
        <span class="hud-label">畫質</span>
        <button class="pill-btn active" data-px="270p">270p 復古</button>
        <button class="pill-btn" data-px="360p">360p 精緻</button>
        <button class="pill-btn" data-px="hd">HD 3D</button>
        <span class="hud-label">天色</span>
        <button class="pill-btn active" data-tod="day">☀️</button>
        <button class="pill-btn" data-tod="sunset">🌇</button>
        <button class="pill-btn" data-tod="night">🌙</button>
        <button class="pill-btn" id="btn-zoom">拉近檢視</button>
        <button class="pill-btn" id="btn-mute">🔊</button>
      </div>
    </div>

    <aside id="creator-drawer">
      <div class="drawer-header">
        <span class="drawer-title">✨ 創角外觀 ＆ 職業轉職</span>
        <button class="drawer-close" id="btn-drawer-close" title="收合 (C)">×</button>
      </div>

      <div>
        <div class="sec-title">性別體型</div>
        <div class="btn-row">
          <button class="choice-btn" data-gender="male">♂ 男生版</button>
          <button class="choice-btn active" data-gender="female">♀ 女生版</button>
        </div>
      </div>

      <div>
        <div class="sec-title">階段轉職（全職業獨立配色＋專屬技能）</div>
        <div class="job-grid">
          ${JOB_DEFS.map(
            (j) =>
              `<button class="choice-btn ${j.id === 'novice' ? 'active' : ''}" data-job="${j.id}">${j.label}</button>`
          ).join('')}
        </div>
      </div>

      <div id="novice-weapon-section">
        <div class="sec-title">初心者趣味彩蛋武器</div>
        <div class="btn-row">
          ${NOVICE_WEAPONS.map(
            (w) =>
              `<button class="choice-btn ${w.id === 'pillow' ? 'active' : ''}" data-nweapon="${w.id}">${w.label}</button>`
          ).join('')}
        </div>
      </div>

      <div>
        <div class="sec-title">6 款彩蛋髮型（無害趣味詞條）</div>
        <div class="hair-grid">
          ${HAIR_STYLES.map(
            (h) =>
              `<button class="choice-btn ${h.id === 'twintails' ? 'active' : ''}" data-hair="${h.id}">${h.label}</button>`
          ).join('')}
        </div>
      </div>

      <div class="hair-bonus-card" id="hair-bonus-box">
        <strong>活力雙馬尾</strong>：移動速度 +0.1%<br />
        雙尾空氣力學微幅加速！
      </div>

      <div>
        <div class="sec-title">8 色童話染髮盤</div>
        <div class="swatch-row">
          ${HAIR_COLORS.map(
            (c) =>
              `<button class="swatch ${c.hex === '#8c5230' ? 'active' : ''}" data-hcolor="${c.hex}" title="${c.label}" style="background:${c.hex}"></button>`
          ).join('')}
        </div>
      </div>
    </aside>

    <div id="toast"></div>

    <div id="hint-chip">WASD 移動 · 左鍵連斬（輸入緩衝）· Space/右鍵 360° 翻滾取消後搖 · Q 職業技 · E 切換武器／帽子 · C 開關創角面板</div>

    <div id="hud-bottom">
      <div class="vital-col">
        <div class="vital-bar">
          <div class="vital-fill hp" id="hp-fill" style="width: 100%"></div>
          <span class="vital-text" id="hp-text">HP 100 / 100</span>
        </div>
        <div class="vital-bar">
          <div class="vital-fill mp" id="mp-fill" style="width: 100%"></div>
          <span class="vital-text" id="mp-text">MP 100 / 100</span>
        </div>
      </div>

      <div class="divider"></div>

      <button class="skill-btn" id="act-attack"><span class="skill-key">左鍵</span><span class="skill-name" id="lbl-attack">新手連敲</span></button>
      <button class="skill-btn" id="act-dodge"><span class="skill-key">Space</span><span class="skill-name">翻滾取消</span></button>
      <button class="skill-btn" id="act-skill"><span class="skill-key">Q</span><span class="skill-name" id="lbl-skill">全力揮擊</span></button>
      <button class="skill-btn" id="act-equip"><span class="skill-key">E</span><span class="skill-name">換裝／帽</span></button>

      <div class="divider"></div>

      <div class="gem-group">
        <span class="gem-title">PoE 輔助寶石</span>
        <button class="gem-socket on green" data-gem="multishot"><span class="dot"></span>1 多重投射</button>
        <button class="gem-socket on blue" data-gem="iceChain"><span class="dot"></span>2 連鎖冰爆</button>
        <button class="gem-socket purple" data-gem="leech"><span class="dot"></span>3 吸血光環</button>
      </div>
    </div>
  `;

  const stage = document.getElementById('stage')!;
  const overlay = document.getElementById('overlay-layer')!;
  const loadingScreen = document.getElementById('loading-screen')!;
  const toastEl = document.getElementById('toast')!;
  const drawerEl = document.getElementById('creator-drawer')!;
  const btnCreator = document.getElementById('btn-creator')!;
  const heroStatusEl = document.getElementById('hero-status')!;
  const hairBonusBox = document.getElementById('hair-bonus-box')!;
  const noviceWeaponSec = document.getElementById('novice-weapon-section')!;
  const lblAttack = document.getElementById('lbl-attack')!;
  const lblSkill = document.getElementById('lbl-skill')!;
  const hpFill = document.getElementById('hp-fill')!;
  const hpText = document.getElementById('hp-text')!;
  const mpFill = document.getElementById('mp-fill')!;
  const mpText = document.getElementById('mp-text')!;

  const pipeline = new PixelPipeline(stage);
  const scene = new THREE.Scene();
  const world = new FairytaleWorld(scene);
  const loader = new GLTFLoader();

  const hero = new FairytaleHero();
  scene.add(hero.root);

  await Promise.all([world.loadProps(loader), hero.load(loader)]);

  // Ground aim reticle
  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.3, 0.42, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  reticle.position.y = 0.05;
  reticle.visible = false;
  scene.add(reticle);

  // Game state
  let closeUp = false;
  const playerPos = new THREE.Vector3(0.4, 0, 1.4);
  let hp = 100;
  const maxHp = 100;
  let mp = 100;
  const maxMp = 100;

  // Fluid ARPG combat state (Roll-Cancel + Input Buffering + Micro-Lunge!)
  let dodgeTimer = 0;
  let dodgeDuration = 0.4;
  const dodgeDir = new THREE.Vector3(0, 0, 1);
  let attackCooldown = 0;
  let skillCooldown = 0;
  let attackBufferTimer = 0;
  let attackBufferForceCursor = false;
  let lungeTimer = 0;
  const lungeDir = new THREE.Vector3();

  let pointerAimActive = false;
  let pointerOverHud = false;
  let shakeTimer = 0;
  let shakeMag = 0;
  let hitStop = 0;
  let toastTimer = 0;

  const gems = {
    multishot: true,
    iceChain: true,
    leech: false,
  };

  const keys = new Set<string>();
  const mouseNdc = new THREE.Vector2(0, 0);
  const aimWorld = new THREE.Vector3(2, 0, 1.4);
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  const projectiles: Projectile[] = [];
  const slashes: SlashVFX[] = [];
  const particles: ParticlePiece[] = [];
  const floatTexts: FloatText[] = [];

  function showToast(msg: string): void {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    toastTimer = 2.6;
  }

  function updateVitals(): void {
    hpFill.style.width = `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%`;
    hpText.textContent = `HP ${Math.round(hp)} / ${maxHp}`;
    mpFill.style.width = `${Math.max(0, Math.min(100, (mp / maxMp) * 100))}%`;
    mpText.textContent = `MP ${Math.round(mp)} / ${maxMp}`;
  }

  function refreshCreatorUI(): void {
    const jDef = hero.getJobDef();
    const hDef = hero.getHairDef();
    const gLabel = hero.gender === 'female' ? '女' : '男';
    heroStatusEl.innerHTML = `${jDef.label}（${gLabel}）<em>${hDef.bonus}</em>`;
    hairBonusBox.innerHTML = `<strong>${hDef.label}</strong>：${hDef.bonus}<br />${hDef.flavor}`;
    lblAttack.textContent = jDef.attackName;
    lblSkill.textContent = jDef.skillName;
    noviceWeaponSec.style.display = hero.job === 'novice' ? 'block' : 'none';

    document.querySelectorAll<HTMLButtonElement>('[data-gender]').forEach((b) => {
      b.classList.toggle('active', b.dataset.gender === hero.gender);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-job]').forEach((b) => {
      b.classList.toggle('active', b.dataset.job === hero.job);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-hair]').forEach((b) => {
      b.classList.toggle('active', b.dataset.hair === hero.hairStyle);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-nweapon]').forEach((b) => {
      b.classList.toggle('active', b.dataset.nweapon === hero.noviceWeapon);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-hcolor]').forEach((b) => {
      b.classList.toggle('active', b.dataset.hcolor === hero.hairColorHex);
    });
  }

  function spawnFloatText(pos: THREE.Vector3, text: string, kind: 'normal' | 'crit' | 'heal' | 'ice' = 'normal'): void {
    const el = document.createElement('div');
    el.className = `float-dmg ${kind === 'normal' ? '' : kind}`;
    el.textContent = text;
    overlay.appendChild(el);
    floatTexts.push({
      el,
      worldPos: pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 1.5, 0)),
      age: 0,
      duration: 0.78,
    });
  }

  function spawnDust(pos: THREE.Vector3, count = 4, color = '#f5eedc'): void {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.18, 0.18),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })
      );
      m.position.set(pos.x + (Math.random() - 0.5) * 0.5, 0.18, pos.z + (Math.random() - 0.5) * 0.5);
      scene.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 2.4, 1.5 + Math.random() * 1.4, (Math.random() - 0.5) * 2.4),
        rotVel: new THREE.Vector3(3, 3, 3),
        gravity: 4.6,
        age: 0,
        duration: 0.36,
      });
    }
  }

  /**
   * Fluffy white feather burst when swinging or hitting with the Novice White Pillow!
   */
  function spawnFeathers(pos: THREE.Vector3, count = 10): void {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.05, 0.1),
        new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? '#e0f2fe' : '#ffffff', transparent: true, opacity: 0.95 })
      );
      m.position.set(pos.x + (Math.random() - 0.5) * 0.7, 0.9 + Math.random() * 0.5, pos.z + (Math.random() - 0.5) * 0.7);
      scene.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 3.8, 2.0 + Math.random() * 1.8, (Math.random() - 0.5) * 3.8),
        rotVel: new THREE.Vector3(5 * (Math.random() - 0.5), 6 * (Math.random() - 0.5), 5 * (Math.random() - 0.5)),
        gravity: 1.65, // feathers float down gently!
        age: 0,
        duration: 0.85,
      });
    }
  }

  function spawnJobBeam(pos: THREE.Vector3, colorHex: string): void {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.85, 7.5, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.set(pos.x, 3.75, pos.z);
    scene.add(beam);
    slashes.push({ mesh: beam, age: 0, duration: 0.55, baseScale: 1.0 });
    spawnRingNova(pos, colorHex, 2.3);
  }

  function spawnSlashArc(origin: THREE.Vector3, angle: number, heavy: boolean, color: string): void {
    const geo = new THREE.RingGeometry(
      heavy ? 0.85 : 0.62,
      heavy ? 2.05 : 1.55,
      16,
      1,
      -Math.PI * 0.44,
      Math.PI * 0.88
    );
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(origin.x, 0.92, origin.z);
    mesh.rotation.y = angle - Math.PI * 0.5;
    scene.add(mesh);
    slashes.push({ mesh, age: 0, duration: heavy ? 0.24 : 0.16, baseScale: heavy ? 1.15 : 1.0 });
  }

  function spawnRingNova(origin: THREE.Vector3, color: string, radius = 2.6): void {
    const geo = new THREE.RingGeometry(0.28, radius, 24).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(origin.x, 0.2, origin.z);
    scene.add(mesh);
    slashes.push({ mesh, age: 0, duration: 0.3, baseScale: 1.0 });
  }

  function getCastAngle(forceCursor: boolean): number {
    if (forceCursor || (pointerAimActive && !pointerOverHud)) {
      const toAim = aimWorld.clone().sub(playerPos).setY(0);
      if (toAim.lengthSq() > 0.04) {
        return Math.atan2(toAim.x, toAim.z);
      }
    }
    const mv = getMoveVector();
    if (mv.lengthSq() > 0.01) {
      return Math.atan2(mv.x, mv.z);
    }
    return hero.facingAngle;
  }

  function damageEnemy(enemy: EnemyUnit, amount: number, fromPos: THREE.Vector3, isIce = false, leech = false): void {
    if (enemy.dead) return;
    const isCrit = Math.random() < (hero.job === 'assassin' ? 0.42 : 0.25);
    const dmg = Math.round(amount * (isCrit ? 1.55 : 1.0));
    enemy.hp -= dmg;
    enemy.flashTimer = 0.16;
    const push = enemy.pos.clone().sub(fromPos).setY(0);
    if (push.lengthSq() > 0.001) push.normalize();
    enemy.vel.addScaledVector(push, isCrit ? 7.6 : 5.2);

    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    enemy.hpFill.scale.x = Math.max(0.001, ratio);
    enemy.hpFill.position.x = -(1 - ratio) * 0.535;

    if (hero.job === 'novice' && hero.noviceWeapon === 'pillow') {
      sfx.pillowPoof();
      spawnFeathers(enemy.pos, 10);
    } else if (hero.job === 'novice' && hero.noviceWeapon === 'pan') {
      sfx.panBonk();
      spawnDust(enemy.pos, 6, '#fde047');
    } else {
      sfx.hit(isCrit);
    }
    spawnFloatText(enemy.pos, isCrit ? `${dmg}!` : `${dmg}`, isIce ? 'ice' : isCrit ? 'crit' : 'normal');

    if (leech && hp < maxHp) {
      const healAmt = Math.max(4, Math.round(dmg * 0.22));
      hp = Math.min(maxHp, hp + healAmt);
      updateVitals();
      spawnFloatText(playerPos, `+${healAmt} HP`, 'heal');
    }

    if (enemy.hp <= 0) {
      enemy.dead = true;
      enemy.root.visible = false;
      enemy.respawnTimer = 6.5;
      spawnDust(enemy.pos, 8, '#fde68a');
      const drop = world.spawnLoot(enemy.pos);
      sfx.lootChime(drop.rarity === 'legendary');
      showToast(`✨ 擊敗 ${enemy.name}！掉落【${drop.label}】（走過去撿取）`);
    }
  }

  function fireBolt(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    damage: number,
    iceChain: boolean,
    leech: boolean,
    color: string,
    speed = 15.0
  ): void {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.position.set(origin.x + dir.x * 0.7, 1.0, origin.z + dir.z * 0.7);
    scene.add(mesh);
    projectiles.push({
      mesh,
      pos: mesh.position.clone(),
      dir: dir.clone().normalize(),
      speed,
      life: 1.35,
      damage,
      iceChain,
      leech,
      color,
    });
  }

  function executeBasicAttack(forceCursor: boolean): void {
    const angle = getCastAngle(forceCursor);
    hero.setFacing(angle, 1, true);
    const res = hero.playAttack();
    attackCooldown = res.duration * 0.68;

    const fwd = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));

    if (res.ranged) {
      const color = hero.job === 'cleric' ? '#fde047' : '#a78bfa';
      sfx.fireball();
      fireBolt(playerPos, fwd, 26, false, gems.leech, color, 15.5);
      return;
    }

    // Crisp melee micro-lunge forward!
    lungeDir.copy(fwd);
    lungeTimer = 0.08;

    const slashColor =
      hero.job === 'assassin'
        ? '#34d399'
        : hero.job === 'novice' && hero.noviceWeapon === 'pillow'
          ? '#ffffff'
          : res.heavy
            ? '#fbbf24'
            : '#fef08a';
    spawnSlashArc(playerPos, angle, res.heavy, slashColor);

    if (hero.job === 'novice' && hero.noviceWeapon === 'pillow') {
      sfx.pillowPoof();
      spawnFeathers(playerPos.clone().addScaledVector(fwd, 0.9), 7);
    } else {
      sfx.slash(res.heavy);
    }

    let hitAny = false;
    for (const enemy of world.enemies) {
      if (enemy.dead) continue;
      const diff = enemy.pos.clone().sub(playerPos).setY(0);
      const dist = diff.length();
      if (dist <= (res.heavy ? 3.5 : 3.0)) {
        const dot = dist < 0.8 ? 1 : diff.normalize().dot(fwd);
        if (dot > 0.12 || res.heavy) {
          damageEnemy(enemy, res.heavy ? 36 : 24, playerPos, false, gems.leech);
          hitAny = true;
        }
      }
    }
    if (hitAny) {
      hitStop = res.heavy ? 0.038 : 0.02;
      shakeTimer = 0.11;
      shakeMag = res.heavy ? 0.2 : 0.11;
    }
  }

  function requestBasicAttack(forceCursor = true): void {
    if (dodgeTimer > 0) return;
    if (attackCooldown > 0) {
      // Input Buffering: remember attack press up to 0.18s early so combos chain with zero dropped clicks!
      attackBufferTimer = 0.18;
      attackBufferForceCursor = forceCursor;
      return;
    }
    executeBasicAttack(forceCursor);
  }

  function triggerClassSkill(forceCursor = false): void {
    if (skillCooldown > 0 || dodgeTimer > 0) return;
    if (mp < 14) {
      showToast('魔力恢復中...');
      return;
    }
    mp = Math.max(0, mp - 14);
    updateVitals();

    const angle = getCastAngle(forceCursor);
    hero.setFacing(angle, 1, true);
    hero.playSkillCast();
    skillCooldown = 0.52;

    if (hero.job === 'swordsman') {
      // 聖輝旋風斬 — 360° melee nova + PoE support gems!
      sfx.slash(true);
      const ringColor = gems.iceChain ? '#38bdf8' : '#fbbf24';
      spawnRingNova(playerPos, ringColor, gems.multishot ? 3.8 : 3.0);
      if (gems.multishot) {
        for (const a of [angle - 0.35, angle, angle + 0.35]) {
          fireBolt(playerPos, new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), 24, gems.iceChain, gems.leech, ringColor, 14);
        }
      }
      for (const e of world.enemies) {
        if (!e.dead && e.pos.distanceTo(playerPos) < (gems.multishot ? 4.0 : 3.2)) {
          damageEnemy(e, 44, playerPos, gems.iceChain, gems.leech);
        }
      }
    } else if (hero.job === 'assassin') {
      // 翡翠飛刃雨 — Rapid fan of emerald daggers!
      sfx.slash(false);
      const offsets = gems.multishot ? [-0.42, -0.21, 0, 0.21, 0.42] : [-0.14, 0.14];
      const col = gems.iceChain ? '#38bdf8' : '#34d399';
      for (const off of offsets) {
        const a = angle + off;
        fireBolt(playerPos, new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), 22, gems.iceChain, gems.leech, col, 18.5);
      }
    } else if (hero.job === 'cleric') {
      // 神聖星輝審判 — Golden sky pillars + self heal!
      sfx.holyBell();
      const healAmt = 18;
      hp = Math.min(maxHp, hp + healAmt);
      updateVitals();
      spawnFloatText(playerPos, `+${healAmt} 聖療`, 'heal');
      const fwd = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
      const targets = gems.multishot
        ? [
            playerPos.clone().addScaledVector(fwd, 3.2),
            playerPos.clone().add(new THREE.Vector3(Math.sin(angle - 0.5) * 3.2, 0, Math.cos(angle - 0.5) * 3.2)),
            playerPos.clone().add(new THREE.Vector3(Math.sin(angle + 0.5) * 3.2, 0, Math.cos(angle + 0.5) * 3.2)),
          ]
        : [playerPos.clone().addScaledVector(fwd, 3.2)];
      for (const tPos of targets) {
        spawnJobBeam(tPos, gems.iceChain ? '#7dd3fc' : '#fde047');
        for (const e of world.enemies) {
          if (!e.dead && e.pos.distanceTo(tPos) < 2.6) {
            damageEnemy(e, 38, tPos, gems.iceChain, gems.leech);
          }
        }
      }
    } else if (hero.job === 'novice') {
      // 初心者全力揮擊（枕頭會炸出漫天羽毛風暴！）
      const fwd = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
      const hitPos = playerPos.clone().addScaledVector(fwd, 1.5);
      if (hero.noviceWeapon === 'pillow') {
        sfx.pillowPoof();
        spawnFeathers(hitPos, 24);
        spawnRingNova(hitPos, '#e0f2fe', 3.0);
      } else if (hero.noviceWeapon === 'pan') {
        sfx.panBonk();
        spawnRingNova(hitPos, '#fde047', 2.8);
      } else {
        sfx.slash(true);
        spawnRingNova(hitPos, '#fbbf24', 2.6);
      }
      if (gems.multishot) {
        for (const a of [angle - 0.25, angle, angle + 0.25]) {
          fireBolt(playerPos, new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), 20, gems.iceChain, gems.leech, '#fde047', 14);
        }
      }
      for (const e of world.enemies) {
        if (!e.dead && e.pos.distanceTo(hitPos) < 3.1) {
          damageEnemy(e, 40, playerPos, gems.iceChain, gems.leech);
        }
      }
    } else {
      // 法師星光火球
      sfx.fireball();
      const angles = gems.multishot ? [angle - 0.24, angle, angle + 0.24] : [angle];
      const color = gems.iceChain ? '#38bdf8' : '#fb923c';
      for (const a of angles) {
        fireBolt(playerPos, new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), gems.multishot ? 26 : 36, gems.iceChain, gems.leech, color);
      }
    }
  }

  /**
   * Instant Roll-Cancel: interrupts ANY attack/cast recovery immediately into a crisp 360° roll!
   */
  function triggerDodge(): void {
    if (dodgeTimer > 0) return;
    attackBufferTimer = 0;
    attackCooldown = 0;
    lungeTimer = 0;

    const move = getMoveVector();
    if (move.lengthSq() > 0.01) {
      dodgeDir.copy(move).normalize();
    } else {
      const a = getCastAngle(false);
      dodgeDir.set(Math.sin(a), 0, Math.cos(a)).normalize();
    }
    const angle = Math.atan2(dodgeDir.x, dodgeDir.z);
    hero.setFacing(angle, 1, true);
    const dur = hero.playDodge();
    spawnDust(playerPos, 6, '#fef3c7');
    dodgeDuration = dur;
    dodgeTimer = dur;
    sfx.dodge();
  }

  function triggerGearVariant(): void {
    sfx.equip();
    const msg = hero.cycleGearVariant();
    spawnDust(playerPos, 6, '#fde68a');
    refreshCreatorUI();
    showToast(msg);
  }

  const ISO_UP = new THREE.Vector3(-1, 0, -1).normalize();
  const ISO_RIGHT = new THREE.Vector3(1, 0, -1).normalize();
  function getMoveVector(): THREE.Vector3 {
    const v = new THREE.Vector3();
    if (keys.has('KeyW') || keys.has('ArrowUp')) v.add(ISO_UP);
    if (keys.has('KeyS') || keys.has('ArrowDown')) v.sub(ISO_UP);
    if (keys.has('KeyD') || keys.has('ArrowRight')) v.add(ISO_RIGHT);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) v.sub(ISO_RIGHT);
    if (v.lengthSq() > 0.001) v.normalize();
    return v;
  }

  function toggleDrawer(force?: boolean): void {
    const isClosed = drawerEl.classList.contains('closed');
    const nextOpen = force !== undefined ? force : isClosed;
    drawerEl.classList.toggle('closed', !nextOpen);
    btnCreator.classList.toggle('active', nextOpen);
  }

  // Input listeners
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    if (
      e.code === 'KeyW' ||
      e.code === 'KeyA' ||
      e.code === 'KeyS' ||
      e.code === 'KeyD' ||
      e.code.startsWith('Arrow')
    ) {
      pointerAimActive = false;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      triggerDodge();
    } else if (e.code === 'KeyQ') {
      triggerClassSkill(false);
    } else if (e.code === 'KeyE') {
      triggerGearVariant();
    } else if (e.code === 'KeyC') {
      toggleDrawer();
    } else if (e.code === 'Digit1') {
      toggleGem('multishot');
    } else if (e.code === 'Digit2') {
      toggleGem('iceChain');
    } else if (e.code === 'Digit3') {
      toggleGem('leech');
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  window.addEventListener('pointermove', (e) => {
    const target = e.target as HTMLElement | null;
    const overHud = Boolean(
      target && (target.closest('#hud-top') || target.closest('#hud-bottom') || target.closest('#creator-drawer'))
    );
    pointerOverHud = overHud;
    if (overHud) {
      reticle.visible = false;
      return;
    }
    const rect = stage.getBoundingClientRect();
    mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    pointerAimActive = true;
    reticle.visible = true;
  });

  stage.addEventListener('pointerdown', (e) => {
    const rect = stage.getBoundingClientRect();
    mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    pointerOverHud = false;
    pointerAimActive = true;
    raycaster.setFromCamera(mouseNdc, pipeline.camera);
    raycaster.ray.intersectPlane(groundPlane, aimWorld);
    if (e.button === 0) requestBasicAttack(true);
    else if (e.button === 2) triggerDodge();
  });

  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  stage.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 1.1 : -1.1;
      closeUp = false;
      const cur = pipeline.camera.top - pipeline.camera.bottom + delta;
      pipeline.setZoom(cur);
    },
    { passive: false }
  );

  window.addEventListener('resize', () => {
    pipeline.resize(stage.clientWidth, stage.clientHeight);
  });

  // Creator & HUD button bindings
  btnCreator.addEventListener('click', () => toggleDrawer());
  document.getElementById('btn-drawer-close')!.addEventListener('click', () => toggleDrawer(false));

  document.querySelectorAll<HTMLButtonElement>('[data-gender]').forEach((btn) => {
    btn.addEventListener('click', () => {
      hero.setGender(btn.dataset.gender as Gender);
      sfx.equip();
      refreshCreatorUI();
      showToast(`切換體型：${hero.gender === 'female' ? '♀ 女生版' : '♂ 男生版'}`);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-job]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextJob = btn.dataset.job as JobClass;
      hero.setJob(nextJob);
      hero.playCheer();
      const def = hero.getJobDef();
      sfx.jobAdvance();
      spawnJobBeam(playerPos, def.accent);
      refreshCreatorUI();
      showToast(`✨ 轉職成功：【${def.label}】— ${def.desc}`);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-nweapon]').forEach((btn) => {
    btn.addEventListener('click', () => {
      hero.setNoviceWeapon(btn.dataset.nweapon as NoviceWeaponId);
      const w = hero.getNoviceWeaponDef();
      if (w.id === 'pillow') {
        sfx.pillowPoof();
        spawnFeathers(playerPos, 12);
      } else if (w.id === 'pan') {
        sfx.panBonk();
      } else {
        sfx.equip();
      }
      refreshCreatorUI();
      showToast(`裝備新手彩蛋武器：【${w.label}】— ${w.flavor}`);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-hair]').forEach((btn) => {
    btn.addEventListener('click', () => {
      hero.setHairStyle(btn.dataset.hair as HairStyleId);
      const h = hero.getHairDef();
      sfx.equip();
      spawnDust(playerPos, 5, hero.hairColorHex);
      refreshCreatorUI();
      showToast(`換髮型：【${h.label}】(${h.bonus})`);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-hcolor]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const hex = btn.dataset.hcolor!;
      hero.setHairColor(hex);
      sfx.equip();
      refreshCreatorUI();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-px]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.px as PixelMode;
      pipeline.setMode(m);
      document.querySelectorAll<HTMLButtonElement>('[data-px]').forEach((b) => b.classList.toggle('active', b === btn));
      showToast(m === 'hd' ? '切換：HD 3D 原圖' : `切換：${m} 3D 轉像素渲染`);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-tod]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tod = btn.dataset.tod as TimeOfDay;
      world.setTimeOfDay(tod);
      pipeline.setTimePalette(tod);
      document.querySelectorAll<HTMLButtonElement>('[data-tod]').forEach((b) => b.classList.toggle('active', b === btn));
      const names = { day: '☀️ 明亮童話白晝', sunset: '🌇 黃昏暖霞小鎮', night: '🌙 星空燈籠篝火夜' };
      showToast(`切換天色：${names[tod]}`);
    });
  });

  const btnZoom = document.getElementById('btn-zoom')!;
  btnZoom.addEventListener('click', () => {
    closeUp = !closeUp;
    pipeline.setZoom(closeUp ? 7.8 : 12.6);
    btnZoom.classList.toggle('active', closeUp);
    btnZoom.textContent = closeUp ? '恢復視野' : '拉近檢視';
  });

  const btnMute = document.getElementById('btn-mute')!;
  btnMute.addEventListener('click', () => {
    sfx.muted = !sfx.muted;
    btnMute.textContent = sfx.muted ? '🔇' : '🔊';
  });

  document.getElementById('act-attack')!.addEventListener('click', () => requestBasicAttack(false));
  document.getElementById('act-dodge')!.addEventListener('click', triggerDodge);
  document.getElementById('act-skill')!.addEventListener('click', () => triggerClassSkill(false));
  document.getElementById('act-equip')!.addEventListener('click', triggerGearVariant);

  function toggleGem(key: keyof typeof gems): void {
    gems[key] = !gems[key];
    const btn = document.querySelector<HTMLButtonElement>(`[data-gem="${key}"]`);
    if (btn) btn.classList.toggle('on', gems[key]);
    sfx.equip();
    const names = { multishot: '多重投射', iceChain: '連鎖冰爆', leech: '吸血光環' };
    showToast(`PoE 輔助寶石【${names[key]}】已${gems[key] ? '鑲嵌啟用' : '拔除'}`);
  }

  document.querySelectorAll<HTMLButtonElement>('[data-gem]').forEach((btn) => {
    btn.addEventListener('click', () => toggleGem(btn.dataset.gem as keyof typeof gems));
  });

  const tmpProj = new THREE.Vector3();
  function projectToScreen(pos: THREE.Vector3): { x: number; y: number } {
    tmpProj.copy(pos).project(pipeline.camera);
    return {
      x: (tmpProj.x * 0.5 + 0.5) * stage.clientWidth,
      y: (-tmpProj.y * 0.5 + 0.5) * stage.clientHeight,
    };
  }

  refreshCreatorUI();
  hero.root.position.copy(playerPos);
  pipeline.followTarget(playerPos, 1);
  loadingScreen.classList.add('hidden');
  showToast('270p 經典明亮奇幻版已就緒！試試左側創角髮型、枕頭揮擊與四大職業轉職！');

  let prevTime = performance.now();
  let runDustTimer = 0;

  function frame(now: number): void {
    requestAnimationFrame(frame);
    const rawDt = Math.min(0.05, (now - prevTime) / 1000);
    prevTime = now;

    if (hitStop > 0) {
      hitStop -= rawDt;
      pipeline.render(scene);
      return;
    }

    const dt = rawDt;
    const elapsed = now * 0.001;

    if (mp < maxMp) {
      mp = Math.min(maxMp, mp + dt * 12);
      updateVitals();
    }

    if (attackCooldown > 0) attackCooldown -= dt;
    if (skillCooldown > 0) skillCooldown -= dt;

    // Input buffer drain: automatically fire queued combo hit the instant cooldown clears!
    if (attackBufferTimer > 0) {
      attackBufferTimer -= dt;
      if (attackCooldown <= 0 && dodgeTimer <= 0) {
        attackBufferTimer = 0;
        executeBasicAttack(attackBufferForceCursor);
      }
    }

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.classList.remove('show');
    }

    if (!pointerOverHud) {
      raycaster.setFromCamera(mouseNdc, pipeline.camera);
      if (raycaster.ray.intersectPlane(groundPlane, aimWorld)) {
        reticle.position.set(aimWorld.x, 0.05, aimWorld.z);
        reticle.rotation.z = elapsed * 1.4;
      }
    }

    if (dodgeTimer > 0) {
      dodgeTimer = Math.max(0, dodgeTimer - dt);
      const t = 1 - dodgeTimer / Math.max(0.01, dodgeDuration);
      const rollSpeed = 12.6 * Math.sin(Math.min(1, t) * Math.PI * 0.85 + 0.15);
      playerPos.addScaledVector(dodgeDir, rollSpeed * dt);
      world.resolveCollisions(playerPos, 0.58);
      if (Math.random() < dt * 22) spawnDust(playerPos, 1, '#f3ebd8');
    } else if (lungeTimer > 0) {
      lungeTimer -= dt;
      playerPos.addScaledVector(lungeDir, 3.2 * dt);
      world.resolveCollisions(playerPos, 0.58);
    } else {
      const move = getMoveVector();
      const moving = move.lengthSq() > 0.01;
      if (moving && !hero.isBusy) {
        const moveSpd = hero.job === 'assassin' ? 7.1 : 6.4;
        playerPos.addScaledVector(move, moveSpd * dt);
        world.resolveCollisions(playerPos, 0.58);
        hero.setFacing(Math.atan2(move.x, move.z), dt);
        hero.playRun();
        runDustTimer -= dt;
        if (runDustTimer <= 0) {
          runDustTimer = 0.22;
          spawnDust(playerPos, 1, '#e7dec5');
        }
      } else if (!hero.isBusy) {
        if (pointerAimActive && !pointerOverHud) {
          const toAim = aimWorld.clone().sub(playerPos).setY(0);
          if (toAim.lengthSq() > 0.08) {
            hero.setFacing(Math.atan2(toAim.x, toAim.z), dt * 0.65);
          }
        }
        hero.playIdle();
      }
    }

    hero.root.position.copy(playerPos);
    hero.update(dt);
    world.update(dt, elapsed, playerPos);

    // Collect loot beams
    for (let i = world.loots.length - 1; i >= 0; i--) {
      const drop = world.loots[i];
      if (drop.age > 0.35 && drop.pos.distanceTo(playerPos) < 1.55) {
        world.removeLoot(drop);
        sfx.equip();
        spawnDust(playerPos, 8, '#fde68a');
        showToast(`🎁 拾取戰利品【${drop.label}】！`);
      }
    }

    // Update projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.life -= dt;
      p.pos.addScaledVector(p.dir, p.speed * dt);
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.y += dt * 10;
      p.mesh.rotation.x += dt * 7;

      let hitEnemy: EnemyUnit | null = null;
      for (const enemy of world.enemies) {
        if (enemy.dead) continue;
        if (Math.hypot(enemy.pos.x - p.pos.x, enemy.pos.z - p.pos.z) < 1.05) {
          hitEnemy = enemy;
          break;
        }
      }

      if (hitEnemy || p.life <= 0) {
        if (hitEnemy) {
          damageEnemy(hitEnemy, p.damage, p.pos, p.iceChain, p.leech);
          if (p.iceChain) {
            sfx.iceBurst();
            spawnRingNova(hitEnemy.pos, '#7dd3fc', 2.6);
            for (const other of world.enemies) {
              if (!other.dead && other !== hitEnemy && other.pos.distanceTo(hitEnemy.pos) < 3.6) {
                damageEnemy(other, Math.round(p.damage * 0.72), hitEnemy.pos, true, p.leech);
              }
            }
          } else {
            spawnDust(p.pos, 5, p.color);
          }
        }
        scene.remove(p.mesh);
        projectiles.splice(i, 1);
      }
    }

    // Update slashes & beams
    for (let i = slashes.length - 1; i >= 0; i--) {
      const s = slashes[i];
      s.age += dt;
      const t = s.age / s.duration;
      if (t >= 1) {
        scene.remove(s.mesh);
        slashes.splice(i, 1);
      } else {
        s.mesh.scale.setScalar(s.baseScale * (0.85 + t * 0.4));
        (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      }
    }

    // Update dust & pillow feather particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const d = particles[i];
      d.age += dt;
      const t = d.age / d.duration;
      if (t >= 1) {
        scene.remove(d.mesh);
        particles.splice(i, 1);
      } else {
        d.mesh.position.addScaledVector(d.vel, dt);
        d.vel.y -= d.gravity * dt;
        d.mesh.rotation.x += d.rotVel.x * dt;
        d.mesh.rotation.y += d.rotVel.y * dt;
        d.mesh.rotation.z += d.rotVel.z * dt;
        (d.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
      }
    }

    let shakeVec: THREE.Vector3 | undefined;
    if (shakeTimer > 0) {
      shakeTimer -= dt;
      shakeVec = new THREE.Vector3(
        (Math.random() - 0.5) * shakeMag,
        (Math.random() - 0.5) * shakeMag * 0.5,
        (Math.random() - 0.5) * shakeMag
      );
    }
    pipeline.followTarget(playerPos, dt, shakeVec);
    pipeline.render(scene);

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.age += dt;
      if (ft.age >= ft.duration) {
        ft.el.remove();
        floatTexts.splice(i, 1);
      } else {
        ft.worldPos.y += dt * 1.4;
        const sc = projectToScreen(ft.worldPos);
        ft.el.style.left = `${sc.x}px`;
        ft.el.style.top = `${sc.y}px`;
        ft.el.style.opacity = `${1 - Math.pow(ft.age / ft.duration, 1.6)}`;
      }
    }
  }

  requestAnimationFrame(frame);
}

bootstrap().catch((err) => {
  console.error(err);
  const el = document.getElementById('loading-screen');
  if (el) el.innerHTML = `<div class="load-title">載入發生錯誤</div><div class="load-sub">${String(err)}</div>`;
});
