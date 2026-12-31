// 调用本工程安装的 TypeScript 编译器，将 src/*.ts 编译成标准 ESM 到 app/*.js。
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const tscBin = path.join(root, 'node_modules/typescript/bin/tsc');

function ensureTsc() {
  if (fs.existsSync(tscBin)) return tscBin;
  console.error('没有找到 TypeScript 编译器，请先运行 npm install');
  process.exit(3);
}

/** 同步执行一次 tsc；失败时以相同退出码中止。 */
export function compileSync(extra = []) {
  const got = spawnSync(process.execPath, [ensureTsc(), '-p', 'tsconfig.json', ...extra], { cwd: root, stdio: 'inherit' });
  if (got.status) process.exit(got.status);
}

/** 以 watch 模式后台持续编译，供 npm run dev 热更新使用。 */
export function watchCompile() {
  return spawn(process.execPath, [ensureTsc(), '-p', 'tsconfig.json', '--watch', '--preserveWatchOutput'], {
    cwd: root,
    stdio: 'inherit',
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  compileSync(process.argv.slice(2));
}
