// 命令行本身：参数、已有目录、非终端环境、模板内容（默认 TS + 可选 JS）。
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
const repo = fileURLToPath(new URL('..', import.meta.url));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'create-openplay-'));
after(() => fs.rmSync(temp, { recursive: true, force: true }));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd: temp, encoding: 'utf8' });
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const TEMPLATES = ['tap-arcade', 'scene-find', 'choice-story'];

for (const template of TEMPLATES) {
  test(`${template} 默认生成 TS 工程，结构完整且占位符全部替换`, () => {
    const got = run(template, '--template', template, '--title', '试一试', '--json');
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
      'app/fonts/OFL-NotoSansSC.txt',
      'src/env.d.ts',
      'src/types.ts',
      'src/main.ts',
      'src/rules.ts',
      'src/stage.ts',
      'src/scenes/feed.ts',
      'src/scenes/detail.ts',
      'tools/compile.mjs',
      'tools/plan.mjs',
    ]) {
      assert.ok(names.includes(need), `TS 模板缺 ${need}`);
    }
    assert.ok(!names.includes('_gitignore'));
    assert.ok(!names.some((n) => n.startsWith('promo/')));
    assert.ok(!names.some((n) => n.startsWith('app/') && n.endsWith('.js')), 'TS 模板的 app/ 不应包含手写 .js');
    const pkg = JSON.parse(fs.readFileSync(path.join(result.root, 'package.json'), 'utf8'));
    assert.equal(pkg.name, template);
    assert.ok(pkg.devDependencies.typescript);
    assert.ok(pkg.scripts.typecheck && pkg.scripts.compile);
  });

  test(`${template} (--js) 能生成纯 JS 工程，占位符全部替换且语法正确`, () => {
    const dir = `${template}-js`;
    const got = run(dir, '--template', template, '--js', '--title', '试一试', '--json');
    assert.equal(got.status, 0, got.stderr);
    const result = JSON.parse(got.stdout);
    assert.equal(result.ok, true);
    assert.equal(result.ts, false);
    const files = walk(result.root);
    for (const file of files.filter((f) => /\.(m?js|json|html|md)$/.test(f))) {
      assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /\{\{[A-Z_]+\}\}/, file);
    }
    for (const file of files.filter((f) => /\.m?js$/.test(f))) {
      const check = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
      assert.equal(check.status, 0, check.stderr);
    }
    const names = files.map((f) => path.relative(result.root, f).split(path.sep).join('/'));
    for (const need of ['.gitignore', 'AGENTS.md', 'CLAUDE.md', 'package.json', 'app/index.html', 'app/rules.js', 'app/stage.js', 'tools/plan.mjs']) {
      assert.ok(names.includes(need), `JS 模板缺 ${need}`);
    }
    assert.ok(!names.includes('tsconfig.json'));
    assert.ok(!names.some((n) => n.startsWith('src/')));
  });
}

test('--template <name>-js 和 -ts 简写正常工作', () => {
  const jsGot = run('short-js', '--template', 'scene-find-js', '--title', '找东西', '--json');
  assert.equal(jsGot.status, 0, jsGot.stderr);
  const jsRes = JSON.parse(jsGot.stdout);
  assert.equal(jsRes.template, 'scene-find');
  assert.equal(jsRes.ts, false);
  assert.ok(fs.existsSync(path.join(jsRes.root, 'app/rooms.js')));

  const tsGot = run('short-ts', '--template', 'scene-find-ts', '--title', '找东西', '--json');
  assert.equal(tsGot.status, 0, tsGot.stderr);
  const tsRes = JSON.parse(tsGot.stdout);
  assert.equal(tsRes.template, 'scene-find');
  assert.equal(tsRes.ts, true);
  assert.ok(fs.existsSync(path.join(tsRes.root, 'src/rooms.ts')));
});

test('标题里的引号、尖括号和花括号在 TS 和 JS 模板里都原样保留', async () => {
  const title = '他说"</script>"和\'$&{{SLUG}}\'';
  const gotJs = run('quotes-js', '--js', '--title', title, '--json');
  assert.equal(gotJs.status, 0, gotJs.stdout);
  const rootJs = path.join(temp, 'quotes-js');
  const { TITLE } = await import(pathToFileURL(path.join(rootJs, 'app/title.js')).href);
  assert.equal(TITLE, title);
  assert.doesNotMatch(fs.readFileSync(path.join(rootJs, 'app/index.html'), 'utf8'), /<title>[^<]*<\/script>/);

  const gotTs = run('quotes-ts', '--title', title, '--json');
  assert.equal(gotTs.status, 0, gotTs.stdout);
  const rootTs = path.join(temp, 'quotes-ts');
  assert.ok(fs.readFileSync(path.join(rootTs, 'src/title.ts'), 'utf8').includes(JSON.stringify(title)));
  assert.doesNotMatch(fs.readFileSync(path.join(rootTs, 'app/index.html'), 'utf8'), /<title>[^<]*<\/script>/);
});

test('--promo 才带宣传片，且 TS 版先编译再渲染', () => {
  run('with-promo-ts', '--title', '试一试', '--promo');
  assert.ok(fs.existsSync(path.join(temp, 'with-promo-ts/promo/render.mjs')));
  assert.equal(JSON.parse(fs.readFileSync(path.join(temp, 'with-promo-ts/package.json'), 'utf8')).scripts.promo, 'node tools/compile.mjs && node promo/render.mjs');

  run('with-promo-js', '--js', '--title', '试一试', '--promo');
  assert.equal(JSON.parse(fs.readFileSync(path.join(temp, 'with-promo-js/package.json'), 'utf8')).scripts.promo, 'node promo/render.mjs');
});

test('不覆盖已有内容，参数不对或冲突就退出 2，而且不留下东西', () => {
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
    ['x6', '--title', '试一试', '--ts', '--js'],
    ['x7', '--title', '试一试', '--template', 'tap-arcade-ts', '--js'],
    ['x8', '--title', '试一试', '--template', 'tap-arcade-js', '--ts'],
  ]) {
    const got = run(...args, '--json');
    assert.equal(got.status, 2, args.join(' '));
    assert.equal(JSON.parse(got.stdout).ok, false);
  }
  assert.deepEqual(fs.readdirSync(path.join(temp, 'taken')), ['mine.txt']);
  for (const name of ['no-title', 'x1', 'x2', 'x3', 'x4', 'x6', 'x7', 'x8']) assert.ok(!fs.existsSync(path.join(temp, name)));
});

test('--help 说明三套模板和 TS/JS 选项，并写明非官方', () => {
  const got = run('--help');
  assert.equal(got.status, 0);
  for (const word of [...TEMPLATES, '--ts', '--js', '非官方', '--sync-sdk']) {
    assert.ok(got.stdout.includes(word) || (word === '非官方' && got.stdout.includes('与抖音官方无关')), word);
  }
});

test('仓库里没有官方文件、私有路径和多余的二进制', () => {
  const files = ['src', 'templates', 'skills', 'scripts', 'tests'].flatMap((d) => walk(path.join(repo, d)));
  for (const file of files) {
    const name = path.basename(file);
    assert.ok(!/^(douyin-interact-bridge-sdk\.js|dy\.d\.ts)$/.test(name), file);
    assert.match(name, /\.(m?js|ts|json|html|md|mp3|txt)$|^_gitignore$|^\.DS_Store$/, file);
    if (!/\.mp3$/.test(name) && name !== '.DS_Store' && file !== fileURLToPath(import.meta.url)) {
      assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /\/Users\/|season-01|bamboo-stack|ai_playground/, file);
    }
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
