// 只用于 npm run dev：在普通浏览器里模拟抖音小站的运行环境，不会打进作品包。
// 按公开的接口说明实现，行为以官方模拟器和真机为准。
(() => {
  const KEY = `openplay-dev:${document.title}`;
  const state = { visible: true, scene: 'feed', snapshot: null };
  const life = new Set();
  const areas = new Set();
  const tell = (type) => life.forEach((fn) => fn({ type, visible: state.visible, scene: state.scene }));
  const parent = (message) => window.parent.postMessage({ openplay: true, ...message }, location.origin);

  window.dy = Object.freeze({
    deferFeedReady: () => () => parent({ type: 'ready' }),
    async enterDetail() {
      parent({ type: 'enter-detail' });
    },
    onLifecycleChange(fn) {
      if (life.has(fn)) return;
      life.add(fn);
      fn({ type: 'init', visible: state.visible, scene: state.scene });
    },
    offLifecycleChange: (fn) => (fn ? life.delete(fn) : life.clear()),
    watchSafeArea(fn) {
      areas.add(fn);
      fn(state.snapshot);
      return { supportsChanges: true, unsubscribe: () => areas.delete(fn) };
    },
    getSafeArea: () => state.snapshot,
    refreshSafeArea: () => state.snapshot,
    async setBtnVisibility() {},
    async getLongArticleInfo() {
      return { aid: 'dev' };
    },
    async loadArchive() {
      const archive = localStorage.getItem(KEY);
      return { ok: true, code: 0, exist: archive !== null, archive, updateTime: null };
    },
    async saveArchive(text) {
      localStorage.setItem(KEY, text);
      return { ok: true, code: 0, updateTime: Date.now() };
    },
    vibrateShort() {
      parent({ type: 'vibrate' });
    },
  });

  // 信息流里同一处连点两下会被当成抖音的双击点赞，第二下到不了作品
  let last = { t: 0, x: 0, y: 0 };
  addEventListener(
    'pointerdown',
    (e) => {
      if (state.scene !== 'feed') return;
      const twice = e.timeStamp - last.t < 300 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 40;
      last = { t: twice ? 0 : e.timeStamp, x: e.clientX, y: e.clientY };
      if (twice) {
        e.stopImmediatePropagation();
        parent({ type: 'double-tap' });
      }
    },
    true,
  );

  // 外层页面用它切场景、换机型、模拟切后台
  window.__openplay = {
    set(next) {
      const type = 'scene' in next && next.scene !== state.scene ? 'scene' : 'visible' in next && next.visible !== state.visible ? (next.visible ? 'show' : 'hide') : '';
      Object.assign(state, next);
      if ('snapshot' in next) areas.forEach((fn) => fn(state.snapshot));
      if (type) tell(type);
    },
    clear: () => localStorage.removeItem(KEY),
  };
  // 首次加载时外层页面可能已经选好了场景
  const start = window.parent !== window && window.parent.__openplayStart;
  if (start) Object.assign(state, start());
})();
