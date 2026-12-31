// 画面和操作，信息流和详情页共用。换故事改 src/script.ts，换场景改 drawTrain() 和 drawHer()。
import { background, box, button, card, clamp, easeOut, line, oval, paragraph, poly, pop, SERIF, text } from './draw.js';
import { choose, create, ENDINGS, endingOf, enter, lineOf, next, partOf, step, typing, type GameState } from './rules.js';
import { NARRATOR } from './script.js';
import { play } from './sound.js';
import { TITLE } from './title.js';
import type { Host, Mark, Progress, Rect, Scene, Stage, Target, View } from './types.js';

const NIGHT = '#1b2233';
const CREAM = '#fff8e8';
const INK = '#2a2430';

export const game: GameState = create();
const seen = new Set<string>(); // 看过的结局，跨局保留

interface Saved {
  version: number;
  seen: string[];
}

/** 存档内容。加新字段时，write 里要兼容没有它的旧存档。 */
export const progress: Progress<Saved> = {
  read: () => ({ version: 1, seen: [...seen] }),
  write(data) {
    if (Array.isArray(data.seen)) for (const id of data.seen) if (ENDINGS.some((e) => e.id === id)) seen.add(id);
  },
};

/** 只给测试和离线看图用：把这一局换成指定的样子。 */
export function reset(state: Partial<GameState> = {}): void {
  Object.assign(game, create(), state);
}

