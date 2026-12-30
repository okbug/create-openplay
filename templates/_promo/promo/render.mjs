// 用作品的真实代码离线渲染竖屏宣传片：1080×1920，60 帧，带游戏原生音效。需要 FFmpeg。
//   npm run promo            出成片 promo/out/promo.mp4 和关键帧 promo/out/frames.png
//   npm run promo -- frames  只出关键帧，改分镜时用
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { GlobalFonts } from '@napi-rs/canvas';

const FPS = 60;
const RATE = 48000;
const W = 1080;
const H = 1920;
const framesOnly = process.argv[2] === 'frames';

function ffmpeg(args) {
  const got = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', ...args], { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });
  if (got.error?.code === 'ENOENT') {
    console.error('没有找到 FFmpeg，请先安装：https://ffmpeg.org/download.html');
    process.exit(3);
  }
  if (got.status) throw new Error(`FFmpeg 出错：${got.stderr}`);
  return got.stdout;
}
if (!framesOnly) ffmpeg(['-version']);

// 固定随机数并记下每次放音效的时刻，同一份代码每次渲染结果都一样
let seed = 20240607;
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
let frame = 0;
const cues = [];
globalThis.Audio = class {
  constructor(src) {
    this.src = src;
    this.volume = 1;
    this.currentTime = 0;
  }
  play() {
    cues.push({ at: frame / FPS, src: this.src, volume: this.volume });
    return Promise.resolve();
  }
  pause() {}
};

const { createCanvas, ROOT, sheet } = await import('../tools/canvas.mjs');
const { cutFont } = await import('../tools/fonts.mjs');
const { playSteps } = await import('../tools/drive.mjs');
const { createView } = await import('../app/layout.js');
const { clamp, easeOut } = await import('../app/draw.js');
const { drawCover } = await import('../app/stage.js');
const { unlock } = await import('../app/sound.js');
const { demo } = await import('../tools/plan.mjs');
const { default: script } = await import('./script.mjs');

const out = path.join(ROOT, 'promo/out');
fs.mkdirSync(out, { recursive: true });

// 字幕单独裁一份字体。作品包里的字体只含作品用到的字，拿来写字幕会缺字；过滤换行和零宽字符免得误报缺字
const captions = [...script.captions.map((c) => c.text), script.outro.title, script.outro.line].join('');
const visibleChars = [...`${captions} `].filter((ch) => ch.codePointAt(0) >= 32 && !/[\u200b-\u200f\u2028\u2029\ufe00-\ufe0f\ufeff]/u.test(ch));
const chars = new Map([...new Set(visibleChars)].map((ch) => [ch, 'promo/script.mjs']));
for (const [id, family] of [['sans', 'PromoSans'], ['serif', 'PromoSerif']]) GlobalFonts.register(await cutFont(id, chars), family);

const canvas = createCanvas(W, H);
const c = canvas.getContext('2d');

// 视频下方会被抖音的文案盖住，所以玩法收在上面，字幕放在它下面一点
const spec = (scene) => ({ width: 405, height: 720, scene, snapshot: { safeArea: { left: 12, top: 62, right: 393, bottom: 566 }, avoidAreas: [] } });

function caption(value, y, size, family, alpha = 1) {
  c.save();
  c.globalAlpha = alpha;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `${size}px ${family}`;
  const width = c.measureText(value).width;
  if (width > 900) c.font = `${Math.floor((size * 900) / width)}px ${family}`;
  c.lineJoin = 'round';
  c.lineWidth = size * 0.22;
  c.strokeStyle = '#14100c';
  c.strokeText(value, W / 2, y);
  c.fillStyle = '#fff';
  c.fillText(value, W / 2, y);
  c.restore();
}

function finger(tap, now) {
  const age = now - tap.at;
  if (age < -0.25 || age > 0.5) return;
  const press = age < 0 ? 1 + age * -1.6 : 1;
  c.save();
  c.globalAlpha = age < 0 ? clamp(1 + age * 4) : clamp(1 - age * 2);
  c.beginPath();
  c.arc(tap.x, tap.y, 34 * press, 0, Math.PI * 2);
  c.fillStyle = '#ffffffb3';
  c.fill();
  c.lineWidth = 5;
  c.strokeStyle = '#1c1712';
  c.stroke();
  if (age > 0) {
    c.beginPath();
    c.arc(tap.x, tap.y, 34 + easeOut(age * 2) * 90, 0, Math.PI * 2);
    c.strokeStyle = '#ffffffcc';
    c.stroke();
  }
  c.restore();
}

