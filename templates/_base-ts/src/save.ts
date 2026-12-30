// 云存档。规则：先读成功才允许写；两次写入至少隔 3 秒；失败留着下次再写，不影响继续玩。
import type { Progress } from './types.js';

const GAP = 3200;
const LIMIT = 480 * 1024; // 字节

export interface ArchiveApi {
  loadArchive(): Promise<{ ok: boolean; code?: number; logid?: string; exist?: boolean; archive?: string | null }>;
  saveArchive(text: string): Promise<{ ok: boolean; code?: number; logid?: string }>;
}

export interface SaveClock {
  now(): number;
  later(fn: () => void, ms: number): unknown;
}

export interface SaveController {
  load(): Promise<void>;
  changed(): void;
  retry(): void;
}

/** progress.read() 返回要保存的完整数据，progress.write(data) 用读到的数据合并当前进度。 */
export function createSave<T>(
  progress: Progress<T>,
  api: ArchiveApi = dy,
  clock: SaveClock = { now: () => Date.now(), later: (fn, ms) => setTimeout(fn, ms) },
): SaveController {
  let loaded = false;
  let loading = false;
  let dirty = false;
  let busy = false;
  let waiting = false;
  let last = -Infinity;

  async function load(): Promise<void> {
    if (loaded || loading) return;
    loading = true;
    try {
      const got = await api.loadArchive();
      if (got && got.ok) {
        if (got.exist && got.archive) {
          try {
            progress.write(JSON.parse(got.archive) as Partial<T>);
          } catch (error) {
            console.warn('存档内容无法识别，按新玩家处理', error);
          }
        }
        loaded = true;
      } else {
        console.warn('读档失败', got && got.code, got && got.logid);
      }
    } catch (error) {
      console.warn('读档失败', error);
    }
    loading = false;
    if (loaded && dirty) void flush();
  }

  async function flush(): Promise<void> {
    if (!loaded || !dirty || busy || waiting) return;
    const wait = last + GAP - clock.now();
    if (wait > 0) {
      waiting = true;
      clock.later(() => {
        waiting = false;
        void flush();
      }, wait);
      return;
    }
    const text = JSON.stringify(progress.read());
    // 一个汉字占三个字节，按最坏情况估
    if (text.length * 3 > LIMIT) {
      dirty = false;
      console.warn('存档过大，没有保存');
      return;
    }
    busy = true;
    dirty = false;
    last = clock.now();
    let saved = false;
    try {
      const done = await api.saveArchive(text);
      saved = Boolean(done && done.ok);
      if (!saved) {
        dirty = true;
        console.warn('存档失败', done && done.code, done && done.logid);
      }
    } catch (error) {
      dirty = true;
      console.warn('存档失败', error);
    }
    busy = false;
    // 写入途中又有新变化就接着写。写失败的不在这里重试，等下次变化或回到前台
    if (dirty && saved) void flush();
  }

  return {
    load,
    changed() {
      dirty = true;
      if (loaded) void flush();
      else void load();
    },
    retry() {
      if (!loaded) void load();
      else void flush();
    },
  };
}
