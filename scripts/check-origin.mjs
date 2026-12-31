// 发版前在本机跑：和官方模板逐文件比对，确认没有带进官方代码。需要官方 CLI。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { callCli } from '../templates/_base/tools/official-cli.mjs';

const templates = fileURLToPath(new URL('../templates', import.meta.url));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'openplay-origin-'));
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
// 只比有实际内容的行，括号和很短的惯用写法不算
const lines = (file) => fs.readFileSync(file, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l.length > 24);
try {
  const { data, text } = callCli(['template', path.join(temp, 'ref'), '--engine', 'canvas']);
  if (!data?.ok) throw new Error(text);
  const official = new Set(walk(path.join(temp, 'ref')).filter((f) => /\.(js|html|json)$/.test(f)).flatMap(lines));
  let bad = 0;
  for (const file of walk(templates).filter((f) => /\.(m?js|ts|html|json)$/.test(f))) {
    const own = lines(file);
    const same = own.filter((l) => official.has(l));
    const share = own.length ? same.length / own.length : 0;
    if (same.length) console.log(`${(share * 100).toFixed(0).padStart(3)}%  ${path.relative(templates, file)}\n${same.map((l) => `        ${l}`).join('\n')}`);
    if (share > 0.1 && same.length > 3) bad += 1;
  }
  console.log(bad ? `有 ${bad} 个文件和官方模板太像，先重写再发布` : '没有发现成段相同的代码。上面列出的零星相同行请人工看一眼');
  process.exitCode = bad ? 1 : 0;
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
