// 宣传片的分镜：只管节奏和大字，玩的部分照 tools/plan.mjs 里的 demo 真实地演一遍。
// 每个作品都要自己改这里。开头两秒要让人看懂在玩什么，字幕一次不超过 12 个字。
import { TITLE } from '../app/title.js';

export default {
  hook: { seconds: 1.8 }, // 开头用作品封面，画法在 stage.js 的 drawCover()
  // from、to 是进入玩法之后的秒数
  captions: [
    { from: 0.2, to: 3.2, text: '点一下就能玩' },
    { from: 4, to: 8, text: '没你想的那么简单' },
    { from: 9, to: 13, text: '你能走到哪一步？' },
  ],
  outro: { seconds: 2.6, title: TITLE, line: '点进来，自己试一次' },
  // 背景音乐自己准备，确认有授权。填相对 promo/ 的路径，留空就只有游戏音效
  music: '',
  musicVolume: 0.35,
};
