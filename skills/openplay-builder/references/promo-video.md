# 用作品源码渲染宣传片

工程要在生成时带 `--promo`。已有工程没有 `promo/` 的，另外生成一个带 `--promo` 的同模板工程，把 `promo/` 拷过来，再给 `package.json` 加上 `"promo": "node promo/render.mjs"`。

1. 改 `tools/plan.mjs` 的 `demo`：片子里演哪几步。`until` 可以等到准确的时机再点，`before` 和 `wait` 控制停顿。
2. 改 `promo/script.mjs`：字幕、片尾、背景音乐。模板里的字幕是通用的，每个作品都要重写。
3. `npm run promo -- frames`，看 `promo/out/frames.png`：字幕有没有压住关键画面，前两秒能不能看懂在玩什么。
4. `npm run promo`，出 `promo/out/promo.mp4`。

注意：

- 字幕用完整字体单独裁剪，不要改成用 `app/fonts/` 里的字体，那里只有作品用到的字。
- 随机数是固定的，同一份代码每次渲染结果相同。
- 默认只有游戏音效。背景音乐由用户提供并确认授权。
- 时长建议 15 到 25 秒，节奏由 `demo` 的停顿决定。
