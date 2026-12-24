import { ITEMS } from '../data/items';
import { JOBS } from '../data/jobs';
import { MAPS } from '../data/maps';
import { MONSTERS } from '../data/monsters';
import { ORIGINS } from '../data/origins';
import { QUESTS } from '../data/quests';
import { soundEngine } from '../audio/soundEngine';
import { renderMapBackground, renderPlatforms } from '../render/backgrounds';
import { renderChibiCharacter, renderLeopardCatSpirit } from '../render/characterRenderer';
import { renderLootDrop, renderMonster, renderNpc, renderPortal } from '../render/monsterRenderer';
import {
  MapDef,
  MapId,
  MonsterDef,
  NpcDef,
  PlayerSaveData,
  SkillDef,
} from '../types/game';
import { saveGame } from './saveSystem';

interface ActiveMonster {
  uid: number;
  spawnIndex: number;
  def: MonsterDef;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  hurtTimer: number;
  patrolMinX: number;
  patrolMaxX: number;
  aiTimer: number;
  quipText?: string;
  quipTimer: number;
  dead: boolean;
  respawnTimer: number;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  damage: number;
  radius: number;
  pierce: boolean;
  hitIds: Set<number>;
  kind: 'bolt' | 'fireball' | 'shuriken' | 'arrow' | 'holy' | 'paw';
}

interface VisualEffect {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
  radius: number;
  kind: 'ring' | 'slash' | 'sparkle' | 'levelup' | 'teleport';
  facing?: 1 | -1;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
}

interface LootDrop {
  uid: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'gold' | 'item';
  amount: number;
  itemId?: string;
  label: string;
  color: string;
  icon: string;
  life: number;
}

export interface EngineCallbacks {
  onHudUpdate: () => void;
  onOpenNpc: (npc: NpcDef) => void;
  onToast: (msg: string) => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  public state: PlayerSaveData;
  public currentMap: MapDef;

  private rafId: number | null = null;
  private lastTs = 0;
  private elapsed = 0;
  private autoSaveTimer = 0;

  // 玩家物理與戰鬥狀態
  private vx = 0;
  private vy = 0;
  private facing: 1 | -1 = 1;
  private isGrounded = false;
  private jumpsUsed = 0;
  private dropThroughTimer = 0;
  private attackTimer = 0;
  private hurtTimer = 0;
  private skillCooldowns: [number, number, number] = [0, 0, 0];

  // 弓箭手召喚石虎精靈
  private spiritTimer = 0;
  private spiritAttackTimer = 0;

  // 場景動態實體
  private camX = 0;
  private monsters: ActiveMonster[] = [];
  private projectiles: Projectile[] = [];
  private effects: VisualEffect[] = [];
  private floatingTexts: FloatingText[] = [];
  private drops: LootDrop[] = [];
  private nextUid = 1;

  // 輸入狀態
  private keys = new Set<string>();
  private paused = false;

  constructor(
    canvas: HTMLCanvasElement,
    initialState: PlayerSaveData,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.state = initialState;
    this.callbacks = callbacks;
    this.currentMap = MAPS[initialState.mapId] ?? MAPS.taichung_park;

    this.loadMap(this.currentMap.id, initialState.x, initialState.y, false);
    this.bindInputs();
  }

