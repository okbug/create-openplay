// 用 npm pack 出来的包走一遍：装依赖、下字体、单测、看图。三套模板一起跑，需要联网。
import assert from 'node:assert/strict';
import { exec } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const repo = fileURLToPath(new URL('..', import.meta.url));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'create-openplay-pack-'));
const sh = (command, cwd = temp) => promisify(exec)(command, { cwd, maxBuffer: 32 << 20 });
let cli = '';

before(async () => {
  const { stdout } = await sh(`npm pack --json --pack-destination "${temp}"`, repo);
  const [info] = JSON.parse(stdout);
  assert.ok(info.size < 200_000, `安装包有 ${info.size} 字节，超过 200 KB`);
  fs.writeFileSync(path.join(temp, 'package.json'), '{"private":true}');
  await sh(`npm install --no-audit --no-fund "./${info.filename}"`);
  cli = path.join(temp, 'node_modules/create-openplay/bin/cli.mjs');
});
after(() => fs.rmSync(temp, { recursive: true, force: true }));

test('三套模板从安装包生成后都能通过单测和看图', async () => {
  const names = ['tap-arcade', 'scene-find', 'choice-story'];
  for (const name of names) await sh(`node "${cli}" ${name} --template ${name} --title "测试作品" --promo --json`);
  await sh('npm install --no-audit --no-fund', path.join(temp, names[0]));
  await sh('npm run fonts:setup', path.join(temp, names[0]));
  for (const name of names.slice(1)) fs.cpSync(path.join(temp, names[0], 'node_modules'), path.join(temp, name, 'node_modules'), { recursive: true, verbatimSymlinks: true });
  await Promise.all(
    names.map(async (name) => {
      const root = path.join(temp, name);
      await sh('npm test', root);
      await sh('npm run look', root);
      for (const file of ['cover.png', 'build/look.png', 'app/fonts/sans.ttf']) assert.ok(fs.statSync(path.join(root, file)).size > 5000, `${name} 的 ${file}`);
    }),
  );
});
