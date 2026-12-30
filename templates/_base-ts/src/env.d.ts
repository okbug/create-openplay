// 本脚手架用到的精简宿主全局声明（社区原创，避免与同步到 app/.dy/ 的官方声明冲突）。
// 需要调用更多宿主能力时，先运行 npm run sync-sdk 对照 app/.dy/dy.d.ts 补齐并在调用前判空。

export {};

interface OpenPlayBox {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

interface OpenPlaySafeSnapshot {
  readonly safeArea: OpenPlayBox;
  readonly avoidAreas?: readonly OpenPlayBox[];
}

interface OpenPlayLifecycle {
  readonly type: 'init' | 'show' | 'hide' | 'scene';
  readonly visible: boolean;
  readonly scene?: 'feed' | 'detail' | null;
}

interface OpenPlayArchiveReply {
  readonly ok: boolean;
  readonly code?: number;
  readonly logid?: string;
  readonly exist?: boolean;
  readonly archive?: string | null;
}

interface OpenPlayHostApi {
  deferFeedReady(): () => void;
  enterDetail(): Promise<void> | void;
  onLifecycleChange(handler: (state: OpenPlayLifecycle) => void): void;
  watchSafeArea(handler: (snapshot: OpenPlaySafeSnapshot | null) => void): {
    readonly supportsChanges?: boolean;
    unsubscribe?(): void;
  };
  refreshSafeArea(): OpenPlaySafeSnapshot | null;
  loadArchive(): Promise<OpenPlayArchiveReply>;
  saveArchive(payload: string): Promise<OpenPlayArchiveReply>;
  loadFont?(fontPath: string): string | null;
  vibrateShort?(options?: Record<string, unknown>): void;
  setPreferredFramesPerSecond?(fps: number): void;
}

declare global {
  const dy: OpenPlayHostApi;
}
