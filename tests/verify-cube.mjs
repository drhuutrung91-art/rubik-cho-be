import assert from 'node:assert/strict';
import {
  COL,
  FN,
  MOVE_INFO,
  MV,
  apply,
  cloneState,
  expand,
  inv,
  invM,
  isSolved,
  moves,
  relink,
  shown,
  solved,
  toks,
  validate,
} from '../public/js/cube-engine.js';
import { METHOD_COMPARISON, PRACTICE_TIPS, STEPS, SUNE_U } from '../public/js/lessons.js';

function stickerAt(s, p, n) {
  return s.find((t) => t.p[0] === p[0] && t.p[1] === p[1] && t.p[2] === p[2] && t.n[0] === n[0] && t.n[1] === n[1] && t.n[2] === n[2]);
}

function colorOnFace(s, faceNormal) {
  return s.filter((t) => t.n[0] === faceNormal[0] && t.n[1] === faceNormal[1] && t.n[2] === faceNormal[2]);
}

function checkWhiteCross(s) {
  const downEdges = [
    [0, -1, 1],
    [0, -1, -1],
    [1, -1, 0],
    [-1, -1, 0],
  ];
  for (const p of downEdges) {
    assert.equal(stickerAt(s, p, [0, -1, 0]).c, 'W', `Bottom edge ${p} must be white`);
    const sideN = [p[0], 0, p[2]];
    const center = stickerAt(s, sideN, sideN);
    const edgeSide = stickerAt(s, p, sideN);
    assert.equal(edgeSide.c, center.c, `Side color of edge ${p} must match center ${center.c}`);
  }
}

function checkBottomLayer(s) {
  checkWhiteCross(s);
  for (const t of s.filter((x) => x.p[1] === -1)) {
    const center = stickerAt(s, t.n, t.n);
    assert.equal(t.c, center.c, `Bottom layer sticker at ${t.p}/${t.n} should match center ${center.c}`);
  }
}

function checkF2L(s) {
  checkBottomLayer(s);
  for (const t of s.filter((x) => x.p[1] === 0)) {
    const center = stickerAt(s, t.n, t.n);
    assert.equal(t.c, center.c, `Middle layer sticker at ${t.p}/${t.n} should match center ${center.c}`);
  }
}

function checkYellowCross(s) {
  checkF2L(s);
  const upEdges = [
    [0, 1, 1],
    [0, 1, -1],
    [1, 1, 0],
    [-1, 1, 0],
  ];
  for (const p of upEdges) {
    assert.equal(stickerAt(s, p, [0, 1, 0]).c, 'Y', `Top edge ${p} must be yellow`);
  }
}

function checkYellowCrossMatched(s) {
  checkYellowCross(s);
  const upEdges = [
    [0, 1, 1],
    [0, 1, -1],
    [1, 1, 0],
    [-1, 1, 0],
  ];
  for (const p of upEdges) {
    const sideN = [p[0], 0, p[2]];
    assert.equal(
      stickerAt(s, p, sideN).c,
      stickerAt(s, sideN, sideN).c,
      `Side color of top edge ${p} must match center`
    );
  }
}

function checkCornersPositioned(s) {
  checkYellowCrossMatched(s);
  const topCorners = [
    [1, 1, 1],
    [1, 1, -1],
    [-1, 1, 1],
    [-1, 1, -1],
  ];
  for (const p of topCorners) {
    const st = s.filter((t) => t.p[0] === p[0] && t.p[1] === p[1] && t.p[2] === p[2]);
    const colors = st.map((t) => t.c).sort().join('');
    const homeColors = st.map((t) => stickerAt(s, t.n, t.n).c).sort().join('');
    assert.equal(colors, homeColors, `Corner ${p} must sit in its matching room`);
  }
}

function checkYellowFace(s) {
  checkF2L(s);
  for (const t of colorOnFace(s, [0, 1, 0])) {
    assert.equal(t.c, 'Y', `Top sticker ${t.p} must be yellow`);
  }
}

// 1. Solved state sanity
const base = solved();
assert.equal(base.length, 54, 'Solved cube must have 54 stickers');
for (const c of 'YWGBOR') {
  assert.equal(base.filter((t) => t.c === c).length, 9, `Color ${c} must appear 9 times`);
}
assert.equal(validate(base).ok, true, 'Solved cube must validate ok');
assert.equal(isSolved(base), true, 'Solved cube must pass isSolved');
console.log('✓ Test 1: solved() has 54 stickers, 9 per color, valid & solved');

// 2. Move inverses
const allBasic = Object.keys(MV).flatMap((k) => [k, `${k}'`, `${k}2`]);
for (const m of allBasic) {
  const s = apply(solved(), `${m} ${invM(m)}`);
  assert.equal(isSolved(s), true, `Move ${m} followed by ${invM(m)} must return solved`);
}
console.log(`✓ Test 2: All ${allBasic.length} move/inverse pairs cancel cleanly`);

