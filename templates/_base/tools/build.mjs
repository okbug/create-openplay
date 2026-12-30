// 一条命令出包：裁字、单测、封面、拼图，再交给官方 CLI 检查和打包。
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { callCli, requireCli } from './official-cli.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const zip = `${pkg.name}.zip`;
const build = path.join(root, 'build');
fs.mkdirSync(build, { recursive: true });
requireCli();

const node = (...args) => {
  const got = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  if (got.status) process.exit(got.status);
};
if (!fs.existsSync(path.join(root, 'app/douyin-interact-bridge-sdk.js'))) node('tools/sync-sdk.mjs');
if (fs.existsSync(path.join(root, 'tsconfig.json'))) node('tools/compile.mjs');
node('tools/fonts.mjs');
const tests = fs.readdirSync(path.join(root, 'tools')).filter((f) => f.endsWith('.test.mjs'));
node('--test', '--test-reporter=dot', ...tests.map((f) => `tools/${f}`));
node('tools/cover.mjs');
node('tools/look.mjs');

const official = (name, args) => {
  const { code, data, text } = callCli(args, { cwd: root });
  fs.writeFileSync(path.join(build, `${name}.json`), data ? JSON.stringify(data, null, 2) : text);
  if (code || !data?.ok) {
    console.error(`官方 ${name} 没有通过（退出码 ${code}），详情见 build/${name}.json\n${text.slice(0, 2400)}`);
    process.exit(code || 5);
  }
  return data;
};
official('check', ['check', 'app']);
official('pack', ['pack', 'app', '--out', zip]);
console.log(`打包完成：${zip}（${Math.round(fs.statSync(path.join(root, zip)).size / 1024)} KB）`);
