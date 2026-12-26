import assert from 'node:assert/strict';
import { apply, cloneState, solved, validate } from '../public/js/cube-engine.js';
import { solveForKid } from '../public/js/beginner-solver.js';
import {
  SYMPTOM_CARDS,
  applyVirtualRepair,
  describePosVi,
  diagnoseCube,
  physicalFlipEdge,
  physicalSwapEdges,
  physicalTwistCorner,
} from '../public/js/cube-doctor.js';

function assertNoJargonOrAnh(text, ctx) {
  assert.ok(!/(^|[^a-zà-ỹ])anh([^a-zà-ỹ]|$)/i.test(text), `Forbidden pronoun "anh" in ${ctx}: ${text}`);
  assert.ok(!/\b(DFR|UFR|UFL|UBR|UBL|CMLL|LSE|EOLR)\b/.test(text), `Adult jargon in ${ctx}: ${text}`);
}

// 1. Healthy states: solved + 10 scrambles + rotated cube
{
  const h0 = diagnoseCube(solved());
  assert.equal(h0.status, 'healthy');
  assert.equal(h0.solvable, true);
  assert.equal(h0.issues.length, 0);

  const scrambles = [
    "R U R' U'",
    "F R U' R' D2 B L'",
    "L2 D F' R2 B U' R D'",
    "U2 R' F2 L B' D R2 U",
    "B2 L U' D' F R2 B' U2",
    "R D' F2 U L2 B R' U'",
    "D2 F' L' U2 R B2 D' L",
    "U' R2 F D B' L2 U R'",
    "F2 U' B2 L D' R' F U2",
    "y R U' F2 D L' y'",
  ];
  for (const seq of scrambles) {
    const s = apply(solved(), seq);
    const d = diagnoseCube(s);
    assert.equal(d.status, 'healthy', `Scramble "${seq}" must diagnose healthy`);
    assert.equal(d.solvable, true);
  }
  console.log('✓ Test 1: solved() + 10 valid scrambles (incl. rotated) diagnose healthy');
}

// 2. All 11 impossible physical orbits: (tw in 0..2, flip in 0..1, parity in 0..1) != (0,0,0)
{
  let count = 0;
  for (let tw = 0; tw < 3; tw++) {
    for (let flip = 0; flip < 2; flip++) {
      for (let par = 0; par < 2; par++) {
        if (tw === 0 && flip === 0 && par === 0) continue;
        const s = apply(solved(), "R U' F2 D L' B2 R' U");
        if (par === 1) physicalSwapEdges(s, [0, 1, 1], [1, 1, 0]);
        if (flip === 1) physicalFlipEdge(s, [0, 1, -1]);
        // tw=1 needs CCW (-1) physical twist; tw=2 needs CW (+1) physical twist
        if (tw === 1) physicalTwistCorner(s, [1, 1, 1], -1);
        else if (tw === 2) physicalTwistCorner(s, [-1, 1, 1], 1);

        const d = diagnoseCube(s);
        assert.equal(d.status, 'disassembled', `Orbit (${tw},${flip},${par}) must be disassembled`);
        assert.equal(d.solvable, false);
        assert.equal(d.canVirtualRepair, true);
        const codes = new Set(d.issues.map((i) => i.code));
        assert.equal(codes.has('corner-twist'), tw !== 0, `Orbit (${tw},${flip},${par}) corner-twist mismatch`);
        assert.equal(codes.has('edge-flip'), flip !== 0, `Orbit (${tw},${flip},${par}) edge-flip mismatch`);
        assert.equal(codes.has('parity-swap'), par !== 0, `Orbit (${tw},${flip},${par}) parity-swap mismatch`);

        const rep = applyVirtualRepair(s, d);
        assert.equal(rep.ok, true, `Virtual repair failed on orbit (${tw},${flip},${par}): ${rep.error}`);
        assert.equal(validate(rep.state).ok, true, `Repaired cube must validate ok on orbit (${tw},${flip},${par})`);
        assert.equal(diagnoseCube(rep.state).solvable, true);
        const solvedRes = solveForKid(rep.state);
        assert.equal(solvedRes.ok, true, `solveForKid must succeed on repaired orbit (${tw},${flip},${par})`);
        count++;
      }
    }
  }
  assert.equal(count, 11);
  console.log('✓ Test 2: All 11 impossible physical orbits detected accurately & virtually repaired to solvable');
}

// 3. Pinpoint accuracy on clean solved cube
{
  // Single twisted corner CW at [1,1,1] => tw%3=2 => repairDir must be -1 (CCW)
  const sTw = physicalTwistCorner(solved(), [1, 1, 1], 1);
  const dTw = diagnoseCube(sTw);
  assert.equal(dTw.issues.length, 1);
  assert.equal(dTw.issues[0].code, 'corner-twist');
  assert.deepEqual(dTw.issues[0].positions[0], [1, 1, 1]);
  assert.equal(dTw.issues[0].repair.dir, -1);

  // Single flipped edge at [0,1,1]
  const sFl = physicalFlipEdge(solved(), [0, 1, 1]);
  const dFl = diagnoseCube(sFl);
  assert.equal(dFl.issues.length, 1);
  assert.equal(dFl.issues[0].code, 'edge-flip');
  assert.deepEqual(dFl.issues[0].positions[0], [0, 1, 1]);

  // Two swapped edges [0,1,1] <-> [0,1,-1]
  const sSw = physicalSwapEdges(solved(), [0, 1, 1], [0, 1, -1]);
  const dSw = diagnoseCube(sSw);
  assert.equal(dSw.issues.length, 1);
  assert.equal(dSw.issues[0].code, 'parity-swap');
  const posSet = new Set(dSw.issues[0].positions.map((p) => p.join()));
  assert.ok(posSet.has('0,1,1') && posSet.has('0,1,-1'));
  console.log('✓ Test 3: Pinpoint coordinates & exact CW/CCW twist direction verified');
}

