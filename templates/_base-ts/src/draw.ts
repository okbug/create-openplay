// 画布小工具，坐标都是 720×1560 设计稿。平台不支持 ctx.clip()，要裁切就先画到离屏画布。
import type { Rect, View } from './types.js';

export let SANS = 'GameSans, sans-serif';
export let SERIF = 'GameSerif, serif';
const cleanFont = (name: string): string => JSON.stringify(String(name).replace(/^["']|["']$/g, ''));

export function setFonts({ sans, serif }: { sans?: string; serif?: string } = {}): void {
  if (sans) SANS = `${cleanFont(sans)}, sans-serif`;
  if (serif) SERIF = `${cleanFont(serif)}, serif`;
}

export const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v));
export const easeOut = (t: number): number => 1 - (1 - clamp(t)) ** 3;
/** 冲过头再弹回来，适合按钮和卡片出现。 */
export const pop = (t: number): number => {
  const k = clamp(t) - 1;
  return 1 + 2.7 * k ** 3 + 1.7 * k ** 2;
};

function ink(c: CanvasRenderingContext2D, fill?: string, stroke?: string, width = 4): void {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}

export function background(c: CanvasRenderingContext2D, view: View, color: string): void {
  c.fillStyle = color;
  c.fillRect(view.left, view.top, view.right - view.left, view.bottom - view.top);
}

export function box(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill?: string, stroke?: string, width = 4): void {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + k, y);
  c.arcTo(x + w, y, x + w, y + h, k);
  c.arcTo(x + w, y + h, x, y + h, k);
  c.arcTo(x, y + h, x, y, k);
  c.arcTo(x, y, x + w, y, k);
  c.closePath();
  ink(c, fill, stroke, width);
}

export function oval(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill?: string, stroke?: string, width = 4): void {
  c.beginPath();
  c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2);
  ink(c, fill, stroke, width);
}

export function poly(c: CanvasRenderingContext2D, points: ReadonlyArray<readonly [number, number]>, fill?: string, stroke?: string, width = 4): void {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  ink(c, fill, stroke, width);
}

export function line(c: CanvasRenderingContext2D, points: ReadonlyArray<readonly [number, number]>, color: string, width = 4): void {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  ink(c, '', color, width);
}

export interface TextStyle {
  size?: number;
  color?: string;
  font?: string;
  max?: number;
  align?: CanvasTextAlign;
}

/** 单行文字，以 (x, y) 为中心，超过 max 就等比缩小。 */
export function text(c: CanvasRenderingContext2D, value: string, x: number, y: number, { size = 32, color = '#fff', font = SANS, max = 640, align = 'center' }: TextStyle = {}): void {
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.font = `${size}px ${font}`;
  const width = c.measureText(value).width;
  if (width > max) c.font = `${Math.floor((size * max) / width)}px ${font}`;
  c.fillStyle = color;
  c.fillText(value, x, y);
}

const NO_START = '，。！？、；：…”’）》」';
/** 按宽度折行，标点不落在行首。 */
export function wrap(c: CanvasRenderingContext2D, value: string, { size = 32, font = SANS, max = 560 }: Pick<TextStyle, 'size' | 'font' | 'max'> = {}): string[] {
  c.font = `${size}px ${font}`;
  const rows: string[] = [];
  let row = '';
  for (const ch of value) {
    if (ch === '\n') {
      rows.push(row);
      row = '';
    } else if (row && c.measureText(row + ch).width > max && !NO_START.includes(ch)) {
      rows.push(row);
      row = ch;
    } else row += ch;
  }
  if (row) rows.push(row);
  return rows;
}

export interface ParagraphStyle extends TextStyle {
  gap?: number;
  tall?: number;
}

/** 多行文字，y 是整段的中线。给了 tall 就缩小字号，保证整段不超过这个高度。返回占用的高度。 */
export function paragraph(c: CanvasRenderingContext2D, value: string, x: number, y: number, style: ParagraphStyle = {}): number {
  const { max = 560, gap = 1.45, tall = Infinity } = style;
  let { size = 32 } = style;
  let rows = wrap(c, value, { ...style, size });
  while (rows.length * size * gap > tall && size > 20) {
    size -= 2;
    rows = wrap(c, value, { ...style, size });
  }
  rows.forEach((row, i) => text(c, row, x, y + (i - (rows.length - 1) / 2) * size * gap, { ...style, size, max: max + size }));
  return rows.length * size * gap;
}

export interface ButtonStyle {
  held?: boolean;
  fill?: string;
  color?: string;
  edge?: string;
  size?: number;
}

/** 按钮。r 直接用 area.place() 或 targets() 里的那一份。 */
export function button(c: CanvasRenderingContext2D, r: Rect, label: string, { held = false, fill = '#ffd45c', color = '#2a2118', edge = '#2a2118', size = 36 }: ButtonStyle = {}): void {
  const y = r.y + (held ? 5 : 0);
  box(c, r.x, r.y + 7, r.width, r.height, 30, edge);
  box(c, r.x, y, r.width, r.height, 30, fill, edge, 4);
  text(c, label, r.x + r.width / 2, y + r.height / 2 + 1, { size, color, max: r.width - 40 });
}

export interface PillStyle {
  x?: number;
  size?: number;
  fill?: string;
  color?: string;
}

/** 一条提示，默认在屏幕中线上。 */
export function pill(c: CanvasRenderingContext2D, value: string, y: number, max: number, { x = 360, size = 28, fill = '#00000073', color = '#fff' }: PillStyle = {}): void {
  c.font = `${size}px ${SANS}`;
  const w = Math.min(max, c.measureText(value).width + size * 2);
  const h = size * 2;
  box(c, x - w / 2, y - h / 2, w, h, h / 2, fill);
  text(c, value, x, y + 1, { size, color, max: w - size });
}

export interface CardRow {
  value: string;
  size: number;
  color?: string;
  font?: string;
}

/** 结果卡：截图后单独看也能懂。 */
export function card(c: CanvasRenderingContext2D, r: Rect, rows: readonly CardRow[], { fill = '#fff8e8', edge = '#2a2118' }: { fill?: string; edge?: string } = {}): void {
  box(c, r.x, r.y + 9, r.width, r.height, 24, '#00000059');
  box(c, r.x, r.y, r.width, r.height, 24, fill, edge, 4);
  const total = rows.reduce((sum, row) => sum + row.size * 1.6, 0);
  const k = Math.min(1, (r.height - 36) / total);
  let y = r.y + (r.height - total * k) / 2;
  for (const row of rows) {
    const h = row.size * 1.6 * k;
    text(c, row.value, r.x + r.width / 2, y + h / 2, { ...row, size: Math.round(row.size * k), max: r.width - 48 });
    y += h;
  }
}
