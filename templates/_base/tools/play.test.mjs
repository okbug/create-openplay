// 随机试玩：在信息流和详情页之间乱点乱切，每一步都真的画出来。
// 抓的是正常流程走不到的状态：画面报错、没有地方可点、按钮被挡住或叠在一起。换玩法不用改。
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHost, paint } from './canvas.mjs';
import { check } from './check-layout.mjs';
import { openStage } from './stages.mjs';
import { runs } from './plan.mjs';

function random(seed) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const VIEW = { feed: ['feed', 'small', 'bare'], detail: ['detail', 'tall'] };

for (const seed of [1, 2, 3, 4]) {
  test(`随机试玩 ${seed}`, () => {
    const next = random(seed);
    const any = (list) => list[Math.floor(next() * list.length)];
    const hosts = Object.fromEntries([...VIEW.feed, ...VIEW.detail].map((name) => [name, createHost(name, 0.25)]));
    const trail = [];
    Object.values(runs)[0].setup?.();
    let scene = 'feed';
    let host = hosts.feed;
    let stage = openStage(scene);
    stage.enter(host);
    const swap = (to) => {
      stage.leave();
      scene = to;
      host = hosts[any(VIEW[to])];
      stage = openStage(to);
      stage.enter(host);
    };
    try {
      for (let i = 0; i < 400; i += 1) {
        for (let t = 0; t < 1 + next() * 40; t += 1) stage.update(1 / 60);
        paint(host, stage);
        assert.deepEqual(check(stage, host), []);
        const targets = stage.targets();
        // 动画途中可以暂时没有可点的地方，但等一会儿必须有
        if (!targets.length) {
          for (let t = 0; t < 180; t += 1) stage.update(1 / 60);
          assert.ok(stage.targets().length, '等了三秒还是没有地方可点');
          continue;
        }
        // 偶尔直接切页，对应玩家返回信息流或被带进详情页
        if (next() < 0.06) {
          trail.push(scene === 'feed' ? '切到详情' : '返回信息流');
          swap(scene === 'feed' ? 'detail' : 'feed');
          continue;
        }
        const target = any(targets);
        paint(host, stage, target.id);
        trail.push(`${scene}:${target.id}`);
        if (stage.tap(target.id) === 'detail') swap('detail');
      }
    } catch (error) {
      error.message += `\n最后几步：${trail.slice(-12).join(' → ')}`;
      throw error;
    }
  });
}
