// 合成模板自带的四个音效，写到 templates/_base/app/audio/。需要 ffmpeg，只有改音效时才跑。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const out = fileURLToPath(new URL('../templates/_base/app/audio/', import.meta.url));
const note = (hz, at, length, gain = 1, glide = 0) => ({ hz, at, length, gain, glide });
const CUES = {
  tap: [note(520, 0, 0.09, 0.8, -160)],
  good: [note(784, 0, 0.16, 0.6), note(1175, 0.06, 0.24, 0.6)],
  miss: [note(240, 0, 0.3, 0.9, -110), note(180, 0.09, 0.3, 0.7, -70)],
  win: [note(523, 0, 0.3, 0.5), note(659, 0.11, 0.3, 0.5), note(784, 0.22, 0.34, 0.5), note(1047, 0.33, 0.6, 0.6)],
};

fs.mkdirSync(out, { recursive: true });
for (const [id, notes] of Object.entries(CUES)) {
  const seconds = Math.max(...notes.map((n) => n.at + n.length)) + 0.05;
  const mix = new Float64Array(Math.ceil(seconds * RATE));
  for (const n of notes) {
    let phase = 0;
    const start = Math.round(n.at * RATE);
    for (let i = 0; i < n.length * RATE; i += 1) {
      const t = i / RATE;
      phase += (2 * Math.PI * (n.hz + (n.glide * t) / n.length)) / RATE;
      const shape = Math.min(1, t / 0.004) * Math.exp((-5 * t) / n.length) * Math.min(1, (n.length - t) / 0.01);
      mix[start + i] += (Math.sin(phase) + 0.28 * Math.sin(phase * 2) + 0.1 * Math.sin(phase * 3)) * shape * n.gain;
    }
  }
  const peak = mix.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const wav = Buffer.alloc(44 + mix.length * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + mix.length * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(mix.length * 2, 40);
  mix.forEach((v, i) => wav.writeInt16LE(Math.round((v / peak) * 0.8 * 32767), 44 + i * 2));
  const temp = path.join(os.tmpdir(), `openplay-${process.pid}-${id}.wav`);
  fs.writeFileSync(temp, wav);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', temp, '-ar', String(RATE), '-ac', '1', '-b:a', '96k', '-map_metadata', '-1', path.join(out, `${id}.mp3`)]);
  fs.rmSync(temp);
  console.log(`${id}.mp3  ${fs.statSync(path.join(out, `${id}.mp3`)).size} 字节`);
}
