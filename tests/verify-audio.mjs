import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MOVE_INFO } from '../public/js/cube-engine.js';
import { STEPS } from '../public/js/lessons.js';
import { STEPS_8355 } from '../public/js/lessons-8355.js';
import { STEPS_ROUX } from '../public/js/lessons-roux.js';
import { buildVoiceItems, normalizeSpeechText } from '../public/js/speech-text.js';

const audioDir = path.resolve('public/audio');
const manifestPath = path.join(audioDir, 'manifest.json');
assert.ok(fs.existsSync(manifestPath), 'Missing public/audio/manifest.json');

const tmpFiles = fs.readdirSync(audioDir).filter((fn) => fn.endsWith('.tmp.mp3'));
assert.equal(tmpFiles.length, 0, `Found stale temporary MP3 files: ${tmpFiles.join(', ')}`);

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
const allItems = buildVoiceItems([...STEPS, ...STEPS_8355, ...STEPS_ROUX], MOVE_INFO);
const referenced = new Set();

function verifyMp3File(filename, context) {
  const fullPath = path.join(audioDir, filename);
  assert.ok(fs.existsSync(fullPath), `Missing MP3 file ${filename} for ${context}`);
  const buf = fs.readFileSync(fullPath);
  assert.ok(buf.length > 500, `MP3 file ${filename} is too small (${buf.length} B)`);
  const isID3 = buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33;
  const isSync = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
  assert.ok(isID3 || isSync, `File ${filename} does not start with valid MP3 header`);
  referenced.add(filename);
}

for (const item of allItems) {
  assert.ok(manifest[item.id], `Missing manifest entry for clipId "${item.id}"`);
  verifyMp3File(manifest[item.id], `clipId "${item.id}"`);
}

for (const [clipId, filename] of Object.entries(manifest)) {
  verifyMp3File(filename, `manifest entry "${clipId}"`);
}

let totalBytes = 0;
for (const fn of referenced) {
  totalBytes += fs.statSync(path.join(audioDir, fn)).size;
}
assert.ok(totalBytes < 18 * 1024 * 1024, `Audio directory exceeds 18 MB (${totalBytes} B)`);

// Spot-check normalizeSpeechText preserves Vietnamese words and removes emojis
const sample = normalizeSpeechText('🌼 Bạn phải đưa trắng lên trước: F · P · F\' (3x3) → Làm đủ 6/6!');
assert.ok(!/[\p{Extended_Pictographic}]/u.test(sample), 'Normalized text must not contain emojis');
for (const word of ['Bạn', 'phải', 'đưa', 'trắng', 'trước', 'Làm']) {
  assert.ok(sample.includes(word), `Expected Vietnamese word "${word}" preserved in "${sample}"`);
}
assert.ok(sample.includes('Ép'), `Expected F normalized to Ép in "${sample}"`);
assert.ok(sample.includes('Pê'), `Expected P normalized to Pê in "${sample}"`);
assert.ok(sample.includes('ba nhân ba'), `Expected 3x3 normalized in "${sample}"`);

// Spot-check M / M' / M2 rules while preserving Vietnamese words starting with M
const sampleM = normalizeSpeechText("Mình chọn Màu Mặt Mẹo: xoay M · M' · M2 để đưa cạnh lên!");
for (const word of ['Mình', 'Màu', 'Mặt', 'Mẹo']) {
  assert.ok(sampleM.includes(word), `Expected Vietnamese word "${word}" preserved in "${sampleM}"`);
}
assert.ok(sampleM.includes('Mờ phẩy'), `Expected M' normalized to Mờ phẩy in "${sampleM}"`);
assert.ok(sampleM.includes('Mờ hai vòng'), `Expected M2 normalized to Mờ hai vòng in "${sampleM}"`);
assert.ok(/(?<!\p{L})Mờ(?!\s+(phẩy|hai))/u.test(sampleM), `Expected standalone M normalized to Mờ in "${sampleM}"`);

console.log(
  `✓ Audio manifest verified: ${allItems.length}/${allItems.length} clips (100% MP3 coverage, 0 pending browser TTS), ${referenced.size} unique valid MP3 files, ${(totalBytes / 1024).toFixed(1)} KB (${(totalBytes / (1024 * 1024)).toFixed(2)} MB)`
);
console.log('✓ normalizeSpeechText verified cleanly');
