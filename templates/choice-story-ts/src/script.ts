// 全部台词和走向：换故事只改这个文件。
export type PartId = 'start' | 'ask' | 'close' | 'honest' | 'lie' | 'quiet' | 'bridge' | 'last';
export type DialogueLine = readonly [speaker: string, text: string];

export interface StoryChoice {
  readonly text: string;
  readonly to: PartId;
  readonly warm: number;
}

export interface StoryPart {
  readonly lines: readonly DialogueLine[];
  readonly choices?: readonly StoryChoice[];
  readonly to?: PartId;
  readonly gate?: boolean;
  readonly finish?: boolean;
}

export interface Ending {
  readonly id: string;
  readonly least: number;
  readonly name: string;
  readonly line: string;
}

export const NARRATOR = '旁白';
export const FIRST: PartId = 'start';

export const SCRIPT: Record<PartId, StoryPart> = {
  start: {
    lines: [
      [NARRATOR, '末班地铁，车厢里只剩两个人。'],
      [NARRATOR, '身边的座位上，有一本摊开的旧笔记本。'],
      [NARRATOR, '最后一行写着：「今天也没敢开口。」'],
    ],
    choices: [
      { text: '这是你的本子吗？', to: 'ask', warm: 1 },
      { text: '先合上，放回原处', to: 'close', warm: 0 },
    ],
  },
  ask: {
    lines: [
      ['她', '啊……是我的。'],
      ['她', '你看到了？'],
    ],
    choices: [
      { text: '看到最后一句了', to: 'honest', warm: 1 },
      { text: '没有，刚捡起来', to: 'lie', warm: 0 },
    ],
  },
  close: {
    lines: [
      [NARRATOR, '你刚合上，对面的人就抬起了头。'],
      ['她', '谢谢。很多人会先翻一翻。'],
    ],
    to: 'quiet',
  },
  honest: {
    gate: true,
    lines: [
      ['她', '其实我每天都坐这一班。'],
      ['她', '想跟一个人打招呼，写了半年，还是没说。'],
    ],
    choices: [
      { text: '那今天算开口了', to: 'bridge', warm: 1 },
      { text: '写下来也挺好的', to: 'bridge', warm: 0 },
    ],
  },
  lie: {
    gate: true,
    lines: [
      ['她', '那就好。'],
      [NARRATOR, '她把本子抱得很紧。车厢安静了两站。'],
    ],
    choices: [
      { text: '对不起，其实我看到了', to: 'honest', warm: 1 },
      { text: '低头看手机', to: 'bridge', warm: -1 },
    ],
  },
  quiet: {
    gate: true,
    lines: [
      [NARRATOR, '她把本子收进包里，又拿了出来。'],
      ['她', '你猜，我写的是谁？'],
    ],
    choices: [
      { text: '每天同一班车的人', to: 'bridge', warm: 1 },
      { text: '不猜了，怕猜错', to: 'bridge', warm: 0 },
    ],
  },
  bridge: {
    lines: [
      [NARRATOR, '广播响了：前方到站，终点站。'],
      [NARRATOR, '她撕下一页，写了几个字，折好。'],
    ],
    choices: [
      { text: '伸手接过来', to: 'last', warm: 1 },
      { text: '提醒她别落下东西', to: 'last', warm: 0 },
    ],
  },
  last: {
    finish: true,
    lines: [[NARRATOR, '车门打开，站台上的风吹了进来。']],
  },
};

/** 从上往下找，好感达到 least 就是这个结局。最后一个要兜底。 */
export const ENDINGS: readonly Ending[] = [
  { id: 'same', least: 3, name: '同一班车', line: '纸上写着：「明天也坐这一班吧。」' },
  { id: 'wave', least: 1, name: '下次再聊', line: '走出很远，她回头朝你挥了挥手。' },
  { id: 'miss', least: -9, name: '坐过了站', line: '等你抬起头，对面已经没有人了。' },
];
