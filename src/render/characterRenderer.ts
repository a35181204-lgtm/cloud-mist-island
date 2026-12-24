import { Appearance, JobId } from '../types/game';
import { JOBS } from '../data/jobs';
import { getArtAsset } from './assetLoader';

export interface CharacterRenderState {
  x: number;
  y: number; // feet Y
  facing: 1 | -1;
  job: JobId;
  appearance: Appearance;
  isMoving: boolean;
  isGrounded: boolean;
  attackTimer: number; // >0 while swinging/casting
  hurtTimer: number;
  name?: string;
  level?: number;
  scale?: number;
}

export const HAIR_COLORS = [
  { name: '栗子棕', value: '#5c3d2e' },
  { name: '烏龍墨黑', value: '#2d3142' },
  { name: '奶茶金', value: '#e0a96d' },
  { name: '櫻花粉', value: '#f08cae' },
  { name: '晴空藍', value: '#5fa8d3' },
  { name: '翡翠綠', value: '#4e9f76' },
];

export const OUTFIT_COLORS = [
  { name: '童話赤紅', value: '#e05a5a' },
  { name: '星夜靛藍', value: '#536dfe' },
  { name: '森林薄荷', value: '#43aa8b' },
  { name: '暖陽金黃', value: '#f3b749' },
  { name: '薰衣草紫', value: '#9b72cf' },
  { name: '奶茶米白', value: '#d9a066' },
];

export const SKIN_TONES = ['#ffe3cc', '#fbd4b4', '#f3c19d'];

