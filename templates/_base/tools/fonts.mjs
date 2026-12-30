// 按作品里实际用到的字裁剪字体，写到 app/fonts/。缺字体或缺字都直接报错，不会带着方框出包。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import { FONTS, fontPath } from './fonts-setup.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const app = path.join(root, 'app');
const out = path.join(app, 'fonts');
const WEIGHT = { sans: 700, serif: 900 };

/** 去掉注释，保留字符串和常见正则字面量。拿不准的一律保留：多裁几个字没关系，漏掉一个手机上就是方框。 */
export function stripComments(code) {
  return code.replace(
    /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`|(?<=[=(:,![&|?;{}\n]\s*)\/(?!\*)(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n])+\/[dgimsuvy]*)|(?<=^|\s)\/\/[^\n]*|\/\*[\s\S]*?\*\//gm,
    (_, keep) => keep || ' ',
  );
}

function sources(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.name.startsWith('.') || entry.name === 'fonts') return [];
    if (entry.isDirectory()) return sources(full);
    return /\.(js|json)$/.test(entry.name) && entry.name !== 'douyin-interact-bridge-sdk.js' ? [full] : [];
  });
}

/** 每个字第一次出现在哪个文件。 */
export function usedChars() {
  const found = new Map();
  for (let i = 32; i < 127; i += 1) found.set(String.fromCharCode(i), '基本字符');
  for (const file of sources(app)) {
    for (const ch of stripComments(fs.readFileSync(file, 'utf8'))) {
      if (ch.codePointAt(0) > 126 && !/[\u200b-\u200f\u2028\u2029\ufe00-\ufe0f\ufeff]/u.test(ch) && !found.has(ch)) found.set(ch, path.relative(root, file));
    }
  }
  return found;
}

/** 读字体的 cmap，返回里面有哪些码位。 */
export function codePoints(font) {
  const tables = font.readUInt16BE(4);
  let cmap = 0;
  for (let i = 0; i < tables; i += 1) {
    const at = 12 + i * 16;
    if (font.toString('latin1', at, at + 4) === 'cmap') cmap = font.readUInt32BE(at + 8);
  }
  const have = new Set();
  const count = font.readUInt16BE(cmap + 2);
  for (let i = 0; i < count; i += 1) {
    const at = cmap + font.readUInt32BE(cmap + 8 + i * 8);
    const format = font.readUInt16BE(at);
    if (format === 12) {
      const groups = font.readUInt32BE(at + 12);
      for (let g = 0; g < groups; g += 1) {
        const p = at + 16 + g * 12;
        for (let code = font.readUInt32BE(p); code <= font.readUInt32BE(p + 4); code += 1) have.add(code);
      }
    } else if (format === 4) {
      const segments = font.readUInt16BE(at + 6) / 2;
      const ends = at + 14;
      const starts = ends + segments * 2 + 2;
      const deltas = starts + segments * 2;
      const offsets = deltas + segments * 2;
      for (let s = 0; s < segments; s += 1) {
        const from = font.readUInt16BE(starts + s * 2);
        const to = font.readUInt16BE(ends + s * 2);
        const delta = font.readUInt16BE(deltas + s * 2);
        const offset = font.readUInt16BE(offsets + s * 2);
        for (let code = from; code <= to && code < 0xffff; code += 1) {
          const raw = offset ? font.readUInt16BE(offsets + s * 2 + offset + (code - from) * 2) : code;
          if (offset ? raw : (raw + delta) & 0xffff) have.add(code);
        }
      }
    }
  }
  return have;
}

/** 裁出只含这些字的一份字体。chars 是「字 → 出处」的 Map，缺字时报出处。 */
export async function cutFont(id, chars) {
  const from = fontPath(id);
  if (!from) throw new Error(`缺少${FONTS[id].name}，先运行 npm run fonts:setup`);
  const small = await subsetFont(fs.readFileSync(from), [...chars.keys()].join(''), {
    targetFormat: 'truetype',
    noLayoutClosure: true,
    variationAxes: { wght: WEIGHT[id] },
  });
  const have = codePoints(small);
  const lost = [...chars].filter(([ch]) => !have.has(ch.codePointAt(0)));
  if (lost.length) {
    throw new Error(`${FONTS[id].name}里没有这些字，请换个说法或改用图形：\n${lost.map(([ch, file]) => `  ${ch}（${file}）`).join('\n')}`);
  }
  return small;
}

export async function buildFonts() {
  const chars = usedChars();
  fs.mkdirSync(out, { recursive: true });
  for (const id of Object.keys(FONTS)) {
    const small = await cutFont(id, chars);
    fs.writeFileSync(path.join(out, `${id}.ttf`), small);
    console.log(`${id}.ttf  ${Math.round(small.length / 1024)} KB  ${chars.size} 个字，没有缺字`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await buildFonts();
  } catch (error) {
    console.error(error.message);
    process.exit(3);
  }
}