  public start(): void {
    soundEngine.unlock();
    soundEngine.playBgm(this.currentMap.bgm);
    this.lastTs = performance.now();
    const loop = (ts: number) => {
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      if (!this.paused) {
        this.update(dt);
      }
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
  }

  public setPaused(val: boolean): void {
    this.paused = val;
    if (val) this.keys.clear();
  }

  public getMaxHp(): number {
    const job = JOBS[this.state.job];
    return Math.round(job.baseHp + (this.state.level - 1) * job.hpPerLevel);
  }

  public getMaxMp(): number {
    const job = JOBS[this.state.job];
    return Math.round(job.baseMp + (this.state.level - 1) * job.mpPerLevel);
  }

  public getAtk(): number {
    const job = JOBS[this.state.job];
    let bonus = 0;
    if (this.state.equippedHat && ITEMS[this.state.equippedHat]?.atkBonus) {
      bonus += ITEMS[this.state.equippedHat].atkBonus!;
    }
    if (this.state.equippedCape && ITEMS[this.state.equippedCape]?.atkBonus) {
      bonus += ITEMS[this.state.equippedCape].atkBonus!;
    }
    return Math.round(job.baseAtk + (this.state.level - 1) * job.atkPerLevel + bonus);
  }

  public getDef(): number {
    const job = JOBS[this.state.job];
    let bonus = 0;
    if (this.state.equippedHat && ITEMS[this.state.equippedHat]?.defBonus) {
      bonus += ITEMS[this.state.equippedHat].defBonus!;
    }
    if (this.state.equippedCape && ITEMS[this.state.equippedCape]?.defBonus) {
      bonus += ITEMS[this.state.equippedCape].defBonus!;
    }
    return Math.round(job.baseDef + Math.floor((this.state.level - 1) * 1.4) + bonus);
  }

  public getExpNeeded(): number {
    return Math.round(70 * Math.pow(1.42, this.state.level - 1));
  }

  public getSkillCooldowns(): [number, number, number] {
    return [...this.skillCooldowns] as [number, number, number];
  }

  public loadMap(mapId: MapId, spawnX?: number, spawnY?: number, playSound = true): void {
    const map = MAPS[mapId];
    this.currentMap = map;
    this.state.mapId = mapId;
    this.state.x = spawnX ?? map.spawnX;
    this.state.y = spawnY ?? map.spawnY;
    this.vx = 0;
    this.vy = 0;
    this.projectiles = [];
    this.effects = [];
    this.drops = [];
    this.monsters = map.spawns.map((sp, idx) => {
      const def = MONSTERS[sp.monsterId];
      return {
        uid: this.nextUid++,
        spawnIndex: idx,
        def,
        x: sp.x,
        y: sp.y,
        vx: (Math.random() > 0.5 ? 1 : -1) * def.speed * 0.6,
        vy: 0,
        facing: Math.random() > 0.5 ? 1 : -1,
        hp: def.maxHp,
        hurtTimer: 0,
        patrolMinX: sp.patrolMinX,
        patrolMaxX: sp.patrolMaxX,
        aiTimer: 1 + Math.random() * 2,
        quipTimer: 2 + Math.random() * 4,
        dead: false,
        respawnTimer: 0,
      };
    });

    if (playSound) {
      soundEngine.playSfx('portal');
    }
    soundEngine.playBgm(map.bgm);
    this.callbacks.onToast(`📍 抵達【${map.name}】— ${map.subtitle}`);
    this.callbacks.onHudUpdate();
    saveGame(this.state);
  }

  public useConsumable(itemId: string): boolean {
    const qty = this.state.inventory[itemId] ?? 0;
    const item = ITEMS[itemId];
    if (!item || qty <= 0) {
      this.callbacks.onToast(`包包裡沒有【${item?.name ?? itemId}】囉！去台中公園找金珠姨買茶吧～`);
      return false;
    }
    if (item.category !== 'consumable') return false;

    const maxHp = this.getMaxHp();
    const maxMp = this.getMaxMp();
    let used = false;

    if (item.hpRestore && this.state.hp < maxHp) {
      const gained = Math.min(maxHp - this.state.hp, item.hpRestore);
      this.state.hp += gained;
      this.addFloatingText(this.state.x, this.state.y - 68, `+${gained} HP 🧋`, '#ff7675', 16);
      used = true;
    }
    if (item.mpRestore && this.state.mp < maxMp) {
      const gained = Math.min(maxMp - this.state.mp, item.mpRestore);
      this.state.mp += gained;
      this.addFloatingText(this.state.x, this.state.y - 68, `+${gained} MP 🍵`, '#55efc4', 16);
      used = true;
    }
    if (!used) {
      this.callbacks.onToast('體力或魔力已經是滿滿的狀態囉！');
      return false;
    }

    this.state.inventory[itemId] = qty - 1;
    if (this.state.inventory[itemId] <= 0) delete this.state.inventory[itemId];
    soundEngine.playSfx('drinkTea');
    this.effects.push({
      x: this.state.x,
      y: this.state.y - 28,
      life: 0.45,
      maxLife: 0.45,
      color: item.hpRestore ? '#ff9f43' : '#55efc4',
      radius: 36,
      kind: 'ring',
    });
    this.callbacks.onHudUpdate();
    saveGame(this.state);
    return true;
  }

  public equipItem(itemId: string): void {
    const item = ITEMS[itemId];
    if (!item || !(this.state.inventory[itemId] > 0)) return;
    if (item.category === 'equip_hat') {
      this.state.equippedHat = this.state.equippedHat === itemId ? null : itemId;
      this.state.appearance.hatId = this.state.equippedHat;
    } else if (item.category === 'equip_cape') {
      this.state.equippedCape = this.state.equippedCape === itemId ? null : itemId;
      this.state.appearance.capeId = this.state.equippedCape;
    }
    soundEngine.playSfx('pickup');
    this.callbacks.onToast(
      this.state.equippedHat === itemId || this.state.equippedCape === itemId
        ? `✨ 已裝備【${item.name}】！`
        : `已卸下【${item.name}】`
    );
    this.callbacks.onHudUpdate();
    saveGame(this.state);
  }

  public buyItem(itemId: string): boolean {
    const item = ITEMS[itemId];
    if (!item) return false;
    if (this.state.gold < item.price) {
      this.callbacks.onToast('金幣不太夠喔！再去逢甲夜市打幾隻珍奶精靈吧～');
      return false;
    }
    this.state.gold -= item.price;
    this.addItem(itemId, 1);
    soundEngine.playSfx('coin');
    this.callbacks.onToast(`購買成功：【${item.name}】！`);
    this.callbacks.onHudUpdate();
    saveGame(this.state);
    return true;
  }

  public sellItem(itemId: string): boolean {
    const item = ITEMS[itemId];
    const qty = this.state.inventory[itemId] ?? 0;
    if (!item || qty <= 0) return false;
    const sellPrice = Math.max(5, Math.floor(item.price * 0.6));
    this.state.inventory[itemId] = qty - 1;
    if (this.state.inventory[itemId] <= 0) {
      delete this.state.inventory[itemId];
      if (this.state.equippedHat === itemId) {
        this.state.equippedHat = null;
        this.state.appearance.hatId = null;
      }
      if (this.state.equippedCape === itemId) {
        this.state.equippedCape = null;
        this.state.appearance.capeId = null;
      }
    }
    this.state.gold += sellPrice;
    soundEngine.playSfx('coin');
    this.callbacks.onToast(`賣出【${item.name}】獲得 ${sellPrice} 金幣！`);
    this.callbacks.onHudUpdate();
    saveGame(this.state);
    return true;
  }

  public acceptQuest(questId: string): void {
    if (this.state.quests[questId]) return;
    const q = QUESTS[questId];
    if (!q) return;
    const initialCount =
      q.objective.type === 'collect' ? this.state.inventory[q.objective.targetId] ?? 0 : 0;
    this.state.quests[questId] = {
      questId,
      status: 'active',
      count: initialCount,
    };
    soundEngine.playSfx('pickup');
    this.callbacks.onToast(`📜 已接取支線任務：【${q.title}】`);
    this.callbacks.onHudUpdate();
    saveGame(this.state);
  }

  public canCompleteQuest(questId: string): boolean {
    const q = QUESTS[questId];
    const prog = this.state.quests[questId];
    if (!q || !prog || prog.status !== 'active') return false;
    if (q.objective.type === 'collect') {
      return (this.state.inventory[q.objective.targetId] ?? 0) >= q.objective.required;
    }
    return prog.count >= q.objective.required;
  }

  public completeQuest(questId: string): boolean {
    if (!this.canCompleteQuest(questId)) return false;
    const q = QUESTS[questId];
    if (q.objective.type === 'collect') {
      const cur = this.state.inventory[q.objective.targetId] ?? 0;
      const left = cur - q.objective.required;
      if (left > 0) this.state.inventory[q.objective.targetId] = left;
      else delete this.state.inventory[q.objective.targetId];
    }
    this.state.quests[questId].status = 'completed';
    this.state.gold += q.rewardGold;
    this.gainExp(q.rewardExp);
    for (const r of q.rewardItems) {
      this.addItem(r.itemId, r.qty);
    }
    soundEngine.playSfx('questComplete');
    this.addFloatingText(this.state.x, this.state.y - 82, `🎉 任務完成！`, '#ffeaa7', 18);
    this.callbacks.onToast(`🎉 完成【${q.title}】！獲得 ${q.rewardGold} 金幣與 ${q.rewardExp} EXP！`);
    this.callbacks.onHudUpdate();
    saveGame(this.state);
    return true;
  }

  public getNpcQuestBadge(npc: NpcDef): 'available' | 'turnin' | 'progress' | null {
    if (!npc.questIds) return null;
    for (const qid of npc.questIds) {
      if (this.canCompleteQuest(qid)) return 'turnin';
    }
    for (const qid of npc.questIds) {
      if (!this.state.quests[qid]) return 'available';
    }
    for (const qid of npc.questIds) {
      if (this.state.quests[qid]?.status === 'active') return 'progress';
    }
    return null;
  }

  public castSkill(slotIndex: 0 | 1 | 2): void {
    if (this.paused) return;
    const job = JOBS[this.state.job];
    const skill: SkillDef = job.skills[slotIndex];
    if (this.skillCooldowns[slotIndex] > 0) return;
    if (this.state.mp < skill.mpCost) {
      this.callbacks.onToast('魔力不夠囉！按 [2] 喝口烏龍茶補魔吧 🍵');
      return;
    }

    this.state.mp -= skill.mpCost;
    this.skillCooldowns[slotIndex] = skill.cooldown;
    this.attackTimer = 0.25;

    const atk = this.getAtk();
    const baseDmg = Math.round(atk * skill.powerMultiplier);

    if (skill.type === 'melee') {
      soundEngine.playSfx('attack');
      this.effects.push({
        x: this.state.x + this.facing * 36,
        y: this.state.y - 26,
        life: 0.22,
        maxLife: 0.22,
        color: skill.color,
        radius: skill.range * 0.65,
        kind: 'slash',
        facing: this.facing,
      });
      this.hitMonstersInBox(
        this.facing === 1 ? this.state.x - 10 : this.state.x - skill.range,
        this.state.y - 72,
        skill.range + 10,
        80,
        baseDmg,
        false
      );
    } else if (skill.type === 'aoe') {
      soundEngine.playSfx('magic');
      const cx =
        skill.id === 'arrow_rain' ? this.state.x + this.facing * 120 : this.state.x;
      this.effects.push({
        x: cx,
        y: this.state.y - 28,
        life: 0.42,
        maxLife: 0.42,
        color: skill.color,
        radius: skill.range,
        kind: 'ring',
      });
      this.hitMonstersInBox(
        cx - skill.range,
        this.state.y - skill.range,
        skill.range * 2,
        skill.range + 40,
        baseDmg,
        true
      );
    } else if (skill.type === 'projectile') {
      soundEngine.playSfx(this.state.job === 'mage' || this.state.job === 'cleric' ? 'magic' : 'attack');
      const kind: Projectile['kind'] =
        skill.id === 'lantern_fireball'
          ? 'fireball'
          : this.state.job === 'thief'
          ? 'shuriken'
          : this.state.job === 'archer'
          ? 'arrow'
          : this.state.job === 'cleric'
          ? 'holy'
          : 'bolt';

      const spread = skill.id === 'alley_flurry' ? [-0.14, 0, 0.14] : [0];
      for (const ang of spread) {
        const speed = kind === 'fireball' ? 460 : 540;
        this.projectiles.push({
          x: this.state.x + this.facing * 20,
          y: this.state.y - 30,
          vx: Math.cos(ang) * speed * this.facing,
          vy: Math.sin(ang) * speed,
          life: skill.range / speed,
          color: skill.color,
          damage: skill.id === 'alley_flurry' ? Math.round(baseDmg * 0.55) : baseDmg,
          radius: kind === 'fireball' ? 14 : 9,
          pierce: kind === 'fireball',
          hitIds: new Set(),
          kind,
        });
      }
    } else if (skill.type === 'teleport') {
      soundEngine.playSfx('magic');
      this.effects.push({
        x: this.state.x,
        y: this.state.y - 30,
        life: 0.3,
        maxLife: 0.3,
        color: skill.color,
        radius: 34,
        kind: 'teleport',
      });
      const oldX = this.state.x;
      const targetX = Math.max(
        40,
        Math.min(this.currentMap.width - 40, this.state.x + this.facing * skill.range)
      );
      this.state.x = targetX;
      if (skill.powerMultiplier > 0) {
        const minX = Math.min(oldX, targetX);
        this.hitMonstersInBox(minX, this.state.y - 70, Math.abs(targetX - oldX) + 30, 80, baseDmg, true);
      }
      this.effects.push({
        x: this.state.x,
        y: this.state.y - 30,
        life: 0.3,
        maxLife: 0.3,
        color: skill.color,
        radius: 34,
        kind: 'teleport',
      });
    } else if (skill.type === 'heal') {
      soundEngine.playSfx('drinkTea');
      const maxHp = this.getMaxHp();
      const healPct = this.state.job === 'cleric' ? 0.55 : 0.35;
      const gained = Math.min(maxHp - this.state.hp, Math.round(maxHp * healPct));
      this.state.hp += gained;
      this.addFloatingText(this.state.x, this.state.y - 72, `+${gained} HP ✨`, '#86efac', 17);
      this.effects.push({
        x: this.state.x,
        y: this.state.y - 26,
        life: 0.5,
        maxLife: 0.5,
        color: skill.color,
        radius: skill.range,
        kind: 'ring',
      });
      this.hitMonstersInBox(
        this.state.x - skill.range,
        this.state.y - 90,
        skill.range * 2,
        110,
        baseDmg,
        true
      );
    } else if (skill.type === 'summon') {
      soundEngine.playSfx('magic');
      this.spiritTimer = 14;
      this.spiritAttackTimer = 0.2;
      this.addFloatingText(this.state.x, this.state.y - 78, '🐾 石虎精靈「阿斑」登場！', '#ffeaa7', 15);
      this.callbacks.onToast('🐾 石虎小精靈「阿斑」會陪你自動攻擊附近怪物 14 秒！');
    }

    this.callbacks.onHudUpdate();
  }

  public tryInteractOrPortal(): void {
    // 1. 優先檢查附近 NPC
    for (const npc of this.currentMap.npcs) {
      if (Math.hypot(this.state.x - npc.x, this.state.y - npc.y) < 88) {
        this.callbacks.onOpenNpc(npc);
        return;
      }
    }
    // 2. 檢查傳送點
    for (const portal of this.currentMap.portals) {
      if (Math.hypot(this.state.x - portal.x, this.state.y - portal.y) < 70) {
        this.loadMap(portal.targetMap, portal.targetX, portal.targetY, true);
        return;
      }
    }
  }

  private bindInputs(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.canvas.addEventListener('click', (e) => {
      soundEngine.unlock();
      if (this.paused) return;
      const rect = this.canvas.getBoundingClientRect();
      const clickX = ((e.clientX - rect.left) / rect.width) * this.canvas.width + this.camX;
      const clickY = ((e.clientY - rect.top) / rect.height) * this.canvas.height;

      for (const npc of this.currentMap.npcs) {
        if (Math.abs(clickX - npc.x) < 46 && Math.abs(clickY - (npc.y - 38)) < 56) {
          this.callbacks.onOpenNpc(npc);
          return;
        }
      }
      for (const portal of this.currentMap.portals) {
        if (Math.abs(clickX - portal.x) < 44 && Math.abs(clickY - (portal.y - 45)) < 60) {
          if (Math.hypot(this.state.x - portal.x, this.state.y - portal.y) < 160) {
            this.loadMap(portal.targetMap, portal.targetX, portal.targetY, true);
          } else {
            this.callbacks.onToast('走近一點星光傳送門，按 ↑ 或再點一次就能前往喔！');
          }
          return;
        }
      }
    });
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    soundEngine.unlock();
    const code = e.code;

    if (
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)
    ) {
      e.preventDefault();
    }

    if (this.paused) return;

    const firstPress = !this.keys.has(code);
    this.keys.add(code);

    if (!firstPress) return;

    // 跳躍 / 下跳
    if (code === 'Space') {
      if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) {
        this.dropThroughTimer = 0.25;
      } else {
        this.performJump();
      }
    } else if (code === 'ArrowUp' || code === 'KeyW') {
      // 如果站在傳送點，優先傳送；否則跳躍
      const nearPortal = this.currentMap.portals.find(
        (p) => Math.hypot(this.state.x - p.x, this.state.y - p.y) < 62
      );
      if (nearPortal) {
        this.loadMap(nearPortal.targetMap, nearPortal.targetX, nearPortal.targetY, true);
      } else {
        this.performJump();
      }
    } else if (code === 'KeyZ' || code === 'KeyJ') {
      this.castSkill(0);
    } else if (code === 'KeyX' || code === 'KeyK') {
      this.castSkill(1);
    } else if (code === 'KeyC' || code === 'KeyL') {
      this.castSkill(2);
    } else if (code === 'KeyE' || code === 'KeyF') {
      this.tryInteractOrPortal();
    } else if (code === 'Digit1') {
      if (!this.useConsumable('black_tea')) this.useConsumable('milk_tea');
    } else if (code === 'Digit2') {
      if (!this.useConsumable('oolong_tea')) this.useConsumable('dongding_oolong');
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private performJump(): void {
    const job = JOBS[this.state.job];
    if (this.isGrounded) {
      this.vy = -560;
      this.isGrounded = false;
      this.jumpsUsed = 1;
      soundEngine.playSfx('jump');
    } else if (job.canDoubleJump && this.jumpsUsed < 2) {
      this.vy = -510;
      this.jumpsUsed = 2;
      soundEngine.playSfx('doubleJump');
      this.effects.push({
        x: this.state.x,
        y: this.state.y - 6,
        life: 0.24,
        maxLife: 0.24,
        color: '#81ecec',
        radius: 24,
        kind: 'ring',
      });
    }
  }

  private update(dt: number): void {
    this.elapsed += dt;
    this.autoSaveTimer += dt;
    if (this.autoSaveTimer > 12) {
      this.autoSaveTimer = 0;
      saveGame(this.state);
    }

    // 冷卻與狀態計時
    for (let i = 0; i < 3; i++) {
      if (this.skillCooldowns[i] > 0) {
        this.skillCooldowns[i] = Math.max(0, this.skillCooldowns[i] - dt);
      }
    }
    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
    if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    if (this.dropThroughTimer > 0) this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);

    // 台中公園安全區緩慢回血回魔
    if (this.currentMap.isSafeZone) {
      const maxHp = this.getMaxHp();
      const maxMp = this.getMaxMp();
      if (this.state.hp < maxHp) this.state.hp = Math.min(maxHp, this.state.hp + 18 * dt);
      if (this.state.mp < maxMp) this.state.mp = Math.min(maxMp, this.state.mp + 22 * dt);
    } else {
      // 野外緩慢自然回魔
      const maxMp = this.getMaxMp();
      if (this.state.mp < maxMp) this.state.mp = Math.min(maxMp, this.state.mp + 2.8 * dt);
    }

    // 玩家左右移動
    const job = JOBS[this.state.job];
    let dir = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) dir -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) dir += 1;

    if (dir !== 0) {
      this.facing = dir > 0 ? 1 : -1;
      this.vx = dir * job.moveSpeed;
    } else {
      this.vx *= Math.pow(0.001, dt);
      if (Math.abs(this.vx) < 4) this.vx = 0;
    }

    // 重力與平台碰撞
    const prevY = this.state.y;
    this.vy = Math.min(900, this.vy + 1350 * dt);
    this.state.x += this.vx * dt;
    this.state.y += this.vy * dt;

    this.state.x = Math.max(26, Math.min(this.currentMap.width - 26, this.state.x));

    this.isGrounded = false;
    for (const p of this.currentMap.platforms) {
      const withinX = this.state.x + 14 > p.x && this.state.x - 14 < p.x + p.w;
      if (!withinX) continue;
      if (p.oneWay && this.dropThroughTimer > 0) continue;
      if (this.vy >= 0 && prevY <= p.y + 8 && this.state.y >= p.y) {
        this.state.y = p.y;
        this.vy = 0;
        this.isGrounded = true;
        this.jumpsUsed = 0;
        break;
      }
    }

    if (this.state.y > this.currentMap.height + 60) {
      this.state.x = this.currentMap.spawnX;
      this.state.y = this.currentMap.spawnY;
      this.vy = 0;
    }

    // 相機平滑跟隨
    const targetCamX = Math.max(
      0,
      Math.min(this.currentMap.width - this.canvas.width, this.state.x - this.canvas.width * 0.45)
    );
    this.camX += (targetCamX - this.camX) * Math.min(1, dt * 8);

    // 弓箭手召喚石虎精靈自動攻擊
    if (this.spiritTimer > 0) {
      this.spiritTimer = Math.max(0, this.spiritTimer - dt);
      this.spiritAttackTimer -= dt;
      if (this.spiritAttackTimer <= 0) {
        this.spiritAttackTimer = 1.1;
        const target = this.monsters.find(
          (m) => !m.dead && Math.hypot(m.x - this.state.x, m.y - this.state.y) < 300
        );
        if (target) {
          const sx = this.state.x - this.facing * 36;
          const sy = this.state.y - 58;
          const ang = Math.atan2(target.y - 24 - sy, target.x - sx);
          this.projectiles.push({
            x: sx,
            y: sy,
            vx: Math.cos(ang) * 440,
            vy: Math.sin(ang) * 440,
            life: 0.8,
            color: '#ffeaa7',
            damage: Math.round(this.getAtk() * 0.85),
            radius: 8,
            pierce: false,
            hitIds: new Set(),
            kind: 'paw',
          });
        }
      }
    }

    this.updateProjectiles(dt);
    this.updateMonsters(dt);
    this.updateDrops(dt);
    this.updateEffectsAndTexts(dt);
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      for (const m of this.monsters) {
        if (m.dead || pr.hitIds.has(m.uid)) continue;
        const mx = m.x;
        const my = m.y - m.def.height * 0.5;
        if (
          Math.abs(pr.x - mx) < m.def.width * 0.55 + pr.radius &&
          Math.abs(pr.y - my) < m.def.height * 0.55 + pr.radius
        ) {
          pr.hitIds.add(m.uid);
          this.damageMonster(m, pr.damage, pr.vx >= 0 ? 1 : -1);
          if (!pr.pierce) {
            this.projectiles.splice(i, 1);
            break;
          }
        }
      }
    }
  }

  private hitMonstersInBox(
    bx: number,
    by: number,
    bw: number,
    bh: number,
    damage: number,
    aoe: boolean
  ): void {
    let hitCount = 0;
    for (const m of this.monsters) {
      if (m.dead) continue;
      const mx = m.x;
      const my = m.y - m.def.height * 0.5;
      if (
        mx + m.def.width * 0.45 >= bx &&
        mx - m.def.width * 0.45 <= bx + bw &&
        my + m.def.height * 0.5 >= by &&
        my - m.def.height * 0.5 <= by + bh
      ) {
        this.damageMonster(m, damage, m.x >= this.state.x ? 1 : -1);
        hitCount++;
        if (!aoe && hitCount >= 2) break;
      }
    }
  }

  private damageMonster(m: ActiveMonster, rawDamage: number, knockDir: 1 | -1): void {
    const isCrit = Math.random() < (this.state.job === 'thief' ? 0.32 : 0.16);
    const variance = 0.9 + Math.random() * 0.22;
    const dmg = Math.max(
      1,
      Math.round((rawDamage * variance - m.def.def * 0.6) * (isCrit ? 1.55 : 1))
    );

    m.hp -= dmg;
    m.hurtTimer = 0.22;
    m.x = Math.max(m.patrolMinX, Math.min(m.patrolMaxX, m.x + knockDir * (m.def.isBoss ? 8 : 20)));
    soundEngine.playSfx('hit');

    this.addFloatingText(
      m.x + (Math.random() - 0.5) * 18,
      m.y - m.def.height - 10,
      isCrit ? `💥 ${dmg}!` : `${dmg}`,
      isCrit ? '#ffd32a' : '#ffffff',
      isCrit ? 20 : 16
    );

    if (m.hp <= 0) {
      this.killMonster(m);
    }
  }

  private killMonster(m: ActiveMonster): void {
    m.dead = true;
    const sp = this.currentMap.spawns[m.spawnIndex];
    m.respawnTimer = sp.respawnSec;

    // 發現圖鑑記錄
    if (!this.state.discoveredMonsters.includes(m.def.id)) {
      this.state.discoveredMonsters.push(m.def.id);
    }

    // 任務擊殺進度
    for (const qid of Object.keys(this.state.quests)) {
      const prog = this.state.quests[qid];
      const q = QUESTS[qid];
      if (prog.status === 'active' && q?.objective.type === 'kill' && q.objective.targetId === m.def.id) {
        prog.count = Math.min(q.objective.required, prog.count + 1);
        if (prog.count === q.objective.required) {
          this.callbacks.onToast(`✨ 任務【${q.title}】目標達成！回台中公園找 NPC 領獎吧！`);
        }
      }
    }

    // 獲得經驗
    this.gainExp(m.def.exp);
    this.addFloatingText(m.x, m.y - m.def.height - 26, `+${m.def.exp} EXP`, '#a3e635', 13);

    // 噴金幣（盜賊有幸運加碼！）
    const thiefBonus = this.state.job === 'thief' ? 1.2 : 1;
    const gold = Math.round(
      (m.def.goldMin + Math.random() * (m.def.goldMax - m.def.goldMin)) * thiefBonus
    );
    const coinStacks = m.def.isBoss ? 5 : 2;
    for (let i = 0; i < coinStacks; i++) {
      this.drops.push({
        uid: this.nextUid++,
        x: m.x,
        y: m.y - 24,
        vx: (Math.random() - 0.5) * 180,
        vy: -240 - Math.random() * 140,
        kind: 'gold',
        amount: Math.max(1, Math.round(gold / coinStacks)),
        label: `${Math.max(1, Math.round(gold / coinStacks))} G`,
        color: '#f9ca24',
        icon: '🪙',
        life: 30,
      });
    }

    // 噴道具掉落物
    for (const drop of m.def.drops) {
      if (Math.random() <= drop.chance) {
        const item = ITEMS[drop.itemId];
        if (!item) continue;
        this.drops.push({
          uid: this.nextUid++,
          x: m.x,
          y: m.y - 28,
          vx: (Math.random() - 0.5) * 210,
          vy: -280 - Math.random() * 140,
          kind: 'item',
          amount: 1,
          itemId: item.id,
          label: item.name,
          color: item.color,
          icon: item.icon,
          life: 35,
        });
      }
    }

    this.effects.push({
      x: m.x,
      y: m.y - m.def.height * 0.5,
      life: 0.4,
      maxLife: 0.4,
      color: m.def.isBoss ? '#ffd700' : '#ffeaa7',
      radius: m.def.isBoss ? 72 : 42,
      kind: 'sparkle',
    });

    this.callbacks.onHudUpdate();
  }

  private gainExp(amount: number): void {
    this.state.exp += amount;
    let needed = this.getExpNeeded();
    while (this.state.exp >= needed) {
      this.state.exp -= needed;
      this.state.level += 1;
      this.state.hp = this.getMaxHp();
      this.state.mp = this.getMaxMp();
      soundEngine.playSfx('levelUp');
      this.effects.push({
        x: this.state.x,
        y: this.state.y,
        life: 1.0,
        maxLife: 1.0,
        color: '#ffd32a',
        radius: 60,
        kind: 'levelup',
      });
      this.addFloatingText(this.state.x, this.state.y - 96, `🌟 LEVEL UP! Lv.${this.state.level}`, '#ffeaa7', 20);
      this.callbacks.onToast(`🎉 升級啦！目前 Lv.${this.state.level}，體力與魔力完全恢復！`);
      needed = this.getExpNeeded();
    }
  }

  private updateMonsters(dt: number): void {
    for (const m of this.monsters) {
      if (m.dead) {
        m.respawnTimer -= dt;
        if (m.respawnTimer <= 0) {
          const sp = this.currentMap.spawns[m.spawnIndex];
          m.dead = false;
          m.hp = m.def.maxHp;
          m.x = sp.x;
          m.y = sp.y;
          m.hurtTimer = 0;
        }
        continue;
      }

      if (m.hurtTimer > 0) m.hurtTimer = Math.max(0, m.hurtTimer - dt);

      // 可愛隨機台詞
      m.quipTimer -= dt;
      if (m.quipTimer <= 0) {
        if (m.quipText) {
          m.quipText = undefined;
          m.quipTimer = 4 + Math.random() * 5;
        } else {
          m.quipText = m.def.quips[Math.floor(Math.random() * m.def.quips.length)];
          m.quipTimer = 2.4;
        }
      }

      // 巡邏與追擊
      const distX = this.state.x - m.x;
      const distY = Math.abs(this.state.y - m.y);
      if (Math.abs(distX) < 220 && distY < 50 && !this.currentMap.isSafeZone) {
        m.facing = distX >= 0 ? 1 : -1;
        m.vx = m.facing * m.def.speed;
      } else {
        m.aiTimer -= dt;
        if (m.aiTimer <= 0) {
          m.aiTimer = 1.5 + Math.random() * 2;
          m.facing = Math.random() > 0.5 ? 1 : -1;
          m.vx = m.facing * m.def.speed * 0.6;
        }
      }

      m.x += m.vx * dt;
      if (m.x <= m.patrolMinX) {
        m.x = m.patrolMinX;
        m.facing = 1;
        m.vx = Math.abs(m.vx);
      } else if (m.x >= m.patrolMaxX) {
        m.x = m.patrolMaxX;
        m.facing = -1;
        m.vx = -Math.abs(m.vx);
      }

      // 玩家碰撞受傷（含台北水抗／台中毒抗／高雄火抗判定！）
      if (
        this.hurtTimer <= 0 &&
        Math.abs(this.state.x - m.x) < m.def.width * 0.45 + 14 &&
        Math.abs(this.state.y - m.y) < m.def.height * 0.65
      ) {
        this.damagePlayer(m);
      }
    }
  }

  private damagePlayer(m: ActiveMonster): void {
    const origin = ORIGINS[this.state.origin];
    let dmg = Math.max(1, Math.round(m.def.atk - this.getDef() * 0.65));
    let resisted = false;

    if (m.def.element === origin.resistElement) {
      dmg = Math.max(1, Math.round(dmg * (1 - origin.resistRate)));
      resisted = true;
    }

    this.state.hp = Math.max(0, this.state.hp - dmg);
    this.hurtTimer = 1.05;
    this.vy = -260;
    this.vx = this.state.x >= m.x ? 190 : -190;
    soundEngine.playSfx('hurt');

    this.addFloatingText(
      this.state.x,
      this.state.y - 68,
      resisted ? `${origin.emoji} ${origin.name}抗性! -${dmg}` : `-${dmg}`,
      resisted ? '#74b9ff' : '#ff5252',
      resisted ? 14 : 16
    );

    if (this.state.hp <= 0) {
      this.state.hp = Math.round(this.getMaxHp() * 0.65);
      this.state.mp = Math.round(this.getMaxMp() * 0.65);
      this.callbacks.onToast('💫 體力透支了！雲霧精靈溫柔地送你回【台中公園】喝茶休息～');
      this.loadMap('taichung_park', 460, 500, true);
    } else {
      this.callbacks.onHudUpdate();
    }
  }

  private updateDrops(dt: number): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.drops.splice(i, 1);
        continue;
      }

      const prevY = d.y;
      d.vy = Math.min(720, d.vy + 950 * dt);
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= Math.pow(0.08, dt);

      for (const p of this.currentMap.platforms) {
        if (d.x >= p.x && d.x <= p.x + p.w && d.vy >= 0 && prevY <= p.y + 6 && d.y >= p.y) {
          d.y = p.y;
          d.vy = 0;
          break;
        }
      }

      // 靠近自動拾取（老楓之谷寵物自動撿寶感，輕鬆又爽快！）
      if (Math.hypot(this.state.x - d.x, this.state.y - 18 - d.y) < 52 && d.life < 29.7) {
        if (d.kind === 'gold') {
          this.state.gold += d.amount;
          soundEngine.playSfx('coin');
          this.addFloatingText(this.state.x, this.state.y - 62, `+${d.amount} G`, '#ffd32a', 13);
        } else if (d.itemId) {
          this.addItem(d.itemId, d.amount);
          soundEngine.playSfx('pickup');
          this.addFloatingText(this.state.x, this.state.y - 62, `獲得 ${d.label}`, '#81ecec', 13);
          this.callbacks.onToast(`🎒 撿到【${d.label}】！`);
        }
        this.drops.splice(i, 1);
        this.callbacks.onHudUpdate();
      }
    }
  }

  private addItem(itemId: string, qty: number): void {
    this.state.inventory[itemId] = (this.state.inventory[itemId] ?? 0) + qty;
    // 同步收集類任務進度
    for (const qid of Object.keys(this.state.quests)) {
      const prog = this.state.quests[qid];
      const q = QUESTS[qid];
      if (prog.status === 'active' && q?.objective.type === 'collect' && q.objective.targetId === itemId) {
        prog.count = this.state.inventory[itemId] ?? 0;
        if (prog.count >= q.objective.required) {
          this.callbacks.onToast(`✨ 收集完成【${q.title}】！回台中公園交任務吧！`);
        }
      }
    }
  }

  private updateEffectsAndTexts(dt: number): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].life -= dt;
      if (this.effects[i].life <= 0) this.effects.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.y += t.vy * dt;
      t.life -= dt;
      if (t.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string, size: number): void {
    this.floatingTexts.push({ x, y, vy: -46, text, color, size, life: 1.05 });
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);

    // 1. 台中特色多層視差童話背景
    renderMapBackground(ctx, this.currentMap, w, h, this.camX, this.elapsed);

    // 2. 平台
    renderPlatforms(ctx, this.currentMap.platforms, this.camX);

    ctx.save();
    ctx.translate(-this.camX, 0);

    // 3. 星光傳送點
    for (const portal of this.currentMap.portals) {
      renderPortal(ctx, portal, this.elapsed);
    }

    // 4. NPC
    for (const npc of this.currentMap.npcs) {
      renderNpc(ctx, npc, this.getNpcQuestBadge(npc), this.elapsed);
    }

    // 5. 怪物
    for (const m of this.monsters) {
      if (m.dead) continue;
      renderMonster(
        ctx,
        {
          def: m.def,
          x: m.x,
          y: m.y,
          facing: m.facing,
          hp: m.hp,
          hurtTimer: m.hurtTimer,
          quipText: m.quipText,
        },
        this.elapsed
      );
    }

    // 6. 地上彈跳掉落物
    for (const d of this.drops) {
      renderLootDrop(ctx, d, this.elapsed);
    }

    // 7. 弓箭手石虎精靈
    if (this.spiritTimer > 0) {
      renderLeopardCatSpirit(
        ctx,
        this.state.x - this.facing * 38,
        this.state.y - 54,
        this.elapsed
      );
    }

    // 8. 玩家 Q 版紙娃娃角色
    renderChibiCharacter(
      ctx,
      {
        x: this.state.x,
        y: this.state.y,
        facing: this.facing,
        job: this.state.job,
        appearance: this.state.appearance,
        isMoving: Math.abs(this.vx) > 15,
        isGrounded: this.isGrounded,
        attackTimer: this.attackTimer,
        hurtTimer: this.hurtTimer,
        name: this.state.name,
        level: this.state.level,
      },
      this.elapsed
    );

    // 9. 投射物（天燈火球、飛鏢、箭矢、聖光羽）
    for (const pr of this.projectiles) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      if (pr.kind === 'fireball') {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, pr.radius * 1.8);
        g.addColorStop(0, '#fff7cc');
        g.addColorStop(0.5, '#ff7675');
        g.addColorStop(1, 'rgba(255, 118, 117, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius * 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffeaa7';
        ctx.beginPath();
        ctx.roundRect(-7, -9, 14, 18, 5);
        ctx.fill();
      } else if (pr.kind === 'shuriken') {
        ctx.rotate(this.elapsed * 22);
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          ctx.rotate(Math.PI / 2);
          ctx.moveTo(0, 0);
          ctx.lineTo(3, -11);
          ctx.lineTo(-3, -3);
        }
        ctx.fill();
      } else if (pr.kind === 'arrow') {
        const ang = Math.atan2(pr.vy, pr.vx);
        ctx.rotate(ang);
        ctx.strokeStyle = '#6ab04c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(12, 0);
        ctx.stroke();
        ctx.fillStyle = '#d9f99d';
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(8, -5);
        ctx.lineTo(8, 5);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 10. 技能與升級特效
    for (const ef of this.effects) {
      const progress = 1 - ef.life / ef.maxLife;
      ctx.save();
      ctx.globalAlpha = 1 - progress;
      if (ef.kind === 'ring' || ef.kind === 'teleport') {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 5 * (1 - progress);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.radius * (0.35 + progress * 0.75), 0, Math.PI * 2);
        ctx.stroke();
      } else if (ef.kind === 'slash') {
        ctx.translate(ef.x, ef.y);
        ctx.scale(ef.facing ?? 1, 1);
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 8 * (1 - progress);
        ctx.beginPath();
        ctx.arc(0, 0, ef.radius, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
      } else if (ef.kind === 'levelup') {
        const beam = ctx.createLinearGradient(ef.x, ef.y - 260, ef.x, ef.y);
        beam.addColorStop(0, 'rgba(255, 234, 167, 0)');
        beam.addColorStop(0.5, 'rgba(255, 234, 167, 0.75)');
        beam.addColorStop(1, 'rgba(255, 211, 42, 0.9)');
        ctx.fillStyle = beam;
        ctx.fillRect(ef.x - 42, ef.y - 260, 84, 260);
      } else {
        ctx.fillStyle = ef.color;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.radius * (0.4 + progress * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 11. 跳動傷害與獎勵數字
    for (const t of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, t.life * 1.4);
      ctx.font = `bold ${t.size}px "Noto Sans TC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(24, 18, 36, 0.88)';
      ctx.lineWidth = 4;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }

    // 互動提示氣泡（靠近 NPC 時）
    for (const npc of this.currentMap.npcs) {
      if (Math.hypot(this.state.x - npc.x, this.state.y - npc.y) < 88) {
        ctx.save();
        ctx.fillStyle = 'rgba(24, 20, 38, 0.85)';
        ctx.beginPath();
        ctx.roundRect(npc.x - 58, npc.y - 124, 116, 22, 8);
        ctx.fill();
        ctx.fillStyle = '#ffeaa7';
        ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('按 [E] 或點擊對話', npc.x, npc.y - 109);
        ctx.restore();
      }
    }

    ctx.restore();
  }
}
