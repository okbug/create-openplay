// 命令行本身：参数、已有目录、非终端环境、模板内容。不装依赖，很快。
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const cli = fileURLToPath(new URL('../bin/cli.mjs', import.meta.url));
const repo = fileURLToPath(new URL('..', import.meta.url));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'create-openplay-'));
after(() => fs.rmSync(temp, { recursive: true, force: true }));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd: temp, encoding: 'utf8' });
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const TEMPLATES = ['tap-arcade', 'scene-find', 'choice-story'];

for (const template of TEMPLATES) {
  test(`${template} 能生成，占位符全部替换，脚本语法正确`, () => {
    const got = run(template, '--template', template, '--title', '试一试', '--json');
    assert.equal(got.status, 0, got.stderr);
    const result = JSON.parse(got.stdout);
    assert.equal(result.ok, true);
    const files = walk(result.root);
    for (const file of files.filter((f) => /\.(m?js|json|html|md)$/.test(f))) {
      assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /\{\{[A-Z_]+\}\}/, file);
    }
    for (const file of files.filter((f) => /\.m?js$/.test(f))) {
      const check = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
      assert.equal(check.status, 0, check.stderr);
    }
    const names = files.map((f) => path.relative(result.root, f).split(path.sep).join('/'));
    for (const need of ['.gitignore', 'AGENTS.md', 'CLAUDE.md', 'package.json', 'app/index.html', 'app/rules.js', 'app/stage.js', 'tools/plan.mjs', 'app/fonts/OFL-NotoSansSC.txt']) {
      assert.ok(names.includes(need), `缺 ${need}`);
    }
    assert.ok(!names.includes('_gitignore'));
    assert.ok(!names.some((n) => n.startsWith('promo/')));
    assert.equal(JSON.parse(fs.readFileSync(path.join(result.root, 'package.json'), 'utf8')).name, template);
  });
}

test('标题里的引号、尖括号和花括号都原样保留', async () => {
  const title = '他说"</script>"和\'$&{{SLUG}}\'';
  const got = run('quotes', '--title', title, '--json');
  assert.equal(got.status, 0, got.stdout);
  const root = path.join(temp, 'quotes');
  const { TITLE } = await import(pathToFileURL(path.join(root, 'app/title.js')).href);
  assert.equal(TITLE, title);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'app/index.html'), 'utf8'), /<title>[^<]*<\/script>/);
});

test('--promo 才带宣传片', () => {
  run('with-promo', '--title', '试一试', '--promo');
  assert.ok(fs.existsSync(path.join(temp, 'with-promo/promo/render.mjs')));
  assert.ok(JSON.parse(fs.readFileSync(path.join(temp, 'with-promo/package.json'), 'utf8')).scripts.promo);
});

test('不覆盖已有内容，参数不对就退出 2，而且不留下东西', () => {
  fs.mkdirSync(path.join(temp, 'taken'));
  fs.writeFileSync(path.join(temp, 'taken/mine.txt'), '别动');
  for (const args of [
    ['taken', '--title', '试一试'],
    ['Bad_Name', '--title', '试一试'],
    ['no-title'],
    ['--title', '没有目录'],
    ['x1', '--title', ''],
    ['x2', '--title', '试一试', '--template', 'nope'],
    ['x3', '--title', '试一试', '--what'],
    ['x4', 'x5', '--title', '试一试'],
  ]) {
    const got = run(...args, '--json');
    assert.equal(got.status, 2, args.join(' '));
    assert.equal(JSON.parse(got.stdout).ok, false);
  }
  assert.deepEqual(fs.readdirSync(path.join(temp, 'taken')), ['mine.txt']);
  for (const name of ['no-title', 'x1', 'x2', 'x3', 'x4']) assert.ok(!fs.existsSync(path.join(temp, name)));
});

