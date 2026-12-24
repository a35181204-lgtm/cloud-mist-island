import { MonsterDef, NpcDef, Portal } from '../types/game';
import { getArtAsset } from './assetLoader';

export interface ActiveMonsterRender {
  def: MonsterDef;
  x: number;
  y: number;
  facing: 1 | -1;
  hp: number;
  hurtTimer: number;
  quipText?: string;
}

export interface LootDropRender {
  x: number;
  y: number;
  kind: 'gold' | 'item';
  label: string;
  color: string;
  icon: string;
}

export function renderMonster(
  ctx: CanvasRenderingContext2D,
  m: ActiveMonsterRender,
  time: number
): void {
  const { def, x, y, facing, hp, hurtTimer, quipText } = m;
  const phase = time * (def.isBoss ? 4.2 : 6.2) + x * 0.02;
  const bounce = Math.abs(Math.sin(phase)) * (def.isBoss ? 7 : 6);
  const bobaArt = def.visualKind === 'boba_spirit' ? getArtAsset('boba_spirit') : null;

  ctx.save();
  ctx.translate(x, y);

  // 地面陰影
  ctx.fillStyle = 'rgba(20, 15, 35, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 0, def.width * 0.48, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, -bounce);
  ctx.scale(facing, 1);

  if (hurtTimer > 0) {
    ctx.filter = 'brightness(1.55)';
  }

  if (bobaArt) {
    // 珍奶精靈 Q 彈擠壓彈跳動畫（原圖朝左，facing=1 向右時水平翻轉）
    const squashY = 1 + Math.sin(phase * 2) * 0.055 - (hurtTimer > 0 ? 0.1 : 0);
    const squashX = 1 / Math.sqrt(Math.max(0.7, squashY));
    ctx.scale(-squashX, squashY);
    const spriteH = 74;
    const spriteW = spriteH * (bobaArt.naturalWidth / bobaArt.naturalHeight);
    ctx.drawImage(bobaArt, -spriteW / 2, -spriteH + 4, spriteW, spriteH);
  } else {
    switch (def.visualKind) {
      case 'boba_spirit':
        drawBobaSpirit(ctx, time);
        break;
      case 'mist_mushroom':
        drawMistMushroom(ctx, time);
        break;
      case 'tiger_89':
        drawTiger89(ctx, time);
        break;
      case 'opera_note':
        drawOperaNote(ctx, time);
        break;
      case 'golden_leopard_boss':
        drawGoldenLeopardBoss(ctx, time);
        break;
      case 'sugar_sprite':
        drawSugarSprite(ctx, time);
        break;
      default:
        drawBobaSpirit(ctx, time);
    }
  }

  ctx.restore();

  // 怪物名牌與血條
  const barW = def.isBoss ? 94 : 56;
  const topY = -(bobaArt ? 74 : def.height) - 18;
  ctx.fillStyle = 'rgba(22, 18, 36, 0.72)';
  ctx.beginPath();
  ctx.roundRect(-barW / 2 - 4, topY - 15, barW + 8, 24, 6);
  ctx.fill();

  ctx.fillStyle = def.isBoss ? '#ffeaa7' : '#ffffff';
  ctx.font = def.isBoss ? 'bold 12px "Noto Sans TC", sans-serif' : '11px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Lv.${def.level} ${def.name}`, 0, topY - 3);

  ctx.fillStyle = '#3a2c44';
  ctx.fillRect(-barW / 2, topY + 2, barW, 5);
  const ratio = Math.max(0, Math.min(1, hp / def.maxHp));
  ctx.fillStyle = def.isBoss ? '#f39c12' : '#ff6b6b';
  ctx.fillRect(-barW / 2, topY + 2, barW * ratio, 5);

  // 趣味台詞泡泡
  if (quipText) {
    ctx.font = '11px "Noto Sans TC", sans-serif';
    const qw = ctx.measureText(quipText).width + 16;
    ctx.fillStyle = 'rgba(255, 253, 244, 0.94)';
    ctx.strokeStyle = '#5c4b51';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-qw / 2, topY - 40, qw, 20, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#33272a';
    ctx.fillText(quipText, 0, topY - 26);
  }

  ctx.restore();
}