// 3. P x 6, T x 6, M slice direction & identities, and shown() masks 5/9/10/11
assert.equal(isSolved(apply(solved(), 'P P P P P P')), true, 'P x 6 must be solved');
assert.equal(isSolved(apply(solved(), 'T T T T T T')), true, 'T x 6 must be solved');
assert.equal(isSolved(apply(solved(), 'M M M M')), true, 'M x 4 must be solved');
assert.equal(isSolved(apply(solved(), "M M'")), true, "M M' must be solved");
assert.equal(isSolved(apply(solved(), 'M2 M2')), true, 'M2 M2 must be solved');
{
  const sM = apply(solved(), 'M');
  const sL = apply(solved(), 'L');
  assert.equal(stickerAt(sM, [0, 0, 1], [0, 0, 1]).c, 'Y', 'M must pull U center down to F');
  assert.equal(stickerAt(sL, [-1, 0, 1], [0, 0, 1]).c, 'Y', 'L must pull top-front-left down to F');
  assert.equal(stickerAt(sM, [0, 1, 0], [0, 1, 0]).c, 'B', 'M must bring B center up to U');
  for (const tok of ['M', "M'", 'M2']) {
    assert.ok(MOVE_INFO[tok], `Missing MOVE_INFO for ${tok}`);
  }
}
{
  const s = solved();
  assert.equal(s.filter((t) => shown(t, 5, true)).length, 42, 'mask 5: F2L (34) + 4 yellow cross edges (8) = 42 stickers');
  assert.equal(s.filter((t) => shown(t, 9, true)).length, 18, 'mask 9: 6 centers + left wall minus L center (12) = 18 stickers');
  assert.equal(s.filter((t) => shown(t, 10, true)).length, 30, 'mask 10: 6 centers + left & right walls minus L/R centers (24) = 30 stickers');
  assert.equal(s.filter((t) => shown(t, 11, true)).length, 42, 'mask 11: mask 10 (30) + 4 top corners (12) = 42 stickers');
  for (const m of [5, 9, 10, 11]) {
    assert.equal(s.filter((t) => shown(t, m, false)).length, 54, `mask ${m} with greyOn=false must show all 54`);
  }
}
console.log('✓ Test 3: P × 6, T × 6, M slice direction/inverses, and masks 5/9/10/11 verified');

// 4. Verify every token in every lesson exists in MOVE_INFO and MV, and verify every case mathematically
let verifiedCases = 0;
for (const step of STEPS) {
  if (!step.cases || !step.cases.length) continue;
  for (const cas of step.cases) {
    const tokens = [];
    for (const [mv] of cas.segs) {
      for (const tok of toks(mv)) {
        assert.ok(MOVE_INFO[tok], `Missing MOVE_INFO for token "${tok}" in step ${step.id} case "${cas.name}"`);
        for (const m of expand(tok)) {
          assert.ok(MV[m[0]], `Invalid expanded move "${m}" in step ${step.id} case "${cas.name}"`);
        }
        tokens.push(tok);
      }
    }
    const sol = moves(tokens.join(' ')).join(' ');
    let st;
    if (cas.setup != null) {
      st = apply(solved(), cas.setup);
    } else {
      st = apply(solved(), step.Y);
      if (!step.demo) apply(st, inv(sol));
    }
    if (step.demo) {
      // Demo starts solved
      assert.equal(isSolved(st), true);
      if (cas.name.includes('P × 6')) {
        apply(st, sol);
        assert.equal(isSolved(st), true, 'Demo P × 6 must finish solved');
      }
      verifiedCases++;
      continue;
    }
    apply(st, sol);
    if (step.id === '1') checkWhiteCross(st);
    else if (step.id === '2') checkBottomLayer(st);
    else if (step.id === '3') {
      assert.ok(!tokens.includes('y') && !tokens.includes("y'"), `Step 3 case "${cas.name}" must not need cube rotation y`);
      checkF2L(st);
    } else if (step.id === '4') checkYellowCross(st);
    else if (step.id === '5') checkYellowCrossMatched(st);
    else if (step.id === '6') checkCornersPositioned(st);
    else if (step.id === '7') assert.equal(isSolved(st), true, `Step 7 case "${cas.name}" must solve full cube`);
    verifiedCases++;
  }
}
assert.equal(SUNE_U, "R U R' U R U2 R' U");
assert.equal(METHOD_COMPARISON.length, 3, 'METHOD_COMPARISON must have 3 methods');
assert.deepEqual(METHOD_COMPARISON.map((m) => m.id), ['7step', '8355', 'roux']);
assert.equal(PRACTICE_TIPS.length, 2, 'PRACTICE_TIPS must have 2 tips');
const jargonRe = /\b(DFR|UFR|UFL|UBR|UBL|CMLL|LSE|EOLR|F2L|OLL|PLL)\b/;
const anhRe = /(^|[^a-zà-ỹ])anh([^a-zà-ỹ]|$)/i;
for (const m of METHOD_COMPARISON) {
  const txt = `${m.badge} ${m.name} ${m.formulas} ${m.strength} ${m.bestFor}`;
  assert.ok(!jargonRe.test(txt), `Jargon in METHOD_COMPARISON.${m.id}: ${txt}`);
  assert.ok(!anhRe.test(txt), `Forbidden pronoun in METHOD_COMPARISON.${m.id}: ${txt}`);
}
for (const tip of PRACTICE_TIPS) {
  const txt = `${tip.title} ${tip.desc}`;
  assert.ok(!jargonRe.test(txt), `Jargon in PRACTICE_TIPS: ${txt}`);
  assert.ok(!anhRe.test(txt), `Forbidden pronoun in PRACTICE_TIPS: ${txt}`);
}
console.log(`✓ Test 4: All ${verifiedCases} lesson cases (J Perm LBL Steps 1–7) + METHOD_COMPARISON + PRACTICE_TIPS verified`);

