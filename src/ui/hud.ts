import { ITEMS } from '../data/items';
import { JOBS } from '../data/jobs';
import { MAP_LIST } from '../data/maps';
import { MONSTERS } from '../data/monsters';
import { ORIGINS } from '../data/origins';
import { QUEST_ORDER, QUESTS } from '../data/quests';
import { soundEngine } from '../audio/soundEngine';
import { GameEngine } from '../engine/gameEngine';
import { MapId, NpcDef } from '../types/game';

export class GameHud {
  private root: HTMLElement;
  private engine: GameEngine;
  private modalHost: HTMLElement;
  private toastEl: HTMLElement;
  private toastTimer: number | null = null;
  private onBackToTitle: () => void;

  constructor(
    root: HTMLElement,
    engine: GameEngine,
    onBackToTitle: () => void
  ) {
    this.root = root;
    this.engine = engine;
    this.onBackToTitle = onBackToTitle;
    this.modalHost = document.createElement('div');
    this.root.appendChild(this.modalHost);
    this.toastEl = this.root.querySelector('#toast-banner') as HTMLElement;
    this.bindStaticButtons();
    this.refresh();
  }

  public showToast(msg: string): void {
    if (!this.toastEl) return;
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('show');
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('show');
    }, 3200);
  }

  public refresh(): void {
    const s = this.engine.state;
    const map = this.engine.currentMap;
    const job = JOBS[s.job];
    const origin = ORIGINS[s.origin];
    const maxHp = this.engine.getMaxHp();
    const maxMp = this.engine.getMaxMp();
    const expNeed = this.engine.getExpNeeded();

    const mapNameEl = this.root.querySelector('#hud-map-name');
    const mapSubEl = this.root.querySelector('#hud-map-sub');
    if (mapNameEl) mapNameEl.textContent = `📍 ${map.name}`;
    if (mapSubEl) mapSubEl.textContent = `${map.regionLabel}｜${map.recommendedLevel}`;

    // 更新地圖切換鈕 active 狀態
    this.root.querySelectorAll<HTMLElement>('[data-travel-map]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.travelMap === map.id);
    });

    const goldEl = this.root.querySelector('#hud-gold');
    if (goldEl) goldEl.textContent = `🪙 ${s.gold} G`;

    const lvEl = this.root.querySelector('#hud-level');
    const nameEl = this.root.querySelector('#hud-name');
    const jobEl = this.root.querySelector('#hud-job');
    const originEl = this.root.querySelector('#hud-origin') as HTMLElement | null;
    const statEl = this.root.querySelector('#hud-stats');

    if (lvEl) lvEl.textContent = `Lv.${s.level}`;
    if (nameEl) nameEl.textContent = s.name;
    if (jobEl) jobEl.textContent = `${job.icon} ${job.name}`;
    if (originEl) {
      originEl.textContent = `${origin.emoji} ${origin.name}・${origin.passiveName}`;
      originEl.style.background = origin.badgeColor;
    }
    if (statEl) {
      statEl.textContent = `攻擊 ${this.engine.getAtk()}｜防禦 ${this.engine.getDef()}`;
    }

    const hpPct = Math.max(0, Math.min(100, (s.hp / maxHp) * 100));
    const mpPct = Math.max(0, Math.min(100, (s.mp / maxMp) * 100));
    const expPct = Math.max(0, Math.min(100, (s.exp / expNeed) * 100));

    (this.root.querySelector('#bar-hp') as HTMLElement | null)?.style.setProperty('width', `${hpPct}%`);
    (this.root.querySelector('#bar-mp') as HTMLElement | null)?.style.setProperty('width', `${mpPct}%`);
    (this.root.querySelector('#bar-exp') as HTMLElement | null)?.style.setProperty('width', `${expPct}%`);

    const hpText = this.root.querySelector('#txt-hp');
    const mpText = this.root.querySelector('#txt-mp');
    const expText = this.root.querySelector('#txt-exp');
    if (hpText) hpText.textContent = `${Math.ceil(s.hp)} / ${maxHp}`;
    if (mpText) mpText.textContent = `${Math.ceil(s.mp)} / ${maxMp}`;
    if (expText) expText.textContent = `${s.exp} / ${expNeed}`;

    // 紅茶／烏龍茶快捷數量
    const redQty = (s.inventory.black_tea ?? 0) + (s.inventory.milk_tea ?? 0);
    const oolongQty = (s.inventory.oolong_tea ?? 0) + (s.inventory.dongding_oolong ?? 0);
    const q1 = this.root.querySelector('#qty-tea-hp');
    const q2 = this.root.querySelector('#qty-tea-mp');
    if (q1) q1.textContent = `x${redQty}`;
    if (q2) q2.textContent = `x${oolongQty}`;

    // 技能名稱
    job.skills.forEach((sk, idx) => {
      const el = this.root.querySelector(`#skill-name-${idx}`);
      if (el) el.textContent = sk.name;
    });

    const bgmBtn = this.root.querySelector('#btn-bgm-toggle');
    if (bgmBtn) {
      bgmBtn.textContent = soundEngine.isMuted() ? '🔇 音樂關' : '🎵 音樂開';
    }
  }

  private bindStaticButtons(): void {
    this.root.querySelectorAll<HTMLElement>('[data-travel-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundEngine.unlock();
        const target = btn.dataset.travelMap as MapId;
        this.engine.loadMap(target);
      });
    });

    this.root.querySelector('#btn-bgm-toggle')?.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.toggleMute();
      this.refresh();
    });

    this.root.querySelector('#btn-open-bag')?.addEventListener('click', () => {
      this.openBagModal();
    });

    this.root.querySelector('#btn-open-quests')?.addEventListener('click', () => {
      this.openQuestModal();
    });

    this.root.querySelector('#btn-open-codex')?.addEventListener('click', () => {
      this.openCodexModal();
    });

    this.root.querySelector('#btn-title')?.addEventListener('click', () => {
      this.closeModal();
      this.onBackToTitle();
    });

    this.root.querySelector('#slot-tea-hp')?.addEventListener('click', () => {
      if (!this.engine.useConsumable('black_tea')) this.engine.useConsumable('milk_tea');
    });

    this.root.querySelector('#slot-tea-mp')?.addEventListener('click', () => {
      if (!this.engine.useConsumable('oolong_tea')) this.engine.useConsumable('dongding_oolong');
    });

    ([0, 1, 2] as const).forEach((idx) => {
      this.root.querySelector(`#slot-skill-${idx}`)?.addEventListener('click', () => {
        this.engine.castSkill(idx);
      });
    });

    window.addEventListener('keydown', this.handleEsc);
  }

  private handleEsc = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' && this.modalHost.innerHTML !== '') {
      this.closeModal();
    }
  };

  public destroy(): void {
    window.removeEventListener('keydown', this.handleEsc);
  }

  public closeModal(): void {
    this.modalHost.innerHTML = '';
    this.engine.setPaused(false);
  }

  public openNpcModal(npc: NpcDef): void {
    this.engine.setPaused(true);
    const questsHtml = (npc.questIds ?? [])
      .map((qid) => {
        const q = QUESTS[qid];
        const prog = this.engine.state.quests[qid];
        if (!q) return '';

        if (prog?.status === 'completed') {
          return `
            <div class="list-card">
              <div class="list-card-info">
                <strong>📜 ${q.title}</strong>
                <span>${q.summary}</span>
              </div>
              <span class="badge-done">已完成</span>
            </div>`;
        }

        if (!prog) {
          return `
            <div class="list-card" style="flex-direction:column;align-items:stretch;">
              <div class="list-card-info">
                <strong>❗ 新支線：${q.title}</strong>
                <span>${q.introDialogue}</span>
                <span style="color:#b45309;font-weight:700;">獎勵：${q.rewardGold} G、${q.rewardExp} EXP${
            q.rewardItems.length
              ? `、${q.rewardItems.map((r) => `${ITEMS[r.itemId]?.name}x${r.qty}`).join('、')}`
              : ''
          }</span>
              </div>
              <div style="text-align:right;margin-top:6px;">
                <button class="primary-btn" data-accept-quest="${qid}" style="padding:7px 14px;font-size:13px;">接取委託</button>
              </div>
            </div>`;
        }

        const canTurnIn = this.engine.canCompleteQuest(qid);
        const curCount =
          q.objective.type === 'collect'
            ? this.engine.state.inventory[q.objective.targetId] ?? 0
            : prog.count;

        return `
          <div class="list-card" style="flex-direction:column;align-items:stretch;">
            <div class="list-card-info">
              <strong>${canTurnIn ? '🌟 可交任務' : '⏳ 進行中'}：${q.title} (${curCount}/${q.objective.required})</strong>
              <span>${canTurnIn ? q.completeDialogue : q.progressDialogue}</span>
            </div>
            ${
              canTurnIn
                ? `<div style="text-align:right;margin-top:6px;">
                     <button class="primary-btn" data-complete-quest="${qid}" style="padding:7px 14px;font-size:13px;">領取獎勵！</button>
                   </div>`
                : ''
            }
          </div>`;
      })
      .join('');

    const shopHtml = npc.shopItemIds?.length
      ? `
        <h3 style="margin:14px 0 8px;font-size:15px;color:#7c4d2b;">🧋 古早味茶攤＆旅人裝備店（持有 ${this.engine.state.gold} G）</h3>
        ${npc.shopItemIds
          .map((id) => {
            const it = ITEMS[id];
            return `
              <div class="list-card">
                <div class="list-card-info">
                  <strong>${it.icon} ${it.name}</strong>
                  <span>${it.desc}</span>
                </div>
                <button class="secondary-btn" data-buy-item="${id}">${it.price} G 購買</button>
              </div>`;
          })
          .join('')}
      `
      : '';

    this.modalHost.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal-card">
          <div class="modal-head">
            <h2>💬 ${npc.name}（${npc.title}）</h2>
            <button class="secondary-btn" id="modal-close">關閉</button>
          </div>
          <div class="dialogue-box">${npc.greeting}</div>
          ${questsHtml}
          ${shopHtml}
        </div>
      </div>
    `;

    this.modalHost.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalHost.querySelector('#modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.closeModal();
    });

    this.modalHost.querySelectorAll<HTMLElement>('[data-accept-quest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.acceptQuest(btn.dataset.acceptQuest!);
        this.openNpcModal(npc);
      });
    });

    this.modalHost.querySelectorAll<HTMLElement>('[data-complete-quest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.completeQuest(btn.dataset.completeQuest!);
        this.openNpcModal(npc);
      });
    });

    this.modalHost.querySelectorAll<HTMLElement>('[data-buy-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.buyItem(btn.dataset.buyItem!);
        this.openNpcModal(npc);
      });
    });
  }

  private openBagModal(): void {
    this.engine.setPaused(true);
    const inv = this.engine.state.inventory;
    const ids = Object.keys(inv).filter((k) => inv[k] > 0);

    const rows = ids.length
      ? ids
          .map((id) => {
            const it = ITEMS[id];
            if (!it) return '';
            const qty = inv[id];
            const isEquipped =
              this.engine.state.equippedHat === id || this.engine.state.equippedCape === id;
            let actionBtn = `<button class="secondary-btn" data-sell-item="${id}">賣出 (+${Math.max(
              5,
              Math.floor(it.price * 0.6)
            )}G)</button>`;

            if (it.category === 'consumable') {
              actionBtn = `<button class="secondary-btn" data-use-item="${id}">飲用</button>`;
            } else if (it.category === 'equip_hat' || it.category === 'equip_cape') {
              actionBtn = `<button class="primary-btn" data-equip-item="${id}" style="padding:6px 12px;font-size:12px;">${
                isEquipped ? '卸下' : '穿上紙娃娃'
              }</button>`;
            }

            return `
              <div class="list-card">
                <div class="list-card-info">
                  <strong>${it.icon} ${it.name} × ${qty} ${isEquipped ? '【裝備中】' : ''}</strong>
                  <span>${it.desc}</span>
                </div>
                <div style="display:flex;gap:6px;">${actionBtn}</div>
              </div>`;
          })
          .join('')
      : `<div class="dialogue-box">包包裡空空的～快去逢甲夜市打珍奶精靈掉寶吧！</div>`;

    this.modalHost.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal-card">
          <div class="modal-head">
            <h2>🎒 背包與紙娃娃換裝（${this.engine.state.gold} G）</h2>
            <button class="secondary-btn" id="modal-close">關閉</button>
          </div>
          ${rows}
        </div>
      </div>
    `;

    this.modalHost.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalHost.querySelector('#modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.closeModal();
    });
    this.modalHost.querySelectorAll<HTMLElement>('[data-use-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.useConsumable(btn.dataset.useItem!);
        this.openBagModal();
      });
    });
    this.modalHost.querySelectorAll<HTMLElement>('[data-equip-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.equipItem(btn.dataset.equipItem!);
        this.openBagModal();
      });
    });
    this.modalHost.querySelectorAll<HTMLElement>('[data-sell-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.sellItem(btn.dataset.sellItem!);
        this.openBagModal();
      });
    });
  }

  private openQuestModal(): void {
    this.engine.setPaused(true);
    const rows = QUEST_ORDER.map((qid) => {
      const q = QUESTS[qid];
      const prog = this.engine.state.quests[qid];
      let statusBadge = `<span style="font-size:11px;color:#8b5a2b;">尚未接取（台中公園 NPC）</span>`;
      if (prog?.status === 'completed') {
        statusBadge = `<span class="badge-done">已完成</span>`;
      } else if (prog?.status === 'active') {
        const cur =
          q.objective.type === 'collect'
            ? this.engine.state.inventory[q.objective.targetId] ?? 0
            : prog.count;
        statusBadge = `<span class="badge-active">進度 ${cur} / ${q.objective.required}</span>`;
      }
      return `
        <div class="list-card">
          <div class="list-card-info">
            <strong>📜 ${q.title}</strong>
            <span>${q.summary}</span>
          </div>
          ${statusBadge}
        </div>`;
    }).join('');

    this.modalHost.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal-card">
          <div class="modal-head">
            <h2>📜 台中篇支線任務日誌</h2>
            <button class="secondary-btn" id="modal-close">關閉</button>
          </div>
          ${rows}
        </div>
      </div>
    `;
    this.modalHost.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalHost.querySelector('#modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.closeModal();
    });
  }

  private openCodexModal(): void {
    this.engine.setPaused(true);
    const allMonsters = Object.values(MONSTERS);
    const rows = allMonsters
      .map((m) => {
        const seen = this.engine.state.discoveredMonsters.includes(m.id);
        return `
          <div class="list-card">
            <div class="list-card-info">
              <strong>${m.isBoss ? '👑 ' : ''}${seen ? `Lv.${m.level} ${m.name}` : '???（尚未擊敗過）'}</strong>
              <span>${seen ? m.flavorText : '在台中四張地圖探險並擊敗牠即可解鎖圖鑑！'}</span>
              ${
                seen
                  ? `<span style="color:#9a3412;">可能掉落：${m.drops
                      .map((d) => ITEMS[d.itemId]?.name)
                      .filter(Boolean)
                      .join('、')}</span>`
                  : ''
              }
            </div>
          </div>`;
      })
      .join('');

    this.modalHost.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal-card">
          <div class="modal-head">
            <h2>📖 雲霧島怪物圖鑑（${this.engine.state.discoveredMonsters.length}/${allMonsters.length}）</h2>
            <button class="secondary-btn" id="modal-close">關閉</button>
          </div>
          ${rows}
        </div>
      </div>
    `;
    this.modalHost.querySelector('#modal-close')?.addEventListener('click', () => this.closeModal());
    this.modalHost.querySelector('#modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.closeModal();
    });
  }
}