function drawBobaSpirit(ctx: CanvasRenderingContext2D, time: number): void {
  // 粗吸管
  ctx.fillStyle = '#ff7675';
  ctx.save();
  ctx.rotate(0.18);
  ctx.fillRect(0, -56, 7, 22);
  ctx.restore();

  // 圓滾滾奶茶杯身
  ctx.fillStyle = '#e5b98b';
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-17, -40);
  ctx.lineTo(17, -40);
  ctx.lineTo(14, -4);
  ctx.quadraticCurveTo(0, 0, -14, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 頂部奶蓋
  ctx.fillStyle = '#fff9f0';
  ctx.beginPath();
  ctx.ellipse(0, -40, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 底部Q彈黑糖珍珠
  ctx.fillStyle = '#3d241c';
  for (let i = -2; i <= 2; i++) {
    const py = -9 + Math.sin(time * 5 + i) * 1.5;
    ctx.beginPath();
    ctx.arc(i * 5.2, py, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 可愛笑臉
  ctx.fillStyle = '#2d1e17';
  ctx.beginPath();
  ctx.arc(-6, -24, 2.6, 0, Math.PI * 2);
  ctx.arc(6, -24, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 118, 117, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-10, -20, 3.5, 2, 0, 0, Math.PI * 2);
  ctx.ellipse(10, -20, 3.5, 2, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawMistMushroom(ctx: CanvasRenderingContext2D, time: number): void {
  // 紫色微毒霧圈
  ctx.fillStyle = `rgba(179, 136, 255, ${0.22 + 0.1 * Math.sin(time * 4)})`;
  ctx.beginPath();
  ctx.arc(0, -24, 28, 0, Math.PI * 2);
  ctx.fill();

  // 呆萌菇柄
  ctx.fillStyle = '#f5eef8';
  ctx.strokeStyle = '#4a235a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-13, -26, 26, 23, 8);
  ctx.fill();
  ctx.stroke();

  // 夢幻紫色斑點菇傘
  ctx.fillStyle = '#8e44ad';
  ctx.beginPath();
  ctx.arc(0, -25, 23, Math.PI, 0);
  ctx.quadraticCurveTo(23, -20, 0, -20);
  ctx.quadraticCurveTo(-23, -20, -23, -25);
  ctx.fill();
  ctx.stroke();

  // 菇傘亮斑點
  ctx.fillStyle = '#e8daef';
  ctx.beginPath();
  ctx.arc(-10, -34, 4.5, 0, Math.PI * 2);
  ctx.arc(7, -38, 5, 0, Math.PI * 2);
  ctx.arc(14, -29, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // 瞇瞇可愛眼
  ctx.fillStyle = '#2c1e35';
  ctx.beginPath();
  ctx.arc(-5, -14, 2.4, 0, Math.PI * 2);
  ctx.arc(6, -14, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawTiger89(ctx: CanvasRenderingContext2D, time: number): void {
  // 陣頭小虎仔（超可愛 Q 版台中 8+9 精靈！）
  ctx.strokeStyle = '#3d251e';
  ctx.lineWidth = 2;

  // 小身體（無袖潮T背心＋閃亮金項鍊！）
  ctx.fillStyle = '#2d3436';
  ctx.beginPath();
  ctx.roundRect(-14, -28, 28, 24, 8);
  ctx.fill();
  ctx.stroke();

  // 招牌閃亮粗金鍊！
  ctx.strokeStyle = '#f9ca24';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, -25, 9, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // 手拿發光螢光小棍
  ctx.save();
  ctx.translate(14, -18);
  ctx.rotate(-0.4 + Math.sin(time * 9) * 0.3);
  ctx.fillStyle = '#ff6b81';
  ctx.beginPath();
  ctx.roundRect(0, -18, 6, 22, 3);
  ctx.fill();
  ctx.restore();

  // Q版小老虎頭
  ctx.fillStyle = '#f6a844';
  ctx.strokeStyle = '#4a2e14';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -40, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // 小虎耳
  ctx.beginPath();
  ctx.arc(-13, -53, 6, 0, Math.PI * 2);
  ctx.arc(13, -53, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // 虎紋「王」字感
  ctx.strokeStyle = '#5c3317';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -52);
  ctx.lineTo(4, -52);
  ctx.moveTo(0, -54);
  ctx.lineTo(0, -47);
  ctx.stroke();

  // 招牌酷帥小墨鏡
  ctx.fillStyle = '#1e272e';
  ctx.beginPath();
  ctx.roundRect(-12, -44, 11, 7, 2);
  ctx.roundRect(2, -44, 11, 7, 2);
  ctx.fill();
  ctx.fillRect(-1, -42, 3, 2);
  // 鏡片反光
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(-9, -43, 3, 2);
  ctx.fillRect(5, -43, 3, 2);
}

function drawOperaNote(ctx: CanvasRenderingContext2D, time: number): void {
  const float = Math.sin(time * 4.5) * 6;
  ctx.save();
  ctx.translate(0, float - 26);

  // 翅膀
  const wingFlap = Math.sin(time * 12) * 0.25;
  ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 1.6;
  ctx.save();
  ctx.rotate(-0.3 + wingFlap);
  ctx.beginPath();
  ctx.ellipse(-18, -4, 12, 6, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.rotate(0.3 - wingFlap);
  ctx.beginPath();
  ctx.ellipse(18, -4, 12, 6, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 音符身體
  const grad = ctx.createRadialGradient(-4, -4, 2, 0, 0, 18);
  grad.addColorStop(0, '#e0f2fe');
  grad.addColorStop(1, '#6366f1');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#312e81';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 2, 16, 13, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 音符旗桿
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(11, -3);
  ctx.lineTo(11, -28);
  ctx.quadraticCurveTo(24, -24, 21, -12);
  ctx.stroke();

  // 閃亮眼睛
  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath();
  ctx.arc(-5, 0, 2.4, 0, Math.PI * 2);
  ctx.arc(5, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGoldenLeopardBoss(ctx: CanvasRenderingContext2D, time: number): void {
  // 華麗金光大氣場
  const aura = ctx.createRadialGradient(0, -40, 10, 0, -40, 56);
  aura.addColorStop(0, 'rgba(255, 226, 115, 0.48)');
  aura.addColorStop(1, 'rgba(255, 226, 115, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -40, 56, 0, Math.PI * 2);
  ctx.fill();

  // 紅絲絨大總管披風
  ctx.fillStyle = '#b91c1c';
  ctx.strokeStyle = '#fcd34d';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-22, -48);
  ctx.quadraticCurveTo(-40, -24, -34, -4);
  ctx.lineTo(34, -4);
  ctx.quadraticCurveTo(40, -24, 22, -48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 圓滾滾金豹紳士身體
  ctx.fillStyle = '#f6c324';
  ctx.strokeStyle = '#6b4208';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-22, -46, 44, 40, 14);
  ctx.fill();
  ctx.stroke();

  // 可愛金豹頭
  ctx.beginPath();
  ctx.arc(0, -60, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-18, -80, 8, 0, Math.PI * 2);
  ctx.arc(18, -80, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 紳士高禮帽
  ctx.fillStyle = '#2d132c';
  ctx.strokeStyle = '#ffd700';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -82, 26, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-15, -106, 30, 24);
  ctx.strokeRect(-15, -106, 30, 24);
  ctx.fillStyle = '#ffd700';
  ctx.fillRect(-15, -88, 30, 5);

  // 星光大墨鏡
  ctx.fillStyle = '#1f1633';
  ctx.beginPath();
  ctx.roundRect(-18, -66, 16, 10, 3);
  ctx.roundRect(2, -66, 16, 10, 3);
  ctx.fill();
  ctx.fillRect(-2, -63, 4, 3);

  // 手拿閃亮金拐杖
  ctx.save();
  ctx.translate(24, -26);
  ctx.rotate(Math.sin(time * 4) * 0.12);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(0, 22);
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(0, -21, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSugarSprite(ctx: CanvasRenderingContext2D, _time: number): void {
  // 高雄旅行彩蛋：微糖精靈（掉一包砂糖！）
  ctx.fillStyle = '#fffaf0';
  ctx.strokeStyle = '#d4a373';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -22, 18, 0, Math.PI * 2);
  ctx.arc(-11, -15, 11, 0, Math.PI * 2);
  ctx.arc(11, -15, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 頭頂可愛「微糖」小旗子
  ctx.fillStyle = '#ff8fab';
  ctx.beginPath();
  ctx.roundRect(-14, -46, 28, 13, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('微糖', 0, -37);

  // 閃亮甜笑
  ctx.fillStyle = '#5c3d2e';
  ctx.beginPath();
  ctx.arc(-5, -22, 2.3, 0, Math.PI * 2);
  ctx.arc(5, -22, 2.3, 0, Math.PI * 2);
  ctx.fill();
}

export function renderNpc(
  ctx: CanvasRenderingContext2D,
  npc: NpcDef,
  questBadge: 'available' | 'turnin' | 'progress' | null,
  time: number
): void {
  const bob = Math.sin(time * 3 + npc.x * 0.01) * 1.5;
  ctx.save();
  ctx.translate(npc.x, npc.y);

  // 陰影
  ctx.fillStyle = 'rgba(20, 20, 35, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 金珠姨專屬古早味小茶攤背景
  if (npc.appearance === 'grandma_tea') {
    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath();
    ctx.roundRect(-48, -36, 96, 36, 5);
    ctx.fill();
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(-52, -88, 104, 16);
    ctx.fillStyle = '#fff5d6';
    ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('古早味紅茶・烏龍茶', 0, -76);
    // 木支柱
    ctx.fillStyle = '#6f4518';
    ctx.fillRect(-46, -72, 6, 36);
    ctx.fillRect(40, -72, 6, 36);
  }

  ctx.save();
  ctx.translate(0, -bob);

  // 身體
  const bodyColor =
    npc.appearance === 'grandma_tea'
      ? '#e67e22'
      : npc.appearance === 'ex_engineer'
      ? '#4a69bd'
      : '#6c5ce7';
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = '#2d232e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-13, -32, 26, 28, 8);
  ctx.fill();
  ctx.stroke();

  // 頭
  ctx.fillStyle = '#ffe0c2';
  ctx.beginPath();
  ctx.arc(0, -48, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 髮型特色
  if (npc.appearance === 'grandma_tea') {
    ctx.fillStyle = '#dfe6e9';
    ctx.beginPath();
    ctx.arc(0, -54, 17, Math.PI, 0);
    ctx.arc(0, -69, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (npc.appearance === 'ex_engineer') {
    ctx.fillStyle = '#2d3436';
    ctx.beginPath();
    ctx.arc(0, -52, 18, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
    // 黑框眼鏡
    ctx.strokeStyle = '#1e272e';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-10, -51, 8, 6);
    ctx.strokeRect(2, -51, 8, 6);
  } else {
    ctx.fillStyle = '#a29bfe';
    ctx.beginPath();
    ctx.arc(0, -52, 18, Math.PI * 0.88, Math.PI * 2.12);
    ctx.fill();
    // 巫師尖帽小點綴
    ctx.fillStyle = '#4834d4';
    ctx.beginPath();
    ctx.moveTo(-16, -61);
    ctx.lineTo(0, -82);
    ctx.lineTo(16, -61);
    ctx.closePath();
    ctx.fill();
  }

  // 眼睛
  ctx.fillStyle = '#241c2c';
  ctx.beginPath();
  ctx.arc(-5, -48, 2.3, 0, Math.PI * 2);
  ctx.arc(5, -48, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 頭頂楓之谷經典任務燈泡（！ / ？）
  if (questBadge) {
    const by = -96 + Math.sin(time * 5) * 4;
    ctx.fillStyle =
      questBadge === 'turnin'
        ? '#f9ca24'
        : questBadge === 'available'
        ? '#ffeaa7'
        : '#dfe6e9';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, by, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#78350f';
    ctx.font = 'bold 16px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(questBadge === 'available' ? '!' : '?', 0, by + 6);
  }

  // NPC 名牌
  ctx.fillStyle = 'rgba(255, 248, 224, 0.92)';
  ctx.strokeStyle = '#9c6644';
  ctx.lineWidth = 1.5;
  ctx.font = 'bold 12px "Noto Sans TC", sans-serif';
  const tw = Math.max(ctx.measureText(npc.name).width, ctx.measureText(npc.title).width * 0.85) + 18;
  ctx.beginPath();
  ctx.roundRect(-tw / 2, 7, tw, 30, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5c3d2e';
  ctx.textAlign = 'center';
  ctx.fillText(npc.name, 0, 20);
  ctx.font = '10px "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#8b5a2b';
  ctx.fillText(npc.title, 0, 33);

  ctx.restore();
}

export function renderPortal(ctx: CanvasRenderingContext2D, portal: Portal, time: number): void {
  ctx.save();
  ctx.translate(portal.x, portal.y);

  // 老楓之谷風格夢幻旋轉星光傳送門
  const pulse = 1 + Math.sin(time * 4) * 0.08;
  const grad = ctx.createRadialGradient(0, -45, 6, 0, -45, 48 * pulse);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.45, 'rgba(116, 185, 255, 0.72)');
  grad.addColorStop(0.8, 'rgba(162, 155, 254, 0.32)');
  grad.addColorStop(1, 'rgba(162, 155, 254, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, -45, 36 * pulse, 52 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();

  // 旋轉光環
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, -45, 24, 38, Math.sin(time * 2) * 0.2, 0, Math.PI * 2);
  ctx.stroke();

  // 標牌
  ctx.font = 'bold 12px "Noto Sans TC", sans-serif';
  const tw = ctx.measureText(portal.label).width + 20;
  ctx.fillStyle = 'rgba(24, 24, 52, 0.82)';
  ctx.beginPath();
  ctx.roundRect(-tw / 2, -112, tw, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#fff5cc';
  ctx.textAlign = 'center';
  ctx.fillText(`↑ ${portal.label}`, 0, -96);

  ctx.restore();
}

export function renderLootDrop(ctx: CanvasRenderingContext2D, drop: LootDropRender, time: number): void {
  const hover = Math.sin(time * 6 + drop.x * 0.05) * 3.5;
  ctx.save();
  ctx.translate(drop.x, drop.y + hover);

  // 微光底圈
  ctx.fillStyle = drop.kind === 'gold' ? 'rgba(255, 215, 0, 0.35)' : 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.arc(0, -10, 15, 0, Math.PI * 2);
  ctx.fill();

  if (drop.kind === 'gold') {
    ctx.fillStyle = '#f9ca24';
    ctx.strokeStyle = '#b7791f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -10, 9 * (0.65 + 0.35 * Math.abs(Math.cos(time * 5))), 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = drop.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-11, -21, 22, 22, 7);
    ctx.fill();
    ctx.stroke();
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(drop.icon, 0, -5);
  }

  ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#fff9db';
  ctx.strokeStyle = 'rgba(20, 18, 35, 0.85)';
  ctx.lineWidth = 3;
  ctx.textAlign = 'center';
  ctx.strokeText(drop.label, 0, 12);
  ctx.fillText(drop.label, 0, 12);
  ctx.restore();
}
