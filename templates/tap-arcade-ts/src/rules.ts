// 叠方块的规则和文案，不碰画布，编译后 Node 可以直接测。
// 方块左右摆动，点一下落下，超出下面那块的部分会被切掉；叠到 GOAL 层算赢。
import { TITLE } from './title.js';
import type { Scene, SoundCue } from './types.js';

export const GOAL = 12; // 总层数
export const TRIAL = 3; // 信息流里能叠几层，之后引导进详情页
export const START = 300; // 最宽的一块
const REACH = 190; // 摆动幅度。小于 START，所以第一块一定叠得住
const EXACT = 14; // 偏差在这以内算正中
const DROP = 0.16; // 落下用多少秒

export type Phase = 'ready' | 'play' | 'gate' | 'end';

export interface Block {
  x: number;
  width: number;
}

export interface Swing extends Block {
  angle: number;
}

export interface CutPiece extends Block {
  side: number;
  layer: number;
  age: number;
}

export interface GameState {
  phase: Phase;
  t: number;
  blocks: Block[];
  swing: Swing;
  falling: number;
  cut: CutPiece | null;
  exact: number;
  streak: number;
  lastExact: boolean;
  since: number;
  win: boolean;
}

export interface Copy {
  heading: string;
  sub: string;
  rank?: string;
  score?: string;
  detail?: string;
  invite?: string;
  hint: string;
  action: string;
}

export function create(): GameState {
  return {
    phase: 'ready',
    t: 0,
    blocks: [{ x: 0, width: START }],
    swing: { angle: -Math.PI / 2, x: -REACH, width: START },
    falling: 0,
    cut: null,
    exact: 0,
    streak: 0,
    lastExact: false,
    since: 0,
    win: false,
  };
}

export const layers = (s: GameState): number => s.blocks.length - 1;
export const canDrop = (s: GameState): boolean => (s.phase === 'ready' || s.phase === 'play') && !s.falling;

/** 点一下。返回要放的音效。 */
export function drop(s: GameState): SoundCue {
  if (!canDrop(s)) return '';
  s.phase = 'play';
  s.falling = 0.0001;
  return 'tap';
}

/** 进出详情页时调用：信息流里停住的一局接着玩，已经输掉的重新开始。 */
export function enter(s: GameState, scene: Scene): void {
  if (scene !== 'detail') return;
  if (s.phase === 'gate') s.phase = 'play';
  else if (s.phase === 'end') Object.assign(s, create());
}

/** 推进 dt 秒。scene 决定叠到几层停下。返回要放的音效。 */
export function step(s: GameState, dt: number, scene: Scene): SoundCue {
  s.t += dt;
  s.since += dt;
  if (s.cut) s.cut.age += dt;
  if (s.falling) {
    s.falling += dt;
    return s.falling >= DROP ? land(s, scene) : '';
  }
  if (s.phase === 'ready' || s.phase === 'play') {
    s.swing.angle += dt * Math.min(3.4, 1.7 + layers(s) * 0.13);
    s.swing.x = Math.sin(s.swing.angle) * REACH + s.blocks[s.blocks.length - 1].x * 0.4;
  }
  return '';
}

function land(s: GameState, scene: Scene): SoundCue {
  const base = s.blocks[s.blocks.length - 1];
  const { x, width } = s.swing;
  const off = x - base.x;
  s.falling = 0;
  s.since = 0;
  s.lastExact = Math.abs(off) <= EXACT;
  if (s.lastExact) {
    s.exact += 1;
    s.streak += 1;
    s.cut = null;
    s.blocks.push({ x: base.x, width: Math.min(START, width + 12) });
  } else {
    const left = Math.max(x - width / 2, base.x - base.width / 2);
    const right = Math.min(x + width / 2, base.x + base.width / 2);
    s.streak = 0;
    if (right - left < 10) {
      s.cut = { x, width, side: Math.sign(off), layer: s.blocks.length, age: 0 };
      s.phase = 'end';
      return 'miss';
    }
    const lost = width - (right - left);
    s.cut = { x: off > 0 ? right + lost / 2 : left - lost / 2, width: lost, side: Math.sign(off), layer: s.blocks.length, age: 0 };
    s.blocks.push({ x: (left + right) / 2, width: right - left });
  }
  const top = s.blocks[s.blocks.length - 1];
  const side = layers(s) % 2 ? 1 : -1;
  s.swing = { angle: (side * Math.PI) / 2, x: side * REACH + top.x * 0.4, width: top.width };
  if (layers(s) >= GOAL) {
    s.phase = 'end';
    s.win = true;
    return 'win';
  }
  if (scene === 'feed' && layers(s) >= TRIAL) s.phase = 'gate';
  return s.lastExact ? 'good' : 'tap';
}

/** 界面上的全部文字。 */
export function words(s: GameState, scene: Scene, best = 0): Copy {
  const n = layers(s);
  if (s.phase === 'end') {
    const rank = s.win ? (s.exact >= 8 ? '手比尺子还准' : '稳稳封顶') : n >= 8 ? '差一点封顶' : n >= 4 ? '有点东西' : '手滑了一下';
    return {
      heading: s.win ? '封顶了！' : `停在第 ${n} 层`,
      sub: `正中 ${s.exact} 次`,
      rank,
      score: `${n} 层`,
      detail: `一共 ${GOAL} 层，正中 ${s.exact} 次`,
      invite: s.win ? '你能一次叠到顶吗？' : `换你来，能超过 ${n} 层吗？`,
      hint: scene === 'feed' ? '点一下重新叠' : '',
      action: scene === 'feed' ? '进去叠到顶' : '再叠一次',
    };
  }
  return {
    heading: s.phase === 'ready' ? TITLE : `${n} / ${GOAL} 层`,
    sub: s.phase === 'ready' ? (best ? `最好叠到 ${best} 层` : '对准了再点') : s.lastExact ? (s.streak > 1 ? `连续正中 ${s.streak} 次` : '正中！') : n ? '偏了一点' : '对准了再点',
    hint: s.phase === 'gate' ? `已经 ${n} 层，后面更快` : n < 3 ? '点一下，放下方块' : '',
    action: s.phase === 'gate' ? '接着往上叠' : '进去叠到顶',
  };
}
