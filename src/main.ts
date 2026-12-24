import './styles.css';
import { soundEngine } from './audio/soundEngine';
import { GameEngine } from './engine/gameEngine';
import { preloadArtAssets } from './render/assetLoader';
import { PlayerSaveData } from './types/game';
import { mountCreateScreen } from './ui/createScreen';
import { buildGameLayoutHtml, GameHud } from './ui/hud';

preloadArtAssets();

const app = document.querySelector<HTMLElement>('#app')!;
let cleanupCurrent: (() => void) | null = null;

function showCreateScreen(): void {
  if (cleanupCurrent) {
    cleanupCurrent();
    cleanupCurrent = null;
  }
  soundEngine.stopBgm();
  cleanupCurrent = mountCreateScreen(app, (save) => {
    showGameScreen(save);
  });
}

function showGameScreen(save: PlayerSaveData): void {
  if (cleanupCurrent) {
    cleanupCurrent();
    cleanupCurrent = null;
  }

  app.innerHTML = buildGameLayoutHtml();
  const canvas = app.querySelector<HTMLCanvasElement>('#game-canvas')!;

  let hud: GameHud | null = null;
  const engine = new GameEngine(canvas, save, {
    onHudUpdate: () => hud?.refresh(),
    onOpenNpc: (npc) => hud?.openNpcModal(npc),
    onToast: (msg) => hud?.showToast(msg),
  });

  hud = new GameHud(app, engine, () => {
    showCreateScreen();
  });

  engine.start();

  cleanupCurrent = () => {
    hud?.destroy();
    engine.destroy();
    soundEngine.stopBgm();
  };
}

showCreateScreen();