// 4. Center cap errors (opposite swap & chirality swap)
{
  // Swap Y <-> W centers (Wait: checkCenters checks opposite pairs; swapping Y<->W keeps opposite pair Y<->W valid but flips chirality!)
  const sChir = solved();
  const cY = sChir.find((t) => t.p.join() === '0,1,0');
  const cW = sChir.find((t) => t.p.join() === '0,-1,0');
  [cY.c, cW.c] = [cW.c, cY.c];
  const dChir = diagnoseCube(sChir);
  assert.equal(dChir.status, 'center-error');
  assert.equal(dChir.issues[0].code, 'center-swap');

  // Swap U(Y) <-> F(G) centers (breaks opposite pairs!)
  const sOpp = solved();
  const cU = sOpp.find((t) => t.p.join() === '0,1,0');
  const cF = sOpp.find((t) => t.p.join() === '0,0,1');
  [cU.c, cF.c] = [cF.c, cU.c];
  const dOpp = diagnoseCube(sOpp);
  assert.equal(dOpp.status, 'center-error');
  assert.equal(dOpp.issues[0].code, 'center-swap');
  console.log('✓ Test 4: Center cap errors (chirality & opposite pair) verified');
}

// 5. Missing sticker, wrong counts, impossible piece, duplicate piece
{
  const sMiss = solved();
  sMiss.find((t) => t.p.join() === '1,1,1').c = 'X';
  assert.equal(diagnoseCube(sMiss).status, 'incomplete');

  const sCnt = solved();
  sCnt.find((t) => t.p.join() === '1,1,1' && t.n[1] === 1).c = 'W';
  const dCnt = diagnoseCube(sCnt);
  assert.equal(dCnt.status, 'sticker-error');
  assert.ok(dCnt.issues.some((i) => i.code === 'wrong-count'));

  const sImp = solved();
  // Swap G on [1,1,1] (Y,G,O) with W on [1,-1,1] (W,G,O) -> [1,1,1] becomes (Y,W,O) impossible!
  const a = sImp.find((t) => t.p.join() === '1,1,1' && t.n[2] === 1);
  const b = sImp.find((t) => t.p.join() === '1,-1,1' && t.n[1] === -1);
  [a.c, b.c] = [b.c, a.c];
  assert.ok(diagnoseCube(sImp).issues.some((i) => i.code === 'impossible-piece'));

  const sDup = solved();
  const u = sDup.find((t) => t.p.join() === '0,1,1' && t.n[2] === 1);
  const d = sDup.find((t) => t.p.join() === '0,-1,-1' && t.n[2] === -1);
  [u.c, d.c] = [d.c, u.c];
  assert.ok(diagnoseCube(sDup).issues.some((i) => i.code === 'duplicate-piece'));
  console.log('✓ Test 5: Incomplete, wrong-count, impossible-piece, and duplicate-piece verified');
}

// 6. Rotated valid cube with single twisted corner repairs cleanly via applyVirtualRepair
{
  const sRot = apply(solved(), 'y');
  physicalTwistCorner(sRot, [1, 1, 1], 1);
  const dRot = diagnoseCube(sRot);
  assert.equal(dRot.status, 'disassembled');
  const repRot = applyVirtualRepair(sRot, dRot);
  assert.equal(repRot.ok, true);
  assert.equal(diagnoseCube(repRot.state).solvable, true);
  console.log('✓ Test 6: Rotated cube diagnosis & virtual repair verified');
}

// 7. Symptom cards hygiene & inline SVGs + describePosVi
{
  assert.equal(SYMPTOM_CARDS.length, 5);
  for (const card of SYMPTOM_CARDS) {
    assert.ok(card.id && card.title && card.verdict && card.cause && card.steps.length >= 2 && card.safetyTip);
    assert.match(card.svg, /^<svg\b[^>]*viewBox="[^"]+"[^>]*>[\s\S]*<\/svg>$/);
    assert.ok(!/(<image|src=|href=)/i.test(card.svg));
    assertNoJargonOrAnh(card.title, card.id);
    assertNoJargonOrAnh(card.subtitle, card.id);
    assertNoJargonOrAnh(card.verdict, card.id);
    assertNoJargonOrAnh(card.cause, card.id);
    assertNoJargonOrAnh(card.safetyTip, card.id);
    card.steps.forEach((st, idx) => assertNoJargonOrAnh(st, `${card.id}.steps[${idx}]`));
  }
  assert.equal(describePosVi([1, 1, 1]), 'Góc trên – trước – phải');
  assert.equal(describePosVi([0, 1, 1]), 'Cạnh trên – trước');
  assert.equal(describePosVi([0, 1, 0]), 'Ô giữa mặt trên');
  console.log('✓ Test 7: 5 SYMPTOM_CARDS (inline SVG, zero jargon, zero "anh") & describePosVi verified');
}

// Keep unused cloneState import clean check
assert.equal(cloneState(solved()).length, 54);
console.log('ALL DOCTOR TESTS PASSED!');
