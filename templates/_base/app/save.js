// 云存档。规则：先读成功才允许写；两次写入至少隔 3 秒；失败留着下次再写，不影响继续玩。
const GAP = 3200;
const LIMIT = 480 * 1024; // 字节

/** progress.read() 返回要保存的完整数据，progress.write(data) 用读到的数据合并当前进度。 */
export function createSave(progress, api = dy, clock = { now: () => Date.now(), later: (fn, ms) => setTimeout(fn, ms) }) {
  let loaded = false;
  let loading = false;
  let dirty = false;
  let busy = false;
  let waiting = false;
  let last = -Infinity;

  async function load() {
    if (loaded || loading) return;
    loading = true;
    try {
      const got = await api.loadArchive();
      if (got && got.ok) {
        if (got.exist && got.archive) {
          try {
            progress.write(JSON.parse(got.archive));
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
    if (loaded && dirty) flush();
  }

  async function flush() {
    if (!loaded || !dirty || busy || waiting) return;
    const wait = last + GAP - clock.now();
    if (wait > 0) {
      waiting = true;
      clock.later(() => {
        waiting = false;
        flush();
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
    if (dirty && saved) flush();
  }

  return {
    load,
    /** 数据变了就调用，多次调用会合并。 */
    changed() {
      dirty = true;
      if (loaded) flush();
      else load();
    },
    /** 回到前台时调用：重试没成功的读档和存档。 */
    retry() {
      if (!loaded) load();
      else flush();
    },
  };
}
