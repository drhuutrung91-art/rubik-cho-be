import assert from 'node:assert/strict';
import { blake3Hex } from '../scripts/blake3.mjs';

const ABC_EXPECTED = '6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85';
assert.equal(blake3Hex('abc'), ABC_EXPECTED, 'BLAKE3("abc") mismatch');
console.log('✓ BLAKE3("abc") verified');

// Official test vectors from https://github.com/BLAKE3-team/BLAKE3/blob/master/test_vectors/test_vectors.json
const VECTORS = [
  [0, 'af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262'],
  [1, '2d3adedff11b61f14c886e35afa036736dcd87a74d27b5c1510225d0f592e213'],
  [63, 'e9bc37a594daad83be9470df7f7b3798297c3d834ce80ba85d6e207627b7db7b'],
  [64, '4eed7141ea4a5cd4b788606bd23f46e212af9cacebacdc7d1f4c6dc7f2511b98'],
  [65, 'de1e5fa0be70df6d2be8fffd0e99ceaa8eb6e8c93a63f2d8d1c30ecb6b263dee'],
  [1024, '42214739f095a406f3fc83deb889744ac00df831c10daa55189b5d121c855af7'],
  [1025, 'd00278ae47eb27b34faecf67b4fe263f82d5412916c1ffd97c8cb7fb814b8444'],
  [2048, 'e776b6028c7cd22a4d0ba182a8bf62205d2ef576467e838ed6f2529b85fba24a'],
  [2049, '5f4d72f40d7a5f82b15ca2b2e44b1de3c2ef86c426c95c1af0b6879522563030'],
  [4096, '015094013f57a5277b59d8475c0501042c0b642e531b0a1c8f58d2163229e969'],
  [102400, 'bc3e3d41a1146b069abffad3c0d44860cf664390afce4d9661f7902e7943e085'],
];

for (const [len, expected] of VECTORS) {
  const input = Uint8Array.from({ length: len }, (_, i) => i % 251);
  const actual = blake3Hex(input);
  assert.equal(actual, expected, `BLAKE3 mismatch for input_len=${len}`);
  console.log(`✓ BLAKE3 input_len=${len} verified`);
}
console.log(`ALL ${VECTORS.length + 1} BLAKE3 TEST VECTORS PASSED!`);
