// 能算出来的排版问题直接报错，不靠人眼：按钮太小、被抖音界面挡住、互相重叠。
import { MIN_TAP } from '../app/layout.js';

export function check(stage, host) {
  const { area } = host;
  const out = [];
  const list = stage.targets();
  for (const t of list) {
    if (t.width < MIN_TAP - 0.5 || t.height < MIN_TAP - 0.5) out.push(`「${t.id}」只有 ${Math.round(t.width)}×${Math.round(t.height)}，小于 88`);
    const corners = [
      [t.x + 2, t.y + 2],
      [t.x + t.width - 2, t.y + 2],
      [t.x + 2, t.y + t.height - 2],
      [t.x + t.width - 2, t.y + t.height - 2],
      [t.x + t.width / 2, t.y + t.height / 2],
    ];
    // 大片的玩法区允许边角被挡，只要求中心能点
    const points = t.loose ? corners.slice(4) : corners;
    if (points.some(([x, y]) => !area.open({ x, y }))) out.push(`「${t.id}」被抖音界面挡住`);
  }
  const solid = list.filter((t) => !t.loose);
  solid.forEach((a, i) =>
    solid.slice(i + 1).forEach((b) => {
      const dx = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const dy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      if (dx > 1 && dy > 1) out.push(`「${a.id}」和「${b.id}」叠在一起`);
    }),
  );
  return out;
}
