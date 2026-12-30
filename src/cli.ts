#!/usr/bin/env node
// create-openplay：生成抖音小站 Canvas 2D 工程（源码为 TypeScript，构建产物无运行时依赖）。
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

function findCli(): string {
  const name = 'douyin-interact-bridge-cli';
  const file = process.platform === 'win32' ? `${name}.exe` : name;
  const dirs = [
    ...(process.env.PATH || '').split(path.delimiter),
    path.join(os.homedir(), '.local/bin'),
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Programs', name) : '',
  ].filter(Boolean);
  return dirs.map((dir) => path.join(dir, file)).find((full) => fs.existsSync(full)) || '';
}

type TemplateId = 'tap-arcade' | 'scene-find' | 'choice-story';

interface RawOptions {
  dir?: string;
  template?: string;
  title?: string;
  ts?: boolean;
  js?: boolean;
  'sync-sdk'?: boolean;
  promo?: boolean;
  json?: boolean;
  help?: boolean;
}

interface ResolvedSetup {
  dir: string;
  title: string;
  template: TemplateId;
  ts: boolean;
  promo: boolean;
  'sync-sdk': boolean;
}

const templates = fileURLToPath(new URL('../templates', import.meta.url));
const KINDS: readonly (readonly [TemplateId, string])[] = [
  ['tap-arcade', '轻挑战 / 卡点计分：叠方块，首屏就能玩'],
  ['scene-find', '场景寻物 / 线索推理：换几个房间找东西'],
  ['choice-story', '互动剧情 / 选择分支：对话、选项和多个结局'],
];

const isTemplateId = (value: string): value is TemplateId => KINDS.some(([id]) => id === value);

const HELP = `create-openplay：抖音小站互动内容脚手架（社区项目，与抖音官方无关）

用法
  npm create openplay@latest [目录名] -- [选项]

选项
  --template <名字>  玩法模板，默认 tap-arcade（默认生成 TypeScript，加 -js 后缀或传 --js 生成 JS 版）
${KINDS.map(([id, about]) => `                       ${id.padEnd(13)} ${about}`).join('\n')}
  --ts               使用 TypeScript（默认，src/*.ts 编译到 app/*.js，严格类型检查）
  --js               使用 JavaScript（零构建，直接改 app/*.js）
  --title <标题>     作品中文标题
  --sync-sdk         生成后从本机的官方 CLI 同步 SDK
  --promo            附带宣传片渲染模块（需要 FFmpeg）
  --json             只输出一行 JSON 结果，不提问
  --help             显示这份说明

退出码：0 成功，2 参数不对，3 本机缺少工具`;

class Stop extends Error {
  readonly code: number;

  constructor(message: string, code = 2) {
    super(message);
    this.code = code;
  }
}

const json = process.argv.includes('--json');

function options(): RawOptions {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: {
        template: { type: 'string' },
        ts: { type: 'boolean' },
        js: { type: 'boolean' },
        title: { type: 'string' },
        'sync-sdk': { type: 'boolean' },
        promo: { type: 'boolean' },
        json: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
      },
    });
    if (positionals.length > 1) throw new Error(`只能有一个目录名，收到了 ${positionals.join('、')}`);
    return { ...values, dir: positionals[0] };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    throw new Stop(`${msg}\n用 --help 查看说明`);
  }
}

function checkDir(dir: string): string {
  const name = path.basename(path.resolve(dir));
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return `目录名「${name}」只能用小写字母、数字和短横线，例如 my-game`;
  const full = path.resolve(dir);
  if (fs.existsSync(full) && (!fs.statSync(full).isDirectory() || fs.readdirSync(full).length)) return `${dir} 已经存在，而且不是空目录`;
  return '';
}

const checkTitle = (title: string): string =>
  !title.trim() ? '标题不能为空' : [...title].length > 30 ? '标题不要超过 30 个字' : /[\r\n]/.test(title) ? '标题不能换行' : '';

