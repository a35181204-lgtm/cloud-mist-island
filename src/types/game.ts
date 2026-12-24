export type OriginId = 'taipei' | 'taichung' | 'kaohsiung';
export type JobId = 'warrior' | 'mage' | 'thief' | 'archer' | 'cleric';
export type ElementType = 'physical' | 'water' | 'poison' | 'fire' | 'holy' | 'sound';

export type MapId =
  | 'taichung_park'
  | 'fengjia_market'
  | 'taichung_opera'
  | 'golden_leopard';

export type BgmTrackId =
  | 'title'
  | 'taichung_park'
  | 'fengjia_market'
  | 'taichung_opera'
  | 'golden_leopard';

export interface Appearance {
  hairStyle: number; // 0..5
  hairColor: string;
  skinTone: string;
  eyeStyle: number;  // 0..3
  outfitColor: string;
  hatId: string | null;
  capeId: string | null;
}

export interface OriginDef {
  id: OriginId;
  name: string;
  title: string;
  tagline: string;
  passiveName: string;
  passiveDesc: string;
  resistElement: ElementType;
  resistRate: number; // e.g., 0.15 => 15% damage reduction
  badgeColor: string;
  emoji: string;
}

export interface SkillDef {
  id: string;
  name: string;
  keyHint: string;
  mpCost: number;
  cooldown: number; // seconds
  desc: string;
  element: ElementType;
  powerMultiplier: number;
  range: number;
  type: 'melee' | 'projectile' | 'aoe' | 'heal' | 'teleport' | 'summon';
  color: string;
}

export interface JobDef {
  id: JobId;
  name: string;
  englishName: string;
  icon: string;
  roleDesc: string;
  taiwanFlavor: string;
  weaponName: string;
  accentColor: string;
  baseHp: number;
  baseMp: number;
  baseAtk: number;
  baseDef: number;
  hpPerLevel: number;
  mpPerLevel: number;
  atkPerLevel: number;
  moveSpeed: number;
  canDoubleJump: boolean;
  skills: [SkillDef, SkillDef, SkillDef]; // Basic [Z], Skill 1 [X], Skill 2 [C]
}

export interface ItemDef {
  id: string;
  name: string;
  category: 'consumable' | 'loot' | 'equip_hat' | 'equip_cape' | 'equip_weapon';
  icon: string;
  color: string;
  desc: string;
  price: number;
  hpRestore?: number;
  mpRestore?: number;
  atkBonus?: number;
  defBonus?: number;
  rarity: 'common' | 'uncommon' | 'rare' | 'legendary';
}

export interface MonsterDrop {
  itemId: string;
  chance: number; // 0..1
}

export interface MonsterDef {
  id: string;
  name: string;
  level: number;
  maxHp: number;
  atk: number;
  def: number;
  exp: number;
  goldMin: number;
  goldMax: number;
  speed: number;
  width: number;
  height: number;
  element: ElementType;
  isBoss?: boolean;
  flavorText: string;
  quips: string[];
  drops: MonsterDrop[];
  visualKind:
    | 'boba_spirit'
    | 'mist_mushroom'
    | 'tiger_89'
    | 'opera_note'
    | 'golden_leopard_boss'
    | 'sugar_sprite'
    | 'sky_dragon';
}

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  oneWay?: boolean;
  style?: 'stone' | 'wood' | 'stall' | 'marble' | 'chandelier' | 'grass';
}

export interface Portal {
  x: number;
  y: number;
  targetMap: MapId;
  targetX: number;
  targetY: number;
  label: string;
}

export interface NpcDef {
  id: string;
  name: string;
  title: string;
  x: number;
  y: number;
  appearance: 'grandma_tea' | 'ex_engineer' | 'guild_guide' | 'leopard_host';
  greeting: string;
  shopItemIds?: string[];
  questIds?: string[];
}

export interface SpawnPoint {
  monsterId: string;
  x: number;
  y: number;
  patrolMinX: number;
  patrolMaxX: number;
  respawnSec: number;
}

export interface MapDef {
  id: MapId;
  name: string;
  subtitle: string;
  regionLabel: string;
  recommendedLevel: string;
  isSafeZone: boolean;
  bgm: BgmTrackId;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  platforms: Platform[];
  portals: Portal[];
  npcs: NpcDef[];
  spawns: SpawnPoint[];
}

export interface QuestObjective {
  type: 'kill' | 'collect';
  targetId: string;
  targetName: string;
  required: number;
}

export interface QuestDef {
  id: string;
  title: string;
  giverNpcId: string;
  summary: string;
  introDialogue: string;
  progressDialogue: string;
  completeDialogue: string;
  objective: QuestObjective;
  rewardExp: number;
  rewardGold: number;
  rewardItems: { itemId: string; qty: number }[];
}

export interface QuestProgress {
  questId: string;
  status: 'active' | 'completed';
  count: number;
}

export interface PlayerSaveData {
  name: string;
  origin: OriginId;
  job: JobId;
  appearance: Appearance;
  level: number;
  exp: number;
  hp: number;
  mp: number;
  gold: number;
  mapId: MapId;
  x: number;
  y: number;
  inventory: Record<string, number>;
  equippedHat: string | null;
  equippedCape: string | null;
  quests: Record<string, QuestProgress>;
  discoveredMonsters: string[];
  updatedAt: number;
}
