// 从本机的官方 CLI 取 SDK 和类型声明。这两个文件归抖音所有，不随脚手架分发，也不要提交到公开仓库。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { callCli } from './official-cli.mjs';

const app = fileURLToPath(new URL('../app', import.meta.url));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'openplay-sdk-'));
const from = path.join(temp, 'ref');
try {
  const { code, data, text } = callCli(['template', from, '--engine', 'canvas']);
  if (code || !data?.ok) {
    console.error(`官方 CLI 没能生成参考模板：\n${text.slice(0, 1200)}`);
    process.exitCode = 3;
  } else {
    for (const file of ['douyin-interact-bridge-sdk.js', '.dy/dy.d.ts']) {
      const to = path.join(app, file);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(path.join(from, file), to);
    }
    console.log('官方 SDK 已同步到 app/');
  }
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
