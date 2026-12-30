// 下载开源中文字体到用户缓存目录，多个工程共用。字体来自 google/fonts，授权为 SIL OFL 1.1。
// 已经有这两份字体的，设置 OPENPLAY_FONT_SANS 和 OPENPLAY_FONT_SERIF 指过去就不用下载。
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const COMMIT = 'a85815a42757630ce188fdad368c2dfc444d4773';
const GITHUB = (file) => `https://raw.githubusercontent.com/google/fonts/${COMMIT}/${file}`;
const JSDELIVR = (file) => `https://cdn.jsdelivr.net/gh/google/fonts@${COMMIT}/${file}`;
const ROUNDS = 4; // 网络不稳时整轮重试几次
export const FONTS = {
  sans: {
    name: '思源黑体 Noto Sans SC',
    env: 'OPENPLAY_FONT_SANS',
    file: 'NotoSansSC[wght].ttf',
    from: 'ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf',
    mirrors: [JSDELIVR, GITHUB],
    sha256: 'a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da',
  },
  serif: {
    name: '思源宋体 Noto Serif SC',
    env: 'OPENPLAY_FONT_SERIF',
    file: 'NotoSerifSC[wght].ttf',
    from: 'ofl/notoserifsc/NotoSerifSC%5Bwght%5D.ttf',
    mirrors: [GITHUB], // 25 MB，超过 jsDelivr 单个文件的上限
    sha256: '050080d9255a86808f2945bffac582b31ef32bc36411ce29563b4961670c66f9',
  },
};

const base =
  process.env.OPENPLAY_CACHE ||
  (process.platform === 'win32' && process.env.LOCALAPPDATA) ||
  process.env.XDG_CACHE_HOME ||
  path.join(os.homedir(), '.cache');
const folder = path.join(base, 'create-openplay', 'fonts');

/** 字体的完整路径，没有时返回空字符串。 */
export function fontPath(id) {
  const font = FONTS[id];
  const own = process.env[font.env];
  if (own) {
    if (!fs.existsSync(own)) throw new Error(`${font.env} 指向的文件不存在：${own}`);
    return own;
  }
  const cached = path.join(folder, font.file);
  return fs.existsSync(cached) ? cached : '';
}

async function fetchFont(font, url) {
  const got = await fetch(url, { signal: AbortSignal.timeout(300_000) });
  if (!got.ok) throw new Error(`HTTP ${got.status}`);
  const data = Buffer.from(await got.arrayBuffer());
  if (crypto.createHash('sha256').update(data).digest('hex') !== font.sha256) throw new Error('校验值不符');
  return data;
}

async function download(font) {
  let reason = '';
  for (let round = 0; round < ROUNDS; round += 1) {
    if (round) await new Promise((resolve) => setTimeout(resolve, 1500 * round));
    for (const mirror of font.mirrors) {
      const url = mirror(font.from);
      console.log(`下载 ${font.name}：${new URL(url).host}${round ? `（第 ${round + 1} 次）` : ''}`);
      try {
        const data = await fetchFont(font, url);
        fs.mkdirSync(folder, { recursive: true });
        const to = path.join(folder, font.file);
        const part = `${to}.${process.pid}.part`;
        fs.writeFileSync(part, data);
        fs.renameSync(part, to);
        console.log(`已保存 ${to}（${(data.length / 1e6).toFixed(1)} MB）`);
        return;
      } catch (error) {
        reason = error.cause?.message || error.message;
        console.warn(`  没成功：${reason}`);
      }
    }
  }
  throw new Error(`${font.name} 下载失败（${reason}）。检查网络后重试，或自行下载后用 ${font.env} 指定文件位置：\n${GITHUB(font.from)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await Promise.all(
      Object.entries(FONTS).map(async ([id, font]) => {
        const have = fontPath(id);
        if (have) console.log(`${font.name} 已就绪：${have}`);
        else await download(font);
      }),
    );
  } catch (error) {
    console.error(error.message);
    process.exit(3);
  }
}
