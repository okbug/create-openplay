import assert from 'node:assert/strict';
import test from 'node:test';
import { canDrop, create, drop, enter, GOAL, layers, START, step, TRIAL, words } from '../app/rules.js';

/** 等摆到离下面那块 off 远的位置再点，一直推进到落稳。 */
function place(s, off, scene = 'detail') {
  s.swing.x = s.blocks.at(-1).x + off;
  drop(s);
  let cue = '';
  while (s.falling) cue = step(s, 1 / 60, scene) || cue;
  return cue;
}

test('一直正中能封顶，宽度不变窄', () => {
  const s = create();
  for (let i = 1; i < GOAL; i += 1) assert.equal(place(s, 5), 'good');
  assert.equal(place(s, 0), 'win');
  assert.equal(s.phase, 'end');
  assert.ok(s.win);
  assert.equal(s.exact, GOAL);
  assert.equal(s.blocks.at(-1).width, START);
});

test('偏了就切掉超出的部分，完全没搭上就结束', () => {
  const s = create();
  place(s, 100);
  assert.equal(s.blocks.at(-1).width, START - 100);
  assert.equal(place(s, 400), 'miss');
  assert.equal(s.phase, 'end');
  assert.equal(layers(s), 1);
  assert.equal(canDrop(s), false);
});

test('第一块不管什么时候点都叠得住', () => {
  for (let wait = 0; wait < 8; wait += 0.05) {
    const s = create();
    for (let t = 0; t < wait; t += 1 / 60) step(s, 1 / 60, 'feed');
    drop(s);
    while (s.falling) step(s, 1 / 60, 'feed');
    assert.equal(layers(s), 1);
  }
});

test('信息流到头就停，进详情页接着同一局；输掉的重新开始', () => {
  const s = create();
  for (let i = 0; i < TRIAL; i += 1) place(s, 0, 'feed');
  assert.equal(s.phase, 'gate');
  assert.equal(drop(s), '');
  enter(s, 'detail');
  assert.equal(s.phase, 'play');
  assert.equal(layers(s), TRIAL);
  place(s, 400);
  enter(s, 'detail');
  assert.equal(layers(s), 0);
  assert.equal(s.phase, 'ready');
});

test('结果卡每种情况都有完整的话', () => {
  for (const n of [0, 5, 9, GOAL]) {
    const s = create();
    for (let i = 0; i < n; i += 1) place(s, 0);
    if (n < GOAL) place(s, 400);
    const say = words(s, 'detail');
    for (const key of ['heading', 'rank', 'score', 'detail', 'invite', 'action']) assert.ok(say[key], `${n} 层缺 ${key}`);
  }
});
