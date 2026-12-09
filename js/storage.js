// Persistent local progress (zero external tracking, 100% on-device)
const STORAGE_KEY = 'pinata_party_save_v1';

const DEFAULT_SAVE = {
  totalCandies: 0,
  totalBusted: 0,
  bestScore: 0,
  bestTime: null,
  bestCombo: 0,
  challengeLevel: 1,
  bestLevel: 1,
  toys: {}, // { toyId: count }
  musicOn: true,
  sfxOn: true,
  skyTheme: 'sunny', // 'sunny' | 'sunset' | 'night'
  lastPinata: 'donkey',
  lastBat: 'stick',
  lastMode: 'little',
};

export function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, toys: {} };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      toys: { ...(parsed.toys || {}) },
    };
  } catch {
    return { ...DEFAULT_SAVE, toys: {} };
  }
}

export function writeSave(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore private browsing storage quota failures
  }
}
