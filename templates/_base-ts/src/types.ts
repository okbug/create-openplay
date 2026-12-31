// 底座与各玩法模板共享的核心类型定义。

export type Scene = 'feed' | 'detail';
export type SoundCue = '' | 'tap' | 'good' | 'miss' | 'win';

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface SafeSnapshot {
  readonly safeArea: Bounds;
  readonly avoidAreas?: readonly Bounds[];
}

export interface Band {
  left: number;
  right: number;
  width: number;
}

export interface PlaceSpec {
  width: number;
  height?: number;
  y: number;
  minWidth?: number;
  gap?: number;
}

export interface View {
  readonly width: number;
  readonly height: number;
  readonly ratio: number;
  readonly scale: number;
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  toDesign(lx: number, ly: number): Point;
  toLogical(p: Point): Point;
  apply(ctx: CanvasRenderingContext2D): void;
}

export interface Area {
  readonly safe: Bounds;
  readonly avoid: Bounds[];
  band(y0: number, y1: number): Band;
  place(spec: PlaceSpec): Rect;
  open(p: Point): boolean;
}

export interface Host {
  readonly view: View;
  readonly area: Area;
  save(): void;
  redraw(): void;
  vibrate(): void;
}

export interface Target extends Rect {
  id: string;
  loose?: boolean;
}

export interface Mark extends Rect {
  id: string;
}

export interface Stage {
  enter(host: Host): void;
  leave(): void;
  targets(): Target[];
  marks(): Mark[];
  tap(id: string): '' | 'detail';
  update(dt: number): boolean | void;
  draw(ctx: CanvasRenderingContext2D, held: string): void;
}

export interface Progress<T> {
  read(): T;
  write(data: Partial<T>): void;
}
