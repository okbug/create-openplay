// 详情页入口，按需下载。只在详情页用到的大素材从这里引入，不要放进 main.ts。
import { createStage } from '../stage.js';
import type { Stage } from '../types.js';

export const open = (): Stage => createStage('detail');
