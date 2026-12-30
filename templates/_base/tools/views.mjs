// 六种视口。单位是逻辑像素，和 dy.watchSafeArea 的快照一致。
// feed 和 detail 量自官方模拟器；small、fold、tall 按同样的边距推算；bare 模拟拿不到快照的旧版本。
const feed = (w, h, top = 116) => ({
  safeArea: { left: 12, top, right: w - 12, bottom: h - 93 },
  avoidAreas: [{ left: w - 61, top: h - 405, right: w, bottom: h - 103 }],
});
const detail = (w, h) => ({ safeArea: { left: 20, top: 108, right: w - 20, bottom: h - 31 }, avoidAreas: [] });

export const VIEWS = {
  feed: { label: '信息流', width: 390, height: 761, scene: 'feed', snapshot: feed(390, 761) },
  detail: { label: '详情页', width: 390, height: 844, scene: 'detail', snapshot: detail(390, 844) },
  small: { label: '小屏', width: 360, height: 580, scene: 'feed', snapshot: feed(360, 580, 92) },
  fold: { label: '折叠屏', width: 768, height: 800, scene: 'feed', snapshot: feed(768, 800) },
  tall: { label: '长屏详情', width: 360, height: 820, scene: 'detail', snapshot: detail(360, 820) },
  bare: { label: '无快照', width: 390, height: 761, scene: 'feed', snapshot: null },
};
