// 本地预览。普通浏览器就能玩，改完文件自动刷新。换端口：npm run dev -- 5200
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VIEWS } from './views.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const app = path.join(root, 'app');
const first = Number(process.argv[2]) || 5180;
let watcher = null;
if (fs.existsSync(path.join(root, 'tsconfig.json')) && fs.existsSync(path.join(root, 'tools/compile.mjs'))) {
  const { compileSync, watchCompile } = await import('./compile.mjs');
  compileSync();
  watcher = watchCompile();
  const stop = () => {
    watcher?.kill();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  process.on('exit', () => watcher?.kill());
}
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.ttf': 'font/ttf',
};
const listeners = new Set();
let pending = 0;
fs.watch(app, { recursive: true }, (_, file) => {
  if (file && /(^|[\\/])\./.test(String(file))) return;
  clearTimeout(pending);
  pending = setTimeout(() => {
    for (const res of [...listeners]) {
      if (res.writableEnded || res.destroyed) {
        listeners.delete(res);
        continue;
      }
      try {
        res.write('data: reload\n\n');
      } catch {
        listeners.delete(res);
      }
    }
  }, 120);
});

function send(res, file, type) {
  fs.readFile(file, (error, data) => {
    if (error) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('没有这个文件');
      return;
    }
    res.writeHead(200, { 'content-type': type || TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(data);
  });
}

const server = http.createServer((req, res) => {
  let url;
  try {
    url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (url === '/') return send(res, path.join(root, 'tools/dev.html'));
  if (url === '/views.json') return res.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' }).end(JSON.stringify(VIEWS));
  if (url === '/changes') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    listeners.add(res);
    req.on('close', () => listeners.delete(res));
    return undefined;
  }
  // 预览一律用模拟壳，不依赖官方 SDK
  if (url === '/app/douyin-interact-bridge-sdk.js') return send(res, path.join(root, 'tools/dy-mock.js'));
  const file = path.join(root, url);
  if (!file.startsWith(app + path.sep)) return res.writeHead(404).end();
  return send(res, file);
});

let port = first;
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE' && port < first + 20) server.listen((port += 1), '127.0.0.1');
  else throw error;
});
server.on('listening', () => {
  console.log(`预览地址：http://localhost:${port}`);
  if (!fs.existsSync(path.join(app, 'fonts/sans.ttf'))) console.log('还没有裁剪字体，暂时用系统字体显示。运行 npm run fonts:setup 和 npm run fonts 后和手机上一致。');
});
server.listen(port, '127.0.0.1');
