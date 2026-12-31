// 画面和操作，信息流和详情页共用。换关卡内容改 src/rooms.ts，换家具改 src/furniture.ts。
import { background, box, button, card, clamp, line, oval, paragraph, pill, pop, SERIF, text } from './draw.js';
import { furniture, item } from './furniture.js';
import type { Spot } from './rooms.js';
import { advance, create, enter, roomOf, ROOMS, search, step, words, type GameState } from './rules.js';
import { play } from './sound.js';
import { TITLE } from './title.js';
import type { Host, Mark, Progress, Rect, Scene, Stage, Target, View } from './types.js';

const WALLS = ['#f0d9b5', '#d6e2cf', '#cfdfe8'];
const FLOORS = ['#c79a6b', '#b98d66', '#a9b7bd'];
const INK = '#3a2a22';

export const game: GameState = create();
let best: number | null = null; // 翻错最少的一次

interface Saved {
  version: number;
  best: number | null;
}

/** 存档内容。加新字段时，write 里要兼容没有它的旧存档。 */
export const progress: Progress<Saved> = {
  read: () => ({ version: 1, best }),
  write(data) {
    if (typeof data.best === 'number' && Number.isFinite(data.best)) best = best === null ? data.best : Math.min(best, data.best);
  },
};

/** 只给测试和离线看图用：把这一局换成指定的样子。 */
export function reset(state: Partial<GameState> = {}): void {
  Object.assign(game, create(), state);
}

type PlacedSpot = Spot & Rect;

export function createStage(scene: Scene): Stage {
  let host!: Host;
  const showsAction = () => scene === 'feed' || game.phase !== 'look';

  function layout() {
    const { area } = host;
    const { top, bottom } = area.safe;
    const action = area.place({ width: 420, height: 104, y: bottom - 124, minWidth: 300 });
    const roomTop = top + 330;
    const roomBottom = action.y - (scene === 'feed' ? 100 : 20);
    const width = Math.min(620, area.band(roomTop, roomBottom).width - 8);
    const cell = { width: width / 2, height: (roomBottom - roomTop) / 2 };
    const spots: PlacedSpot[] = roomOf(game).spots.map((spot, i) => ({
      ...spot,
      x: 360 - width / 2 + (i % 2) * cell.width + 6,
      y: roomTop + Math.floor(i / 2) * cell.height + 6,
      width: cell.width - 12,
      height: cell.height - 12,
    }));
    return { top, action, roomTop, roomBottom, width, spots };
  }

  function finish(): void {
    if (game.phase === 'end' && (best === null || game.misses < best)) {
      best = game.misses;
      host.save();
    }
  }

  return {
    enter(next) {
      host = next;
      enter(game, scene);
      finish();
    },
    leave() {},

    targets(): Target[] {
      const { action, spots } = layout();
      const list: Target[] = [];
      if (scene === 'feed') list.push({ id: 'enter', ...action });
      else if (game.phase === 'found') list.push({ id: 'next', ...action });
      else if (game.phase === 'end') list.push({ id: 'again', ...action });
      if (game.phase === 'look') {
        for (const { id, x, y, width, height } of spots) if (!game.opened.includes(id)) list.push({ id, x, y, width, height });
      }
      return list;
    },

    marks(): Mark[] {
      const { top } = layout();
      return [{ id: 'clue', x: 120, y: top, width: 480, height: 320 }];
    },

    tap(id) {
      if (id === 'enter') return 'detail';
      if (id === 'again') {
        reset();
        play('tap');
      } else if (id === 'next') {
        play(advance(game));
        finish();
      } else {
        play(search(game, id));
        host.vibrate();
      }
      return '';
    },

    update(dt) {
      step(game, dt);
      return true;
    },

    draw(c, held) {
      const { view, area } = host;
      const L = layout();
      const say = words(game, scene, best);
      const over = game.phase === 'end';
      background(c, view, WALLS[game.room]);
      const floor = L.spots[2].y + L.spots[2].height - 90;
      c.fillStyle = FLOORS[game.room];
      c.fillRect(view.left, floor, view.right - view.left, view.bottom - floor);
      line(c, [[view.left, floor], [view.right, floor]], INK, 5);

      const wide = area.band(L.top, L.top + 160).width - 20;
      text(c, say.heading, 360, L.top + 54, { size: 60, font: SERIF, color: INK, max: wide });

      if (over) {
        const width = Math.min(560, wide);
        const height = Math.min(620, L.action.y - L.top - 190);
        const y = L.top + 130 + (L.action.y - L.top - 170 - height) / 2;
        card(c, { x: 360 - width / 2, y: y + (1 - pop(game.since / 0.45)) * 60, width, height }, [
          { value: TITLE, size: 30, color: '#8a6d4b' },
          { value: say.score ?? '', size: 72, color: '#c4482f', font: SERIF },
          { value: say.rank ?? '', size: 48, color: INK, font: SERIF },
          { value: say.detail ?? '', size: 28, color: '#6b5a49' },
          { value: say.invite ?? '', size: 34, color: INK },
        ]);
        button(c, L.action, say.action, { held: held === 'again' || held === 'enter' });
        return;
      }

      text(c, say.sub ?? '', 360, L.top + 116, { size: 28, color: '#7a5f49', max: wide });
      const noteWide = Math.min(600, area.band(L.top + 150, L.top + 310).width - 12);
      box(c, 360 - noteWide / 2, L.top + 156, noteWide, 146, 14, game.phase === 'found' ? '#d9efc9' : '#fffaf0', INK, 4);
      paragraph(c, say.clue ?? '', 360, L.top + 229, { size: 34, color: INK, max: noteWide - 60, tall: 128 });

      // 上排的家具放在搁板上，下排的站在地上
      const shelf = L.spots[0].y + L.spots[0].height - 54;
      box(c, 360 - L.width / 2, shelf, L.width, 14, 5, FLOORS[game.room], INK, 4);
      for (const spot of L.spots) drawSpot(c, spot, held === spot.id);
      if (say.hint && scene === 'feed') pill(c, say.hint, L.action.y - 50, area.band(L.action.y - 80, L.action.y - 20).width - 16);
      else if (say.hint) pill(c, say.hint, L.action.y + 52, area.band(L.action.y, L.action.y + 104).width - 16, { size: 30 });
      if (showsAction()) button(c, L.action, say.action, { held: held === 'enter' || held === 'next' });
    },
  };
}

