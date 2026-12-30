// 画面和操作，信息流和详情页共用。换玩法时改这里和 src/rules.ts。
import { background, box, button, card, clamp, easeOut, oval, pill, pop, SERIF, text } from './draw.js';
import { canDrop, create, drop, enter, GOAL, layers, START, step, words, type GameState } from './rules.js';
import { play } from './sound.js';
import { TITLE } from './title.js';
import type { Host, Mark, Progress, Scene, Stage, Target, View } from './types.js';

const SKY = '#17324d';
const COLORS = ['#ff8a5c', '#ffb35c', '#ffd45c', '#a9d66b', '#5fc9a3', '#54b3dd', '#7f9cf0', '#c58ae6'];
const TALL = 58; // 一层的高度

// 两个场景共用同一局，进详情页时接着玩
export const game: GameState = create();
let best = 0;
let camera = 0;

interface Saved {
  version: number;
  best: number;
}

/** 存档内容。加新字段时，write 里要兼容没有它的旧存档。 */
export const progress: Progress<Saved> = {
  read: () => ({ version: 1, best }),
  write(data) {
    if (typeof data.best === 'number' && Number.isFinite(data.best)) best = Math.max(best, data.best);
  },
};

/** 只给测试和离线看图用：把这一局换成指定的样子。 */
export function reset(state: Partial<GameState> = {}): void {
  Object.assign(game, create(), state);
  camera = layers(game);
}

export function createStage(scene: Scene): Stage {
  let host!: Host;

  function layout() {
    const { area } = host;
    const action = area.place({ width: 420, height: 104, y: area.safe.bottom - 124, minWidth: 300 });
    const top = area.safe.top;
    return { top, action, floor: action.y - (scene === 'feed' ? 170 : 100) };
  }

  function finish(): void {
    if (layers(game) > best) {
      best = layers(game);
      host.save();
    }
  }

  return {
    enter(next) {
      host = next;
      enter(game, scene);
      camera = layers(game);
    },
    leave() {},

    /** 此刻能点的位置，靠前的优先。loose 表示大片区域，允许边角被抖音界面挡住。 */
    targets(): Target[] {
      const { top, action } = layout();
      const { safe } = host.area;
      const list: Target[] = [];
      if (scene === 'feed') list.push({ id: 'enter', ...action });
      else if (game.phase === 'end') list.push({ id: 'again', ...action });
      const field = { x: safe.left, y: top, width: safe.right - safe.left, height: (list.length ? action.y - 16 : safe.bottom) - top, loose: true };
      if (canDrop(game)) list.push({ id: 'drop', ...field });
      else if (scene === 'feed' && game.phase === 'end') list.push({ id: 'again', ...field });
      return list;
    },

    /** 自检用来判断画面有没有变的位置。 */
    marks(): Mark[] {
      const { top } = layout();
      return [{ id: 'score', x: 160, y: top, width: 400, height: 160 }];
    },

    tap(id) {
      if (id === 'enter') return 'detail';
      if (id === 'again') {
        reset();
        play('tap');
      }
      if (id === 'drop') play(drop(game));
      return '';
    },

    update(dt) {
      const cue = step(game, dt, scene);
      if (cue) {
        play(cue);
        host.vibrate();
        if (game.phase === 'end') finish();
      }
      camera += (layers(game) - camera) * Math.min(1, dt * 7);
      return true;
    },

    draw(c, held) {
      const { view, area } = host;
      const { top, action, floor } = layout();
      const say = words(game, scene, best);
      const over = game.phase === 'end' && scene === 'detail';
      background(c, view, SKY);
      const k = clamp((floor - top - 260) / 500, 0.55, 1.12);
      const cardHeight = Math.min(360, action.y - top - 400);
      const cardTop = action.y - cardHeight - 40;
      drawSky(c, view, (top + floor) / 2);
      // 结算时把塔抬高，塔顶三层露在结果卡上面
      drawTower(c, view, over ? cardTop + (Math.min(layers(game), 5) - 3) * TALL * k : floor, k);

      const wide = area.band(top, top + 160).width - 20;
      text(c, say.heading, 360, top + 58, { size: 64, font: SERIF, max: wide });
      text(c, say.sub, 360, top + 124, { size: 32, color: '#ffe3a3', max: wide });

      if (over) {
        const t = pop(game.since / 0.45);
        const width = Math.min(560, area.band(action.y - 420, action.y).width - 24);
        card(c, { x: 360 - width / 2, y: cardTop + (1 - t) * 60, width, height: cardHeight }, [
          { value: TITLE, size: 28, color: '#8a6d4b' },
          { value: say.score ?? '', size: 84, color: '#c4482f', font: SERIF },
          { value: say.rank ?? '', size: 44, color: '#2a2118', font: SERIF },
          { value: say.detail ?? '', size: 28, color: '#6b5a49' },
          { value: say.invite ?? '', size: 32, color: '#2a2118' },
        ]);
      } else if (say.hint) {
        const y = scene === 'feed' ? action.y - 54 : action.y + 50;
        pill(c, say.hint, y, area.band(y - 30, y + 30).width - 16);
      }
      if (scene === 'feed' || over) button(c, action, say.action, { held: held === (over ? 'again' : 'enter') });
    },
  };
}

