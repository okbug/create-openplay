// 离线画布：不开浏览器，直接用作品的真实代码画任意一刻。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { createArea, createView } from '../app/layout.js';
import { VIEWS } from './views.mjs';

export { createCanvas };
export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const BUILD = path.join(ROOT, 'build');
fs.mkdirSync(BUILD, { recursive: true });

globalThis.document ??= { createElement: () => createCanvas(8, 8) };
for (const [family, file] of [['GameSans', 'sans.ttf'], ['GameSerif', 'serif.ttf']]) {
  const from = path.join(ROOT, 'app/fonts', file);
  if (fs.existsSync(from)) GlobalFonts.registerFromPath(from, family);
}

/** 按视口建一块画布和对应的 host，和 main.js 给场景的那份一致。 */
export function createHost(name, ratio = 1) {
  const spec = typeof name === 'string' ? VIEWS[name] : name;
  const canvas = createCanvas(Math.round(spec.width * ratio), Math.round(spec.height * ratio));
  const view = createView(canvas.width, canvas.height, ratio);
  const area = createArea(view, spec.snapshot, spec.scene);
  return { spec, canvas, ctx: canvas.getContext('2d'), view, area, save() {}, redraw() {}, vibrate() {} };
}

export function paint(host, stage, held = '') {
  host.view.apply(host.ctx);
  stage.draw(host.ctx, held);
  return host.canvas;
}

export function savePng(canvas, file) {
  const to = path.resolve(ROOT, file);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, canvas.toBuffer('image/png'));
}

/** 把多张画面拼成一张，每张上面标名字。放不下就换行。 */
export function sheet(items, file, limit = 2500) {
  const gap = 16;
  const head = 34;
  const rows = [[]];
  let used = gap;
  for (const item of items) {
    if (used + item.canvas.width + gap > limit && rows.at(-1).length) {
      rows.push([]);
      used = gap;
    }
    rows.at(-1).push({ ...item, x: used });
    used += item.canvas.width + gap;
  }
  const tall = rows.map((row) => Math.max(...row.map((i) => i.canvas.height)) + head + gap);
  const width = Math.max(...rows.map((row) => row.at(-1).x + row.at(-1).canvas.width + gap));
  const out = createCanvas(width, tall.reduce((a, b) => a + b, gap));
  const c = out.getContext('2d');
  c.fillStyle = '#6d7480';
  c.fillRect(0, 0, out.width, out.height);
  let y = gap;
  rows.forEach((row, i) => {
    for (const { canvas, label, x } of row) {
      c.fillStyle = '#fff';
      c.font = '20px sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(label, x, y + head / 2 - 4);
      c.drawImage(canvas, x, y + head);
    }
    y += tall[i];
  });
  savePng(out, file);
}
