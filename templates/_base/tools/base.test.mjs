// 底座自己的测试：避让、存档、注释剥离。换玩法不用改。
import assert from 'node:assert/strict';
import test from 'node:test';
import { createArea, createView, MIN_TAP } from '../app/layout.js';
import { createSave } from '../app/save.js';
import { stripComments } from './fonts.mjs';
import { VIEWS } from './views.mjs';

test('六种视口里，按钮都放得下、点得到，而且居中', () => {
  for (const [name, v] of Object.entries(VIEWS)) {
    const area = createArea(createView(v.width, v.height), v.snapshot, v.scene);
    for (const y of [0, 500, 900, 1200, 1560]) {
      const r = area.place({ width: 400, y });
      assert.ok(r.width >= MIN_TAP && r.height >= MIN_TAP, `${name} ${y}`);
      assert.equal(r.x + r.width / 2, 360);
      for (const p of [[r.x + 1, r.y + 1], [r.x + r.width - 1, r.y + r.height - 1]]) {
        assert.ok(area.open({ x: p[0], y: p[1] }), `${name} y=${y} 的按钮被挡住`);
      }
    }
  }
});

test('逻辑坐标和设计坐标能换回去', () => {
  const view = createView(780, 1522, 2);
  const p = view.toLogical(view.toDesign(123, 456));
  assert.ok(Math.abs(p.x - 123) < 1e-9 && Math.abs(p.y - 456) < 1e-9);
});

const flushed = () => new Promise((r) => setImmediate(r));
function fakeCloud(load) {
  const jobs = [];
  const clock = { t: 0, now: () => clock.t, later: (fn, ms) => jobs.push({ fn, at: clock.t + ms }) };
  const written = [];
  const api = { loadArchive: load, saveArchive: async (text) => (written.push(JSON.parse(text)), { ok: true, code: 0, updateTime: 1 }) };
  const pass = async (ms) => {
    clock.t += ms;
    for (const job of jobs.splice(0)) job.at <= clock.t ? job.fn() : jobs.push(job);
    await flushed();
  };
  return { api, clock, written, pass };
}

test('没读到存档之前不写，读到之后合并再写，两次间隔不少于 3 秒', async () => {
  let online = false;
  const state = { best: 5 };
  const cloud = fakeCloud(async () => (online ? { ok: true, code: 0, exist: true, archive: '{"best":9}' } : { ok: false, code: 1, message: '' }));
  const save = createSave({ read: () => ({ ...state }), write: (x) => (state.best = Math.max(state.best, x.best)) }, cloud.api, cloud.clock);
  save.changed();
  await flushed();
  assert.equal(cloud.written.length, 0);
  online = true;
  save.retry();
  await flushed();
  await flushed();
  assert.deepEqual(cloud.written, [{ best: 9 }]);
  state.best = 10;
  save.changed();
  state.best = 11;
  save.changed();
  await flushed();
  assert.equal(cloud.written.length, 1);
  await cloud.pass(3300);
  assert.deepEqual(cloud.written.at(-1), { best: 11 });
  assert.equal(cloud.written.length, 2);
});

test('上一次还没写完时又有新成绩，写完后会接着写', async () => {
  let finish;
  let value = 1;
  const written = [];
  const later = [];
  let now = 0;
  const api = { loadArchive: async () => ({ ok: true, code: 0, exist: false, archive: null }), saveArchive: (text) => new Promise((r) => (written.push(text), (finish = () => r({ ok: true, code: 0 })))) };
  const save = createSave({ read: () => value, write() {} }, api, { now: () => now, later: (fn) => later.push(fn) });
  await save.load();
  save.changed();
  value = 2;
  save.changed();
  finish();
  await flushed();
  now += 4000;
  later.splice(0).forEach((fn) => fn());
  assert.deepEqual(written, ['1', '2']);
});

test('裁字时去掉注释，但保留字符串和含引号的正则字面量', () => {
  const got = stripComments("const a = '甲//乙'; // 丙\n/* 丁 */ const b = `戊`;");
  assert.ok(got.includes('甲//乙') && got.includes('戊'));
  assert.ok(!got.includes('丙') && !got.includes('丁'));
  assert.ok(stripComments("const r = /https?:\\/\\//; say('己');").includes('己'), '正则里的 // 不是注释');
  const quoted = stripComments("const q = /'/; const msg = '庚'; // 辛");
  assert.ok(quoted.includes('庚') && !quoted.includes('辛'), '正则里的引号不影响后续字符串和注释');
});
