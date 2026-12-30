// 全部关卡内容：换故事只改这个文件，再到 src/furniture.ts 里给新家具画个样子。
// 每间屋子四处可以翻，answer 是藏东西的那一处，线索要能推出它。
export type SpotId = 'shoes' | 'coat' | 'bucket' | 'mat' | 'lamp' | 'sofa' | 'tv' | 'table' | 'fridge' | 'sink' | 'cabinet' | 'microwave';
export type ItemName = '钥匙' | '耳机' | '手机';

export interface Spot {
  id: SpotId;
  name: string;
  empty?: string;
}

export interface Room {
  name: string;
  item: ItemName;
  clue: string;
  answer: SpotId;
  found: string;
  spots: readonly Spot[];
}

export const INTRO = '还有五分钟出门';

export const ROOMS: readonly Room[] = [
  {
    name: '玄关',
    item: '钥匙',
    clue: '昨晚下着雨，一进门先收了伞，手里还攥着钥匙。',
    answer: 'bucket',
    found: '钥匙掉在伞桶底下了',
    spots: [
      { id: 'shoes', name: '鞋柜', empty: '只有鞋，和一只落单的袜子' },
      { id: 'coat', name: '外套', empty: '口袋里是上周的小票' },
      { id: 'bucket', name: '伞桶' },
      { id: 'mat', name: '地垫', empty: '掀开一看，全是灰' },
    ],
  },
  {
    name: '客厅',
    item: '耳机',
    clue: '看着电影睡着了，醒来时整个人歪在一边。',
    answer: 'sofa',
    found: '耳机卡在沙发缝里',
    spots: [
      { id: 'lamp', name: '落地灯', empty: '灯罩里只有一只小飞虫' },
      { id: 'sofa', name: '沙发' },
      { id: 'tv', name: '电视柜', empty: '遥控器倒是找到了三个' },
      { id: 'table', name: '茶几', empty: '半杯水，一包拆开的薯片' },
    ],
  },
  {
    name: '厨房',
    item: '手机',
    clue: '早上一边热牛奶一边回消息，叮的一声就走开了。',
    answer: 'microwave',
    found: '手机和牛奶一起，在微波炉旁边',
    spots: [
      { id: 'fridge', name: '冰箱', empty: '凉飕飕的，什么也没有' },
      { id: 'sink', name: '水槽', empty: '还好没有掉在这里' },
      { id: 'cabinet', name: '橱柜', empty: '翻出一包去年的挂面' },
      { id: 'microwave', name: '微波炉' },
    ],
  },
];
