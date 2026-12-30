// 看图、自检和宣传片都照这里走。坐标由场景的 targets() 算出来，不用手写。
import { create, SCRIPT } from '../app/rules.js';
import { reset } from '../app/stage.js';

const at = (part, index, more = {}) => {
  const said = SCRIPT[part].lines[index][1].length;
  return { ...create(), part, index, shown: said, since: 1, ...more };
};

export const moments = [
  { name: '开场', scene: 'feed', setup: () => reset(at('start', 0)) },
  { name: '第一次选', scene: 'feed', setup: () => reset(at('start', 2, { phase: 'choose' })) },
  { name: '试玩到头', scene: 'feed', setup: () => reset(at('honest', 0, { phase: 'gate' })) },
  { name: '最长的台词', scene: 'detail', setup: () => reset(at('honest', 1)) },
  { name: '选项', scene: 'detail', setup: () => reset(at('lie', 1, { phase: 'choose' })) },
  // 进详情页会重开已经结束的一局，所以结局画面在进场之后再摆
  { name: '结局', scene: 'detail', setup: () => reset(), after: () => reset(at('last', 0, { phase: 'end', warm: 3 })) },
  { name: '结局后退回来', scene: 'feed', setup: () => reset(at('last', 0, { phase: 'end', warm: 0 })) },
];

const say = (scene, note) => ({ scene, tap: 'next', watch: 'talk', change: 0.03, note });
// 选项出现和消失会换掉一大片画面。要求变化够大，免得把「点一下继续」的跳动当成通过
const options = { watch: 'choices', change: 0.3 };

export const runs = {
  play: {
    setup: () => reset(),
    steps: [
      say('feed', '看第二句'),
      say('feed', '看第三句'),
      { ...say('feed', '出现选项'), ...options },
      { scene: 'feed', tap: 'choice-0', ...options, note: '选第一个' },
      { scene: 'feed', tap: 'enter', goes: 'detail', note: '进入详情页' },
      say('detail', '接着看'),
      { ...say('detail', '出现选项'), ...options },
      { scene: 'detail', tap: 'choice-1', ...options, note: '选第二个' },
      { scene: 'feed-return', tap: 'enter', goes: 'detail', note: '返回后再次进入' },
    ],
  },
  direct: {
    setup: () => reset(),
    steps: [
      { scene: 'feed', tap: 'enter', goes: 'detail', note: '没看直接进入' },
      say('detail', '从头看起'),
      { scene: 'feed-return', tap: 'enter', goes: 'detail', note: '返回后再次进入' },
    ],
  },
};

/** 宣传片照着演的步骤：演到第一次试探就停，不剧透结局。 */
const read = (scene, before = 1.5) => ({ scene, tap: 'next', before, wait: 0 });
export const demo = {
  setup: () => reset(),
  steps: [
    read('feed'),
    read('feed'),
    read('feed', 1.8),
    { scene: 'feed', tap: 'choice-0', before: 1.4, wait: 0 },
    read('feed', 1),
    read('feed', 1),
    { scene: 'feed', tap: 'choice-0', before: 1.4, wait: 0 },
    { scene: 'feed', tap: 'enter', before: 1.4, wait: 0 },
    read('detail'),
    { ...read('detail', 1.8), wait: 2 },
  ],
};
