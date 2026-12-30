// 看图、自检和宣传片都照这里走。改了玩法，把时刻和步骤改成新的就行，坐标不用写。
import { create, START } from '../app/rules.js';
import { game, reset } from '../app/stage.js';

const tower = (n, more = {}) => {
  const blocks = Array.from({ length: n + 1 }, (_, i) => ({ x: Math.sin(i * 1.7) * 14, width: START - i * 12 }));
  return { ...create(), phase: 'play', blocks, swing: { angle: 0.6, x: 90, width: blocks.at(-1).width }, since: 1, ...more };
};

/** 拼图里要看的时刻。 */
export const moments = [
  { name: '开局', scene: 'feed', setup: () => reset() },
  { name: '试玩到头', scene: 'feed', setup: () => reset(tower(3, { phase: 'gate' })) },
  { name: '手滑', scene: 'feed', setup: () => reset(tower(1, { phase: 'end' })) },
  { name: '进行中', scene: 'detail', setup: () => reset(tower(7, { exact: 3, lastExact: true, streak: 2 })) },
  // 进详情页会重开已经结束的一局，所以结算画面在进场之后再摆
  { name: '没到顶', scene: 'detail', setup: () => reset(), after: () => reset(tower(5, { phase: 'end', exact: 2 })) },
  { name: '封顶', scene: 'detail', setup: () => reset(), after: () => reset(tower(12, { phase: 'end', exact: 9, win: true })) },
];

/** 在官方模拟器里真实点的步骤。goes 表示点完应当切到哪个场景。 */
export const runs = {
  play: {
    setup: () => reset(),
    steps: [
      { scene: 'feed', tap: 'drop', watch: 'score', note: '信息流里放下第一块' },
      { scene: 'feed', tap: 'enter', goes: 'detail', note: '进入详情页' },
      { scene: 'detail', tap: 'drop', watch: 'score', note: '详情页接着放' },
      { scene: 'feed-return', tap: 'enter', goes: 'detail', note: '返回后再次进入' },
    ],
  },
  direct: {
    setup: () => reset(),
    steps: [
      { scene: 'feed', tap: 'enter', goes: 'detail', note: '一下没玩直接进入' },
      { scene: 'detail', tap: 'drop', watch: 'score', note: '从头开始放' },
      { scene: 'feed-return', tap: 'enter', goes: 'detail', note: '返回后再次进入' },
    ],
  },
};

// 宣传片里的一局：等方块摆到想要的位置再点，前面故意偏两次，后面越叠越准
const near = (off) => () => Math.abs(game.swing.x - game.blocks.at(-1).x - off) < 9;
const drop = (scene, off = 0) => ({ scene, tap: 'drop', before: 0.2, until: near(off), wait: 0.25 });

/** 宣传片照着演的步骤。 */
export const demo = {
  setup: () => reset(),
  steps: [
    drop('feed', 40),
    drop('feed', -30),
    drop('feed'),
    { scene: 'feed', tap: 'enter', before: 0.4, wait: 0 },
    ...[0, 26, 0, 0, 0, 0, 0, 0].map((off) => drop('detail', off)),
    { ...drop('detail'), wait: 3 },
  ],
};
