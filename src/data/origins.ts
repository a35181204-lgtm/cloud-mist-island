import { OriginDef, OriginId } from '../types/game';

export const ORIGINS: Record<OriginId, OriginDef> = {
  taipei: {
    id: 'taipei',
    name: '台北',
    title: '雨霧星都',
    tagline: '飄著細雨的浮空捷運與紅磚魔法塔，偶爾會在地下街迷路。',
    passiveName: '雨都體質',
    passiveDesc: '水屬性傷害減免 15%（淋雨通勤早已習慣）',
    resistElement: 'water',
    resistRate: 0.15,
    badgeColor: '#4fa3d1',
    emoji: '🌧️',
  },
  taichung: {
    id: 'taichung',
    name: '台中',
    title: '翡翠盆地',
    tagline: '陽光暖和、茶香四溢的奇幻盆地，空氣偶爾帶點神祕紫霧。',
    passiveName: '盆地百毒不侵',
    passiveDesc: '毒屬性傷害減免 15%（連迷霧毒菇都奈何不了你）',
    resistElement: 'poison',
    resistRate: 0.15,
    badgeColor: '#5cb874',
    emoji: '🌿',
  },
  kaohsiung: {
    id: 'kaohsiung',
    name: '高雄',
    title: '烈陽港都',
    tagline: '海風吹拂的燦爛星港，聽說這裡的微糖紅茶跟全糖一樣甜。',
    passiveName: '南國烈陽體質',
    passiveDesc: '火屬性傷害減免 15%（大太陽下照樣精力滿滿）',
    resistElement: 'fire',
    resistRate: 0.15,
    badgeColor: '#e87a42',
    emoji: '☀️',
  },
};

export const ORIGIN_LIST: OriginDef[] = [
  ORIGINS.taichung,
  ORIGINS.taipei,
  ORIGINS.kaohsiung,
];
