/**
 * Xuất toàn bộ danh sách câu đọc hướng dẫn dưới dạng JSON (single source of truth).
 */
import { MOVE_INFO } from '../public/js/cube-engine.js';
import { STEPS } from '../public/js/lessons.js';
import { STEPS_8355 } from '../public/js/lessons-8355.js';
import { STEPS_ROUX } from '../public/js/lessons-roux.js';
import { buildVoiceItems } from '../public/js/speech-text.js';

const items = buildVoiceItems([...STEPS, ...STEPS_8355, ...STEPS_ROUX], MOVE_INFO).map(({ id, text }) => ({ id, text }));
process.stdout.write(JSON.stringify(items, null, 2));
