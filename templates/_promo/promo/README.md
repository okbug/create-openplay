# 宣传片

用作品的真实代码逐帧渲染，1080×1920、60 帧，带游戏原生音效。需要 [FFmpeg](https://ffmpeg.org/download.html)。

```bash
npm run promo -- frames   # 只出关键帧 out/frames.png，改分镜时用
npm run promo             # 出成片 out/promo.mp4
```

- `script.mjs`：开头、字幕、片尾和背景音乐，每个作品都要自己改
- `tools/plan.mjs` 里的 `demo`：片子里演哪几步
- 背景音乐要自己准备，确认有授权
