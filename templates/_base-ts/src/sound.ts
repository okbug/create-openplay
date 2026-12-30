// 音效。玩家第一次点按之后才出声，切到后台全部停下。
import type { SoundCue } from './types.js';

const LEVEL: Record<Exclude<SoundCue, ''>, number> = { tap: 0.4, good: 0.55, miss: 0.6, win: 0.6 };
const pool: Partial<Record<Exclude<SoundCue, ''>, HTMLAudioElement>> = {};
let unlocked = false;
let visible = true;

export function unlock(): void {
  unlocked = true;
}

export function setAudible(on: boolean): void {
  visible = on;
  if (!on) {
    for (const audio of Object.values(pool)) audio?.pause();
  }
}

export function play(id: SoundCue): void {
  if (!unlocked || !visible || !id) return;
  try {
    const audio = pool[id] ?? (pool[id] = new Audio(`audio/${id}.mp3`));
    audio.volume = LEVEL[id];
    audio.currentTime = 0;
    const started = audio.play();
    if (started && typeof started.catch === 'function') started.catch(() => {});
  } catch {
    // 放不出声音不影响玩
  }
}