export function buildGameLayoutHtml(): string {
  return `
    <div class="game-shell">
      <div class="top-bar">
        <div class="map-badge">
          <strong id="hud-map-name">📍 台中公園・湖心亭</strong>
          <span id="hud-map-sub">台中・翡翠盆地｜安全城鎮</span>
        </div>

        <div class="map-switcher">
          ${MAP_LIST.map(
            (m) =>
              `<button class="map-tab" data-travel-map="${m.id}">${m.name.split('・')[0]}</button>`
          ).join('')}
        </div>

        <div class="top-actions">
          <span class="gold-pill" id="hud-gold">🪙 120 G</span>
          <button class="secondary-btn" id="btn-open-bag">🎒 背包</button>
          <button class="secondary-btn" id="btn-open-quests">📜 任務</button>
          <button class="secondary-btn" id="btn-open-codex">📖 圖鑑</button>
          <button class="secondary-btn" id="btn-bgm-toggle">🎵 音樂開</button>
          <button class="secondary-btn" id="btn-title">🏠 創角</button>
        </div>
      </div>

      <div class="stage-wrap">
        <canvas id="game-canvas" width="1120" height="630"></canvas>
        <div class="toast-banner" id="toast-banner"></div>
        <div class="controls-hint">
          移動 ←→/AD ｜ 跳躍 Space ｜ 普攻 Z ｜ 技能 X / C ｜ 對話 E ｜ 喝紅茶 1 / 烏龍茶 2 ｜ 傳送 ↑
        </div>
      </div>

      <div class="bottom-hud">
        <div class="char-summary">
          <div class="char-summary-top">
            <span class="lv-chip" id="hud-level">Lv.1</span>
            <strong id="hud-name">旅人</strong>
            <span style="font-size:12px;font-weight:700;" id="hud-job">⚔️ 劍士</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="origin-chip" id="hud-origin">🌿 台中</span>
            <span style="font-size:11px;color:#6e5549;font-weight:700;" id="hud-stats">攻擊 18｜防禦 8</span>
          </div>
        </div>

        <div class="bars-col">
          <div class="bar-row">
            <span style="color:#dc2626;">HP</span>
            <div class="bar-track"><div class="bar-fill hp" id="bar-hp" style="width:100%"></div></div>
            <span id="txt-hp">100 / 100</span>
          </div>
          <div class="bar-row">
            <span style="color:#2563eb;">MP</span>
            <div class="bar-track"><div class="bar-fill mp" id="bar-mp" style="width:100%"></div></div>
            <span id="txt-mp">100 / 100</span>
          </div>
          <div class="bar-row">
            <span style="color:#4d7c0f;">EXP</span>
            <div class="bar-track"><div class="bar-fill exp" id="bar-exp" style="width:0%"></div></div>
            <span id="txt-exp">0 / 70</span>
          </div>
        </div>

        <div class="hotbar">
          <button class="slot-btn" id="slot-tea-hp" title="按 1 喝紅茶補血">
            <span class="slot-key">1</span>
            <span style="font-size:18px;">🧋</span>
            <span class="slot-name">紅茶</span>
            <span class="slot-qty" id="qty-tea-hp">x5</span>
          </button>
          <button class="slot-btn" id="slot-tea-mp" title="按 2 喝烏龍茶補魔">
            <span class="slot-key">2</span>
            <span style="font-size:18px;">🍵</span>
            <span class="slot-name">烏龍茶</span>
            <span class="slot-qty" id="qty-tea-mp">x5</span>
          </button>
          <button class="slot-btn" id="slot-skill-0" title="按 Z 施放普攻">
            <span class="slot-key">Z</span>
            <span style="font-size:16px;">⚡</span>
            <span class="slot-name" id="skill-name-0">普攻</span>
          </button>
          <button class="slot-btn" id="slot-skill-1" title="按 X 施放技能1">
            <span class="slot-key">X</span>
            <span style="font-size:16px;">🌟</span>
            <span class="slot-name" id="skill-name-1">技能1</span>
          </button>
          <button class="slot-btn" id="slot-skill-2" title="按 C 施放技能2">
            <span class="slot-key">C</span>
            <span style="font-size:16px;">💫</span>
            <span class="slot-name" id="skill-name-2">技能2</span>
          </button>
        </div>
      </div>
    </div>
  `;
}
