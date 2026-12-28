import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PixelMode, PixelPipeline } from './pixelPipeline';
import { HeroActor } from './heroRig';
import { EnemyUnit, FairytaleWorld } from './fairytaleWorld';
import { sfx } from './sfx';
import './style.css';

type ShowcaseMode = 'both' | 'chibi' | 'tall';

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

interface DustPuff {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  duration: number;
}

async function bootstrap(): Promise<void> {
  const app = document.getElementById('app')!;
  app.innerHTML = `
    <div id="stage"></div>
    <div id="overlay-layer"></div>

    <div id="loading-screen">
      <div class="load-title">雲霧島之歌 · 明亮童話 3D 轉像素實測</div>
      <div class="load-sub">正在載入 3D 骨架英雄（方案 A Q版 ＋ 方案 B 修長版）與童話廣場...</div>
    </div>

    <div id="hud-top">
      <div class="hud-panel">
        <span class="hud-label">角色比例對比</span>
        <button class="pill-btn active" data-mode="both">A＋B 並排同框</button>
        <button class="pill-btn" data-mode="chibi">方案 A：Q 版 3 頭身</button>
        <button class="pill-btn" data-mode="tall">方案 B：修長 4.5 頭身</button>
      </div>
      <div class="hud-panel">
        <span class="hud-label">像素渲染</span>
        <button class="pill-btn" data-px="270p">270p 復古</button>
        <button class="pill-btn active" data-px="360p">360p 精緻</button>
        <button class="pill-btn" data-px="hd">HD 3D 原圖</button>
        <button class="pill-btn" id="btn-zoom">拉近檢視</button>
        <button class="pill-btn" id="btn-mute">🔊</button>
      </div>
    </div>

    <div id="toast"></div>

    <div id="hint-chip">WASD 移動 · 滑鼠瞄準左鍵連斬 · 右鍵/空白鍵 翻滾 · Q 星光火球 · E 即時換裝 · Tab 切換比例 · 東邊草地有怪物會掉寶！</div>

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

      <button class="skill-btn" id="act-attack"><span class="skill-key">左鍵</span><span class="skill-name">三連斬</span></button>
      <button class="skill-btn" id="act-dodge"><span class="skill-key">Space</span><span class="skill-name">翻滾</span></button>
      <button class="skill-btn" id="act-skill"><span class="skill-key">Q</span><span class="skill-name">星光火球</span></button>
      <button class="skill-btn" id="act-equip"><span class="skill-key">E</span><span class="skill-name">即時換裝</span></button>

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
  const hpFill = document.getElementById('hp-fill')!;
  const hpText = document.getElementById('hp-text')!;
  const mpFill = document.getElementById('mp-fill')!;
  const mpText = document.getElementById('mp-text')!;

  const pipeline = new PixelPipeline(stage);
  const scene = new THREE.Scene();
  const world = new FairytaleWorld(scene);
  const loader = new GLTFLoader();

  const chibiHero = new HeroActor('chibi');
  const tallHero = new HeroActor('tall');
  scene.add(chibiHero.root);
  scene.add(tallHero.root);

  await Promise.all([world.loadProps(loader), chibiHero.load(loader), tallHero.load(loader)]);

  // Floating proportion labels above heroes in "both" mode
  const badgeChibi = document.createElement('div');
  badgeChibi.className = 'hero-badge';
  badgeChibi.textContent = '方案 A｜Q 版 3 頭身';
  overlay.appendChild(badgeChibi);

  const badgeTall = document.createElement('div');
  badgeTall.className = 'hero-badge tall';
  badgeTall.textContent = '方案 B｜修長 4.5 頭身';
  overlay.appendChild(badgeTall);

  // Crisp pixel mouse aim reticle on the ground
  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.44, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  reticle.position.y = 0.05;
  scene.add(reticle);

  // Game state
  let showcaseMode: ShowcaseMode = 'both';
  let closeUp = false;
  const playerPos = new THREE.Vector3(0, 0, 1.5);
  let hp = 100;
  const maxHp = 100;
  let mp = 100;
  const maxMp = 100;
  let dodgeTimer = 0;
  let dodgeDuration = 0.44;
  const dodgeDir = new THREE.Vector3(0, 0, 1);
  let pointerAimActive = false;
  let pointerOverHud = false;
  let attackCooldown = 0;
  let skillCooldown = 0;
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
  const aimWorld = new THREE.Vector3(2, 0, 1.5);
  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  const projectiles: Projectile[] = [];
  const slashes: SlashVFX[] = [];
  const dusts: DustPuff[] = [];
  const floatTexts: FloatText[] = [];

  function showToast(msg: string): void {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    toastTimer = 2.4;
  }

  function updateVitals(): void {
    hpFill.style.width = `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%`;
    hpText.textContent = `HP ${Math.round(hp)} / ${maxHp}`;
    mpFill.style.width = `${Math.max(0, Math.min(100, (mp / maxMp) * 100))}%`;
    mpText.textContent = `MP ${Math.round(mp)} / ${maxMp}`;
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
      dusts.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 2.2, 1.4 + Math.random() * 1.4, (Math.random() - 0.5) * 2.2),
        age: 0,
        duration: 0.34,
      });
    }
  }

  function spawnSlashArc(origin: THREE.Vector3, angle: number, heavy: boolean, color: string): void {
    const geo = new THREE.RingGeometry(heavy ? 0.85 : 0.65, heavy ? 1.95 : 1.5, 16, 1, -Math.PI * 0.42, Math.PI * 0.84);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(origin.x, 0.95, origin.z);
    // Align ring arc facing angle (+Z forward when angle = 0)
    mesh.rotation.y = angle - Math.PI * 0.5;
    scene.add(mesh);
    slashes.push({ mesh, age: 0, duration: heavy ? 0.24 : 0.17, baseScale: heavy ? 1.15 : 1.0 });
  }

  function spawnRingNova(origin: THREE.Vector3, color: string, radius = 2.4): void {
    const geo = new THREE.RingGeometry(0.25, radius, 22).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(origin.x, 0.18, origin.z);
    scene.add(mesh);
    slashes.push({ mesh, age: 0, duration: 0.28, baseScale: 1.0 });
  }

  function getActiveActors(): HeroActor[] {
    if (showcaseMode === 'chibi') return [chibiHero];
    if (showcaseMode === 'tall') return [tallHero];
    return [chibiHero, tallHero];
  }

  function applyShowcaseMode(mode: ShowcaseMode): void {
    showcaseMode = mode;
    chibiHero.root.visible = mode === 'both' || mode === 'chibi';
    tallHero.root.visible = mode === 'both' || mode === 'tall';
    badgeChibi.style.display = mode === 'both' || mode === 'chibi' ? 'block' : 'none';
    badgeTall.style.display = mode === 'both' || mode === 'tall' ? 'block' : 'none';

    document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    const label =
      mode === 'both'
        ? 'A＋B 並排同框對比（左：Q 版 3 頭身 ｜ 右：修長 4.5 頭身）'
        : mode === 'chibi'
          ? '方案 A：Q 版 3 頭身（KayKit 76 動作骨架）'
          : '方案 B：修長 4.5 頭身（Quaternius 冒險騎士骨架）';
    showToast(label);
  }

  function syncActorPositions(): void {
    if (showcaseMode === 'both') {
      // Side-by-side offset along isometric screen horizontal axis (+X, -Z)
      const sideX = 0.85;
      const sideZ = -0.85;
      chibiHero.root.position.set(playerPos.x - sideX, 0, playerPos.z - sideZ);
      tallHero.root.position.set(playerPos.x + sideX, 0, playerPos.z + sideZ);
    } else {
      chibiHero.root.position.copy(playerPos);
      tallHero.root.position.copy(playerPos);
    }
  }

  function damageEnemy(enemy: EnemyUnit, amount: number, fromPos: THREE.Vector3, isIce = false, leech = false): void {
    if (enemy.dead) return;
    const isCrit = Math.random() < 0.25;
    const dmg = Math.round(amount * (isCrit ? 1.55 : 1.0));
    enemy.hp -= dmg;
    enemy.flashTimer = 0.16;
    const push = enemy.pos.clone().sub(fromPos).setY(0);
    if (push.lengthSq() > 0.001) push.normalize();
    enemy.vel.addScaledVector(push, isCrit ? 7.5 : 5.2);

    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    enemy.hpFill.scale.x = Math.max(0.001, ratio);
    enemy.hpFill.position.x = -(1 - ratio) * 0.535;

    sfx.hit(isCrit);
    spawnFloatText(enemy.pos, isCrit ? `${dmg}!` : `${dmg}`, isIce ? 'ice' : isCrit ? 'crit' : 'normal');

    if (leech && hp < maxHp) {
      const healAmt = Math.max(4, Math.round(dmg * 0.2));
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
    return chibiHero.facingAngle;
  }

  function triggerBasicAttack(forceCursor = true): void {
    if (attackCooldown > 0 || dodgeTimer > 0) return;
    const angle = getCastAngle(forceCursor);

    let maxDur = 0.34;
    let isHeavy = false;
    let isMage = false;

    for (const actor of getActiveActors()) {
      actor.setFacing(angle, 1, true);
      const res = actor.playAttack();
      maxDur = Math.max(maxDur, res.duration);
      if (res.heavy) isHeavy = true;
      if (res.style === 'mage') isMage = true;
      if (res.style !== 'mage') {
        spawnSlashArc(actor.root.position, angle, res.heavy, res.heavy ? '#fbbf24' : '#fef08a');
      }
    }

    attackCooldown = maxDur * 0.72;
    sfx.slash(isHeavy);

    if (isMage && showcaseMode === 'chibi') {
      const dir = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)).normalize();
      fireBolt(playerPos, dir, 28, false, false, '#c084fc');
      return;
    }

    // Melee cone hit check against fairytale monsters
    const fwd = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    let hitAny = false;
    for (const enemy of world.enemies) {
      if (enemy.dead) continue;
      const diff = enemy.pos.clone().sub(playerPos).setY(0);
      const dist = diff.length();
      if (dist <= (isHeavy ? 3.5 : 3.0)) {
        const dot = dist < 0.8 ? 1 : diff.normalize().dot(fwd);
        if (dot > 0.15 || isHeavy) {
          damageEnemy(enemy, isHeavy ? 38 : 24, playerPos, false, gems.leech);
          hitAny = true;
        }
      }
    }
    if (hitAny) {
      hitStop = isHeavy ? 0.042 : 0.024;
      shakeTimer = 0.12;
      shakeMag = isHeavy ? 0.22 : 0.12;
    }
  }

  function fireBolt(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    damage: number,
    iceChain: boolean,
    leech: boolean,
    color: string
  ): void {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.position.set(origin.x + dir.x * 0.7, 1.05, origin.z + dir.z * 0.7);
    scene.add(mesh);
    projectiles.push({
      mesh,
      pos: mesh.position.clone(),
      dir: dir.clone().normalize(),
      speed: 14.5,
      life: 1.4,
      damage,
      iceChain,
      leech,
      color,
    });
  }

  function triggerLinkedSkill(forceCursor = false): void {
    if (skillCooldown > 0 || dodgeTimer > 0) return;
    if (mp < 14) {
      showToast('魔力恢復中...');
      return;
    }
    mp = Math.max(0, mp - 14);
    updateVitals();

    const angle = getCastAngle(forceCursor);
    for (const actor of getActiveActors()) {
      actor.setFacing(angle, 1, true);
      actor.playCast();
    }

    skillCooldown = 0.55;
    sfx.fireball();

    const angles = gems.multishot ? [angle - 0.24, angle, angle + 0.24] : [angle];
    const color = gems.iceChain ? '#38bdf8' : '#fb923c';
    for (const a of angles) {
      const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      fireBolt(playerPos, dir, gems.multishot ? 26 : 36, gems.iceChain, gems.leech, color);
    }
  }

  function triggerDodge(): void {
    if (dodgeTimer > 0) return;
    const move = getMoveVector();
    if (move.lengthSq() > 0.01) {
      dodgeDir.copy(move).normalize();
    } else {
      const a = getCastAngle(false);
      dodgeDir.set(Math.sin(a), 0, Math.cos(a)).normalize();
    }
    const angle = Math.atan2(dodgeDir.x, dodgeDir.z);
    let maxDur = 0.44;
    for (const actor of getActiveActors()) {
      actor.setFacing(angle, 1, true);
      maxDur = Math.max(maxDur, actor.playDodge());
      spawnDust(actor.root.position, 6, '#fef3c7');
    }
    dodgeDuration = maxDur;
    dodgeTimer = maxDur;
    sfx.dodge();
  }

  function triggerGearSwap(): void {
    sfx.equip();
    const pA = chibiHero.cyclePreset();
    const pB = tallHero.cyclePreset();
    for (const actor of getActiveActors()) {
      spawnDust(actor.root.position, 6, '#fde68a');
    }
    if (showcaseMode === 'both') {
      showToast(`換裝完成！A：${pA.label} ｜ B：${pB.label}`);
    } else if (showcaseMode === 'chibi') {
      showToast(`方案 A 換裝：【${pA.label}】`);
    } else {
      showToast(`方案 B 換裝：【${pB.label}】`);
    }
  }

  // Screen-aligned isometric WASD basis (camera at +14, +15.5, +14 looking at origin)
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

  // Input listeners
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Tab') {
      e.preventDefault();
      const order: ShowcaseMode[] = ['both', 'chibi', 'tall'];
      applyShowcaseMode(order[(order.indexOf(showcaseMode) + 1) % order.length]);
      return;
    }
    if (e.repeat) return;
    keys.add(e.code);
    if (
      e.code === 'KeyW' ||
      e.code === 'KeyA' ||
      e.code === 'KeyS' ||
      e.code === 'KeyD' ||
      e.code.startsWith('Arrow')
    ) {
      // Steering with WASD prioritizes the hero's facing direction until the mouse moves on the arena
      pointerAimActive = false;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      triggerDodge();
    } else if (e.code === 'KeyQ') {
      triggerLinkedSkill(false);
    } else if (e.code === 'KeyE') {
      triggerGearSwap();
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
    const overHud = Boolean(target && (target.closest('#hud-top') || target.closest('#hud-bottom')));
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
    if (e.button === 0) triggerBasicAttack(true);
    else if (e.button === 2) triggerDodge();
  });

  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  stage.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 1.1 : -1.1;
      closeUp = false;
      const cur = (pipeline.camera.top - pipeline.camera.bottom) + delta;
      pipeline.setZoom(cur);
    },
    { passive: false }
  );

  window.addEventListener('resize', () => {
    pipeline.resize(stage.clientWidth, stage.clientHeight);
  });

  // UI button bindings
  document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => applyShowcaseMode(btn.dataset.mode as ShowcaseMode));
  });

  document.querySelectorAll<HTMLButtonElement>('[data-px]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.px as PixelMode;
      pipeline.setMode(m);
      document.querySelectorAll<HTMLButtonElement>('[data-px]').forEach((b) => b.classList.toggle('active', b === btn));
      showToast(m === 'hd' ? '切換：HD 3D 原圖（對照組）' : `切換：${m} 3D 轉像素渲染`);
    });
  });

  const btnZoom = document.getElementById('btn-zoom')!;
  btnZoom.addEventListener('click', () => {
    closeUp = !closeUp;
    pipeline.setZoom(closeUp ? 8.8 : 13.8);
    btnZoom.classList.toggle('active', closeUp);
    btnZoom.textContent = closeUp ? '恢復視野' : '拉近檢視';
  });

  const btnMute = document.getElementById('btn-mute')!;
  btnMute.addEventListener('click', () => {
    sfx.muted = !sfx.muted;
    btnMute.textContent = sfx.muted ? '🔇' : '🔊';
  });

  // Clicking HUD action buttons ALWAYS fires in hero's current facing direction (never toward the bottom bar!)
  document.getElementById('act-attack')!.addEventListener('click', () => triggerBasicAttack(false));
  document.getElementById('act-dodge')!.addEventListener('click', triggerDodge);
  document.getElementById('act-skill')!.addEventListener('click', () => triggerLinkedSkill(false));
  document.getElementById('act-equip')!.addEventListener('click', triggerGearSwap);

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

  // Helper to project 3D world positions to screen pixels for floating badges / damage numbers
  const tmpProj = new THREE.Vector3();
  function projectToScreen(pos: THREE.Vector3): { x: number; y: number } {
    tmpProj.copy(pos).project(pipeline.camera);
    return {
      x: (tmpProj.x * 0.5 + 0.5) * stage.clientWidth,
      y: (-tmpProj.y * 0.5 + 0.5) * stage.clientHeight,
    };
  }

  applyShowcaseMode('both');
  syncActorPositions();
  pipeline.followTarget(playerPos, 1);
  loadingScreen.classList.add('hidden');
  showToast('載入完成！左邊是方案 A（Q 版 3 頭身），右邊是方案 B（修長 4.5 頭身）');

  // Main animation loop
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

    // Gentle MP regen
    if (mp < maxMp) {
      mp = Math.min(maxMp, mp + dt * 11);
      updateVitals();
    }

    if (attackCooldown > 0) attackCooldown -= dt;
    if (skillCooldown > 0) skillCooldown -= dt;

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.classList.remove('show');
    }

    // Raycast mouse cursor onto ground plane when cursor is actively over the arena
    if (!pointerOverHud) {
      raycaster.setFromCamera(mouseNdc, pipeline.camera);
      if (raycaster.ray.intersectPlane(groundPlane, aimWorld)) {
        reticle.position.set(aimWorld.x, 0.05, aimWorld.z);
        reticle.rotation.z = elapsed * 1.4;
      }
    }

    // Movement & animation state
    if (dodgeTimer > 0) {
      dodgeTimer = Math.max(0, dodgeTimer - dt);
      const t = 1 - dodgeTimer / Math.max(0.01, dodgeDuration);
      // Natural somersault momentum: strong burst at launch, clean brake on landing (no ice-skating drift!)
      const rollSpeed = 12.2 * Math.sin(Math.min(1, t) * Math.PI * 0.85 + 0.15);
      playerPos.addScaledVector(dodgeDir, rollSpeed * dt);
      world.resolveCollisions(playerPos, 0.58);
      if (Math.random() < dt * 20) {
        for (const actor of getActiveActors()) {
          spawnDust(actor.root.position, 1, '#f3ebd8');
        }
      }
    } else {
      const move = getMoveVector();
      const moving = move.lengthSq() > 0.01;
      const anyBusy = getActiveActors().some((a) => a.isBusy);

      if (moving && !anyBusy) {
        playerPos.addScaledVector(move, 6.2 * dt);
        world.resolveCollisions(playerPos, 0.58);
        const angle = Math.atan2(move.x, move.z);
        for (const actor of getActiveActors()) {
          actor.setFacing(angle, dt);
          actor.playRun();
        }
        runDustTimer -= dt;
        if (runDustTimer <= 0) {
          runDustTimer = 0.22;
          for (const actor of getActiveActors()) {
            spawnDust(actor.root.position, 1, '#e7dec5');
          }
        }
      } else if (!anyBusy) {
        // Only rotate toward mouse cursor while idle if user actually aimed with mouse on the arena
        if (pointerAimActive && !pointerOverHud) {
          const toAim = aimWorld.clone().sub(playerPos).setY(0);
          if (toAim.lengthSq() > 0.08) {
            const aimAngle = Math.atan2(toAim.x, toAim.z);
            for (const actor of getActiveActors()) {
              actor.setFacing(aimAngle, dt * 0.65);
            }
          }
        }
        for (const actor of getActiveActors()) {
          actor.playIdle();
        }
      }
    }

    syncActorPositions();
    chibiHero.update(dt);
    tallHero.update(dt);
    world.update(dt, elapsed, playerPos);

    // Collect loot beams when player walks over them
    for (let i = world.loots.length - 1; i >= 0; i--) {
      const drop = world.loots[i];
      if (drop.age > 0.35 && drop.pos.distanceTo(playerPos) < 1.55) {
        world.removeLoot(drop);
        triggerGearSwap();
        showToast(`🎁 拾取並裝備【${drop.label}】！`);
      }
    }

    // Update projectiles (PoE-linked Fireball / Ice Chain)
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
            // AoE splash & chain damage to nearby monsters
            for (const other of world.enemies) {
              if (!other.dead && other !== hitEnemy && other.pos.distanceTo(hitEnemy.pos) < 3.6) {
                damageEnemy(other, Math.round(p.damage * 0.72), hitEnemy.pos, true, p.leech);
              }
            }
          } else {
            spawnDust(p.pos, 5, '#fb923c');
          }
        }
        scene.remove(p.mesh);
        projectiles.splice(i, 1);
      }
    }

    // Update slash arcs & novas
    for (let i = slashes.length - 1; i >= 0; i--) {
      const s = slashes[i];
      s.age += dt;
      const t = s.age / s.duration;
      if (t >= 1) {
        scene.remove(s.mesh);
        slashes.splice(i, 1);
      } else {
        s.mesh.scale.setScalar(s.baseScale * (0.85 + t * 0.45));
        (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.88;
      }
    }

    // Update dust puffs
    for (let i = dusts.length - 1; i >= 0; i--) {
      const d = dusts[i];
      d.age += dt;
      const t = d.age / d.duration;
      if (t >= 1) {
        scene.remove(d.mesh);
        dusts.splice(i, 1);
      } else {
        d.mesh.position.addScaledVector(d.vel, dt);
        d.vel.y -= 4.5 * dt;
        d.mesh.scale.setScalar(1 - t * 0.75);
        (d.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.8;
      }
    }

    // Camera follow with micro-shake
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

    // Update floating hero badges & damage numbers
    if (chibiHero.root.visible) {
      const p = projectToScreen(chibiHero.root.position.clone().add(new THREE.Vector3(0, 2.25, 0)));
      badgeChibi.style.left = `${p.x}px`;
      badgeChibi.style.top = `${p.y}px`;
    }
    if (tallHero.root.visible) {
      const p = projectToScreen(tallHero.root.position.clone().add(new THREE.Vector3(0, 2.55, 0)));
      badgeTall.style.left = `${p.x}px`;
      badgeTall.style.top = `${p.y}px`;
    }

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
