import { PlayerSaveData } from '../types/game';

const SAVE_KEY = 'cloud_mist_island_save_v1';

export function saveGame(data: PlayerSaveData): void {
  try {
    const payload: PlayerSaveData = {
      ...data,
      updatedAt: Date.now(),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function loadGame(): PlayerSaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlayerSaveData;
    if (!parsed || !parsed.name || !parsed.job || !parsed.origin) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}
