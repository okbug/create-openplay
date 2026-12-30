# 选模板和改模板

## 怎么选

| 想做的东西 | 模板 | 信息流里玩到哪 | 主要改的文件 |
| --- | --- | --- | --- |
| 看准时机点一下、计分、闯关 | `tap-arcade` | 叠三层，之后进详情页 | `app/rules.js`、`app/stage.js` |
| 找东西、按线索推理、翻看几处 | `scene-find` | 第一间屋子找完 | `app/rooms.js`、`app/furniture.js` |
| 对话、选项、多个结局 | `choice-story` | 标了 `gate` 的那一段之前 | `app/script.js`、`app/stage.js` 里的画法 |

测验和性格测试从 `choice-story` 改：把好感换成分数，结局换成类型。

## 动手前先定四件事

1. 首屏哪个画面让人想伸手，第一下点哪里，马上看到什么。
2. 信息流里玩到哪一步停下，停下时那句话要让人想继续。
3. 一局一到三分钟，怎么结束，怎么重来。
4. 结果卡写什么，朋友看到后能怎么回应。

## 场景的约定

`createStage(scene)` 返回一个对象，信息流和详情页各建一个，共用模块里的同一局 `game`。

| 方法 | 说明 |
| --- | --- |
| `enter(host)` | 挂上场景。`host.area` 给安全区，`host.save()` 存档，`host.vibrate()` 振动 |
| `targets()` | 此刻能点的位置：`{ id, x, y, width, height, loose }`。靠前的优先，`loose` 表示大片区域 |
| `marks()` | 自检用来判断画面有没有变的位置。选只在操作后才变的地方 |
| `tap(id)` | 处理点按，返回 `'detail'` 请求进入详情页 |
| `update(dt)` | 推进动画，返回 `false` 表示可以停帧 |
| `draw(ctx, held)` | 画一帧，`held` 是正按着的 id |
| `leave()` | 离开时清理 |

底座目前只处理点按。详情页要拖动时，在 `app/main.js` 的几个 pointer 监听里自己接，信息流里仍然只用单击。

## 排版

- 坐标按 720×1560 设计。背景铺满 `host.view` 的四边，文字和按钮留在 `host.area` 里。
- `area.band(y0, y1)`：这段高度里居中且不被挡的最宽一条，给标题和卡片用。
- `area.place({ width, height, y, minWidth })`：给按钮找位置，原地放不下会上下挪。
- 正文不小于 28，按钮文字 34 以上。

## 存档

在 `stage.js` 的 `progress` 里改 `read` 和 `write`。只存跨局要用的东西，例如最好成绩。`write` 要能接受缺字段的旧存档。

## 改完要同步的

- `tools/plan.mjs`：`moments`（拼图）、`runs`（自检，每条最多 12 步）、`demo`（宣传片）
- `tools/rules.test.mjs`：规则的单测
- `drawCover()`：封面
