/**
 * Xuất toàn bộ danh sách câu đọc hướng dẫn dưới dạng JSON (single source of truth).
 */
import { MOVE_INFO } from '../public/js/cube-engine.js';
import { STEPS } from '../public/js/lessons.js';
import { buildVoiceItems } from '../public/js/speech-text.js';

const items = buildVoiceItems(STEPS, MOVE_INFO).map(({ id, text }) => ({ id, text }));
process.stdout.write(JSON.stringify(items, null, 2));
