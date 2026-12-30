import { open as openFeed } from '../app/scenes/feed.js';
import { open as openDetail } from '../app/scenes/detail.js';

export const openStage = (scene) => (scene === 'detail' ? openDetail() : openFeed());
