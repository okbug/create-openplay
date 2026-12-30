import assert from 'node:assert/strict';
import test from 'node:test';
import { choose, create, ENDINGS, endingOf, enter, next, partOf, SCRIPT, step, typing } from '../app/rules.js';

/** 一直点到出现选项、停住或结局。 */
function talk(s, scene = 'detail') {
  for (let i = 0; s.phase === 'talk'; i += 1) {
    assert.ok(i < 200, '剧情绕不出来');
    next(s, scene);
  }
}

/** 把所有选法都走一遍。 */
function everyRoute(visit, picks = []) {
  const s = create();
  talk(s);
  for (const i of picks) {
    choose(s, i);
    talk(s);
  }
  if (s.phase === 'end') return visit(s, picks);
  assert.ok(picks.length < 12, `选了太多次还没结束：${s.path.join(' → ')}`);
  return partOf(s).choices.forEach((_, i) => everyRoute(visit, [...picks, i]));
}

test('每一段都能走到，去向都存在，选项都是两个且不太长', () => {
  const reached = new Set(['start']);
  for (const [id, part] of Object.entries(SCRIPT)) {
    const ways = part.choices ? part.choices.map((o) => o.to) : part.to ? [part.to] : [];
    assert.ok(ways.length || part.finish, `${id} 没有去向`);
    for (const to of ways) {
      assert.ok(SCRIPT[to], `${id} 指向了不存在的 ${to}`);
      reached.add(to);
    }
    if (part.choices) {
      assert.equal(part.choices.length, 2, `${id} 要正好两个选项`);
      for (const o of part.choices) assert.ok(o.text.length <= 14, `「${o.text}」太长，按钮放不下`);
    }
    for (const [, words] of part.lines) assert.ok(words.length <= 40, `「${words}」太长，分成两句`);
  }
  assert.deepEqual([...reached].sort(), Object.keys(SCRIPT).sort());
});

test('不管怎么选都有结局，而且每个结局都有人能走到', () => {
  const got = new Map();
  let routes = 0;
  everyRoute((s) => {
    routes += 1;
    got.set(endingOf(s).id, s.path);
  });
  assert.ok(routes >= 8);
  assert.deepEqual([...got.keys()].sort(), ENDINGS.map((e) => e.id).sort());
});

test('字还没出完时点一下，也是到下一句', () => {
  const s = create();
  step(s, 0.02);
  assert.ok(typing(s));
  next(s, 'feed');
  assert.equal(s.index, 1);
});

test('最长的一句也在半秒内出完', () => {
  for (const part of Object.values(SCRIPT)) {
    for (const index of part.lines.keys()) {
      const s = Object.assign(create(), { part: Object.keys(SCRIPT).find((id) => SCRIPT[id] === part), index });
      step(s, 0.5);
      assert.equal(typing(s), false);
    }
  }
});

test('不管选哪条，信息流里都会停下来，进详情页接着演', () => {
  for (const first of [0, 1]) {
    const s = create();
    while (s.phase !== 'gate') {
      talk(s, 'feed');
      if (s.phase === 'choose') choose(s, first, 'feed');
    }
    const { part } = s;
    enter(s, 'detail');
    assert.equal(s.phase, 'talk');
    assert.equal(s.part, part);
    assert.equal(s.index, 0);
  }
});
