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
// 在测试里再跑 node --test 时，Node 看到这个变量会跳过全部用例并报成功，所以要去掉
const { NODE_TEST_CONTEXT: _, ...env } = process.env;
const sh = (command, cwd = temp) => promisify(exec)(command, { cwd, env, maxBuffer: 32 << 20 });
let cli = '';

before(async () => {
  const { stdout } = await sh(`npm pack --json --pack-destination "${temp}"`, repo);
  const [info] = JSON.parse(stdout);
  assert.ok(info.size < 200_000, `安装包有 ${info.size} 字节，超过 200 KB`);
  fs.writeFileSync(path.join(temp, 'package.json'), '{"private":true}');
  await sh(`npm install --no-audit --no-fund "./${info.filename}"`);
  cli = path.join(temp, 'node_modules/create-openplay/dist/cli.js');
});
after(() => fs.rmSync(temp, { recursive: true, force: true }));

test('三套 JS 模板和三套 TS 模板从安装包生成后都能通过类型检查、单测和看图', async () => {
  const base = ['tap-arcade', 'scene-find', 'choice-story'];
  const jsDirs = base.map((name) => ({ dir: name, template: name, ts: false }));
  const tsDirs = base.map((name) => ({ dir: `${name}-ts`, template: name, ts: true }));
  for (const item of [...jsDirs, ...tsDirs]) {
    const extra = item.ts ? '' : '--js';
    await sh(`node "${cli}" ${item.dir} --template ${item.template} ${extra} --title "测试作品" --promo --json`);
  }
  // TS 工程包含 typescript + JS 所需的全部 devDependencies，装一次后复用 node_modules 提速
  await sh('npm install --no-audit --no-fund', path.join(temp, tsDirs[0].dir));
  await sh('npm run fonts:setup', path.join(temp, tsDirs[0].dir));
  for (const item of [...jsDirs, ...tsDirs.slice(1)]) {
    fs.cpSync(path.join(temp, tsDirs[0].dir, 'node_modules'), path.join(temp, item.dir, 'node_modules'), {
      recursive: true,
      verbatimSymlinks: true,
    });
  }
  await Promise.all(
    [...jsDirs, ...tsDirs].map(async ({ dir, ts }) => {
      const root = path.join(temp, dir);
      if (ts) await sh('npm run typecheck', root);
      const { stdout } = await sh('npm test', root);
      assert.match(stdout, /^. pass [1-9]/m, `${dir} 的单测没有真的跑起来`);
      await sh('npm run look', root);
      const must = ['cover.png', 'build/look.png', 'app/fonts/sans.ttf', ...(ts ? ['app/main.js', 'app/scenes/detail.js'] : [])];
      for (const file of must) assert.ok(fs.statSync(path.join(root, file)).size > (file.endsWith('.js') ? 50 : 5000), `${dir} 的 ${file}`);
    }),
  );
});
