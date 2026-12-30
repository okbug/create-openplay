// 音效。玩家第一次点按之后才出声，切到后台全部停下。
const LEVEL = { tap: 0.4, good: 0.55, miss: 0.6, win: 0.6 };
const pool = {};
let unlocked = false;
let visible = true;

export function unlock() {
  unlocked = true;
}

export function setAudible(on) {
  visible = on;
  if (!on) for (const id in pool) pool[id].pause();
}

export function play(id) {
  if (!unlocked || !visible || !(id in LEVEL)) return;
  try {
    const audio = pool[id] || (pool[id] = new Audio(`audio/${id}.mp3`));
    audio.volume = LEVEL[id];
    audio.currentTime = 0;
    const started = audio.play();
    if (started && started.catch) started.catch(() => {});
  } catch {
    // 放不出声音不影响玩
  }
}
