// 编译脚手架自身（src/cli.ts -> dist/cli.js）并确保可执行权限。
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const tsc = path.join(root, 'node_modules/typescript/bin/tsc');
if (!fs.existsSync(tsc)) {
  console.error('缺少 TypeScript 编译器，请先在仓库根目录运行 npm install');
  process.exit(3);
}
const got = spawnSync(process.execPath, [tsc, '-p', 'tsconfig.json'], { cwd: root, stdio: 'inherit' });
if (got.status) process.exit(got.status);

const out = path.join(root, 'dist/cli.js');
if (process.platform !== 'win32' && fs.existsSync(out)) fs.chmodSync(out, 0o755);
