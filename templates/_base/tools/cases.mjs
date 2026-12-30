// 按 plan.mjs 的步骤生成官方模拟器的触控用例。坐标从场景的 targets() 算出来，改排版后不用手改。
import fs from 'node:fs';
import path from 'node:path';
import { BUILD } from './canvas.mjs';
import { drive } from './drive.mjs';
import { runs } from './plan.mjs';

const round = (n) => Math.round(n * 10000) / 10000;

export function writeCases() {
  return Object.entries(runs).map(([name, run]) => {
    if (run.steps.length > 12) throw new Error(`用例 ${name} 有 ${run.steps.length} 步，官方上限是 12 步，请拆开`);
    run.setup?.();
    const steps = [];
    drive(run.steps, {
      visit({ step, index, id, target, point, stage, host }) {
        const { width, height } = host.spec;
        const at = host.view.toLogical(point);
        const base = {
          id: `${name}-${index + 1}`,
          name: step.note || `点「${id}」`,
          scene: step.scene,
          canvas_point: { x: round(at.x / width), y: round(at.y / height) },
          gesture: { type: 'tap' },
        };
        if (step.goes) {
          steps.push({ ...base, expect: { scene: step.goes } });
          return;
        }
        const watched = step.watch ? stage.marks().find((m) => m.id === step.watch) : target;
        if (!watched) throw new Error(`用例 ${name} 第 ${index + 1} 步要看的「${step.watch}」不在 marks() 里`);
        const a = host.view.toLogical({ x: watched.x, y: watched.y });
        const b = host.view.toLogical({ x: watched.x + watched.width, y: watched.y + watched.height });
        const left = Math.max(0, a.x / width);
        const top = Math.max(0, a.y / height);
        steps.push({
          ...base,
          expect: {
            region_change: {
              x: round(left),
              y: round(top),
              width: round(Math.min(1, b.x / width) - left),
              height: round(Math.min(1, b.y / height) - top),
              min_fraction: step.change ?? 0.01,
            },
          },
        });
      },
    });
    const file = path.join(BUILD, `${name}-case.json`);
    fs.writeFileSync(file, JSON.stringify({ steps }, null, 2));
    return { name, file };
  });
}