export function renderChibiCharacter(
  ctx: CanvasRenderingContext2D,
  state: CharacterRenderState,
  time: number
): void {
  const {
    x,
    y,
    facing,
    job,
    appearance,
    isMoving,
    isGrounded,
    attackTimer,
    hurtTimer,
    name,
    level,
    scale = 1,
  } = state;

  const jobDef = JOBS[job];
  const heroSprite = getArtAsset('hero_chibi');

  // === 高質感手繪鮮明線條卡通 Q 版主角精靈圖 ===
  if (heroSprite) {
    const hop = isMoving
      ? Math.abs(Math.sin(time * 13)) * 7
      : isGrounded
      ? Math.sin(time * 3.4) * 1.5
      : 0;
    const breathScaleY = isGrounded
      ? 1 + Math.sin(time * (isMoving ? 13 : 3.4)) * (isMoving ? 0.045 : 0.022)
      : 1.05;
    const breathScaleX = 1 / Math.sqrt(breathScaleY);
    const tilt = isMoving ? Math.sin(time * 13) * 0.075 : 0;
    const lunge = attackTimer > 0 ? Math.sin((attackTimer / 0.25) * Math.PI) * 12 : 0;
    const attackTilt = attackTimer > 0 ? Math.sin((attackTimer / 0.25) * Math.PI) * 0.18 : 0;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // 腳底自然陰影
    if (isGrounded) {
      ctx.fillStyle = 'rgba(28, 22, 36, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 1, 22, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (hurtTimer > 0 && Math.floor(time * 24) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    ctx.save();
    ctx.scale(facing, 1);
    ctx.translate(lunge, -hop);
    ctx.rotate(tilt + attackTilt);
    ctx.scale(breathScaleX, breathScaleY);

    // 披風（裝備後疊加在背後）
    if (appearance.capeId) {
      const capeColor = appearance.capeId === 'cape_golden_leopard' ? '#f6c324' : '#74d7e8';
      const capeSway = Math.sin(time * 6) * 5 + (isMoving ? -8 : 0);
      ctx.fillStyle = capeColor;
      ctx.beginPath();
      ctx.moveTo(-10, -40);
      ctx.quadraticCurveTo(-36 + capeSway, -24, -32 + capeSway, -5);
      ctx.lineTo(-4, -10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = appearance.capeId === 'cape_golden_leopard' ? '#fff4b8' : '#e0fbff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 繪製手繪 Q 版主角（高約 92px，黃金老楓之谷可愛比例！）
    const spriteH = 92;
    const spriteW = spriteH * (heroSprite.naturalWidth / heroSprite.naturalHeight);
    ctx.drawImage(heroSprite, -spriteW * 0.45, -spriteH + 5, spriteW, spriteH);

    // 裝備帽子疊加在可愛頭頂
    if (appearance.hatId) {
      ctx.save();
      ctx.translate(-3, -18);
      drawHat(ctx, appearance.hatId);
      ctx.restore();
    }

    ctx.restore();

    // 角色名牌
    if (name) {
      const label = level ? `Lv.${level} ${name}` : name;
      ctx.font = 'bold 12px "Noto Sans TC", sans-serif';
      const tw = ctx.measureText(label).width + 16;
      ctx.fillStyle = 'rgba(24, 24, 38, 0.78)';
      ctx.beginPath();
      ctx.roundRect(-tw / 2, 8, tw, 20, 6);
      ctx.fill();
      ctx.fillStyle = '#fff9e6';
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, 22);
    }

    ctx.restore();
    return;
  }

  const bob = isMoving
    ? Math.abs(Math.sin(time * 13)) * 4
    : isGrounded
    ? Math.sin(time * 3.5) * 1.8
    : 0;
  const walkSwing = isMoving ? Math.sin(time * 13) * 6 : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // 腳底柔和陰影
  if (isGrounded) {
    ctx.fillStyle = 'rgba(20, 20, 40, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 受擊閃爍
  if (hurtTimer > 0 && Math.floor(time * 24) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  ctx.save();
  ctx.scale(facing, 1);
  ctx.translate(0, -bob);

  // 1. 紙娃娃披風（背層）
  if (appearance.capeId) {
    const capeColor =
      appearance.capeId === 'cape_golden_leopard' ? '#f6c324' : '#74d7e8';
    const capeSway = Math.sin(time * 6) * 4 + (isMoving ? -6 : 0);
    ctx.fillStyle = capeColor;
    ctx.beginPath();
    ctx.moveTo(-4, -30);
    ctx.quadraticCurveTo(-24 + capeSway, -18, -22 + capeSway, -4);
    ctx.lineTo(-2, -8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle =
      appearance.capeId === 'cape_golden_leopard' ? '#fff4b8' : '#e0fbff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 2. 可愛雙腳（小靴子）
  ctx.fillStyle = '#5c4033';
  ctx.beginPath();
  ctx.ellipse(-6 + walkSwing * 0.5, -5, 6, 4.5, 0, 0, Math.PI * 2);
  ctx.ellipse(6 - walkSwing * 0.5, -5, 6, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Q 版身體＆職業童話服裝
  ctx.fillStyle = appearance.outfitColor || jobDef.accentColor;
  ctx.beginPath();
  ctx.roundRect(-13, -31, 26, 25, 8);
  ctx.fill();
  ctx.strokeStyle = '#3b2b2b';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 職業領巾／裝飾細節
  ctx.fillStyle = '#fff7e6';
  ctx.beginPath();
  ctx.moveTo(-8, -30);
  ctx.lineTo(0, -21);
  ctx.lineTo(8, -30);
  ctx.closePath();
  ctx.fill();
  // 小腰帶
  ctx.fillStyle = '#4a3525';
  ctx.fillRect(-12, -16, 24, 4);
  ctx.fillStyle = '#f9ca24';
  ctx.fillRect(-3, -17, 6, 6);

  // 4. 手臂與職業專屬武器（會隨攻擊揮舞！）
  const swingAngle = attackTimer > 0 ? Math.sin((attackTimer / 0.25) * Math.PI) * 1.15 : 0;
  ctx.save();
  ctx.translate(9, -21);
  ctx.rotate(-0.2 + swingAngle);
  // 小圓手
  ctx.fillStyle = appearance.skinTone;
  ctx.beginPath();
  ctx.arc(4, 2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3b2b2b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawJobWeapon(ctx, job, time);
  ctx.restore();

  // 5. 大頭 Q 版頭部（老楓之谷黃金 2.5 頭身！）
  ctx.fillStyle = appearance.skinTone;
  ctx.beginPath();
  ctx.arc(0, -47, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3b2b2b';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 可愛腮紅
  ctx.fillStyle = 'rgba(255, 130, 150, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-8, -41, 4, 2.2, 0, 0, Math.PI * 2);
  ctx.ellipse(10, -41, 4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // 6. 表情眼睛（4種可愛風格）
  drawEyes(ctx, appearance.eyeStyle, hurtTimer > 0);

  // 7. 髮型（6種紙娃娃髮型）
  drawHair(ctx, appearance.hairStyle, appearance.hairColor);

  // 8. 紙娃娃帽子裝備
  if (appearance.hatId) {
    drawHat(ctx, appearance.hatId);
  }

  ctx.restore(); // end facing flip

  // 角色名牌（老楓之谷風格黑底白字小標籤）
  if (name) {
    const label = level ? `Lv.${level} ${name}` : name;
    ctx.font = 'bold 12px "Noto Sans TC", sans-serif';
    const tw = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(24, 24, 38, 0.72)';
    ctx.beginPath();
    ctx.roundRect(-tw / 2, 7, tw, 19, 6);
    ctx.fill();
    ctx.fillStyle = '#fff9e6';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 21);
  }

  ctx.restore();
}

function drawEyes(ctx: CanvasRenderingContext2D, style: number, hurt: boolean): void {
  ctx.save();
  if (hurt) {
    // 受擊 > < 眼
    ctx.strokeStyle = '#2d232e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -49);
    ctx.lineTo(-3, -46);
    ctx.lineTo(-7, -43);
    ctx.moveTo(11, -49);
    ctx.lineTo(7, -46);
    ctx.lineTo(11, -43);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.fillStyle = '#241c2c';
  if (style === 0) {
    // 閃亮大眼
    for (const ex of [-4, 8]) {
      ctx.beginPath();
      ctx.ellipse(ex, -46, 3.2, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + 1, -47.8, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#241c2c';
    }
  } else if (style === 1) {
    // 開朗彎彎笑眼
    ctx.strokeStyle = '#241c2c';
    ctx.lineWidth = 2.2;
    for (const ex of [-4, 8]) {
      ctx.beginPath();
      ctx.arc(ex, -45, 3.6, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  } else if (style === 2) {
    // 沉穩豆豆眼
    ctx.beginPath();
    ctx.arc(-4, -46, 2.7, 0, Math.PI * 2);
    ctx.arc(8, -46, 2.7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 俏皮眨眼
    ctx.beginPath();
    ctx.ellipse(-4, -46, 3.1, 4.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-3, -47.5, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#241c2c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(8, -45, 3.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  // 小微笑嘴巴
  ctx.strokeStyle = '#6d4c41';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(2, -40.5, 2.8, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

function drawHair(ctx: CanvasRenderingContext2D, style: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#2c1e1e';
  ctx.lineWidth = 1.8;

  // 基礎頭頂頭髮
  ctx.beginPath();
  ctx.arc(0, -50, 20.5, Math.PI * 0.92, Math.PI * 2.08);
  ctx.quadraticCurveTo(14, -47, 8, -53);
  ctx.quadraticCurveTo(2, -46, -4, -52);
  ctx.quadraticCurveTo(-12, -46, -20, -46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (style === 0) {
    // 蓬鬆鮑伯頭
    ctx.beginPath();
    ctx.ellipse(-17, -42, 6, 12, 0.2, 0, Math.PI * 2);
    ctx.ellipse(15, -42, 5, 10, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 1) {
    // 可愛雙馬尾
    ctx.beginPath();
    ctx.ellipse(-22, -44, 7, 13, 0.35, 0, Math.PI * 2);
    ctx.ellipse(18, -45, 6, 11, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 2) {
    // 帥氣冒險刺刺頭
    ctx.beginPath();
    ctx.moveTo(-14, -64);
    ctx.lineTo(-4, -76);
    ctx.lineTo(4, -66);
    ctx.lineTo(13, -75);
    ctx.lineTo(17, -61);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 3) {
    // 溫柔長髮
    ctx.beginPath();
    ctx.roundRect(-21, -50, 11, 28, 5);
    ctx.fill();
    ctx.stroke();
  } else if (style === 4) {
    // 可愛丸子頭
    ctx.beginPath();
    ctx.arc(-12, -68, 8.5, 0, Math.PI * 2);
    ctx.arc(10, -68, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // 呆毛冒險家
    ctx.beginPath();
    ctx.moveTo(0, -69);
    ctx.quadraticCurveTo(6, -80, 12, -73);
    ctx.quadraticCurveTo(5, -72, 2, -68);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawHat(ctx: CanvasRenderingContext2D, hatId: string): void {
  ctx.save();
  if (hatId === 'hat_straw') {
    // 湖心亭小草帽
    ctx.fillStyle = '#ecc878';
    ctx.strokeStyle = '#7c5328';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, -63, 27, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -64, 14, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(-13, -67, 26, 4);
  } else if (hatId === 'hat_shades') {
    // 小虎仔酷墨鏡頭帶
    ctx.fillStyle = '#1e272e';
    ctx.beginPath();
    ctx.roundRect(-14, -69, 13, 8, 3);
    ctx.roundRect(1, -69, 13, 8, 3);
    ctx.fill();
    ctx.strokeStyle = '#ffd32a';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (hatId === 'hat_opera_crown') {
    // 歌劇星音頭冠
    ctx.fillStyle = '#74b9ff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-13, -64);
    ctx.lineTo(-10, -78);
    ctx.lineTo(-3, -70);
    ctx.lineTo(0, -82);
    ctx.lineTo(3, -70);
    ctx.lineTo(10, -78);
    ctx.lineTo(13, -64);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawJobWeapon(ctx: CanvasRenderingContext2D, job: JobId, time: number): void {
  ctx.save();
  switch (job) {
    case 'warrior': {
      // 青竹騎士劍
      ctx.fillStyle = '#5c3d2e';
      ctx.fillRect(3, -2, 6, 4);
      ctx.fillStyle = '#f9ca24';
      ctx.fillRect(8, -7, 4, 14);
      ctx.fillStyle = '#7bed9f';
      ctx.beginPath();
      ctx.moveTo(12, -4);
      ctx.lineTo(34, -2);
      ctx.lineTo(38, 0);
      ctx.lineTo(34, 3);
      ctx.lineTo(12, 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#2e6f40';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      break;
    }
    case 'mage': {
      // 星願木魔杖
      ctx.strokeStyle = '#8b5a2b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(3, 6);
      ctx.lineTo(24, -18);
      ctx.stroke();
      const pulse = 5.5 + Math.sin(time * 6) * 1.2;
      ctx.fillStyle = '#a29bfe';
      ctx.beginPath();
      ctx.arc(26, -20, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5cc';
      ctx.beginPath();
      ctx.arc(26, -20, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'thief': {
      // 銀月飛鏢
      ctx.translate(14, 0);
      ctx.rotate(time * 7);
      ctx.fillStyle = '#dfe6e9';
      ctx.strokeStyle = '#2d3436';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(3, -9);
        ctx.lineTo(-3, -3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'archer': {
      // 桂竹長弓
      ctx.strokeStyle = '#6ab04c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(6, -2, 16, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.strokeStyle = '#f5f6fa';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(8, -17);
      ctx.lineTo(8, 13);
      ctx.stroke();
      break;
    }
    case 'cleric': {
      // 祈福茶燈杖
      ctx.strokeStyle = '#d4a359';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(3, 8);
      ctx.lineTo(20, -18);
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(22, -21, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

// 弓箭手召喚的台灣可愛「石虎小精靈（阿斑）」
export function renderLeopardCatSpirit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
): void {
  const floatY = y + Math.sin(time * 5) * 6;
  ctx.save();
  ctx.translate(x, floatY);

  // 柔光靈氣
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
  glow.addColorStop(0, 'rgba(255, 240, 175, 0.7)');
  glow.addColorStop(1, 'rgba(255, 240, 175, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();

  // 小石虎身體與臉（招牌白條額頭＋耳後白斑！）
  ctx.fillStyle = '#f3be6b';
  ctx.strokeStyle = '#5c3d1e';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 圓耳朵
  ctx.beginPath();
  ctx.arc(-10, -11, 5.5, 0, Math.PI * 2);
  ctx.arc(10, -11, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 招牌白色額頭條紋
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-3.5, -10, 2.5, 7);
  ctx.fillRect(1, -10, 2.5, 7);

  // 閃亮眼睛
  ctx.fillStyle = '#2d232e';
  ctx.beginPath();
  ctx.arc(-5, -1, 2.3, 0, Math.PI * 2);
  ctx.arc(5, -1, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
