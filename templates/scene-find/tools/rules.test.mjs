import assert from 'node:assert/strict';
import test from 'node:test';
import { furniture, item } from '../app/furniture.js';
import { advance, create, enter, ROOMS, search, words } from '../app/rules.js';

test('每间屋子都有四处可翻，答案在里面，翻空的都有话', () => {
  for (const room of ROOMS) {
    assert.equal(room.spots.length, 4);
    assert.equal(new Set(room.spots.map((s) => s.id)).size, 4);
    assert.ok(room.spots.some((s) => s.id === room.answer), room.name);
    for (const s of room.spots) if (s.id !== room.answer) assert.ok(s.empty, `${room.name}的${s.name}缺一句话`);
  }
});

test('每件家具和每样东西都画了', () => {
  // 任何画布调用都接受的假画布，只确认不会报错
  const fake = new Proxy({}, { get: () => () => {}, set: () => true });
  for (const room of ROOMS) {
    room.spots.forEach((s) => furniture(fake, s.id));
    item(fake, room.item);
  }
});

test('翻错只记一次，找到之后不能再翻', () => {
  const s = create();
  const bad = ROOMS[0].spots.find((x) => x.id !== ROOMS[0].answer).id;
  assert.equal(search(s, bad), 'miss');
  assert.equal(search(s, bad), '');
  assert.equal(s.misses, 1);
  assert.equal(search(s, ROOMS[0].answer), 'good');
  assert.equal(search(s, ROOMS[0].spots[3].id), '');
});

test('从头找到尾，最后是结算', () => {
  const s = create();
  ROOMS.forEach((room, i) => {
    assert.equal(s.room, i);
    search(s, room.answer);
    advance(s);
  });
  assert.equal(s.phase, 'end');
  const say = words(s, 'detail');
  for (const key of ['heading', 'rank', 'score', 'detail', 'invite', 'action']) assert.ok(say[key]);
});

test('信息流找到第一样后，进详情页直接去第二间；没找到就留在第一间', () => {
  const s = create();
  enter(s, 'detail');
  assert.equal(s.room, 0);
  search(s, ROOMS[0].answer);
  enter(s, 'detail');
  assert.equal(s.room, 1);
  assert.equal(s.phase, 'look');
});

test('退回信息流把剩下的找完也行，再进来是新的一局', () => {
  const s = Object.assign(create(), { room: ROOMS.length - 1 });
  search(s, ROOMS.at(-1).answer);
  assert.ok(words(s, 'feed').action);
  enter(s, 'detail');
  assert.equal(s.phase, 'end');
  assert.ok(words(s, 'feed').action);
  enter(s, 'detail');
  assert.equal(s.phase, 'look');
  assert.equal(s.room, 0);
});