export function createStage(scene: Scene): Stage {
  let host!: Host;

  function layout() {
    const { area } = host;
    const { top, bottom } = area.safe;
    const action = area.place({ width: 420, height: 104, y: bottom - 124, minWidth: 300 });
    const base = scene === 'feed' ? action.y - 20 : bottom - 10;
    const pick = 100;
    const choices = [0, 1].map((i) => area.place({ width: 560, height: pick, y: base - (2 - i) * (pick + 18), minWidth: 380 }));
    const talkY = choices[0].y - 246;
    const width = Math.min(620, area.band(talkY, talkY + 220).width - 16);
    return { top, bottom, action, choices, talk: { x: 360 - width / 2, y: talkY, width, height: 220 } };
  }

  return {
    enter(to) {
      host = to;
      enter(game, scene);
    },
    leave() {},

    targets(): Target[] {
      const { action, choices, top } = layout();
      const { safe } = host.area;
      const list: Target[] = [];
      if (scene === 'feed') list.push({ id: 'enter', ...action });
      else if (game.phase === 'end') list.push({ id: 'again', ...action });
      if (game.phase === 'choose') partOf(game).choices?.forEach((_, i) => list.push({ id: `choice-${i}`, ...choices[i] }));
      if (game.phase === 'talk') {
        const end = scene === 'feed' ? action.y - 12 : safe.bottom;
        list.push({ id: 'next', x: safe.left, y: top, width: safe.right - safe.left, height: end - top, loose: true });
      }
      return list;
    },

    marks(): Mark[] {
      const { talk, choices } = layout();
      return [
        { id: 'talk', ...talk },
        { id: 'choices', x: choices[0].x, y: choices[0].y, width: choices[0].width, height: choices[1].y + choices[1].height - choices[0].y },
      ];
    },

    tap(id) {
      if (id === 'enter') return 'detail';
      if (id === 'again') {
        reset();
        play('tap');
      } else if (id === 'next') {
        const cue = next(game, scene);
        play(cue);
        if (game.phase === 'end' && !seen.has(endingOf(game).id)) {
          seen.add(endingOf(game).id);
          host.save();
        }
      } else {
        play(choose(game, Number(id.split('-')[1]), scene));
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
      const wide = area.band(L.top, L.top + 120).width - 20;
      drawTrain(c, view, L.talk.y + 60, game.t);

      if (game.phase === 'end') {
        const ending = endingOf(game);
        const width = Math.min(580, wide);
        const height = Math.min(680, L.action.y - L.top - 80);
        const y = L.top + (L.action.y - 30 - L.top - height) / 2;
        card(c, { x: 360 - width / 2, y: y + (1 - pop(game.since / 0.45)) * 60, width, height }, [
          { value: TITLE, size: 30, color: '#8a6d4b' },
          { value: ending.name, size: 80, color: '#b8483a', font: SERIF },
          { value: ending.line, size: 30, color: INK },
          { value: `看过 ${new Set([...seen, ending.id]).size} 个结局，共 ${ENDINGS.length} 个`, size: 28, color: '#6b5a49' },
          { value: '换你坐这班车，会怎么选？', size: 34, color: INK },
        ]);
        button(c, L.action, scene === 'feed' ? '进去再坐一次' : '再坐一次', { held: held === 'again' || held === 'enter' });
        return;
      }

      drawHer(c, L.talk.y + 40, clamp((L.talk.y - L.top - 60) / 560, 0.5, 1), game.t);
      text(c, TITLE, 360, L.top + 50, { size: 54, font: SERIF, max: wide });

      if (game.phase === 'gate') {
        const { talk } = L;
        box(c, talk.x, talk.y, talk.width, talk.height, 24, CREAM, INK, 4);
        paragraph(c, '车还在往前开，她好像有话要说。', 360, talk.y + talk.height / 2, { size: 36, color: INK, max: talk.width - 80, tall: 180 });
      } else drawTalk(c, L.talk);

      if (game.phase === 'choose') {
        partOf(game).choices?.forEach((option, i) => {
          const r = L.choices[i];
          const t = easeOut((game.since - i * 0.08) / 0.25);
          button(c, { ...r, y: r.y + (1 - t) * 24 }, option.text, { held: held === `choice-${i}`, fill: CREAM, size: 34 });
        });
      } else if (game.phase === 'talk' && !typing(game)) {
        const y = L.choices[0].y + 50 + Math.sin(game.t * 5) * 4;
        text(c, '点一下继续', 360, y, { size: 28, color: '#ffffffb3' });
      }
      if (scene === 'feed') button(c, L.action, game.phase === 'gate' ? '听她说完' : '坐到终点站', { held: held === 'enter' });
    },
  };
}

function drawTalk(c: CanvasRenderingContext2D, r: Rect): void {
  const lines = partOf(game).lines;
  const [who, full] = game.phase === 'choose' ? lines[lines.length - 1] : lineOf(game);
  const value = game.phase === 'choose' ? full : full.slice(0, Math.floor(game.shown));
  box(c, r.x, r.y, r.width, r.height, 24, CREAM, INK, 4);
  if (who !== NARRATOR) {
    box(c, r.x + 28, r.y - 26, 96, 54, 16, '#ffb35c', INK, 4);
    text(c, who, r.x + 76, r.y + 2, { size: 30, color: INK });
  }
  if (value) paragraph(c, value, 360, r.y + r.height / 2 + 4, { size: 36, color: INK, max: r.width - 80, tall: r.height - 50 });
}

/** 车厢：窗外的灯往后退。 */
function drawTrain(c: CanvasRenderingContext2D, view: View, floor: number, t: number): void {
  background(c, view, NIGHT);
  const width = view.right - view.left;
  const top = view.top + (floor - view.top) * 0.3;
  const height = (floor - view.top) * 0.42;
  c.fillStyle = '#0d1220';
  c.fillRect(view.left, top, width, height);
  for (let i = 0; i < 9; i += 1) {
    const span = width + 400;
    const x = view.right + 200 - ((t * (150 + (i % 3) * 90) + i * 271) % span);
    const y = top + height * (0.2 + ((i * 37) % 60) / 100);
    box(c, x, y, 70 + (i % 3) * 50, 7, 4, ['#ffd98a66', '#8fc7ff4d', '#ff9d7a4d'][i % 3]);
  }
  // 窗框
  for (let x = 90 - 540 * 3; x <= view.right; x += 540) box(c, x - 18, top - 10, 36, height + 20, 0, '#39445c');
  box(c, view.left - 10, top - 26, width + 20, 26, 0, '#39445c');
  box(c, view.left - 10, top + height, width + 20, 26, 0, '#39445c');
  // 座椅
  c.fillStyle = '#4d6b82';
  c.fillRect(view.left, floor - 90, width, 60);
  c.fillStyle = '#3c566b';
  c.fillRect(view.left, floor - 30, width, 70);
  c.fillStyle = '#141a28';
  c.fillRect(view.left, floor + 40, width, view.bottom - floor);
}

/** 对面的她，坐着，围巾和笔记本。foot 是座位的高度。 */
function drawHer(c: CanvasRenderingContext2D, foot: number, k: number, t: number): void {
  const breath = Math.sin(t * 1.8) * 3;
  c.save();
  c.translate(360, foot);
  c.scale(k, k);
  poly(c, [[-130, 0], [-104, -190 + breath], [-50, -240 + breath], [50, -240 + breath], [104, -190 + breath], [130, 0]], '#7a5c8c', INK, 5);
  c.translate(0, breath);
  oval(c, 0, -330, 92, 100, '#3a2b33', INK, 5);
  box(c, -92, -330, 184, 110, 30, '#3a2b33');
  oval(c, 0, -315, 68, 76, '#f6d3b8');
  poly(c, [[-72, -340], [-52, -392], [40, -398], [74, -340], [30, -366], [-20, -358]], '#3a2b33');
  // 隔几秒眨一下眼
  const blink = t % 3.4 < 0.13;
  for (const x of [-26, 26]) blink ? line(c, [[x - 9, -310], [x + 9, -310]], INK, 5) : oval(c, x, -310, 6, 9, INK);
  c.beginPath();
  c.arc(0, -284, 14, 0.25 * Math.PI, 0.75 * Math.PI);
  c.strokeStyle = '#b8483a';
  c.lineWidth = 5;
  c.stroke();
  box(c, -78, -250, 156, 46, 22, '#e4694e', INK, 5);
  box(c, 30, -226, 42, 110, 14, '#e4694e', INK, 5);
  box(c, -66, -112, 132, 92, 8, '#ffd98a', INK, 5);
  line(c, [[0, -112], [0, -20]], INK, 4);
  oval(c, -72, -58, 20, 20, '#f6d3b8', INK, 5);
  oval(c, 72, -58, 20, 20, '#f6d3b8', INK, 5);
  c.restore();
}

export function drawCover(c: CanvasRenderingContext2D, view: View): void {
  drawTrain(c, view, 1090, 2);
  drawHer(c, 1070, 1.35, 1);
  text(c, TITLE, 360, 300, { size: 100, font: SERIF, max: 640 });
  text(c, '末班车上，你捡到一本笔记本', 360, 400, { size: 38, color: '#ffd98a', max: 620 });
}
