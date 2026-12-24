import { MapDef, MapId } from '../types/game';

export const MAPS: Record<MapId, MapDef> = {
  // 1. 台中公園（湖心亭・安全新手村）
  taichung_park: {
    id: 'taichung_park',
    name: '台中公園・湖心亭',
    subtitle: '微風垂柳與雙圓頂紅亭，旅人喝茶出發的起點',
    regionLabel: '台中・翡翠盆地',
    recommendedLevel: '安全城鎮',
    isSafeZone: true,
    bgm: 'taichung_park',
    width: 1900,
    height: 700,
    spawnX: 460,
    spawnY: 500,
    platforms: [
      // 主地面（石板公園步道）
      { x: 0, y: 560, w: 1900, h: 140, style: 'grass' },
      // 湖畔木棧道與亭台高台（避開茶攤招牌與湖心亭視線）
      { x: 60, y: 445, w: 210, h: 18, oneWay: true, style: 'wood' },
      { x: 560, y: 445, w: 360, h: 18, oneWay: true, style: 'wood' },
      { x: 1180, y: 455, w: 260, h: 18, oneWay: true, style: 'wood' },
      { x: 1040, y: 345, w: 210, h: 16, oneWay: true, style: 'wood' },
    ],
    portals: [
      {
        x: 1760,
        y: 560,
        targetMap: 'fengjia_market',
        targetX: 140,
        targetY: 500,
        label: '前往【逢甲夜市】',
      },
    ],
    npcs: [
      {
        id: 'npc_tea_grandma',
        name: '金珠姨',
        title: '湖心亭古早味茶攤',
        x: 360,
        y: 560,
        appearance: 'grandma_tea',
        greeting:
          '來來來！出門打怪前先帶幾杯紅茶補血、烏龍茶補魔！這年頭打怪比當社畜開心多了啦～',
        shopItemIds: [
          'black_tea',
          'oolong_tea',
          'milk_tea',
          'dongding_oolong',
          'hat_straw',
          'cape_cloud',
        ],
        questIds: ['q_grandma_tea_spores'],
      },
      {
        id: 'npc_engineer',
        name: '阿哲',
        title: '剛離職的前工程師',
        x: 740,
        y: 445,
        appearance: 'ex_engineer',
        greeting:
          '坐在湖心亭看水面發呆，不用接凌晨三點的 On-Call 電話，這才是人生啊…',
        questIds: ['q_quit_job_test'],
      },
      {
        id: 'npc_guild_guide',
        name: '小嵐',
        title: '雲霧冒險公會導師',
        x: 1320,
        y: 560,
        appearance: 'guild_guide',
        greeting:
          '歡迎來到雲霧島！往右依序是【逢甲夜市 → 台中國家歌劇院 → 金錢豹】，也可以用右上角地圖傳送喔！',
        questIds: ['q_opera_harmony', 'q_golden_leopard_legend'],
      },
    ],
    spawns: [
      // 台中公園右側小草坪的迷路珍奶精靈（讓玩家一進場就能看到並練習打怪掉寶！）
      { monsterId: 'boba_spirit', x: 1020, y: 560, patrolMinX: 880, patrolMaxX: 1200, respawnSec: 5 },
      { monsterId: 'boba_spirit', x: 1520, y: 560, patrolMinX: 1410, patrolMaxX: 1680, respawnSec: 5 },
    ],
  },

  // 2. 逢甲夜市（奇幻燈籠街市・Lv.1–4）
  fengjia_market: {
    id: 'fengjia_market',
    name: '逢甲夜市・星燈街市',
    subtitle: '紙燈籠搖曳、香氣四溢的童話夜市冒險街',
    regionLabel: '台中・翡翠盆地',
    recommendedLevel: 'Lv.1 ~ 4',
    isSafeZone: false,
    bgm: 'fengjia_market',
    width: 2200,
    height: 700,
    spawnX: 150,
    spawnY: 500,
    platforms: [
      { x: 0, y: 560, w: 2200, h: 140, style: 'stone' },
      // 夜市攤位遮雨棚平台（可以跳上去打怪！）
      { x: 260, y: 440, w: 300, h: 18, oneWay: true, style: 'stall' },
      { x: 680, y: 380, w: 340, h: 18, oneWay: true, style: 'stall' },
      { x: 1120, y: 440, w: 320, h: 18, oneWay: true, style: 'stall' },
      { x: 1560, y: 375, w: 340, h: 18, oneWay: true, style: 'stall' },
      { x: 910, y: 270, w: 270, h: 16, oneWay: true, style: 'stall' },
    ],
    portals: [
      {
        x: 100,
        y: 560,
        targetMap: 'taichung_park',
        targetX: 1680,
        targetY: 500,
        label: '返回【台中公園】',
      },
      {
        x: 2080,
        y: 560,
        targetMap: 'taichung_opera',
        targetX: 140,
        targetY: 500,
        label: '前往【台中國家歌劇院】',
      },
    ],
    npcs: [],
    spawns: [
      { monsterId: 'boba_spirit', x: 420, y: 560, patrolMinX: 250, patrolMaxX: 680, respawnSec: 5 },
      { monsterId: 'boba_spirit', x: 390, y: 440, patrolMinX: 280, patrolMaxX: 540, respawnSec: 5 },
      { monsterId: 'boba_spirit', x: 960, y: 560, patrolMinX: 760, patrolMaxX: 1220, respawnSec: 5 },
      { monsterId: 'mist_mushroom', x: 840, y: 380, patrolMinX: 700, patrolMaxX: 1000, respawnSec: 6 },
      { monsterId: 'mist_mushroom', x: 1380, y: 560, patrolMinX: 1180, patrolMaxX: 1620, respawnSec: 6 },
      { monsterId: 'tiger_89', x: 1730, y: 375, patrolMinX: 1580, patrolMaxX: 1880, respawnSec: 7 },
      { monsterId: 'tiger_89', x: 1780, y: 560, patrolMinX: 1550, patrolMaxX: 1960, respawnSec: 7 },
      // 彩蛋：偶爾來逢甲逛夜市的南部旅行微糖精靈！
      { monsterId: 'sugar_sprite', x: 1040, y: 270, patrolMinX: 930, patrolMaxX: 1160, respawnSec: 12 },
    ],
  },

  // 3. 台中國家歌劇院（白雲曲牆殿堂・Lv.3–7）
  taichung_opera: {
    id: 'taichung_opera',
    name: '台中國家歌劇院・白雲曲牆',
    subtitle: '純白流線美聲涵洞與倒映星光的夢幻空中花園',
    regionLabel: '台中・七期星區',
    recommendedLevel: 'Lv.4 ~ 7',
    isSafeZone: false,
    bgm: 'taichung_opera',
    width: 2250,
    height: 700,
    spawnX: 150,
    spawnY: 500,
    platforms: [
      { x: 0, y: 560, w: 2250, h: 140, style: 'marble' },
      // 曲牆漂浮大理石舞台
      { x: 260, y: 445, w: 320, h: 18, oneWay: true, style: 'marble' },
      { x: 670, y: 360, w: 380, h: 18, oneWay: true, style: 'marble' },
      { x: 1160, y: 430, w: 340, h: 18, oneWay: true, style: 'marble' },
      { x: 1590, y: 355, w: 360, h: 18, oneWay: true, style: 'marble' },
      { x: 860, y: 245, w: 360, h: 16, oneWay: true, style: 'marble' },
    ],
    portals: [
      {
        x: 100,
        y: 560,
        targetMap: 'fengjia_market',
        targetX: 1980,
        targetY: 500,
        label: '返回【逢甲夜市】',
      },
      {
        x: 2130,
        y: 560,
        targetMap: 'golden_leopard',
        targetX: 150,
        targetY: 500,
        label: '前往【金錢豹】',
      },
    ],
    npcs: [],
    spawns: [
      { monsterId: 'mist_mushroom', x: 420, y: 560, patrolMinX: 250, patrolMaxX: 680, respawnSec: 6 },
      { monsterId: 'opera_note', x: 420, y: 445, patrolMinX: 280, patrolMaxX: 560, respawnSec: 6 },
      { monsterId: 'opera_note', x: 840, y: 360, patrolMinX: 690, patrolMaxX: 1020, respawnSec: 6 },
      { monsterId: 'opera_note', x: 1030, y: 245, patrolMinX: 880, patrolMaxX: 1200, respawnSec: 7 },
      { monsterId: 'tiger_89', x: 1320, y: 430, patrolMinX: 1180, patrolMaxX: 1480, respawnSec: 7 },
      { monsterId: 'opera_note', x: 1480, y: 560, patrolMinX: 1220, patrolMaxX: 1740, respawnSec: 6 },
      { monsterId: 'tiger_89', x: 1760, y: 355, patrolMinX: 1610, patrolMaxX: 1920, respawnSec: 7 },
    ],
  },

  // 4. 金錢豹（璀璨金豹大飯店・高階練功＆小王圖 Lv.6–10）
  golden_leopard: {
    id: 'golden_leopard',
    name: '金錢豹・璀璨金豹殿',
    subtitle: '台中傳說的金色童話巴洛克宮殿，水晶吊燈與金幣齊飛',
    regionLabel: '台中・台灣大道傳奇區',
    recommendedLevel: 'Lv.6 ~ 10 (小王)',
    isSafeZone: false,
    bgm: 'golden_leopard',
    width: 2150,
    height: 700,
    spawnX: 150,
    spawnY: 500,
    platforms: [
      { x: 0, y: 560, w: 2150, h: 140, style: 'chandelier' },
      // 水晶吊燈與金絲絨高台
      { x: 300, y: 435, w: 300, h: 18, oneWay: true, style: 'chandelier' },
      { x: 740, y: 365, w: 380, h: 18, oneWay: true, style: 'chandelier' },
      { x: 1260, y: 435, w: 320, h: 18, oneWay: true, style: 'chandelier' },
      { x: 1660, y: 360, w: 320, h: 18, oneWay: true, style: 'chandelier' },
      { x: 960, y: 250, w: 340, h: 16, oneWay: true, style: 'chandelier' },
    ],
    portals: [
      {
        x: 100,
        y: 560,
        targetMap: 'taichung_opera',
        targetX: 2020,
        targetY: 500,
        label: '返回【台中國家歌劇院】',
      },
    ],
    npcs: [],
    spawns: [
      { monsterId: 'tiger_89', x: 450, y: 560, patrolMinX: 280, patrolMaxX: 720, respawnSec: 7 },
      { monsterId: 'tiger_89', x: 450, y: 435, patrolMinX: 320, patrolMaxX: 580, respawnSec: 7 },
      { monsterId: 'mist_mushroom', x: 910, y: 365, patrolMinX: 760, patrolMaxX: 1100, respawnSec: 7 },
      { monsterId: 'opera_note', x: 1120, y: 250, patrolMinX: 980, patrolMaxX: 1280, respawnSec: 8 },
      { monsterId: 'tiger_89', x: 1410, y: 435, patrolMinX: 1280, patrolMaxX: 1560, respawnSec: 7 },
      // 小頭目：金豹大總管！
      {
        monsterId: 'golden_leopard_boss',
        x: 1520,
        y: 560,
        patrolMinX: 1050,
        patrolMaxX: 1920,
        respawnSec: 18,
      },
    ],
  },
};

export const MAP_LIST: MapDef[] = [
  MAPS.taichung_park,
  MAPS.fengjia_market,
  MAPS.taichung_opera,
  MAPS.golden_leopard,
];
