// 找到并调用本机的抖音小站官方 CLI。
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const NAME = 'douyin-interact-bridge-cli';
export const INSTALL_GUIDE = 'https://creator.douyin.com/doubridge/interact_bridge_cli/install.md';

export function findCli() {
  const file = process.platform === 'win32' ? `${NAME}.exe` : NAME;
  const folders = [
    ...(process.env.PATH || '').split(path.delimiter),
    path.join(os.homedir(), '.local/bin'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs', NAME),
  ].filter(Boolean);
  return folders.map((dir) => path.join(dir, file)).find((full) => fs.existsSync(full)) || '';
}

export function requireCli() {
  const cli = findCli();
  if (cli) return cli;
  console.error(`没有找到抖音小站官方 CLI（${NAME}）。\n安装说明：${INSTALL_GUIDE}`);
  process.exit(3);
}

const parse = (out) => {
  try {
    return JSON.parse(out);
  } catch {
    return null;
  }
};

/** 运行一条命令并读取 JSON 结果。 */
export function callCli(args, options = {}) {
  const got = spawnSync(requireCli(), [...args, '--json'], { encoding: 'utf8', maxBuffer: 64 << 20, ...options });
  return { code: got.status ?? 1, data: parse(got.stdout), text: `${got.stdout || ''}${got.stderr || ''}` };
}

/** 同上，但可以几条一起跑。 */
export function callCliAsync(args, options = {}) {
  const cli = requireCli();
  return new Promise((resolve) => {
    const child = spawn(cli, [...args, '--json'], options);
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', (error) => resolve({ code: 1, data: null, text: String(error) }));
    child.on('close', (code) => resolve({ code: code ?? 1, data: parse(out), text: out + err }));
  });
}
