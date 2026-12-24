import { JOB_LIST, JOBS } from '../data/jobs';
import { ORIGIN_LIST, ORIGINS } from '../data/origins';
import { soundEngine } from '../audio/soundEngine';
import { getArtAsset } from '../render/assetLoader';
import {
  HAIR_COLORS,
  OUTFIT_COLORS,
  renderChibiCharacter,
  SKIN_TONES,
} from '../render/characterRenderer';
import { Appearance, JobId, OriginId, PlayerSaveData } from '../types/game';
import { clearSave, loadGame } from '../engine/saveSystem';

export function mountCreateScreen(
  container: HTMLElement,
  onStartGame: (save: PlayerSaveData) => void
): () => void {
  const existingSave = loadGame();

  let selectedOrigin: OriginId = 'taichung';
  let selectedJob: JobId = 'warrior';
  let playerName = '雲霧小旅人';
  const appearance: Appearance = {
    hairStyle: 0,
    hairColor: HAIR_COLORS[0].value,
    skinTone: SKIN_TONES[0],
    eyeStyle: 0,
    outfitColor: OUTFIT_COLORS[0].value,
    hatId: null,
    capeId: null,
  };

  let previewRaf: number | null = null;

  const hairNames = ['蓬鬆鮑伯', '可愛雙馬尾', '冒險刺刺頭', '溫柔長髮', '雙丸子頭', '呆毛頭'];
  const eyeNames = ['閃亮大眼', '開朗笑眼', '沉穩豆豆眼', '俏皮眨眼'];

  const render = () => {
    const jobDef = JOBS[selectedJob];
    const originDef = ORIGINS[selectedOrigin];

    container.innerHTML = `
      <div class="create-shell">
        <div class="create-header">
          <div class="create-title">
            <h1>☁️ 雲霧島之歌</h1>
            <p>七分奇幻童話 × 三分台灣幽默 — 辭職不當社畜，從台中公園展開打怪賺錢之旅！</p>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <button class="secondary-btn" id="btn-bgm-preview">🎵 試聽台中公園新 BGM</button>
            ${
              existingSave
                ? `<div class="continue-banner">
                    <div style="font-size:12px;">
                      <strong>上次冒險：${existingSave.name}</strong><br/>
                      Lv.${existingSave.level} ${JOBS[existingSave.job].name}（${ORIGINS[existingSave.origin].name}）
                    </div>
                    <button class="primary-btn" id="btn-continue" style="padding:8px 14px;font-size:13px;">繼續冒險</button>
                  </div>`
                : ''
            }
          </div>
        </div>

        <div class="create-body">
          <div class="preview-card">
            <canvas class="preview-canvas" id="preview-canvas" width="260" height="220"></canvas>

            <div class="name-input-row">
              <label for="input-name">冒險家暱稱</label>
              <input id="input-name" type="text" maxlength="12" value="${playerName}" placeholder="幫角色取個可愛名字" />
            </div>

            <div class="customize-grid">
              <div class="cust-row">
                <span>髮型：${hairNames[appearance.hairStyle]}</span>
                <button class="mini-pill-btn" id="btn-hair-next">換髮型 ↻</button>
              </div>
              <div class="cust-row">
                <span>表情：${eyeNames[appearance.eyeStyle]}</span>
                <button class="mini-pill-btn" id="btn-eye-next">換表情 ↻</button>
              </div>
              <div class="cust-row">
                <span>髮色</span>
                <div class="swatch-row">
                  ${HAIR_COLORS.map(
                    (c) =>
                      `<button class="swatch ${appearance.hairColor === c.value ? 'active' : ''}" data-hair-color="${c.value}" title="${c.name}" style="background:${c.value}"></button>`
                  ).join('')}
                </div>
              </div>
              <div class="cust-row">
                <span>服裝色</span>
                <div class="swatch-row">
                  ${OUTFIT_COLORS.map(
                    (c) =>
                      `<button class="swatch ${appearance.outfitColor === c.value ? 'active' : ''}" data-outfit-color="${c.value}" title="${c.name}" style="background:${c.value}"></button>`
                  ).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="options-col">
            <div class="section-block">
              <h3>📍 1. 選擇出生地（各有專屬抗性，不影響遊戲主線）</h3>
              <div class="origin-grid">
                ${ORIGIN_LIST.map(
                  (o) => `
                  <button class="origin-card ${selectedOrigin === o.id ? 'selected' : ''}" data-origin="${o.id}">
                    <div class="oc-top">
                      <span>${o.emoji} ${o.name}</span>
                      <span style="font-size:11px;color:#8b5a2b;">${o.title}</span>
                    </div>
                    <div class="oc-sub">${o.tagline}</div>
                    <span class="oc-passive" style="background:${o.badgeColor}">${o.passiveName}</span>
                  </button>`
                ).join('')}
              </div>
              <div style="font-size:12px;color:#6e5549;margin-top:6px;">
                ✨ <strong>${originDef.name}專屬被動：</strong>${originDef.passiveDesc}
              </div>
            </div>

            <div class="section-block">
              <h3>⚔️ 2. 選擇五大經典職業（童話奇幻 ＋ 台灣可愛彩蛋）</h3>
              <div class="job-grid">
                ${JOB_LIST.map(
                  (j) => `
                  <button class="job-card ${selectedJob === j.id ? 'selected' : ''}" data-job="${j.id}">
                    <span class="jc-icon">${j.icon}</span>
                    <div class="jc-name">${j.name}</div>
                  </button>`
                ).join('')}
              </div>
            </div>

            <div class="job-detail-box">
              <div><strong>${jobDef.icon} ${jobDef.name}</strong> — ${jobDef.roleDesc}</div>
              <div class="flavor">✨ ${jobDef.taiwanFlavor}</div>
              <div style="margin-top:6px;font-size:12px;color:#5c453a;">
                技能組：
                <strong>[Z] ${jobDef.skills[0].name}</strong> ／
                <strong>[X] ${jobDef.skills[1].name}</strong> ／
                <strong>[C] ${jobDef.skills[2].name}</strong>
              </div>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:4px;">
              <div style="font-size:12px;color:#6e5549;">
                🏞️ M1 台中篇四大地圖：<strong>台中公園・逢甲夜市・台中國家歌劇院・金錢豹</strong>
              </div>
              <button class="primary-btn" id="btn-start-new">🌟 離職出發！前往台中公園</button>
            </div>
          </div>
        </div>
      </div>
    `;

    bindEvents();
    startPreviewLoop();
  };

  const bindEvents = () => {
    const nameInput = container.querySelector<HTMLInputElement>('#input-name');
    nameInput?.addEventListener('input', () => {
      playerName = nameInput.value.trim() || '雲霧小旅人';
    });

    container.querySelector('#btn-bgm-preview')?.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.playBgm('title');
    });

    container.querySelector('#btn-continue')?.addEventListener('click', () => {
      if (existingSave) {
        soundEngine.unlock();
        onStartGame(existingSave);
      }
    });

    container.querySelector('#btn-hair-next')?.addEventListener('click', () => {
      appearance.hairStyle = (appearance.hairStyle + 1) % hairNames.length;
      soundEngine.playSfx('pickup');
      render();
    });

    container.querySelector('#btn-eye-next')?.addEventListener('click', () => {
      appearance.eyeStyle = (appearance.eyeStyle + 1) % eyeNames.length;
      soundEngine.playSfx('pickup');
      render();
    });

    container.querySelectorAll<HTMLElement>('[data-hair-color]').forEach((el) => {
      el.addEventListener('click', () => {
        appearance.hairColor = el.dataset.hairColor!;
        render();
      });
    });

    container.querySelectorAll<HTMLElement>('[data-outfit-color]').forEach((el) => {
      el.addEventListener('click', () => {
        appearance.outfitColor = el.dataset.outfitColor!;
        render();
      });
    });

    container.querySelectorAll<HTMLElement>('[data-origin]').forEach((el) => {
      el.addEventListener('click', () => {
        selectedOrigin = el.dataset.origin as OriginId;
        soundEngine.playSfx('pickup');
        render();
      });
    });

    container.querySelectorAll<HTMLElement>('[data-job]').forEach((el) => {
      el.addEventListener('click', () => {
        selectedJob = el.dataset.job as JobId;
        appearance.outfitColor = JOBS[selectedJob].accentColor;
        soundEngine.playSfx('pickup');
        render();
      });
    });

    container.querySelector('#btn-start-new')?.addEventListener('click', () => {
      soundEngine.unlock();
      const jobDef = JOBS[selectedJob];
      clearSave();
      const freshSave: PlayerSaveData = {
        name: playerName || '雲霧小旅人',
        origin: selectedOrigin,
        job: selectedJob,
        appearance: { ...appearance },
        level: 1,
        exp: 0,
        hp: jobDef.baseHp,
        mp: jobDef.baseMp,
        gold: 120,
        mapId: 'taichung_park',
        x: 460,
        y: 500,
        inventory: {
          black_tea: 5,
          oolong_tea: 5,
        },
        equippedHat: null,
        equippedCape: null,
        quests: {},
        discoveredMonsters: [],
        updatedAt: Date.now(),
      };
      onStartGame(freshSave);
    });
  };

  const startPreviewLoop = () => {
    if (previewRaf !== null) cancelAnimationFrame(previewRaf);
    const canvas = container.querySelector<HTMLCanvasElement>('#preview-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const startTime = performance.now();
    const tick = (now: number) => {
      const t = (now - startTime) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const parkArt = getArtAsset('taichung_park_bg');
      if (parkArt) {
        const aspect = parkArt.naturalWidth / parkArt.naturalHeight;
        const dh = h;
        const dw = dh * aspect;
        ctx.drawImage(parkArt, -(dw - w) * 0.45, 0, dw, dh);
      } else {
        // 迷你童話天空與草地背景（fallback）
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#8ecae6');
        sky.addColorStop(0.68, '#dff6ff');
        sky.addColorStop(1, '#fff3d6');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#73c570';
        ctx.fillRect(0, 168, w, 52);
        ctx.fillStyle = '#97e380';
        ctx.fillRect(0, 168, w, 8);
      }

      // 預覽會呼吸的 Q 版手繪主角
      renderChibiCharacter(
        ctx,
        {
          x: w * 0.4,
          y: 186,
          facing: 1,
          job: selectedJob,
          appearance,
          isMoving: false,
          isGrounded: true,
          attackTimer: 0,
          hurtTimer: 0,
          name: playerName,
          scale: 1.15,
        },
        t
      );

      // 旁邊放一隻可愛彈跳的珍奶精靈一起預覽！
      const bobaArt = getArtAsset('boba_spirit');
      if (bobaArt) {
        const hop = Math.abs(Math.sin(t * 5.2)) * 8;
        const bh = 68;
        const bw = bh * (bobaArt.naturalWidth / bobaArt.naturalHeight);
        ctx.fillStyle = 'rgba(20, 18, 36, 0.25)';
        ctx.beginPath();
        ctx.ellipse(w * 0.78, 188, 18, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(bobaArt, w * 0.78 - bw / 2, 188 - bh - hop, bw, bh);
      }

      previewRaf = requestAnimationFrame(tick);
    };
    previewRaf = requestAnimationFrame(tick);
  };

  render();

  return () => {
    if (previewRaf !== null) cancelAnimationFrame(previewRaf);
  };
}
