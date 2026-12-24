import { MapDef, Platform } from '../types/game';
import { getArtAsset } from './assetLoader';

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, alpha = 0.72): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, 28 * scale, 0, Math.PI * 2);
  ctx.arc(x + 26 * scale, y - 8 * scale, 34 * scale, 0, Math.PI * 2);
  ctx.arc(x + 58 * scale, y, 26 * scale, 0, Math.PI * 2);
  ctx.arc(x + 28 * scale, y + 10 * scale, 24 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// =========================================================================
// 1. 台中公園（湖心亭・手繪鮮明線條卡通背景 ＋ 動態水面反光與光點）
// =========================================================================
function drawTaichungParkBg(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  camX: number,
  time: number
): void {
  const art = getArtAsset('taichung_park_bg');
  if (art) {
    // 以柔和視差捲動繪製手繪寬螢幕台中公園・湖心亭背景，讓石板草地完美對齊 y=560 地面！
    const drawW = Math.max(viewW + 260, Math.round(viewH * (art.naturalWidth / art.naturalHeight) * 1.12));
    const drawH = Math.round(drawW * (art.naturalHeight / art.naturalWidth));
    const maxPan = Math.max(0, drawW - viewW);
    const panProgress = Math.max(0, Math.min(1, camX / 780));
    const dx = -panProgress * maxPan;
    const dy = viewH - drawH;
    ctx.drawImage(art, dx, dy, drawW, drawH);

    // 動態湖面閃光波紋
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 240, 0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const rx = ((i * 145 - camX * 0.28 + Math.sin(time * 1.6 + i) * 10) % (viewW + 120)) - 40;
      const ry = 435 + (i % 4) * 20;
      ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(time * 2.2 + i));
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + 28 + (i % 3) * 10, ry);
      ctx.stroke();
    }

    // 垂柳燈籠溫暖微光呼吸＆陽光光塵
    for (let i = 0; i < 18; i++) {
      const px = ((i * 113 + time * 16 - camX * 0.35) % (viewW + 60) + viewW + 60) % (viewW + 60) - 30;
      const py = 120 + ((i * 67) % 360) + Math.sin(time * 1.8 + i) * 14;
      ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(time * 2.5 + i));
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(px, py, 2 + (i % 2) * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // Fallback（若圖片尚未載入完畢）
  // 童話晨光天空
  const sky = ctx.createLinearGradient(0, 0, 0, viewH);
  sky.addColorStop(0, '#78c6f7');
  sky.addColorStop(0.55, '#cdeeff');
  sky.addColorStop(1, '#fff5dc');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewW, viewH);

  // 柔和太陽與光暈
  const sunX = viewW * 0.78 - camX * 0.05;
  const sunGrad = ctx.createRadialGradient(sunX, 110, 12, sunX, 110, 130);
  sunGrad.addColorStop(0, 'rgba(255, 250, 215, 0.95)');
  sunGrad.addColorStop(0.45, 'rgba(255, 232, 165, 0.42)');
  sunGrad.addColorStop(1, 'rgba(255, 232, 165, 0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, 110, 130, 0, Math.PI * 2);
  ctx.fill();

  // 漂浮雲朵
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 290 - camX * 0.12 + time * 8) % (viewW + 300)) - 150;
    const cy = 75 + (i % 3) * 42;
    drawCloud(ctx, cx, cy, 0.85 + (i % 2) * 0.35, 0.78);
  }

  // 遠方中央山脈與雲霧
  ctx.save();
  const mShift = -camX * 0.18;
  ctx.fillStyle = '#97c9b8';
  ctx.beginPath();
  ctx.moveTo(0, 410);
  for (let x = -200; x <= viewW + 400; x += 180) {
    const wx = x + (mShift % 360);
    ctx.quadraticCurveTo(wx + 90, 250 + Math.sin(x * 0.01) * 35, wx + 180, 410);
  }
  ctx.lineTo(viewW, viewH);
  ctx.lineTo(0, viewH);
  ctx.closePath();
  ctx.fill();

  // 中景公園綠丘樹林
  ctx.fillStyle = '#6db883';
  const hillShift = -camX * 0.3;
  ctx.beginPath();
  ctx.moveTo(0, 435);
  for (let x = -150; x <= viewW + 350; x += 140) {
    const wx = x + (hillShift % 280);
    ctx.quadraticCurveTo(wx + 70, 345 + Math.cos(x * 0.02) * 20, wx + 140, 435);
  }
  ctx.lineTo(viewW, viewH);
  ctx.lineTo(0, viewH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 日月湖水面
  const lakeGrad = ctx.createLinearGradient(0, 410, 0, 565);
  lakeGrad.addColorStop(0, '#6bc6d8');
  lakeGrad.addColorStop(0.6, '#4da8c4');
  lakeGrad.addColorStop(1, '#3b8da8');
  ctx.fillStyle = lakeGrad;
  ctx.fillRect(0, 415, viewW, 155);

  // 湖面閃光波紋
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const rx = ((i * 130 - camX * 0.45 + Math.sin(time * 1.4 + i) * 14) % (viewW + 140)) - 60;
    const ry = 435 + (i % 5) * 22;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + 36 + (i % 3) * 12, ry);
    ctx.stroke();
  }

  // === 核心地標：台中公園「湖心亭」（經典雙八角紅屋頂水亭）===
  const pavX = 820 - camX * 0.55;
  const pavY = 415;

  // 湖心亭水中倒影
  ctx.save();
  ctx.globalAlpha = 0.24;
  ctx.translate(pavX, pavY + 8);
  ctx.scale(1, -0.58);
  drawHuxintingPavilion(ctx, 0, 0, time);
  ctx.restore();

  // 湖心亭本體
  ctx.save();
  ctx.translate(pavX, pavY);
  drawHuxintingPavilion(ctx, 0, 0, time);
  ctx.restore();

  // 湖上悠閒划船小木舟
  const boatX = pavX + 260 + Math.sin(time * 0.7) * 28;
  const boatY = 472 + Math.sin(time * 2.1) * 3;
  ctx.save();
  ctx.fillStyle = '#b97a45';
  ctx.beginPath();
  ctx.moveTo(boatX - 28, boatY);
  ctx.quadraticCurveTo(boatX, boatY + 18, boatX + 28, boatY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffeaa7';
  ctx.beginPath();
  ctx.arc(boatX - 4, boatY - 8, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 經典紅色中山拱橋（左側）
  const bridgeX = 340 - camX * 0.55;
  ctx.save();
  ctx.strokeStyle = '#c84b31';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(bridgeX, 468, 92, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.strokeStyle = '#f8e9d2';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(bridgeX, 456, 92, Math.PI * 1.14, Math.PI * 1.86);
  ctx.stroke();
  ctx.restore();

  // 前景垂柳與湖畔燈籠
  for (const wxBase of [130, 560, 1260, 1660]) {
    const wx = wxBase - camX * 0.72;
    drawWillowTree(ctx, wx, 560, time + wxBase * 0.01);
  }

  // 溫柔雲霧光點
  ctx.fillStyle = 'rgba(255, 252, 224, 0.7)';
  for (let i = 0; i < 18; i++) {
    const px = ((i * 107 + time * 14 - camX * 0.6) % (viewW + 60) + viewW + 60) % (viewW + 60) - 30;
    const py = 180 + ((i * 73) % 320) + Math.sin(time * 2 + i) * 12;
    ctx.beginPath();
    ctx.arc(px, py, 2 + (i % 2), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHuxintingPavilion(ctx: CanvasRenderingContext2D, cx: number, baseY: number, time: number): void {
  // 白色水上基座
  ctx.fillStyle = '#f2ede4';
  drawRoundedRect(ctx, cx - 120, baseY - 12, 240, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#d3cbbd';
  ctx.fillRect(cx - 115, baseY + 6, 230, 8);

  // 兩座相連的經典紅頂白柱八角亭
  const drawSinglePavilion = (ox: number) => {
    // 白柱與拱窗
    ctx.fillStyle = '#fff9f0';
    ctx.fillRect(ox - 46, baseY - 78, 92, 66);
    ctx.fillStyle = '#4f7a8a';
    for (const wx of [-28, 0, 28]) {
      drawRoundedRect(ctx, ox + wx - 9, baseY - 62, 18, 36, 8);
      ctx.fill();
    }
    // 廊柱紅邊
    ctx.fillStyle = '#d9534f';
    ctx.fillRect(ox - 50, baseY - 82, 100, 7);

    // 雙層飛簷紅屋頂（湖心亭招牌！）
    ctx.fillStyle = '#cf3f35';
    ctx.beginPath();
    ctx.moveTo(ox - 68, baseY - 78);
    ctx.quadraticCurveTo(ox - 28, baseY - 98, ox, baseY - 122);
    ctx.quadraticCurveTo(ox + 28, baseY - 98, ox + 68, baseY - 78);
    ctx.closePath();
    ctx.fill();

    // 屋脊白線與小尖頂
    ctx.strokeStyle = '#fff3e0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ox - 66, baseY - 78);
    ctx.quadraticCurveTo(ox - 24, baseY - 96, ox, baseY - 122);
    ctx.quadraticCurveTo(ox + 24, baseY - 96, ox + 66, baseY - 78);
    ctx.stroke();

    ctx.fillStyle = '#f9ca24';
    ctx.beginPath();
    ctx.arc(ox, baseY - 126, 5, 0, Math.PI * 2);
    ctx.fill();

    // 屋簷垂掛小燈籠
    const sway = Math.sin(time * 2.5 + ox) * 2.5;
    for (const lx of [-54, 54]) {
      ctx.fillStyle = '#ff9f43';
      ctx.beginPath();
      ctx.ellipse(ox + lx + sway, baseY - 68, 5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawSinglePavilion(cx - 56);
  drawSinglePavilion(cx + 56);

  // 中間連廊屋頂
  ctx.fillStyle = '#b9362d';
  ctx.fillRect(cx - 26, baseY - 82, 52, 14);
  // 湖心亭牌匾
  ctx.fillStyle = '#3d251e';
  drawRoundedRect(ctx, cx - 28, baseY - 68, 56, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#ffd86b';
  ctx.font = 'bold 12px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('湖心亭', cx, baseY - 54);
}

function drawWillowTree(ctx: CanvasRenderingContext2D, x: number, groundY: number, phase: number): void {
  ctx.save();
  // 樹幹
  ctx.fillStyle = '#7c5338';
  ctx.beginPath();
  ctx.moveTo(x - 10, groundY);
  ctx.quadraticCurveTo(x - 6, groundY - 90, x + 2, groundY - 160);
  ctx.lineTo(x + 14, groundY - 155);
  ctx.quadraticCurveTo(x + 6, groundY - 85, x + 12, groundY);
  ctx.closePath();
  ctx.fill();

  // 蓬鬆樹冠
  ctx.fillStyle = '#5eb66e';
  ctx.beginPath();
  ctx.arc(x + 4, groundY - 170, 52, 0, Math.PI * 2);
  ctx.arc(x - 30, groundY - 154, 38, 0, Math.PI * 2);
  ctx.arc(x + 40, groundY - 152, 40, 0, Math.PI * 2);
  ctx.fill();

  // 垂柳枝條
  ctx.strokeStyle = 'rgba(116, 209, 126, 0.85)';
  ctx.lineWidth = 3;
  for (let i = -3; i <= 3; i++) {
    const sx = x + i * 16;
    const sway = Math.sin(phase * 1.6 + i) * 9;
    ctx.beginPath();
    ctx.moveTo(sx, groundY - 145);
    ctx.quadraticCurveTo(sx + sway * 0.5, groundY - 90, sx + sway, groundY - 46 - Math.abs(i) * 5);
    ctx.stroke();
  }
  ctx.restore();
}

// =========================================================================
// 2. 逢甲夜市（奇幻燈籠街市・牌樓、發光攤販招牌、漫天暖色紙燈籠）
// =========================================================================
function drawFengjiaMarketBg(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  camX: number,
  time: number
): void {
  // 浪漫黃昏轉星夜天空
  const sky = ctx.createLinearGradient(0, 0, 0, viewH);
  sky.addColorStop(0, '#1e1b4b');
  sky.addColorStop(0.45, '#4c2a6a');
  sky.addColorStop(0.8, '#b84a62');
  sky.addColorStop(1, '#f3a673');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewW, viewH);

  // 星星與彎月
  ctx.fillStyle = '#fff5cc';
  for (let i = 0; i < 35; i++) {
    const sx = (i * 97 + 40) % viewW;
    const sy = 20 + ((i * 53) % 190);
    const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(time * 2 + i));
    ctx.globalAlpha = twinkle;
    ctx.beginPath();
    ctx.arc(sx, sy, (i % 3 === 0 ? 2.2 : 1.3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 柔和弦月
  const moonX = viewW * 0.84 - camX * 0.04;
  ctx.fillStyle = '#ffeaa7';
  ctx.beginPath();
  ctx.arc(moonX, 86, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d2159';
  ctx.beginPath();
  ctx.arc(moonX + 12, 78, 26, 0, Math.PI * 2);
  ctx.fill();

  // 遠方台中童話城市剪影
  ctx.fillStyle = 'rgba(34, 24, 66, 0.72)';
  const cityShift = -camX * 0.2;
  for (let i = 0; i < 16; i++) {
    const bx = i * 110 + (cityShift % 220) - 80;
    const bh = 110 + (i * 47) % 130;
    ctx.fillRect(bx, 520 - bh, 86, bh);
    // 溫暖窗光
    ctx.fillStyle = 'rgba(255, 222, 130, 0.55)';
    for (let wy = 530 - bh; wy < 470; wy += 24) {
      for (let wx = bx + 12; wx < bx + 72; wx += 22) {
        if ((wx + wy + i) % 3 !== 0) {
          ctx.fillRect(wx, wy, 10, 12);
        }
      }
    }
    ctx.fillStyle = 'rgba(34, 24, 66, 0.72)';
  }

  // === 核心地標：逢甲夜市奇幻牌樓 ===
  const gateX = 340 - camX * 0.55;
  ctx.save();
  // 紅柱
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(gateX - 115, 290, 22, 270);
  ctx.fillRect(gateX + 93, 290, 22, 270);
  // 橫樑與飛簷
  ctx.fillStyle = '#e67e22';
  drawRoundedRect(ctx, gateX - 140, 255, 280, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#8e2420';
  drawRoundedRect(ctx, gateX - 120, 262, 240, 32, 6);
  ctx.fill();
  // 發光字牌
  ctx.shadowColor = '#ffd86b';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#fff2a6';
  ctx.font = 'bold 22px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🏮 逢甲奇幻夜市 🏮', gateX, 286);
  ctx.restore();

  // 中景特色台灣夜市童話攤位排
  const stalls = [
    { x: 640, title: '星光珍奶', color: '#ff7675', accent: '#ffeaa7' },
    { x: 960, title: '大腸包小腸', color: '#fdcb6e', accent: '#d63031' },
    { x: 1280, title: '魔法章魚燒', color: '#e17055', accent: '#fff2cc' },
    { x: 1600, title: '脆皮地瓜球', color: '#a29bfe', accent: '#ffeaa7' },
    { x: 1920, title: '古早味紅茶', color: '#55efc4', accent: '#2d3436' },
  ];

  for (const st of stalls) {
    const sx = st.x - camX * 0.65;
    if (sx < -220 || sx > viewW + 220) continue;
    // 攤位溫暖內光
    const glow = ctx.createRadialGradient(sx, 480, 10, sx, 480, 110);
    glow.addColorStop(0, 'rgba(255, 200, 110, 0.38)');
    glow.addColorStop(1, 'rgba(255, 200, 110, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, 480, 110, 0, Math.PI * 2);
    ctx.fill();

    // 木攤架
    ctx.fillStyle = '#5c3d2e';
    ctx.fillRect(sx - 85, 420, 10, 140);
    ctx.fillRect(sx + 75, 420, 10, 140);
    ctx.fillStyle = '#8b5a3c';
    drawRoundedRect(ctx, sx - 90, 492, 180, 68, 6);
    ctx.fill();

    // 條紋布棚
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = k % 2 === 0 ? st.color : '#fff6e8';
      ctx.fillRect(sx - 96 + k * 32, 396, 32, 26);
    }

    // 可愛發光招牌
    ctx.save();
    ctx.fillStyle = '#2d1e38';
    drawRoundedRect(ctx, sx - 64, 360, 128, 30, 8);
    ctx.fill();
    ctx.strokeStyle = st.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff7d6';
    ctx.font = 'bold 14px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(st.title, sx, 380);
    ctx.restore();
  }

  // 橫跨整條街的搖曳暖色紙燈籠串
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 215, 140, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= viewW; x += 20) {
    const sag = Math.sin((x + camX * 0.5) * 0.015) * 18;
    if (x === 0) ctx.moveTo(x, 145 + sag);
    else ctx.lineTo(x, 145 + sag);
  }
  ctx.stroke();

  for (let i = 0; i < 16; i++) {
    const lx = ((i * 115 - (camX * 0.5) % 115) + viewW + 115) % (viewW + 115) - 40;
    const sag = Math.sin((lx + camX * 0.5) * 0.015) * 18;
    const ly = 158 + sag;
    const sway = Math.sin(time * 2.2 + i) * 3;
    const colors = ['#ff6b6b', '#ffa502', '#ff9f43', '#ff7979'];
    const c = colors[i % colors.length];

    const halo = ctx.createRadialGradient(lx + sway, ly, 3, lx + sway, ly, 32);
    halo.addColorStop(0, 'rgba(255, 210, 120, 0.55)');
    halo.addColorStop(1, 'rgba(255, 160, 80, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lx + sway, ly, 32, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(lx + sway, ly, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffeaa7';
    ctx.fillRect(lx + sway - 5, ly - 15, 10, 3);
    ctx.fillRect(lx + sway - 4, ly + 13, 8, 3);
  }
  ctx.restore();
}

// =========================================================================
// 3. 台中國家歌劇院（白雲曲牆・美聲涵洞、水景倒影、空中花園漂浮音符）
// =========================================================================
function drawTaichungOperaBg(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  camX: number,
  time: number
): void {
  // 夢幻紫藍極光星夜天空
  const sky = ctx.createLinearGradient(0, 0, 0, viewH);
  sky.addColorStop(0, '#18254a');
  sky.addColorStop(0.45, '#3b4e8a');
  sky.addColorStop(0.82, '#8b7cc4');
  sky.addColorStop(1, '#d7c8f7');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewW, viewH);

  // 柔和極光雲帶
  ctx.save();
  const aurora = ctx.createLinearGradient(0, 80, viewW, 240);
  aurora.addColorStop(0, 'rgba(116, 185, 255, 0)');
  aurora.addColorStop(0.35, 'rgba(129, 236, 236, 0.18)');
  aurora.addColorStop(0.7, 'rgba(223, 180, 255, 0.2)');
  aurora.addColorStop(1, 'rgba(116, 185, 255, 0)');
  ctx.fillStyle = aurora;
  ctx.beginPath();
  ctx.moveTo(0, 140);
  for (let x = 0; x <= viewW; x += 60) {
    ctx.lineTo(x, 125 + Math.sin(x * 0.008 + time * 0.8) * 28);
  }
  ctx.lineTo(viewW, 245);
  ctx.lineTo(0, 245);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 星星
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 42; i++) {
    const sx = (i * 89 + 25) % viewW;
    const sy = 18 + ((i * 41) % 210);
    ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.7 + i));
    ctx.beginPath();
    ctx.arc(sx, sy, i % 4 === 0 ? 2.2 : 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // === 核心地標：台中國家歌劇院（標誌性純白曲牆＋巨大流線沙漏玻璃窗）===
  const operaX = 960 - camX * 0.45;
  ctx.save();
  // 純白立面主體
  const wallGrad = ctx.createLinearGradient(operaX - 360, 220, operaX + 360, 520);
  wallGrad.addColorStop(0, '#f8fafc');
  wallGrad.addColorStop(0.5, '#eef2ff');
  wallGrad.addColorStop(1, '#dce6f9');
  ctx.fillStyle = wallGrad;
  drawRoundedRect(ctx, operaX - 370, 235, 740, 285, 26);
  ctx.fill();

  // 空中花園白色火山口天窗（歌劇院屋頂特色！）
  for (const cx of [-240, -70, 110, 260]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(operaX + cx - 44, 238);
    ctx.quadraticCurveTo(operaX + cx, 195, operaX + cx + 44, 238);
    ctx.closePath();
    ctx.fill();
    // 空中花園微光綠意
    ctx.fillStyle = 'rgba(134, 239, 172, 0.55)';
    ctx.beginPath();
    ctx.arc(operaX + cx - 18, 236, 14, Math.PI, 0);
    ctx.arc(operaX + cx + 16, 236, 12, Math.PI, 0);
    ctx.fill();
  }

  // 經典「美聲涵洞」巨大有機流線玻璃開口（發出溫暖音樂廳燈光！）
  const arches = [
    { ox: -230, w: 120, h: 205 },
    { ox: 0, w: 175, h: 245 },
    { ox: 230, w: 120, h: 205 },
  ];
  for (const a of arches) {
    const ax = operaX + a.ox;
    const topY = 520 - a.h;
    const innerGlow = ctx.createLinearGradient(ax, topY, ax, 520);
    innerGlow.addColorStop(0, '#4f6ab8');
    innerGlow.addColorStop(0.45, '#ffb870');
    innerGlow.addColorStop(1, '#ffe8a8');

    ctx.fillStyle = innerGlow;
    ctx.beginPath();
    ctx.moveTo(ax - a.w * 0.48, 520);
    ctx.bezierCurveTo(
      ax - a.w * 0.56,
      520 - a.h * 0.4,
      ax - a.w * 0.22,
      topY + a.h * 0.28,
      ax - a.w * 0.36,
      topY
    );
    ctx.quadraticCurveTo(ax, topY - 26, ax + a.w * 0.36, topY);
    ctx.bezierCurveTo(
      ax + a.w * 0.22,
      topY + a.h * 0.28,
      ax + a.w * 0.56,
      520 - a.h * 0.4,
      ax + a.w * 0.48,
      520
    );
    ctx.closePath();
    ctx.fill();

    // 柔和白色曲牆內框線
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // 歌劇院典雅文字標牌
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 14px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🎼 台中國家歌劇院・白雲曲牆', operaX, 260);
  ctx.restore();

  // 前景鏡面水池與曲牆光影倒影
  const poolGrad = ctx.createLinearGradient(0, 515, 0, 565);
  poolGrad.addColorStop(0, 'rgba(130, 175, 240, 0.72)');
  poolGrad.addColorStop(1, 'rgba(84, 114, 194, 0.85)');
  ctx.fillStyle = poolGrad;
  ctx.fillRect(0, 515, viewW, 50);

  // 倒影暖光條紋
  for (const ox of [-230, 0, 230]) {
    const rx = operaX + ox;
    ctx.fillStyle = 'rgba(255, 230, 165, 0.32)';
    for (let row = 0; row < 4; row++) {
      const w = (ox === 0 ? 110 : 72) - row * 12;
      const shift = Math.sin(time * 2.4 + row + ox) * 6;
      ctx.fillRect(rx - w / 2 + shift, 522 + row * 9, w, 4);
    }
  }

  // 空中漂浮發光五線譜與音符
  ctx.save();
  ctx.fillStyle = 'rgba(255, 244, 196, 0.82)';
  ctx.font = '22px serif';
  const notes = ['♪', '♫', '𝄞', '♩', '♬'];
  for (let i = 0; i < 12; i++) {
    const nx = ((i * 185 - camX * 0.55 + time * 18) % (viewW + 120) + viewW + 120) % (viewW + 120) - 60;
    const ny = 150 + (i % 4) * 62 + Math.sin(time * 2.1 + i) * 16;
    ctx.globalAlpha = 0.45 + 0.4 * Math.sin(time * 1.8 + i);
    ctx.fillText(notes[i % notes.length], nx, ny);
  }
  ctx.restore();
}

// =========================================================================
// 4. 金錢豹（璀璨金豹童話大飯店・巴洛克圓頂、巨型金豹雕像、水晶吊燈）
// =========================================================================
function drawGoldenLeopardBg(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  camX: number,
  time: number
): void {
  // 華麗紫金夜空
  const sky = ctx.createLinearGradient(0, 0, 0, viewH);
  sky.addColorStop(0, '#160b29');
  sky.addColorStop(0.55, '#33144a');
  sky.addColorStop(1, '#632446');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewW, viewH);

  // 柔和掃描舞台探照燈
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const bx = viewW * (0.2 + i * 0.3);
    const angle = Math.sin(time * 0.8 + i * 2) * 0.32;
    ctx.translate(bx, viewH);
    ctx.rotate(angle);
    const beam = ctx.createLinearGradient(0, 0, 0, -viewH);
    beam.addColorStop(0, 'rgba(255, 215, 95, 0.16)');
    beam.addColorStop(1, 'rgba(255, 215, 95, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-25, 0);
    ctx.lineTo(-110, -viewH);
    ctx.lineTo(110, -viewH);
    ctx.lineTo(25, 0);
    ctx.closePath();
    ctx.fill();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  ctx.restore();

  // === 核心地標：金錢豹巴洛克童話大宮殿 ===
  const palX = 960 - camX * 0.45;
  ctx.save();

  // 華麗金色大圓頂
  const domeGrad = ctx.createRadialGradient(palX - 30, 180, 15, palX, 220, 150);
  domeGrad.addColorStop(0, '#fff4b8');
  domeGrad.addColorStop(0.5, '#f1c40f');
  domeGrad.addColorStop(1, '#b7791f');
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.arc(palX, 245, 130, Math.PI, 0);
  ctx.fill();
  // 圓頂皇冠尖塔
  ctx.fillStyle = '#ffeaa7';
  ctx.beginPath();
  ctx.moveTo(palX - 10, 118);
  ctx.lineTo(palX, 82);
  ctx.lineTo(palX + 10, 118);
  ctx.closePath();
  ctx.fill();

  // 兩側歐風宮殿建築主體
  ctx.fillStyle = '#4a1d3d';
  drawRoundedRect(ctx, palX - 380, 245, 760, 315, 12);
  ctx.fill();
  ctx.strokeStyle = '#f6c84c';
  ctx.lineWidth = 4;
  ctx.stroke();

  // 金色羅馬柱列
  for (let i = -3; i <= 3; i++) {
    const colX = palX + i * 105;
    const colGrad = ctx.createLinearGradient(colX - 14, 0, colX + 14, 0);
    colGrad.addColorStop(0, '#b8860b');
    colGrad.addColorStop(0.5, '#ffe896');
    colGrad.addColorStop(1, '#9a6b0c');
    ctx.fillStyle = colGrad;
    ctx.fillRect(colX - 14, 260, 28, 300);
    ctx.fillRect(colX - 20, 255, 40, 12);
    ctx.fillRect(colX - 20, 545, 40, 14);
  }

  // 紅絲絨暖光拱窗
  for (let i = -2; i <= 2; i++) {
    if (i === 0) continue;
    const wx = palX + i * 105;
    ctx.fillStyle = '#ffcf70';
    drawRoundedRect(ctx, wx - 26, 330, 52, 95, 24);
    ctx.fill();
    ctx.fillStyle = '#7f1d38';
    ctx.fillRect(wx - 28, 330, 14, 95);
    ctx.fillRect(wx + 14, 330, 14, 95);
  }

  // 招牌門楣：「金錢豹大飯店」霓虹童話牌匾
  ctx.fillStyle = '#7b112c';
  drawRoundedRect(ctx, palX - 165, 255, 330, 52, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd700';
  ctx.lineWidth = 3;
  ctx.stroke();
  // 跑馬燈小燈泡
  for (let b = 0; b < 14; b++) {
    const bx = palX - 150 + b * 23;
    const lit = (Math.floor(time * 5) + b) % 2 === 0;
    ctx.fillStyle = lit ? '#fff8c4' : '#c78c20';
    ctx.beginPath();
    ctx.arc(bx, 262, 3, 0, Math.PI * 2);
    ctx.arc(bx, 300, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowColor = '#ffd700';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#fff3b0';
  ctx.font = 'bold 24px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✨ 金 錢 豹 大 飯 店 ✨', palX, 290);
  ctx.shadowBlur = 0;

  // === 招牌巨型可愛「閃亮金豹雕像」===
  const statY = 448;
  // 雕像紅金底座
  ctx.fillStyle = '#9b1b30';
  drawRoundedRect(ctx, palX - 75, statY + 46, 150, 64, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd700';
  ctx.lineWidth = 3;
  ctx.stroke();

  // 金豹身體（優雅又可愛的Q版童話金豹！）
  const goldGrad = ctx.createLinearGradient(palX - 50, statY - 50, palX + 50, statY + 45);
  goldGrad.addColorStop(0, '#fff5b8');
  goldGrad.addColorStop(0.5, '#f6c324');
  goldGrad.addColorStop(1, '#b87609');
  ctx.fillStyle = goldGrad;
  // 身體
  ctx.beginPath();
  ctx.ellipse(palX, statY + 18, 42, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  // 大圓頭與可愛豹耳
  ctx.beginPath();
  ctx.arc(palX, statY - 22, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(palX - 22, statY - 44, 10, 0, Math.PI * 2);
  ctx.arc(palX + 22, statY - 44, 10, 0, Math.PI * 2);
  ctx.fill();
  // 帥氣閃亮墨鏡
  ctx.fillStyle = '#1f1633';
  drawRoundedRect(ctx, palX - 22, statY - 30, 19, 11, 3);
  ctx.fill();
  drawRoundedRect(ctx, palX + 3, statY - 30, 19, 11, 3);
  ctx.fill();
  ctx.fillRect(palX - 3, statY - 26, 6, 3);
  // 雕像光閃閃星芒
  const sparkle = 0.5 + 0.5 * Math.sin(time * 5);
  ctx.fillStyle = `rgba(255, 255, 230, ${sparkle})`;
  ctx.font = '20px sans-serif';
  ctx.fillText('✦', palX + 38, statY - 42);
  ctx.fillText('✦', palX - 42, statY - 8);
  ctx.restore();

  // 華麗飄落金色亮片
  for (let i = 0; i < 24; i++) {
    const px = ((i * 93 - camX * 0.5 + Math.sin(time + i) * 20) % viewW + viewW) % viewW;
    const py = ((i * 61 + time * 26) % (viewH - 120));
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 223, 107, 0.75)' : 'rgba(255, 165, 195, 0.65)';
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function renderMapBackground(
  ctx: CanvasRenderingContext2D,
  map: MapDef,
  viewW: number,
  viewH: number,
  camX: number,
  time: number
): void {
  switch (map.id) {
    case 'taichung_park':
      drawTaichungParkBg(ctx, viewW, viewH, camX, time);
      break;
    case 'fengjia_market':
      drawFengjiaMarketBg(ctx, viewW, viewH, camX, time);
      break;
    case 'taichung_opera':
      drawTaichungOperaBg(ctx, viewW, viewH, camX, time);
      break;
    case 'golden_leopard':
      drawGoldenLeopardBg(ctx, viewW, viewH, camX, time);
      break;
  }
}

export function renderPlatforms(
  ctx: CanvasRenderingContext2D,
  platforms: Platform[],
  camX: number
): void {
  for (const p of platforms) {
    const sx = p.x - camX;
    ctx.save();
    switch (p.style) {
      case 'grass': {
        // 若手繪台中公園背景已載入，保留原畫精緻的石板與草地步道，只補柔和邊界光影！
        if (getArtAsset('taichung_park_bg')) {
          ctx.fillStyle = 'rgba(255, 250, 224, 0.14)';
          ctx.fillRect(sx, p.y, p.w, 3);
          break;
        }
        // Fallback：台中公園青草＋溫潤石板地面
        ctx.fillStyle = '#8b6d5c';
        ctx.fillRect(sx, p.y + 18, p.w, p.h - 18);
        ctx.fillStyle = '#6ec26d';
        ctx.fillRect(sx, p.y, p.w, 20);
        ctx.fillStyle = '#94df7c';
        ctx.fillRect(sx, p.y, p.w, 6);
        // 可愛公園石磚紋
        ctx.fillStyle = 'rgba(255, 248, 232, 0.28)';
        for (let bx = 12; bx < p.w - 30; bx += 54) {
          drawRoundedRect(ctx, sx + bx, p.y + 26, 38, 12, 4);
          ctx.fill();
        }
        break;
      }
      case 'wood': {
        // 湖畔木棧道平台
        ctx.fillStyle = '#9c6644';
        drawRoundedRect(ctx, sx, p.y, p.w, p.h, 6);
        ctx.fill();
        ctx.fillStyle = '#ddb892';
        ctx.fillRect(sx + 4, p.y + 2, p.w - 8, 5);
        ctx.strokeStyle = '#6f4518';
        ctx.lineWidth = 2;
        ctx.stroke();
        break;
      }
      case 'stall': {
        // 逢甲夜市紅白條紋棚架平台
        for (let x = 0; x < p.w; x += 26) {
          ctx.fillStyle = (x / 26) % 2 === 0 ? '#e74c3c' : '#fff4e6';
          ctx.fillRect(sx + x, p.y, Math.min(26, p.w - x), p.h);
        }
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx, p.y, p.w, p.h);
        break;
      }
      case 'marble': {
        // 歌劇院純白大理石＋柔藍星光底緣
        const grad = ctx.createLinearGradient(sx, p.y, sx, p.y + p.h);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(1, '#cbd5f5');
        ctx.fillStyle = grad;
        drawRoundedRect(ctx, sx, p.y, p.w, p.h, p.oneWay ? 9 : 0);
        ctx.fill();
        ctx.fillStyle = 'rgba(116, 185, 255, 0.6)';
        ctx.fillRect(sx + 4, p.y, p.w - 8, 4);
        break;
      }
      case 'chandelier': {
        // 金錢豹紅絲絨金邊高台／大廳紅毯
        ctx.fillStyle = '#7f1d38';
        drawRoundedRect(ctx, sx, p.y, p.w, p.h, p.oneWay ? 8 : 0);
        ctx.fill();
        ctx.fillStyle = '#f5c542';
        ctx.fillRect(sx, p.y, p.w, 5);
        if (p.oneWay) {
          // 吊燈小水晶垂墜
          ctx.fillStyle = 'rgba(255, 245, 190, 0.8)';
          for (let cx = 24; cx < p.w - 20; cx += 48) {
            ctx.beginPath();
            ctx.moveTo(sx + cx, p.y + p.h);
            ctx.lineTo(sx + cx - 4, p.y + p.h + 10);
            ctx.lineTo(sx + cx, p.y + p.h + 16);
            ctx.lineTo(sx + cx + 4, p.y + p.h + 10);
            ctx.closePath();
            ctx.fill();
          }
        }
        break;
      }
      default: {
        // 逢甲石板街
        ctx.fillStyle = '#4a3f5c';
        ctx.fillRect(sx, p.y, p.w, p.h);
        ctx.fillStyle = '#7c6a94';
        ctx.fillRect(sx, p.y, p.w, 8);
        ctx.fillStyle = 'rgba(255, 224, 160, 0.16)';
        for (let bx = 10; bx < p.w - 30; bx += 64) {
          ctx.fillRect(sx + bx, p.y + 18, 44, 12);
        }
        break;
      }
    }
    ctx.restore();
  }
}
