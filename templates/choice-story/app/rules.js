// 剧情的推进，不碰画布，Node 可以直接测。
import { ENDINGS, FIRST, SCRIPT } from './script.js';

export { ENDINGS, SCRIPT };
const SPEED = 90; // 每秒出几个字。要快：点一下必须就是下一句，不能取决于玩家手快手慢

export function create() {
  return {
    phase: 'talk', // talk 正在说；choose 等着选；gate 信息流到头了；end 结局
    part: FIRST,
    index: 0, // 说到第几句
    shown: 0, // 这句出了几个字
    warm: 0,
    path: [], // 选过的选项，只在这一局里用
    since: 0,
    t: 0,
  };
}

export const partOf = (s) => SCRIPT[s.part];
export const lineOf = (s) => partOf(s).lines[s.index];
export const typing = (s) => s.phase === 'talk' && s.shown < lineOf(s)[1].length;
export const endingOf = (s) => ENDINGS.find((e) => s.warm >= e.least);

export function step(s, dt) {
  s.t += dt;
  s.since += dt;
  if (typing(s)) s.shown = Math.min(lineOf(s)[1].length, s.shown + dt * SPEED);
}

function go(s, part, scene) {
  Object.assign(s, { part, index: 0, shown: 0, since: 0, phase: scene === 'feed' && SCRIPT[part].gate ? 'gate' : 'talk' });
}

/** 点一下对话，到下一句。返回要放的音效。 */
export function next(s, scene) {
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
  else go(s, part.to, scene);
  return 'tap';
}

export function choose(s, i, scene) {
  const option = s.phase === 'choose' && partOf(s).choices[i];
  if (!option) return '';
  s.warm += option.warm;
  s.path.push(option.text);
  go(s, option.to, scene);
  return 'good';
}

/** 从信息流进详情页：停住的接着演，已经看完结局的从头再来。 */
export function enter(s, scene) {
  if (scene !== 'detail') return;
  if (s.phase === 'gate') Object.assign(s, { phase: 'talk', since: 0 });
  else if (s.phase === 'end') Object.assign(s, create());
}
