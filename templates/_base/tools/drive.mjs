// 不开浏览器，按 plan.mjs 写好的步骤真实地走一遍场景。看图、生成自检用例和宣传片都用它。
import { createHost } from './canvas.mjs';
import { openStage } from './stages.mjs';

const RETURN = 'feed-return';

/** 点在正中。信息流里同一处接连点两下会被抖音当成双击，所以大片区域会换个离上次远的落点。 */
function pick(target, area, last) {
  const spots = [[0.5, 0.5], [0.3, 0.3], [0.5, 0.25], [0.3, 0.6]].slice(0, target.loose ? 4 : 1);
  const points = spots.map(([x, y]) => ({ x: target.x + target.width * x, y: target.y + target.height * y })).filter(area.open);
  return points.find((p) => !last || Math.hypot(p.x - last.x, p.y - last.y) > 120) || points[0] || null;
}

/**
 * steps 的每一项：{ scene, tap, wait, note, watch }
 *   scene  feed、detail，或 feed-return（从详情页返回之后）
 *   tap    点哪个 targets() 里的 id，也可以是函数，入参是当前能点的 id 列表
 *   before 点之前先等几秒，默认 0.6
 *   until  等到它返回 true 再点（最多 4 秒），宣传片里用来卡准时机
 *   wait   点完等几秒再走下一步，默认 1
 *   watch  自检时盯着哪块画面有没有变，填 marks() 里的 id，默认是点的那一处。别选一直在动的地方，否则没点中也算通过
 *   change 那块画面至少变多少（0 到 1），默认 0.01
 * visit 在每次点按之前被调用，能拿到点的位置和当时的场景。每过一帧 yield 一次，宣传片逐帧取画面。
 */
export function* playSteps(steps, { views = { feed: 'feed', detail: 'detail' }, ratio = 1, visit = () => {} } = {}) {
  const hosts = { feed: createHost(views.feed, ratio), detail: createHost(views.detail, ratio) };
  let scene = '';
  let last = null;
  let stage = null;
  const swap = (next) => {
    if (next === scene) return;
    if (stage) stage.leave();
    scene = next;
    stage = openStage(scene);
    stage.enter(hosts[scene]);
  };
  function* run(seconds, held = '', stop = () => false) {
    for (let i = 0; i < Math.round(seconds * 60) && !stop(); i += 1) {
      stage.update(1 / 60);
      yield { stage, host: hosts[scene], scene, held };
    }
  }

  for (const [index, step] of steps.entries()) {
    swap(step.scene === RETURN ? 'feed' : step.scene);
    yield* run(step.before ?? 0.6);
    if (step.until) yield* run(4, '', step.until);
    const targets = stage.targets();
    const id = typeof step.tap === 'function' ? step.tap(targets.map((t) => t.id)) : step.tap;
    const target = targets.find((t) => t.id === id);
    if (!target) {
      throw new Error(`第 ${index + 1} 步找不到可点的「${id}」，此刻能点的有：${targets.map((t) => t.id).join('、') || '无'}`);
    }
    const host = hosts[scene];
    const point = pick(target, host.area, last);
    last = point;
    if (!point) throw new Error(`第 ${index + 1} 步的「${id}」被抖音界面挡住了`);
    visit({ step, index, id, target, point, stage, host, scene });
    if (!step.until) yield* run(0.12, id);
    const go = stage.tap(id);
    if (go === 'detail') swap('detail');
    yield* run(step.wait ?? 1);
  }
}

/** 一口气走完，不关心中间的画面。 */
export function drive(steps, options) {
  for (const _ of playSteps(steps, options));
}
