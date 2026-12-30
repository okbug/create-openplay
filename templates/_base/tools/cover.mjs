// 竖版封面，1080×1920，存到 cover.png。画法在 stage.js 的 drawCover()。
import { createCanvas, savePng } from './canvas.mjs';
import { createView } from '../app/layout.js';
import { drawCover } from '../app/stage.js';

const canvas = createCanvas(1080, 1920);
const ctx = canvas.getContext('2d');
const view = createView(canvas.width, canvas.height);
view.apply(ctx);
drawCover(ctx, view);
savePng(canvas, 'cover.png');
console.log('封面已存到 cover.png');
