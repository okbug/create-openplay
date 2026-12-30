# {{TITLE}}

抖音小站互动内容，由 create-openplay 的 `{{TEMPLATE}}` 模板生成。界面全部画在一块 Canvas 上，没有 DOM 界面。

## 命令

- `npm run dev`：浏览器试玩，可切信息流和详情页，改完自动刷新
- `npm test`：规则和底座的单测，外加随机试玩（在两个场景之间乱点乱切）
- `npm run look`：不开浏览器，把六种视口画成一张 `build/look.png`，并检查按钮大小、遮挡和重叠
- `npm run build`：裁字、单测、封面、拼图、官方 check 和 pack，出 `{{SLUG}}.zip`
- `npm run selftest`：在官方模拟器里真实点按；单跑一条用 `npm run selftest -- play`
- `npm run fonts:setup`、`npm run sync-sdk`：首次使用时下载字体、同步官方 SDK

## 改哪里

- `app/rules.js`：规则和文案，不碰画布，Node 可以直接测。关卡和台词可能单独放在 `rooms.js` 或 `script.js`
- `app/stage.js`：画面和操作，信息流和详情页共用同一局
- `tools/plan.mjs`：拼图要看的时刻、自检要点的步骤。换了玩法要一起改
- `app/title.js`：作品名
- `app/main.js`、`app/layout.js`、`app/save.js` 和其余 `tools/`：底座，一般不用改

场景要提供这些方法：`enter(host)`、`leave()`、`update(dt)`、`draw(ctx, held)`、`targets()`、`marks()`、`tap(id)`。
`tap` 返回 `'detail'` 表示请求进入详情页。`update` 返回 `false` 表示画面静止，可以停掉逐帧重画，之后用 `host.redraw()` 唤醒。

## 硬红线

1. 只用 Canvas 2D：没有 DOM 界面、CSS 排版、Worker 和 `ctx.clip()`。要裁切就先画到离屏画布。
2. 信息流只用单击，不做滑动、长按和连点。同一处接连点两下，第二下会被抖音当成双击点赞。
3. 所有能点的位置都写进 `targets()`，画面、命中和自检用同一份坐标。用 `area.place()` 给按钮找位置，不要写死坐标。
4. 按钮不小于 88×88，不进抖音的点赞栏。`npm run look` 会检查。
5. 点一下的结果不能取决于动画播到哪里，否则玩家误触，自检也会时好时坏。
6. 除画布、触摸、生命周期、安全区和云存档外，`dy` 的接口调用前先判断存在，失败时仍能玩。
7. 声音在首次点按后才播放。素材全部放在包内，不访问外部网络。图片用 JPG 或 PNG，声音用 MP3，字体用 TTF。
8. 改过文案要重新 `npm run build`。报缺字时换个说法，不要跳过检查。
9. 官方 SDK 文件不提交到公开仓库。不删 `.douyin-interact-bridge-cli/`，里面有上传记录。
10. 玩家随时会从详情页退回信息流。每个阶段（包括结算）在两个场景里都要能画、有地方可点。
11. 上传和投稿都要用户同意。每个作品只能投稿一次，投稿前必须在手机抖音里试玩过。