function drawBlock(c: CanvasRenderingContext2D, x: number, y: number, width: number, layer: number): void {
  const color = COLORS[layer % COLORS.length];
  box(c, x - width / 2, y, width, TALL, 10, color);
  // 上沿提亮、下沿压暗，看着有厚度。窄到放不下就不画
  if (width < 40) return;
  box(c, x - width / 2 + 10, y + 7, width - 20, 9, 5, '#ffffff66');
  box(c, x - width / 2 + 10, y + TALL - 14, width - 20, 7, 4, '#00000026');
}

/** 天色和远处的灯，只是衬底，换主题时整个换掉。 */
function drawSky(c: CanvasRenderingContext2D, view: View, y: number): void {
  oval(c, 360, y, 330, 330, '#1f4160');
  oval(c, 360, y, 230, 230, '#28506f');
  for (let i = 0; i < 26; i += 1) {
    const x = view.left + (((i * 197) % 997) / 997) * (view.right - view.left);
    const at = view.top + (((i * 331) % 991) / 991) * (view.bottom - view.top) * 0.8;
    oval(c, x, at, 2 + (i % 3), 2 + (i % 3), '#ffffff40');
  }
}

function drawTower(c: CanvasRenderingContext2D, view: View, floor: number, k: number): void {
  c.save();
  c.translate(360, floor);
  c.scale(k, k);
  const shift = Math.max(0, camera - 5) * TALL;
  const y = (layer: number) => shift - layer * TALL;
  const bottom = (view.bottom - floor) / k;
  box(c, -START / 2 - 40, y(0) + TALL, START + 80, bottom, 16, '#0f2438');
  game.blocks.forEach((b, i) => {
    if (y(i) > bottom) return;
    const fresh = i === game.blocks.length - 1 && i > 0 ? 1 - easeOut(game.since / 0.25) : 0;
    drawBlock(c, b.x, y(i) + fresh * 6, b.width, i);
    if (fresh > 0 && game.lastExact) box(c, b.x - b.width / 2 - 10, y(i) - 10, b.width + 20, TALL + 20, 16, '', `rgba(255,255,255,${fresh.toFixed(2)})`, 6);
  });
  if (game.cut && game.cut.age < 1.2) {
    const { x, width, side, layer, age } = game.cut;
    c.save();
    c.translate(x + side * age * 120, y(layer) + age * age * 1500);
    c.rotate(side * age * 1.6);
    drawBlock(c, 0, -TALL / 2, width, layer);
    c.restore();
  }
  if (game.phase === 'ready' || game.phase === 'play') {
    const layer = game.blocks.length;
    const fall = game.falling ? clamp(game.falling / 0.16) ** 2 : 0;
    drawBlock(c, game.swing.x, y(layer) - 96 * (1 - fall), game.swing.width, layer);
  }
  c.restore();
}

/** 封面。1080×1920，同样按 720×1280 左右的坐标画，标题离上边留够。 */
export function drawCover(c: CanvasRenderingContext2D, view: View): void {
  background(c, view, SKY);
  drawSky(c, view, 820);
  reset({ blocks: [0, -6, 8, -10, 4, 14].map((x, i) => ({ x, width: START - i * 14 })), phase: 'play' });
  game.swing.x = 120;
  game.swing.width = 220;
  drawTower(c, view, 1120, 1.25);
  text(c, TITLE, 360, 360, { size: 104, font: SERIF, max: 640 });
  text(c, `看准了再点，能叠满 ${GOAL} 层吗？`, 360, 460, { size: 36, color: '#ffe3a3', max: 600 });
  reset();
}
