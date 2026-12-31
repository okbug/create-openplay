// 屏幕换算和避让。画面统一按 720×1560 设计，整体缩放后居中，四周多出来的部分由背景铺满。
import type { Area, Band, Bounds, PlaceSpec, Point, Rect, SafeSnapshot, Scene, View } from './types.js';

export const W = 720;
export const H = 1560;
export const MIN_TAP = 88;

// 拿不到平台快照时的留边（占设计尺寸的比例），左右对称，避免内容看着偏。
const FALLBACK: Record<Scene, { x: number; top: number; bottom: number }> = {
  feed: { x: 0.2, top: 0.15, bottom: 0.25 },
  detail: { x: 0.12, top: 0.15, bottom: 0.1 },
};

/** 画布像素与设计坐标的换算。width、height 是画布的实际像素，ratio 是每个逻辑像素占几个画布像素。 */
export function createView(width: number, height: number, ratio = 1): View {
  const scale = Math.min(width / W, height / H);
  const dx = (width - W * scale) / 2;
  const dy = (height - H * scale) / 2;
  const x = (px: number) => (px - dx) / scale;
  const y = (py: number) => (py - dy) / scale;
  return {
    width,
    height,
    ratio,
    scale,
    left: x(0),
    top: y(0),
    right: x(width),
    bottom: y(height),
    toDesign: (lx, ly) => ({ x: x(lx * ratio), y: y(ly * ratio) }),
    toLogical: (p) => ({ x: (p.x * scale + dx) / ratio, y: (p.y * scale + dy) / ratio }),
    apply: (ctx) => ctx.setTransform(scale, 0, 0, scale, dx, dy),
  };
}

/**
 * 当前能放内容的范围。snapshot 是 dy.watchSafeArea 给的快照（逻辑像素），没有时传 null。
 */
export function createArea(view: View, snapshot: SafeSnapshot | null, scene: Scene): Area {
  const middle = W / 2;
  const convert = (r: Bounds): Bounds => {
    const a = view.toDesign(r.left, r.top);
    const b = view.toDesign(r.right, r.bottom);
    return { left: a.x, top: a.y, right: b.x, bottom: b.y };
  };
  let safe: Bounds;
  let avoid: Bounds[] = [];
  if (snapshot) {
    safe = convert(snapshot.safeArea);
    avoid = (snapshot.avoidAreas || []).map(convert);
    // 详情页右下角有抖音的音乐开关，快照里没有给出，这里补上
    if (scene === 'detail') {
      const { right, bottom } = snapshot.safeArea;
      avoid.push(convert({ left: right - 34, top: bottom - 56, right: right + 20, bottom }));
    }
  } else {
    const m = FALLBACK[scene] || FALLBACK.feed;
    safe = { left: W * m.x, right: W * (1 - m.x), top: H * m.top, bottom: H * (1 - m.bottom) };
  }

  function halfWidth(y0: number, y1: number): number {
    let half = Math.min(middle - safe.left, safe.right - middle);
    for (const r of avoid) {
      if (r.bottom <= y0 || r.top >= y1) continue;
      if (r.left >= middle) half = Math.min(half, r.left - middle);
      else if (r.right <= middle) half = Math.min(half, middle - r.right);
      else half = 0;
    }
    return Math.max(0, half);
  }

  function band(y0: number, y1: number): Band {
    const half = halfWidth(y0, y1);
    return { left: middle - half, right: middle + half, width: half * 2 };
  }

  function place({ width, height = 96, y, minWidth = Math.min(width, 240), gap = 8 }: PlaceSpec): Rect {
    const h = Math.max(MIN_TAP, height);
    const need = Math.max(MIN_TAP, minWidth);
    const first = Math.max(safe.top, Math.min(y, safe.bottom - h));
    const room = (at: number) => halfWidth(at, at + h) * 2 - gap * 2;
    let at = first;
    if (room(first) < need) {
      for (let d = 8; d < H; d += 8) {
        const next = [first - d, first + d].find((v) => v >= safe.top && v + h <= safe.bottom && room(v) >= need);
        if (next !== undefined) {
          at = next;
          break;
        }
      }
    }
    const available = room(at);
    const w = Math.min(width, Math.max(MIN_TAP, available));
    return { x: middle - w / 2, y: at, width: w, height: h };
  }

  const within = (p: Point, r: Bounds) => p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
  const open = (p: Point) => within(p, safe) && !avoid.some((r) => within(p, r));
  return { safe, avoid, band, place, open };
}
