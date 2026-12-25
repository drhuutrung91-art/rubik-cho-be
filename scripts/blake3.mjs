/**
 * Pure JavaScript BLAKE3 hash (zero dependencies, 32-byte digest).
 * Spec: https://github.com/BLAKE3-team/BLAKE3-specs/blob/master/blake3.pdf
 */

const IV = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);

const MSG_PERMUTATION = [2, 6, 3, 10, 7, 0, 4, 13, 1, 11, 12, 5, 9, 14, 15, 8];

const CHUNK_START = 1;
const CHUNK_END = 2;
const PARENT = 4;
const ROOT = 8;
const CHUNK_LEN = 1024;
const BLOCK_LEN = 64;

const encoder = new TextEncoder();

function rotr(x, n) {
  return ((x >>> n) | (x << (32 - n))) >>> 0;
}

function g(state, a, b, c, d, mx, my) {
  state[a] = (state[a] + state[b] + mx) >>> 0;
  state[d] = rotr(state[d] ^ state[a], 16);
  state[c] = (state[c] + state[d]) >>> 0;
  state[b] = rotr(state[b] ^ state[c], 12);
  state[a] = (state[a] + state[b] + my) >>> 0;
  state[d] = rotr(state[d] ^ state[a], 8);
  state[c] = (state[c] + state[d]) >>> 0;
  state[b] = rotr(state[b] ^ state[c], 7);
}

function roundFn(state, m) {
  // Columns
  g(state, 0, 4, 8, 12, m[0], m[1]);
  g(state, 1, 5, 9, 13, m[2], m[3]);
  g(state, 2, 6, 10, 14, m[4], m[5]);
  g(state, 3, 7, 11, 15, m[6], m[7]);
  // Diagonals
  g(state, 0, 5, 10, 15, m[8], m[9]);
  g(state, 1, 6, 11, 12, m[10], m[11]);
  g(state, 2, 7, 8, 13, m[12], m[13]);
  g(state, 3, 4, 9, 14, m[14], m[15]);
}

function permute(m) {
  const next = new Uint32Array(16);
  for (let i = 0; i < 16; i++) next[i] = m[MSG_PERMUTATION[i]];
  return next;
}

function compress(cv, blockWords, counter, blockLen, flags) {
  const state = new Uint32Array(16);
  for (let i = 0; i < 8; i++) state[i] = cv[i];
  state[8] = IV[0];
  state[9] = IV[1];
  state[10] = IV[2];
  state[11] = IV[3];
  state[12] = counter >>> 0;
  state[13] = Math.floor(counter / 0x100000000) >>> 0;
  state[14] = blockLen >>> 0;
  state[15] = flags >>> 0;

  let m = blockWords;
  for (let r = 0; r < 7; r++) {
    roundFn(state, m);
    if (r < 6) m = permute(m);
  }
  for (let i = 0; i < 8; i++) {
    state[i] = (state[i] ^ state[i + 8]) >>> 0;
    state[i + 8] = (state[i + 8] ^ cv[i]) >>> 0;
  }
  return state;
}

function wordsFromBlock(bytes, offset, len) {
  const words = new Uint32Array(16);
  for (let i = 0; i < len; i++) {
    const wordIdx = i >>> 2;
    const shift = (i & 3) * 8;
    words[wordIdx] = (words[wordIdx] | (bytes[offset + i] << shift)) >>> 0;
  }
  return words;
}

function parentBlock(leftCV, rightCV) {
  const bw = new Uint32Array(16);
  bw.set(leftCV, 0);
  bw.set(rightCV, 8);
  return bw;
}

function toBytes(input) {
  if (typeof input === 'string') return encoder.encode(input);
  if (input instanceof Uint8Array) return input;
  return new Uint8Array(input);
}

export function blake3(input) {
  const bytes = toBytes(input);
  const cvStack = [];
  let chunkCounter = 0;
  let pos = 0;

  // Xử lý các chunk đầy 1024 byte trước chunk cuối
  while (bytes.length - pos > CHUNK_LEN) {
    let cv = IV;
    for (let b = 0; b < 16; b++) {
      const flags = (b === 0 ? CHUNK_START : 0) | (b === 15 ? CHUNK_END : 0);
      const bw = wordsFromBlock(bytes, pos + b * BLOCK_LEN, BLOCK_LEN);
      cv = compress(cv, bw, chunkCounter, BLOCK_LEN, flags).slice(0, 8);
    }
    chunkCounter++;
    let totalChunks = chunkCounter;
    while ((totalChunks & 1) === 0) {
      const left = cvStack.pop();
      cv = compress(IV, parentBlock(left, cv), 0, BLOCK_LEN, PARENT).slice(0, 8);
      totalChunks >>>= 1;
    }
    cvStack.push(cv);
    pos += CHUNK_LEN;
  }

  // Xử lý chunk cuối (0..1024 byte)
  const rem = bytes.length - pos;
  const numBlocks = Math.max(1, Math.ceil(rem / BLOCK_LEN));
  let cv = IV;
  let output = null;
  for (let b = 0; b < numBlocks; b++) {
    const bOff = pos + b * BLOCK_LEN;
    const bLen = Math.min(BLOCK_LEN, bytes.length - bOff);
    const flags = (b === 0 ? CHUNK_START : 0) | (b === numBlocks - 1 ? CHUNK_END : 0);
    const bw = wordsFromBlock(bytes, bOff, bLen);
    if (b < numBlocks - 1) {
      cv = compress(cv, bw, chunkCounter, bLen, flags).slice(0, 8);
    } else {
      output = { cv, bw, counter: chunkCounter, bLen, flags };
    }
  }

  // Gộp cây Merkle còn lại trên stack
  while (cvStack.length > 0) {
    const rightCV = compress(output.cv, output.bw, output.counter, output.bLen, output.flags).slice(0, 8);
    const leftCV = cvStack.pop();
    output = { cv: IV, bw: parentBlock(leftCV, rightCV), counter: 0, bLen: BLOCK_LEN, flags: PARENT };
  }

  // Xuất root hash 32 byte (little-endian)
  const rootWords = compress(output.cv, output.bw, output.counter, output.bLen, output.flags | ROOT);
  const out = new Uint8Array(32);
  const view = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) {
    view.setUint32(i * 4, rootWords[i], true);
  }
  return out;
}

export function blake3Hex(input) {
  const bytes = blake3(input);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}
