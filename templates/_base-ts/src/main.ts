// 入口：管画布、安全区、切场景、输入和首屏就绪。玩法在 src/rules.ts，画面在 src/stage.ts，一般不用改这里。
import { setFonts } from './draw.js';
import { createArea, createView } from './layout.js';
import { createSave } from './save.js';
import { setAudible, unlock } from './sound.js';
import { open as openFeed } from './scenes/feed.js';
import { progress } from './stage.js';
import type { Area, Host, Point, SafeSnapshot, Scene, Stage, View } from './types.js';

const reportReady = dy.deferFeedReady();
const canvas = document.createElement('canvas');
document.body.appendChild(canvas);
const save = createSave(progress);

let ctx: CanvasRenderingContext2D | null = null;
let view!: View;
let area!: Area;
let snapshot: SafeSnapshot | null = null;
let wanted: Scene = 'feed'; // 平台要求显示的场景
let shown: Scene | '' = ''; // 已经挂上的场景
let stage: Stage | null = null;
let visible = true;
let press: { id: string; pointer: number; x: number; y: number; at: number } | null = null;
let timer = 0;
let before = 0;
let ready = false;
let leaving = false;
let lastBuzz = -Infinity;
let markOpened: (() => void) | null = null;

// 场景能用到的一切都从 host 取，离线看图时由 tools/canvas.mjs 提供同样的一份。
const host: Host = {
  get view() {
    return view;
  },
  get area() {
    return area;
  },
  save: () => save.changed(),
  redraw: wake,
  vibrate() {
    if (typeof dy.vibrateShort !== 'function') return;
    const now = performance.now();
    // 限制震动频率，避免高频连点把宿主消息队列堵满
    if (now - lastBuzz < 70) return;
    lastBuzz = now;
    dy.vibrateShort({});
  },
};

// ---------- 画布与安全区 ----------
function measure(): void {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(window.innerWidth * ratio));
  const height = Math.max(1, Math.round(window.innerHeight * ratio));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  view = createView(width, height, ratio);
  arrange();
}

function arrange(): void {
  if (!view) return;
  area = createArea(view, snapshot, shown || wanted);
  press = null;
  if (stage) wake();
}

// ---------- 逐帧 ----------
function wake(): void {
  if (timer || !visible) return;
  before = performance.now();
  timer = requestAnimationFrame(tick);
}

function tick(now: number): void {
  timer = 0;
  if (!visible || !stage) return;
  const moving = stage.update(Math.min(0.05, Math.max(0, (now - before) / 1000)));
  before = now;
  paint();
  if (moving !== false) timer = requestAnimationFrame(tick);
}

function paint(): void {
  if (!ctx || !stage) return;
  view.apply(ctx);
  stage.draw(ctx, press ? press.id : '');
}

// ---------- 切场景 ----------
// 详情页是单独的分包，首屏之后才下载。下载失败就隔一会儿再试，期间画面停在原来的场景。
let detailPack: Promise<{ open: () => Stage }> | null = null;
function fetchDetail(): Promise<{ open: () => Stage }> {
  if (!detailPack) {
    detailPack = import('./scenes/detail.js').catch((error) => {
      detailPack = null;
      throw error;
    });
  }
  return detailPack;
}

async function show(scene: Scene): Promise<void> {
  wanted = scene;
  leaving = false;
  if (shown === scene) return;
  let open: () => Stage = openFeed;
  if (scene === 'detail') {
    try {
      open = (await fetchDetail()).open;
    } catch (error) {
      console.warn('详情页没加载出来，稍后重试', error);
      setTimeout(() => {
        if (wanted === 'detail') void show('detail');
      }, 1200);
      return;
    }
    if (wanted !== scene || shown === scene) return;
  }
  if (stage) stage.leave();
  stage = open();
  shown = scene;
  arrange();
  stage.enter(host);
  if (visible) paint();
  if (markOpened) {
    markOpened();
    markOpened = null;
  }
  wake();
}

function goDetail(): void {
  if (leaving) return;
  leaving = true;
  Promise.resolve(dy.enterDetail()).then(
    () => setTimeout(() => (leaving = false), 1500),
    (error) => {
      leaving = false;
      console.warn('没能进入详情页', error);
    },
  );
}