// 5. Validation error tests
{
  const s = solved();
  s.find((t) => t.p.join() === '1,1,1').c = 'X';
  assert.equal(validate(s).ok, false, 'Must reject uncolored sticker');
}
{
  const s = solved();
  s.find((t) => t.c === 'Y' && t.p.join() === '1,1,1').c = 'W';
  assert.equal(validate(s).ok, false, 'Must reject wrong color count');
}
{
  // Impossible piece: two white stickers on same corner
  const s = solved();
  const c1 = s.find((t) => t.p.join() === '1,1,1' && t.n.join() === '0,1,0');
  const c2 = s.find((t) => t.p.join() === '1,-1,1' && t.n.join() === '0,-1,0');
  [c1.c, c2.c] = [c2.c, c1.c];
  assert.equal(validate(s).ok, false, 'Must reject impossible piece colors');
}
{
  // Duplicate corner (swap two stickers between identical orientation? Actually swap a single corner twist)
  const s = solved();
  const st = s.filter((t) => t.p.join() === '1,1,1');
  const cols = st.map((t) => t.c);
  st[0].c = cols[1];
  st[1].c = cols[2];
  st[2].c = cols[0];
  assert.equal(validate(s).ok, false, 'Must reject single twisted corner');
}
{
  // Single flipped edge
  const s = solved();
  const st = s.filter((t) => t.p.join() === '0,1,1');
  [st[0].c, st[1].c] = [st[1].c, st[0].c];
  assert.equal(validate(s).ok, false, 'Must reject single flipped edge');
}
{
  // Swapped pair of edges (odd parity)
  const s = solved();
  const e1 = s.filter((t) => t.p.join() === '0,1,1');
  const e2 = s.filter((t) => t.p.join() === '0,1,-1');
  const u1 = e1.find((t) => t.n[1] === 1);
  const f1 = e1.find((t) => t.n[2] === 1);
  const u2 = e2.find((t) => t.n[1] === 1);
  const b2 = e2.find((t) => t.n[2] === -1);
  [u1.c, u2.c] = [u2.c, u1.c];
  [f1.c, b2.c] = [b2.c, f1.c];
  assert.equal(validate(s).ok, false, 'Must reject swapped pair parity');
}
{
  // Duplicate piece: swap whole stickers of two different corners' same colors? Wait: test by cloning one valid scramble and checking relink
  const scr = apply(solved(), "R U' F2 D L' B2 R' U F' D2 L");
  assert.equal(validate(scr).ok, true, 'Valid scramble must pass validate');
  assert.equal(relink(cloneState(scr)).ok, true, 'Valid scramble must pass relink');
}
{
  // Duplicate piece explicitly: copy corner [1,1,1] colors to [1,1,-1] and vice versa? No, swap colors keeping count 9:
  // Easy duplicate test: 2 identical corner sets -> break counts unless we replace another pair, so test counts=9 + duplicate edge!
  const s = solved();
  // U-F (Y,G) and U-B (Y,B) + D-F (W,G) and D-B (W,B): swap G<->B on U-F? No, swap G on U-F with B on D-B:
  // U-F becomes (Y,B) [dup of U-B], D-B becomes (W,G) [dup of D-F]! Counts all remain 9!
  const ufSide = s.find((t) => t.p.join() === '0,1,1' && t.n.join() === '0,0,1');
  const dbSide = s.find((t) => t.p.join() === '0,-1,-1' && t.n.join() === '0,0,-1');
  [ufSide.c, dbSide.c] = [dbSide.c, ufSide.c];
  const res = validate(s);
  assert.equal(res.ok, false, 'Must reject duplicate edge piece');
  assert.match(res.msg, /hai lần/, 'Duplicate piece error should mention duplicate');
}
console.log('✓ Test 5: validate() rejects all 7 invalid cube states and accepts valid scrambles');

// Ensure Step 6 center/bottom orientation check with COL/FN imported cleanly
assert.equal(COL.U, 'Y');
assert.deepEqual(FN.F, [0, 0, 1]);
console.log('ALL TESTS PASSED!');