async function ask(given: RawOptions): Promise<ResolvedSetup> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  // 中途按 Ctrl+C 或 Ctrl+D 就当作取消，不留半个工程
  const closed = new Promise<never>((_, reject) => rl.once('close', () => reject(new Stop('已取消', 2))));
  closed.catch(() => {});
  const question = async (label: string, fallback: string, check: (v: string) => string = () => ''): Promise<string> => {
    for (;;) {
      const answer = (await Promise.race([rl.question(`${label}${fallback ? `（${fallback}）` : ''}：`), closed])).trim() || fallback;
      const wrong = check(answer);
      if (!wrong) return answer;
      console.log(`  ${wrong}`);
    }
  };
  const yes = async (label: string, fallback: boolean): Promise<boolean> => /^(y|yes|是|好)$/i.test(await question(`${label} y/n`, fallback ? 'y' : 'n'));
  try {
    console.log('\ncreate-openplay · 抖音小站互动内容脚手架（社区项目，非官方）\n');
    const dir = given.dir ?? (await question('项目目录名', 'my-game', checkDir));
    const title = given.title ?? (await question('作品中文标题', '', checkTitle));
    let template: TemplateId;
    if (given.template && isTemplateId(given.template)) {
      template = given.template;
    } else {
      KINDS.forEach(([id, about], i) => console.log(`  ${i + 1}. ${id.padEnd(13)} ${about}`));
      const pick = await question('选择玩法模板', '1', (v) => (KINDS[Number(v) - 1] || isTemplateId(v) ? '' : '填 1、2、3 或模板名'));
      const byIndex = KINDS[Number(pick) - 1]?.[0];
      template = byIndex ?? (pick as TemplateId);
    }
    let ts: boolean;
    if (given.ts !== undefined) ts = given.ts;
    else if (given.js !== undefined) ts = !given.js;
    else {
      console.log('  1. ts  TypeScript（默认，严格类型检查，src/ 编译到 app/）');
      console.log('  2. js  JavaScript（零构建，改完即跑）');
      const lang = await question('选择语言', '1', (v) => (/^(1|2|js|ts|javascript|typescript)$/i.test(v) ? '' : '填 1、2、ts 或 js'));
      ts = !/^(2|js|javascript)$/i.test(lang);
    }
    const promo = given.promo ?? (await yes('附带宣传片渲染模块（需要 FFmpeg）？', false));
    const sync = given['sync-sdk'] ?? (findCli() ? await yes('检测到官方 CLI，现在同步 SDK？', true) : false);
    return { dir, title, template, ts, promo, 'sync-sdk': sync };
  } finally {
    rl.close();
  }
}

const TEXT = /\.(js|mjs|ts|json|html|md)$|^_gitignore$/;
const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

function copy(from: string, to: string, fill: (text: string) => string): void {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name === '_gitignore' ? '.gitignore' : entry.name);
    if (entry.isDirectory()) copy(source, target, fill);
    else if (TEXT.test(entry.name)) fs.writeFileSync(target, fill(fs.readFileSync(source, 'utf8')));
    else fs.copyFileSync(source, target);
  }
}

function removeJsIn(dir: string): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) removeJsIn(full);
    else if (entry.name.endsWith('.js')) fs.rmSync(full);
  }
}

function generate({ dir, title, template, ts, promo }: ResolvedSetup): string {
  const root = path.resolve(dir);
  const values: Record<string, string> = {
    SLUG: path.basename(root),
    TITLE: title,
    TITLE_HTML: escapeHtml(title),
    TITLE_JSON: JSON.stringify(title),
    TEMPLATE: ts ? `${template} (TypeScript)` : template,
  };
  const fill = (text: string): string => text.replace(/\{\{([A-Z_]+)\}\}/g, (all, key: string) => values[key] ?? all);
  copy(path.join(templates, '_base'), root, fill);
  if (ts) {
    removeJsIn(path.join(root, 'app'));
    copy(path.join(templates, '_base-ts'), root, fill);
    copy(path.join(templates, template, 'tools'), path.join(root, 'tools'), fill);
    copy(path.join(templates, `${template}-ts`), root, fill);
  } else {
    copy(path.join(templates, template), root, fill);
  }
  if (promo) {
    copy(path.join(templates, '_promo'), root, fill);
    const file = path.join(root, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(file, 'utf8')) as { scripts: Record<string, string> };
    pkg.scripts.promo = ts ? 'node tools/compile.mjs && node promo/render.mjs' : 'node promo/render.mjs';
    fs.writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
  }
  return root;
}