for (const template of TEMPLATES) {
  test(`${template} (TS) 能生成，结构完整且占位符全部替换`, () => {
    const got = run(`${template}-ts`, '--template', template, '--ts', '--title', '试一试', '--promo', '--json');
    assert.equal(got.status, 0, got.stderr);
    const result = JSON.parse(got.stdout);
    assert.equal(result.ok, true);
    assert.equal(result.ts, true);
    const files = walk(result.root);
    for (const file of files.filter((f) => /\.(m?js|ts|json|html|md)$/.test(f))) {
      assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /\{\{[A-Z_]+\}\}/, file);
    }
    const names = files.map((f) => path.relative(result.root, f).split(path.sep).join('/'));
    for (const need of [
      '.gitignore',
      'tsconfig.json',
      'AGENTS.md',
      'CLAUDE.md',
      'package.json',
      'app/index.html',
      'app/openplay.json',
      'src/env.d.ts',
      'src/types.ts',
      'src/main.ts',
      'src/rules.ts',
      'src/stage.ts',
      'src/scenes/feed.ts',
      'src/scenes/detail.ts',
      'tools/compile.mjs',
      'tools/plan.mjs',
      'promo/render.mjs',
    ]) {
      assert.ok(names.includes(need), `TS 模板缺 ${need}`);
    }
    assert.ok(!names.some((n) => n.startsWith('app/') && n.endsWith('.js')), 'TS 模板的 app/ 不应包含未编译的手写 .js');
    const pkg = JSON.parse(fs.readFileSync(path.join(result.root, 'package.json'), 'utf8'));
    assert.ok(pkg.devDependencies.typescript);
    assert.ok(pkg.scripts.typecheck && pkg.scripts.compile);
    assert.equal(pkg.scripts.promo, 'node tools/compile.mjs && node promo/render.mjs');
  });
}

test('--template <name>-ts 简写也能生成 TypeScript 工程', () => {
  const got = run('short-ts', '--template', 'scene-find-ts', '--title', '找东西', '--json');
  assert.equal(got.status, 0, got.stderr);
  const result = JSON.parse(got.stdout);
  assert.equal(result.template, 'scene-find');
  assert.equal(result.ts, true);
  assert.ok(fs.existsSync(path.join(result.root, 'src/rooms.ts')));
});

test('--help 说明三套模板，并写明非官方', () => {
  const got = run('--help');
  assert.equal(got.status, 0);
  for (const word of [...TEMPLATES, '--ts', '非官方', '--sync-sdk']) assert.ok(got.stdout.includes(word) || (word === '非官方' && got.stdout.includes('与抖音官方无关')), word);
});

test('仓库里没有官方文件、私有路径和多余的二进制', () => {
  const files = ['bin', 'templates', 'skills', 'scripts', 'tests'].flatMap((d) => walk(path.join(repo, d)));
  for (const file of files) {
    const name = path.basename(file);
    assert.ok(!/^(douyin-interact-bridge-sdk\.js|dy\.d\.ts)$/.test(name), file);
    assert.match(name, /\.(m?js|ts|json|html|md|mp3|txt)$|^_gitignore$|^\.DS_Store$/, file);
    if (!/\.mp3$/.test(name) && name !== '.DS_Store' && file !== fileURLToPath(import.meta.url)) assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /\/Users\/|season-01|bamboo-stack|ai_playground/, file);
  }
});

test('Skill 写得合规：必填项、长度、参考文件都在', () => {
  const dir = path.join(repo, 'skills/openplay-builder');
  const text = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8');
  const [, head] = text.split('---\n');
  assert.match(head, /^name: openplay-builder$/m);
  const about = head.match(/^description: (.+)$/m)[1];
  assert.ok(about.length <= 1024 && about.includes('抖音小站') && about.includes('Use when'));
  assert.ok(text.split('\n').length <= 100);
  for (const [, link] of text.matchAll(/\]\((references\/[^)]+)\)/g)) assert.ok(fs.existsSync(path.join(dir, link)), link);
  const scripts = JSON.parse(fs.readFileSync(path.join(repo, 'templates/_base/package.json'), 'utf8')).scripts;
  for (const [, name] of text.matchAll(/npm run ([a-z:-]+)/g)) assert.ok(scripts[name], `SKILL.md 提到了不存在的命令 ${name}`);
});