// ---------- 点按 ----------
// 场景用 targets() 报出此刻所有能点的位置，命中、画面和自检用的是同一份。
function locate(event: PointerEvent): Point | null {
  const box = canvas.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  const lx = ((event.clientX - box.left) / box.width) * (canvas.width / view.ratio);
  const ly = ((event.clientY - box.top) / box.height) * (canvas.height / view.ratio);
  return view.toDesign(lx, ly);
}

function hit(p: Point | null): string {
  if (!p || !stage || !area.open(p)) return '';
  const found = stage.targets().find((t) => p.x >= t.x && p.x <= t.x + t.width && p.y >= t.y && p.y <= t.y + t.height);
  return found ? found.id : '';
}

canvas.addEventListener('pointerdown', (event) => {
  // 第二根手指不算。但上一次的抬起可能丢了（手指滑出画面），过一会儿就不再等它
  if (press && press.pointer !== event.pointerId && performance.now() - press.at < 1000) return;
  const id = hit(locate(event));
  if (!id) return;
  unlock();
  press = { id, pointer: event.pointerId, x: event.clientX, y: event.clientY, at: performance.now() };
  wake();
});

canvas.addEventListener('pointermove', (event) => {
  // 手指滑开说明是在翻页，不算点按
  if (press && press.pointer === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 20) {
    press = null;
    wake();
  }
});

canvas.addEventListener('pointerup', (event) => {
  if (!press || press.pointer !== event.pointerId) return;
  const { id, at } = press;
  press = null;
  if (stage && performance.now() - at < 800 && hit(locate(event)) === id && stage.tap(id) === 'detail') goDetail();
  wake();
});

canvas.addEventListener('pointercancel', (event) => {
  if (press && press.pointer === event.pointerId) {
    press = null;
    wake();
  }
});

// ---------- 字体 ----------
// 真机容器优先走 dy.loadFont 拿宿主注册的字体族名；本地浏览器和模拟器回退到 FontFace。
async function loadFont(family: string, file: string): Promise<string> {
  try {
    const hosted = typeof dy.loadFont === 'function' ? dy.loadFont(`fonts/${file}`) : null;
    if (hosted) return hosted;
    if (typeof FontFace !== 'function' || !document.fonts) return '';
    const face = new FontFace(family, `url(fonts/${file})`);
    document.fonts.add(await face.load());
    return face.family || family;
  } catch (error) {
    console.warn(`字体 ${file} 没加载出来`, error);
    return '';
  }
}

// ---------- 启动 ----------
if (typeof dy.setPreferredFramesPerSecond === 'function') dy.setPreferredFramesPerSecond(60);
// 先确定主画布尺寸再取 2D 上下文，避免首屏重复分配渲染缓冲。
measure();
ctx = canvas.getContext('2d');

const area0 = dy.watchSafeArea((next) => {
  snapshot = next;
  arrange();
});
window.addEventListener('resize', () => {
  if (!area0.supportsChanges) snapshot = dy.refreshSafeArea();
  measure();
});
window.addEventListener('pagehide', (event) => {
  if (!event?.persisted) area0?.unsubscribe?.();
});

const opened = new Promise<void>((resolve) => {
  markOpened = resolve;
  dy.onLifecycleChange((state) => {
    if (state.type === 'hide' || !state.visible) {
      visible = false;
      press = null;
      setAudible(false);
    } else {
      visible = true;
      setAudible(true);
      if (state.type === 'show') save.retry();
      wake();
    }
    if (state.type === 'init' || state.type === 'scene') void show(state.scene || 'feed');
  });
});

// 字体在包里，正常几十毫秒就好；最多等一秒，免得字体出错时一直不上报。
const fonts = Promise.all([loadFont('GameSans', 'sans.ttf'), loadFont('GameSerif', 'serif.ttf')]).then(([sans, serif]) => {
  setFonts({ sans, serif });
  wake();
});
Promise.all([opened, Promise.race([fonts, new Promise<void>((r) => setTimeout(r, 1000))])]).then(() => {
  if (ready || !stage) return;
  ready = true;
  paint();
  reportReady();
  void save.load();
  fetchDetail().catch(() => {});
  void fonts.then(wake);
});