async function main(): Promise<void> {
  let given = options();
  if (given.help) {
    console.log(HELP);
    return;
  }
  if (given.ts && given.js) throw new Stop('不能同时传 --ts 和 --js');
  if (given.template?.endsWith('-ts')) {
    if (given.js) throw new Stop(`--template ${given.template} 不能和 --js 一起用`);
    given = { ...given, template: given.template.slice(0, -3), ts: true };
  } else if (given.template?.endsWith('-js')) {
    if (given.ts) throw new Stop(`--template ${given.template} 不能和 --ts 一起用`);
    given = { ...given, template: given.template.slice(0, -3), js: true };
  }
  if (given.template && !isTemplateId(given.template)) {
    throw new Stop(`没有叫 ${given.template} 的模板，可选：${KINDS.map(([id]) => id).join('、')}`);
  }
  if (given.dir !== undefined && checkDir(given.dir)) throw new Stop(checkDir(given.dir));
  if (given.title !== undefined && checkTitle(given.title)) throw new Stop(checkTitle(given.title));

  let setup: ResolvedSetup;
  if (given.dir === undefined || given.title === undefined) {
    if (json || !process.stdin.isTTY || !process.stdout.isTTY) throw new Stop('缺少目录名或 --title。非交互运行时两个都要给');
    setup = await ask(given);
  } else {
    setup = {
      dir: given.dir,
      title: given.title,
      template: (given.template as TemplateId | undefined) ?? 'tap-arcade',
      ts: given.js ? false : true,
      promo: Boolean(given.promo),
      'sync-sdk': Boolean(given['sync-sdk']),
    };
  }
  const root = generate(setup);

  let sdk = false;
  let note = '';
  if (setup['sync-sdk']) {
    const got = spawnSync(process.execPath, ['tools/sync-sdk.mjs'], { cwd: root, encoding: 'utf8' });
    sdk = got.status === 0;
    if (!sdk) note = `${(got.stderr || '').trim()}\n工程已经生成，装好官方 CLI 后运行 npm run sync-sdk 即可`;
  }
  const next = [`cd ${path.relative(process.cwd(), root) || '.'}`, 'npm install', 'npm run fonts:setup', 'npm run dev'];
  if (json) {
    console.log(JSON.stringify({ ok: !note, root, template: setup.template, ts: setup.ts, title: setup.title, promo: setup.promo, sdk, next, ...(note && { error: note }) }));
  } else {
    const tag = setup.ts ? `${setup.template} · TypeScript` : `${setup.template} · JavaScript`;
    console.log(`\n已生成 ${path.relative(process.cwd(), root) || root}（${tag}）${sdk ? '，官方 SDK 已同步' : ''}\n`);
    if (note) console.error(`${note}\n`);
    const where = setup.ts ? '玩法改 src/rules.ts，画面改 src/stage.ts。' : '玩法改 app/rules.js，画面改 app/stage.js。';
    console.log(`接下来：\n${next.map((line) => `  ${line}`).join('\n')}\n\n${where}更多命令见 README.md。`);
  }
  if (note) process.exitCode = 3;
}

try {
  await main();
} catch (error) {
  if (!(error instanceof Stop)) throw error;
  if (json) console.log(JSON.stringify({ ok: false, error: error.message }));
  else console.error(error.message);
  process.exitCode = error.code;
}
