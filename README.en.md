# create-openplay

Scaffold a portrait Canvas 2D project for Douyin Xiaozhan (抖音小站), the interactive content format that runs inside Douyin's feed.

> Community project, not affiliated with Douyin or ByteDance.

[中文说明](README.md)

![Covers of the three templates](https://raw.githubusercontent.com/okbug/create-openplay/main/docs/templates.png)

```bash
npm create openplay@latest
```

Requires Node.js 22 or later. Prompts and docs are in Chinese, since the platform is.

- **Three playable templates (TypeScript by default, optional JS)**: `tap-arcade` (timing game), `scene-find` (hidden objects with clues), `choice-story` (branching story with endings). Generated in strict TypeScript (`src/` compiled to `app/` via `tsc`, zero bundler) by default; pass `--js` (or `<template>-js`) for zero-build JavaScript. Each is a full round, from the feed teaser to a result card.
- **Offline layout checks**: `npm run look` renders six viewports into one image without a browser, and fails on buttons that are too small, covered or overlapping.
- **Chinese font subsetting**: only the characters you use are shipped. The build fails if a glyph is missing.
- **Real tap self-tests**: `npm run selftest` drives the official simulator, with tap positions computed from your layout.
- **Promo video from source**: with `--promo`, render a 1080×1920, 60 fps video from the game's own code (needs FFmpeg).
- **Agent-ready**: every project includes `AGENTS.md`. Install the skill with `npx skills add okbug/create-openplay -g`.

Packaging and self-tests need Douyin's [official CLI](https://creator.douyin.com/doubridge/interact_bridge_cli/install.md). Its SDK files are not in this repository; `npm run sync-sdk` copies them from your local installation.

Friends: [LINUX DO](https://linux.do) community.

Code is [MIT](LICENSE). Bundled license texts cover the Noto Sans SC and Noto Serif SC fonts (SIL OFL 1.1).
