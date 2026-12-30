// 剧情的推进，不碰画布，编译后 Node 可以直接测。
import { ENDINGS, FIRST, SCRIPT, type DialogueLine, type Ending, type PartId, type StoryPart } from './script.js';
import type { Scene, SoundCue } from './types.js';

export { ENDINGS, SCRIPT };
const SPEED = 90; // 每秒出几个字。要快：点一下必须就是下一句，不能取决于玩家手快手慢

export type Phase = 'talk' | 'choose' | 'gate' | 'end';

export interface GameState {
  phase: Phase;
  part: PartId;
  index: number;
  shown: number;
  warm: number;
  path: string[];
  since: number;
  t: number;
}

export function create(): GameState {
  return {
    phase: 'talk',
    part: FIRST,
    index: 0,
    shown: 0,
    warm: 0,
    path: [],
    since: 0,
    t: 0,
  };
}

export const partOf = (s: GameState): StoryPart => SCRIPT[s.part];
export const lineOf = (s: GameState): DialogueLine => partOf(s).lines[s.index];
export const typing = (s: GameState): boolean => s.phase === 'talk' && s.shown < lineOf(s)[1].length;
export const endingOf = (s: GameState): Ending => ENDINGS.find((e) => s.warm >= e.least) ?? ENDINGS[ENDINGS.length - 1];

export function step(s: GameState, dt: number): void {
  s.t += dt;
  s.since += dt;
  if (typing(s)) s.shown = Math.min(lineOf(s)[1].length, s.shown + dt * SPEED);
}

function go(s: GameState, part: PartId, scene: Scene): void {
  Object.assign(s, { part, index: 0, shown: 0, since: 0, phase: scene === 'feed' && SCRIPT[part].gate ? 'gate' : 'talk' });
}

/** 点一下对话，到下一句。返回要放的音效。 */
export function next(s: GameState, scene: Scene): SoundCue {
  if (s.phase !== 'talk') return '';
  const part = partOf(s);
  if (s.index < part.lines.length - 1) {
    s.index += 1;
    s.shown = 0;
    s.since = 0;
    return 'tap';
  }
  s.since = 0;
  if (part.finish) {
    s.phase = 'end';
    return 'win';
  }
  if (part.choices) s.phase = 'choose';
  else if (part.to) go(s, part.to, scene);
  return 'tap';
}

export function choose(s: GameState, i: number, scene: Scene): SoundCue {
  const option = s.phase === 'choose' ? partOf(s).choices?.[i] : undefined;
  if (!option) return '';
  s.warm += option.warm;
  s.path.push(option.text);
  go(s, option.to, scene);
  return 'good';
}

/** 从信息流进详情页：停住的接着演，已经看完结局的从头再来。 */
export function enter(s: GameState, scene: Scene): void {
  if (scene !== 'detail') return;
  if (s.phase === 'gate') Object.assign(s, { phase: 'talk', since: 0 });
  else if (s.phase === 'end') Object.assign(s, create());
}
