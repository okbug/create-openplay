# {{TITLE}}

抖音小站互动内容（TypeScript 版），由 [create-openplay](https://github.com/okbug/create-openplay) 生成。需要 Node.js 22 以上。

```bash
npm install
npm run fonts:setup   # 首次使用：下载开源中文字体，全机只需一次
npm run dev           # 启动 tsc --watch + 浏览器试玩
```

出包和自检需要[抖音小站官方 CLI](https://creator.douyin.com/doubridge/interact_bridge_cli/install.md)：

```bash
npm run typecheck     # 严格类型检查
npm run build         # 编译 + 出 {{SLUG}}.zip，顺便看 build/look.png 和 cover.png
npm run selftest      # 模拟器里真实点一遍
```

改玩法从 `src/rules.ts` 和 `src/stage.ts` 开始（编译产物自动写入 `app/`），约定和注意事项见 [AGENTS.md](AGENTS.md)。

上传、手机预览和投稿用官方 CLI：

```bash
douyin-interact-bridge-cli upload app --title "作品标题" --cover cover.png
```

## 授权

字体为思源黑体和思源宋体，SIL OFL 1.1，授权文本在 `app/fonts/`，发布时一起保留。
`app/douyin-interact-bridge-sdk.js` 和 `app/.dy/` 归抖音所有，不要放进公开仓库。
