// 看图、自检和宣传片都照这里走。坐标由场景的 targets() 算出来，不用手写。
import { create, ROOMS } from '../app/rules.js';
import { reset } from '../app/stage.js';

const at = (room, more = {}) => ({ ...create(), room, since: 1, ...more });
const solved = (room) => at(room, { phase: 'found', opened: [ROOMS[room].answer], last: ROOMS[room].answer });
const wrong = (room) => ROOMS[room].spots.find((s) => s.id !== ROOMS[room].answer).id;

export const moments = [
  { name: '开局', scene: 'feed', setup: () => reset() },
  { name: '翻错', scene: 'feed', setup: () => reset(at(0, { opened: [wrong(0)], last: wrong(0), misses: 1 })) },
  { name: '找到', scene: 'feed', setup: () => reset(solved(0)) },
  { name: '第二间', scene: 'detail', setup: () => reset(at(1)) },
  { name: '第三间', scene: 'detail', setup: () => reset(), after: () => reset(solved(2)) },
  // 进详情页会重开已经结束的一局，所以结算画面在进场之后再摆
  { name: '结算', scene: 'detail', setup: () => reset(), after: () => reset(at(2, { phase: 'end', misses: 2 })) },
  { name: '结算后退回来', scene: 'feed', setup: () => reset(at(2, { phase: 'end', misses: 0 })) },
];

export const runs = {
  play: {
    setup: () => reset(),
    steps: [
      { scene: 'feed', tap: wrong(0), watch: 'clue', change: 0.005, note: '翻错一处' },
      { scene: 'feed', tap: ROOMS[0].answer, watch: 'clue', note: '找到第一样' },
      { scene: 'feed', tap: 'enter', goes: 'detail', note: '进入详情页' },
      { scene: 'detail', tap: ROOMS[1].answer, watch: 'clue', note: '找到第二样' },
      { scene: 'detail', tap: 'next', watch: 'clue', note: '去下一间' },
      { scene: 'detail', tap: ROOMS[2].answer, watch: 'clue', note: '找到第三样' },
      { scene: 'detail', tap: 'next', watch: 'clue', note: '看结算' },
      { scene: 'detail', tap: 'again', watch: 'clue', note: '再来一遍' },
      { scene: 'feed-return', tap: 'enter', goes: 'detail', note: '返回后再次进入' },
    ],
  },
  direct: {
    setup: () => reset(),
    steps: [
      { scene: 'feed', tap: 'enter', goes: 'detail', note: '没玩直接进入' },
      { scene: 'detail', tap: ROOMS[0].answer, watch: 'clue', note: '从第一间开始' },
      { scene: 'feed-return', tap: 'enter', goes: 'detail', note: '返回后再次进入' },
    ],
  },
};

/** 宣传片照着演的步骤：每间先翻错一处，再找到。 */
export const demo = {
  setup: () => reset(),
  steps: [
    { scene: 'feed', tap: wrong(0), before: 1.6, wait: 0.7 },
    { scene: 'feed', tap: ROOMS[0].answer, wait: 1.2 },
    { scene: 'feed', tap: 'enter', before: 0.2, wait: 0 },
    { scene: 'detail', tap: wrong(1), before: 1.6, wait: 0.7 },
    { scene: 'detail', tap: ROOMS[1].answer, wait: 1.2 },
    { scene: 'detail', tap: 'next', before: 0.2, wait: 0 },
    { scene: 'detail', tap: ROOMS[2].answer, before: 1.8, wait: 1.2 },
    { scene: 'detail', tap: 'next', before: 0.2, wait: 3 },
  ],
};
