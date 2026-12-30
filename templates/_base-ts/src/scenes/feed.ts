import { createStage } from '../stage.js';
import type { Stage } from '../types.js';

export const open = (): Stage => createStage('feed');
