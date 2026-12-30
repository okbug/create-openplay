// 找东西的规则和文案，不碰画布，编译后 Node 可以直接测。
import { INTRO, ROOMS, type Room } from './rooms.js';
import { TITLE } from './title.js';
import type { Scene, SoundCue } from './types.js';

export { ROOMS };

export type Phase = 'look' | 'found' | 'end';

export interface GameState {
  phase: Phase;
  room: number;
  opened: string[];
  last: string;
  misses: number;
  since: number;
  t: number;
}

export interface Copy {
  heading: string;
  sub?: string;
  clue?: string;
  hint?: string;
  rank?: string;
  score?: string;
  detail?: string;
  invite?: string;
  action: string;
}

export function create(): GameState {
  return {
    phase: 'look',
    room: 0,
    opened: [],
    last: '',
    misses: 0,
    since: 0,
    t: 0,
  };
}

export const roomOf = (s: GameState): Room => ROOMS[s.room];

export function step(s: GameState, dt: number): void {
  s.t += dt;
  s.since += dt;
}

/** 翻一处。返回要放的音效。 */
export function search(s: GameState, id: string): SoundCue {
  if (s.phase !== 'look' || s.opened.includes(id)) return '';
  const room = roomOf(s);
  if (!room.spots.some((spot) => spot.id === id)) return '';
  s.opened.push(id);
  s.last = id;
  s.since = 0;
  if (id !== room.answer) {
    s.misses += 1;
    return 'miss';
  }
  s.phase = 'found';
  return 'good';
}

/** 去下一间；最后一间之后就是结算。 */
export function advance(s: GameState): SoundCue {
  if (s.phase !== 'found') return '';
  s.since = 0;
  s.last = '';
  if (s.room === ROOMS.length - 1) {
    s.phase = 'end';
    return 'win';
  }
  s.room += 1;
  s.opened = [];
  s.phase = 'look';
  return 'tap';
}

/** 从信息流进详情页：这间找到了就直接去下一间，已经结束的重新开始。 */
export function enter(s: GameState, scene: Scene): void {
  if (scene !== 'detail') return;
  if (s.phase === 'found') advance(s);
  else if (s.phase === 'end') Object.assign(s, create());
}

export function words(s: GameState, scene: Scene, best: number | null = null): Copy {
  const room = roomOf(s);
  const next = ROOMS[s.room + 1];
  if (s.phase === 'end') {
    const n = s.misses;
    return {
      heading: '可以出门了！',
      rank: n === 0 ? '一眼看穿' : n <= 2 ? '记性不错' : n <= 5 ? '翻箱倒柜型' : '整个家都翻过来了',
      score: n === 0 ? '一次没翻错' : `翻错 ${n} 次`,
      detail: `${ROOMS.map((r) => r.item).join('、')}，全找到了`,
      invite: n === 0 ? '你能一次都不翻错吗？' : `换你来找，会翻错几次？`,
      action: scene === 'feed' ? '进去再找一遍' : '再找一遍',
    };
  }
  const spot = room.spots.find((x) => x.id === s.last);
  const first = s.room === 0 && !s.opened.length;
  return {
    heading: first ? TITLE : `${room.item}在哪儿？`,
    sub: first ? (best === null ? `${INTRO}，${room.item}不见了` : `最好一次翻错 ${best} 处`) : `${room.name} · 第 ${s.room + 1} 样，共 ${ROOMS.length} 样`,
    clue: s.phase === 'found' ? room.found : room.clue,
    hint: s.phase === 'found' ? '' : spot?.empty ?? '看线索，点一处翻翻看',
    action: s.phase !== 'found' ? '进去把东西找齐' : !next ? '出门！' : scene === 'feed' ? `接着找${next.item}` : `去${next.name}找${next.item}`,
  };
}