/** 逐帧画完整条片子。每次 yield 时 canvas 上就是这一帧。 */
function* film() {
  const cover = createCanvas(W, H);
  const cc = cover.getContext('2d');
  const view = createView(W, H);
  view.apply(cc);
  drawCover(cc, view);
  const still = (seconds) => Math.round(seconds * FPS);

  for (let i = 0; i < still(script.hook.seconds); i += 1) {
    const zoom = 1 + 0.05 * (i / still(script.hook.seconds));
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(cover, (W - W * zoom) / 2, (H - H * zoom) / 2, W * zoom, H * zoom);
    yield 'hook';
    frame += 1;
  }

  unlock();
  demo.setup();
  let tap = { at: -9, x: 0, y: 0 };
  const begin = frame;
  const steps = playSteps(demo.steps, {
    views: { feed: spec('feed'), detail: spec('detail') },
    ratio: W / 405,
    visit({ step, target, point, host }) {
      // 非大片按钮把触点微移到右侧空白区，避免遮住按钮文字；until 模式同帧触发，不延迟 60ms
      const shown = target.loose ? point : { x: Math.min(target.x + target.width - 36, point.x + target.width * 0.25), y: point.y };
      const p = host.view.toLogical(shown);
      tap = { at: frame / FPS + (step.until ? 0 : 0.06), x: (p.x * W) / 405, y: (p.y * W) / 405 };
    },
  });
  for (const { stage, host, held } of steps) {
    host.view.apply(host.ctx);
    stage.draw(host.ctx, held);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(host.canvas, 0, 0, W, H);
    finger(tap, frame / FPS);
    const t = (frame - begin) / FPS;
    const line = script.captions.find((x) => t >= x.from && t < x.to);
    if (line) caption(line.text, 1600 + (1 - easeOut((t - line.from) / 0.25)) * 40, 76, 'PromoSans', clamp(Math.min((t - line.from) / 0.15, (line.to - t) / 0.15)));
    yield 'play';
    frame += 1;
  }

  const last = createCanvas(W, H);
  last.getContext('2d').drawImage(canvas, 0, 0);
  const total = still(script.outro.seconds);
  for (let i = 0; i < total; i += 1) {
    const t = i / FPS;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(last, 0, 0);
    c.fillStyle = `rgba(16,13,10,${(0.9 * easeOut(t / 0.3)).toFixed(3)})`;
    c.fillRect(0, 0, W, H);
    caption(script.outro.title, 820 + (1 - easeOut(t / 0.4)) * 60, 132, 'PromoSerif', clamp(t / 0.25));
    caption(script.outro.line, 1010, 60, 'PromoSans', clamp((t - 0.35) / 0.25));
    yield 'outro';
    frame += 1;
  }
}

/** 把记下的音效和（可选）背景音乐混成一条音轨，输出 48 kHz 立体声 WAV。 */
function soundtrack(seconds, file, withMusic = true) {
  const samples = Math.round(seconds * RATE);
  const mix = new Float32Array(samples * 2);
  const decode = (from) => {
    const raw = ffmpeg(['-i', from, '-f', 'f32le', '-ac', '2', '-ar', String(RATE), 'pipe:1']);
    return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length - (raw.length % 8)));
  };
  const loaded = {};
  for (const cue of cues) {
    const pcm = (loaded[cue.src] ??= decode(path.join(ROOT, 'app', cue.src)));
    const at = Math.round(cue.at * RATE) * 2;
    for (let i = 0; i < pcm.length && at + i < mix.length; i += 1) mix[at + i] += pcm[i] * cue.volume;
  }
  const hasMusic = withMusic && Boolean(script.music);
  if (hasMusic) {
    const pcm = decode(path.join(ROOT, 'promo', script.music));
    const fade = RATE * 2 * 1.2;
    for (let i = 0; i < mix.length && pcm.length; i += 1) mix[i] += pcm[i % pcm.length] * script.musicVolume * Math.min(1, (mix.length - i) / fade);
  }
  let peak = 0;
  for (const v of mix) peak = Math.max(peak, Math.abs(v));
  const gain = peak ? (hasMusic ? Math.min(1, 0.85 / peak) : 0.7 / peak) : 0;
  for (let i = 0; i < mix.length; i += 1) mix[i] *= gain;
  const raw = `${file}.raw`;
  fs.writeFileSync(raw, Buffer.from(mix.buffer));
  // loudnorm 会把采样率提到 192 kHz，要先转回来，否则后面按采样数截断会把片子截短
  const filters = hasMusic && peak ? ['-af', `loudnorm=I=-14:TP=-1.5:LRA=9,aresample=${RATE},apad,atrim=end_sample=${samples}`] : [];
  ffmpeg(['-f', 'f32le', '-ac', '2', '-ar', String(RATE), '-i', raw, ...filters, file]);
  fs.rmSync(raw);
}

const silent = path.join(out, 'video.mp4');
let encoder = null;
let encoded = null;
if (!framesOnly) {
  encoder = spawn(
    'ffmpeg',
    ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0',
      '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', silent],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  encoded = new Promise((resolve, reject) => {
    encoder.on('error', reject);
    encoder.on('close', (code) => (code ? reject(new Error(`FFmpeg 编码失败，退出码 ${code}`)) : resolve()));
  });
  // 编码器提前退出时由上面的 encoded 报错，这里只避免管道错误抢先抛出
  encoder.stdin.on('error', () => {});
}

const shots = [];
for (const part of film()) {
  if (frame % 90 === 30) {
    const small = createCanvas(270, 480);
    small.getContext('2d').drawImage(canvas, 0, 0, 270, 480);
    shots.push({ canvas: small, label: `${part} ${(frame / FPS).toFixed(1)}s` });
  }
  if (encoder && !encoder.stdin.write(Buffer.from(canvas.data()))) {
    await Promise.race([new Promise((r) => encoder.stdin.once('drain', r)), encoded]);
  }
}
sheet(shots, 'promo/out/frames.png');
console.log(`关键帧：promo/out/frames.png（全长 ${(frame / FPS).toFixed(1)} 秒，${cues.length} 次音效）`);

if (encoder) {
  encoder.stdin.end();
  await encoded;
  const mux = (wav, target) =>
    ffmpeg(['-i', silent, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movie_timescale', '48000', '-movflags', '+faststart', target]);
  const sound = path.join(out, 'sound.wav');
  soundtrack(frame / FPS, sound, true);
  mux(sound, path.join(out, 'promo.mp4'));
  fs.rmSync(sound);
  console.log('成片：promo/out/promo.mp4');
  if (script.music) {
    const dry = path.join(out, 'sound-nomusic.wav');
    soundtrack(frame / FPS, dry, false);
    mux(dry, path.join(out, 'promo-NoMusic.mp4'));
    fs.rmSync(dry);
    console.log('无配乐版：promo/out/promo-NoMusic.mp4');
  }
  fs.rmSync(silent);
}
