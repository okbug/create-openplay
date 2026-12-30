// 一张图看完六种视口：每种视口画 plan.mjs 里列出的几个时刻，存到 build/look.png。
import { createHost, paint, sheet } from './canvas.mjs';
import { openStage } from './stages.mjs';
import { check } from './check-layout.mjs';
import { VIEWS } from './views.mjs';
import { moments } from './plan.mjs';

const items = [];
const problems = [];
for (const [name, spec] of Object.entries(VIEWS)) {
  for (const moment of moments.filter((m) => m.scene === spec.scene)) {
    const host = createHost(name);
    moment.setup();
    const stage = openStage(spec.scene);
    stage.enter(host);
    moment.after?.(stage);
    items.push({ canvas: paint(host, stage), label: `${spec.label} · ${moment.name}` });
    problems.push(...check(stage, host).map((p) => `${spec.label} · ${moment.name}：${p}`));
    stage.leave();
  }
}
sheet(items, 'build/look.png');
console.log(`拼图已存到 build/look.png，共 ${items.length} 张`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
