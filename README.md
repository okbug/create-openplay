# create-openplay

一条命令生成能打包、能自检、AI Agent 看得懂的抖音小站互动内容工程。

> 社区项目，与抖音官方无关。通过这里的检查不代表平台审核一定通过。

[English](README.en.md)

![三套模板的封面：叠方块、找东西、互动剧情](https://raw.githubusercontent.com/okbug/create-openplay/main/docs/templates.png)

## 开始

需要 Node.js 22 以上。

```bash
npm create openplay@latest
```

按提示填目录名、标题和模板，然后：

```bash
cd my-game
npm install
npm run fonts:setup   # 首次使用：下载开源中文字体，约 43 MB，全机只需一次
npm run dev           # 浏览器试玩，可切信息流和详情页，叠加抖音的遮挡参考线
```

npm 上还没有发布时，可以直接用仓库：

```bash
git clone https://github.com/okbug/create-openplay.git
cd create-openplay && npm install && npm run build
node dist/cli.js ../my-game --title "一笼都别歪"
```

## 三套模板

| 模板 | 玩法 | 从哪里改（默认 TS / `--js`） |
| --- | --- | --- |
| `tap-arcade` | 轻挑战、卡点计分：看准了再点，叠满 12 层 | `src/rules.ts` / `app/rules.js` |
| `scene-find` | 场景寻物、线索推理：三间屋子，每间四处可翻 | `src/rooms.ts` / `app/rooms.js` |
| `choice-story` | 互动剧情、选择分支：对话、选项和三个结局 | `src/script.ts` / `app/script.js` |

每套**默认生成 TypeScript 版**（严格类型检查，`src/` 由 `tsc` 直接编译为标准 ESM 到 `app/`，不依赖打包器），如需零构建 JavaScript 版传 `--js` 或 `<模板>-js`。每套都能玩完一整局：信息流里先玩一段，进详情页接着同一局，最后是一张适合截图的结果卡。图形用代码画，音效用代码合成，没有外部素材。

## 生成的工程能做什么

```bash
npm run look       # 不开浏览器，把六种视口画成一张图，并检查按钮大小、遮挡和重叠
npm run build      # 裁字 + 单测 + 封面 + 拼图 + 官方 check 和 pack
npm run selftest   # 在官方模拟器里真实点一遍，几条用例并行
npm run promo      # 生成时加了 --promo 才有：用作品源码渲染 1080×1920、60 帧的宣传片
```

![找东西模板在不同视口下的拼图](https://raw.githubusercontent.com/okbug/create-openplay/main/docs/look.jpg)

- **裁字**：只保留作品里用到的字，两份字体一共 90 到 150 KB。缺字体或缺字时直接失败，不会带着方框出包。
- **自检**：点按坐标从场景里算出来，改了排版不用改用例。
- **给 AI 用**：工程里带 `AGENTS.md`，写明了改哪里和硬红线。

| 命令 | 开源字体 | [官方 CLI](https://creator.douyin.com/doubridge/interact_bridge_cli/install.md) | FFmpeg |
| --- | --- | --- | --- |
| `dev` | | | |
| `look`、`test` | 需要 | | |
| `build`、`selftest` | 需要 | 需要 | |
| `promo` | 需要 | | 需要 |

## 给 AI Agent

非交互一行生成：

```bash
# 默认生成 TypeScript 工程
npm create openplay@latest my-game -- --template scene-find --title "东西都去哪了" --sync-sdk --json
# 如需零构建 JavaScript 版本，加上 --js（或使用 --template scene-find-js）
npm create openplay@latest my-game -- --template scene-find --js --title "东西都去哪了" --sync-sdk --json
```

安装配套 Skill，之后直接说「帮我做一个抖音小站的反应小游戏」：

```bash
npx skills add okbug/create-openplay -g
```

它只管选模板、写玩法和本地检查。平台规范、上传和投稿交给官方的 `douyin-interact-bridge-skill`，两个一起装。

## 常见问题

**字体下载失败。** 脚本会自动重试。一直不行时自己下载思源黑体和思源宋体的可变字体，用环境变量 `OPENPLAY_FONT_SANS`、`OPENPLAY_FONT_SERIF` 指过去。

**没有官方 CLI 能用吗？** 能试玩、看图和跑单测，不能打包和自检。

**官方 SDK 在哪里？** 不在这个仓库里。`npm run sync-sdk` 从你本机的官方 CLI 复制到工程，并已写进 `.gitignore`，不要提交到公开仓库。

## 开发

```bash
npm test               # 命令行和模板内容，几秒
npm run test:pack      # 从安装包开始走一遍，需要联网
npm run check-origin   # 和官方模板比对，确认没有带进官方代码，需要官方 CLI
```

改了模板之后，请生成一个工程跑完 `build` 和 `selftest`，并看一眼 `build/look.png`。

## 友情链接

- [LINUX DO](https://linux.do) 社区

## 授权

代码为 [MIT](LICENSE)。字体为思源黑体和思源宋体，SIL OFL 1.1，授权文本随工程附带。抖音及相关名称归其权利人所有。
