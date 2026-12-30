// 在官方模拟器里真实触控自检，几条用例一起跑。单跑一条：npm run selftest -- play
import fs from 'node:fs';
import path from 'node:path';
import { BUILD, ROOT } from './canvas.mjs';
import { writeCases } from './cases.mjs';
import { callCliAsync, requireCli } from './official-cli.mjs';

const AT_ONCE = 4; // 同时开几个浏览器

requireCli();
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const zip = `${pkg.name}.zip`;
if (!fs.existsSync(path.join(ROOT, zip))) {
  console.error('还没有打包，先运行 npm run build');
  process.exit(2);
}

const packed = fs.statSync(path.join(ROOT, zip)).mtimeMs;
const findNewer = (dir, skip = () => false) => {
  const base = path.join(ROOT, dir);
  if (!fs.existsSync(base)) return '';
  const hit = fs
    .readdirSync(base, { recursive: true })
    .map(String)
    .filter((f) => !skip(f) && fs.statSync(path.join(base, f)).isFile())
    .find((f) => fs.statSync(path.join(base, f)).mtimeMs > packed);
  return hit ? `${dir}/${hit}` : '';
};
const newer =
  findNewer('src', (f) => /(^|[\\/])\./.test(f)) ||
  findNewer('app', (f) => /^(fonts[\\/]|(.*[\\/])?\.)/.test(f));
if (newer) {
  console.error(`${newer} 在打包之后又改过，先运行 npm run build`);
  process.exit(2);
}

const only = process.argv.slice(2);
const jobs = [
  ...writeCases().map(({ name, file }) => ({ name, scene: 'feed', extra: ['--dpr', 'both', '--actions', file] })),
  { name: 'cold', scene: 'detail', extra: [] },
].filter((job) => !only.length || only.includes(job.name));
if (!jobs.length) {
  console.error(`没有叫 ${only.join('、')} 的用例`);
  process.exit(2);
}

let failed = 0;
async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) await runJob(job);
}
async function runJob({ name, scene, extra }) {
  const { code, data, text } = await callCliAsync(
    ['preview', zip, '--scene', scene, '--no-open', '--port', '0', '--selftest-browser', 'auto', ...extra, '--evidence', path.join(BUILD, `${name}-shots`)],
    { cwd: ROOT },
  );
  fs.writeFileSync(path.join(BUILD, `${name}.json`), data ? JSON.stringify(data, null, 2) : text);
  const test = data?.selftest || {};
  const errors = data?.report?.errors || [];
  // 有触控步骤的用例必须真的跑到，not_covered 不算通过
  const ok = code === 0 && data?.ok && !errors.length && (scene === 'detail' || test.actions === 'passed');
  if (!ok) failed += 1;
  console.log(`${ok ? '通过' : '失败'}  ${name}  启动 ${test.startup ?? '-'}  往返 ${test.round_trip ?? '-'}  操作 ${test.actions ?? '-'}`);
  if (!ok) console.log(`      ${test.error || data?.error || errors[0] || text.slice(-600)}\n      详情见 build/${name}.json 和 build/${name}-shots/`);
}
await Promise.all(Array.from({ length: AT_ONCE }, worker));
process.exit(failed ? 1 : 0);
