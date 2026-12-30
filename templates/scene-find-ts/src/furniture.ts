// 家具和小物件，全部用图形画。每件都画在 200×200 的格子里，中心是 (0, 0)，脚底在 y = 90。
import { box, line, oval, poly } from './draw.js';
import type { ItemName, SpotId } from './rooms.js';

const EDGE = '#3a2a22';
type Painter = (c: CanvasRenderingContext2D) => void;

const PUT: Record<SpotId, Painter> = {
  shoes(c) {
    box(c, -88, -40, 176, 130, 10, '#c98d5b', EDGE);
    line(c, [[0, -40], [0, 90]], EDGE);
    oval(c, -14, 26, 6, 6, EDGE);
    oval(c, 14, 26, 6, 6, EDGE);
    box(c, -70, -66, 58, 24, 12, '#e46f4e', EDGE);
    box(c, 6, -66, 58, 24, 12, '#5b8fb8', EDGE);
  },
  coat(c) {
    line(c, [[0, -95], [0, -70]], EDGE, 6);
    poly(c, [[-30, -72], [30, -72], [78, -30], [62, 0], [44, -14], [48, 90], [-48, 90], [-44, -14], [-62, 0], [-78, -30]], '#55708f', EDGE);
    line(c, [[0, -70], [0, 88]], EDGE);
    box(c, -38, 24, 26, 30, 4, '#44597a', EDGE, 3);
    box(c, 12, 24, 26, 30, 4, '#44597a', EDGE, 3);
  },
  bucket(c) {
    line(c, [[-14, 0], [-34, -88]], '#d9534f', 14);
    line(c, [[16, 0], [32, -76]], '#3f8f7a', 14);
    poly(c, [[-54, -6], [54, -6], [42, 90], [-42, 90]], '#8fb8c4', EDGE);
    line(c, [[-50, 26], [50, 26]], '#6d98a6', 6);
  },
  mat(c) {
    poly(c, [[-74, 30], [74, 30], [96, 90], [-96, 90]], '#a8623f', EDGE);
    line(c, [[-62, 46], [62, 46]], '#e3b887', 5);
    line(c, [[-76, 74], [76, 74]], '#e3b887', 5);
  },
  lamp(c) {
    line(c, [[0, -40], [0, 84]], EDGE, 8);
    box(c, -40, 78, 80, 12, 6, EDGE);
    poly(c, [[-34, -95], [34, -95], [62, -36], [-62, -36]], '#ffd98a', EDGE);
  },
  sofa(c) {
    box(c, -84, -40, 168, 96, 24, '#d9775a', EDGE);
    box(c, -96, 0, 40, 80, 18, '#c4644a', EDGE);
    box(c, 56, 0, 40, 80, 18, '#c4644a', EDGE);
    box(c, -58, 20, 116, 50, 12, '#e8917a', EDGE);
    box(c, -46, -26, 48, 44, 10, '#ffd98a', EDGE);
    line(c, [[-70, 80], [-70, 90]], EDGE, 8);
    line(c, [[70, 80], [70, 90]], EDGE, 8);
  },
  tv(c) {
    box(c, -78, -82, 156, 96, 10, '#28323f', EDGE);
    poly(c, [[-60, -66], [-10, -66], [-46, -2], [-60, -2]], '#3d4c5f');
    box(c, -92, 30, 184, 60, 8, '#c98d5b', EDGE);
    line(c, [[0, 30], [0, 90]], EDGE);
    line(c, [[0, 14], [0, 30]], EDGE, 10);
  },
  table(c) {
    line(c, [[-66, 20], [-74, 90]], EDGE, 10);
    line(c, [[66, 20], [74, 90]], EDGE, 10);
    box(c, -92, 4, 184, 24, 10, '#b97c4c', EDGE);
    box(c, -52, -38, 32, 42, 6, '#bfe0e6', EDGE);
    poly(c, [[10, -46], [58, -40], [52, 4], [14, 4]], '#ffb35c', EDGE);
  },
  fridge(c) {
    box(c, -58, -96, 116, 186, 14, '#dfe9ea', EDGE);
    line(c, [[-58, -30], [58, -30]], EDGE);
    line(c, [[-38, -74], [-38, -48]], EDGE, 7);
    line(c, [[-38, -10], [-38, 30]], EDGE, 7);
  },
  sink(c) {
    c.beginPath();
    c.arc(0, -44, 30, Math.PI, 0);
    c.strokeStyle = '#8898a5';
    c.lineWidth = 12;
    c.stroke();
    line(c, [[-30, -44], [-30, -4]], '#8898a5', 12);
    box(c, -90, -6, 180, 28, 8, '#cfd9de', EDGE);
    box(c, -78, 22, 156, 68, 6, '#7aa694', EDGE);
    line(c, [[0, 22], [0, 90]], EDGE);
  },
  cabinet(c) {
    box(c, -86, -78, 172, 168, 8, '#7aa694', EDGE);
    line(c, [[0, -78], [0, 90]], EDGE);
    box(c, -72, -62, 58, 136, 6, '', '#5c8576', 4);
    box(c, 14, -62, 58, 136, 6, '', '#5c8576', 4);
    oval(c, -16, 6, 6, 6, EDGE);
    oval(c, 16, 6, 6, 6, EDGE);
  },
  microwave(c) {
    box(c, -90, -44, 180, 108, 12, '#4a5663', EDGE);
    box(c, -76, -30, 112, 80, 8, '#ffcf7a', EDGE);
    oval(c, 62, -14, 9, 9, '#cfd9de');
    oval(c, 62, 14, 9, 9, '#cfd9de');
    oval(c, 62, 42, 9, 9, '#e46f4e');
    box(c, -96, 64, 192, 26, 6, '#c98d5b', EDGE);
  },
};

export function furniture(c: CanvasRenderingContext2D, id: SpotId): void {
  PUT[id](c);
}

const ITEM: Record<ItemName, Painter> = {
  钥匙(c) {
    oval(c, -24, 0, 22, 22, '#ffd45c', EDGE, 5);
    oval(c, -24, 0, 8, 8, EDGE);
    line(c, [[-2, 0], [46, 0]], EDGE, 16);
    line(c, [[-2, 0], [44, 0]], '#ffd45c', 8);
    line(c, [[26, 0], [26, 18]], EDGE, 8);
    line(c, [[40, 0], [40, 18]], EDGE, 8);
  },
  耳机(c) {
    c.beginPath();
    c.arc(0, 4, 32, Math.PI, 0);
    c.strokeStyle = EDGE;
    c.lineWidth = 9;
    c.stroke();
    box(c, -44, 0, 22, 34, 9, '#e46f4e', EDGE);
    box(c, 22, 0, 22, 34, 9, '#e46f4e', EDGE);
  },
  手机(c) {
    box(c, -24, -42, 48, 84, 10, '#28323f', EDGE, 5);
    box(c, -17, -32, 34, 58, 4, '#7fd0e8');
  },
};

export function item(c: CanvasRenderingContext2D, name: ItemName): void {
  ITEM[name](c);
}