function drawSpot(c: CanvasRenderingContext2D, spot: PlacedSpot, held: boolean): void {
  const opened = game.opened.includes(spot.id);
  const right = opened && spot.id === roomOf(game).answer;
  const fresh = opened && game.last === spot.id;
  const k = clamp(Math.min((spot.width - 20) / 200, (spot.height - 64) / 200), 0.4, 1.4);
  const x = spot.x + spot.width / 2;
  const shake = fresh && !right ? Math.sin(game.since * 50) * 9 * clamp(1 - game.since / 0.35) : 0;
  c.save();
  c.translate(x + shake, spot.y + spot.height - 54 - 90 * k);
  c.scale(k * (held ? 0.95 : 1), k * (held ? 0.95 : 1));
  if (opened && !right) c.globalAlpha = 0.4;
  furniture(c, spot.id);
  if (right) {
    const t = fresh ? pop(game.since / 0.4) : 1;
    c.globalAlpha = 1;
    oval(c, 0, -10, 74 * t, 74 * t, '#fffaf0', '#e8a93a', 7);
    c.translate(0, -10);
    c.scale(1.15 * t, 1.15 * t);
    item(c, roomOf(game).item);
  }
  c.restore();
  pill(c, opened && !right ? '没有' : spot.name, spot.y + spot.height - 26, spot.width - 8, { x, size: 25, fill: opened && !right ? '#8d8078' : INK });
}

export function drawCover(c: CanvasRenderingContext2D, view: View): void {
  background(c, view, WALLS[0]);
  c.fillStyle = FLOORS[0];
  c.fillRect(view.left, 1080, view.right - view.left, view.bottom - 1080);
  line(c, [[view.left, 1080], [view.right, 1080]], INK, 5);
  text(c, TITLE, 360, 350, { size: 96, font: SERIF, color: INK, max: 640 });
  text(c, `${ROOMS[0].item}、${ROOMS[1].item}、${ROOMS[2].item}，都去哪儿了`, 360, 450, { size: 36, color: '#7a5f49', max: 620 });
  const put = (id: Spot['id'], x: number, y: number, k: number) => {
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    furniture(c, id);
    c.restore();
  };
  put('coat', 190, 760, 1.5);
  put('shoes', 500, 960, 1.6);
  put('bucket', 210, 1100, 1.4);
  oval(c, 500, 660, 100, 100, '#fffaf0', '#e8a93a', 8);
  c.save();
  c.translate(495, 660);
  c.scale(1.5, 1.5);
  item(c, ROOMS[0].item);
  c.restore();
}
