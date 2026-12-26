import assert from 'node:assert/strict';
import {
  COL,
  FN,
  MV,
  STD,
  apply,
  cloneState,
  isSolved,
  moves,
  qOf,
  relink,
  rot,
  solved,
} from '../public/js/cube-engine.js';
import { solveForKid } from '../public/js/beginner-solver.js';
import { STEPS } from '../public/js/lessons.js';
import { STEPS_8355 } from '../public/js/lessons-8355.js';
import { STEPS_ROUX } from '../public/js/lessons-roux.js';
import { computeArrowTransforms, resolveSwipeMove } from '../public/js/swipe-math.js';
import { computeSpotlight, generateStepPractice } from '../public/js/step-practice.js';
import { RESCUE_MOVES, computeRescueUndo } from '../public/js/rescue-helper.js';
import {
  CameraScanner,
  SCAN_INSTRUCTIONS,
  SCAN_ORDER,
  classifyScannedGrid,
  labDist,
  rgbToLab,
} from '../public/js/camera-scan.js';
import {
  CUBE_SKINS,
  getDailyQuestsForDate,
  getTodayKey,
  isSkinUnlocked,
  loadDailyState,
  recordQuestEvent,
  saveDailyState,
} from '../public/js/daily-quests.js';

let passed = 0;
function pass(label) {
  passed++;
  console.log(`✓ ${passed}. ${label}`);
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function noNegZero(arr) {
  return arr.every((v) => !Object.is(v, -0));
}

function stickerAt(s, p, n) {
  return s.find(
    (t) =>
      t.p[0] === p[0] && t.p[1] === p[1] && t.p[2] === p[2] &&
      t.n[0] === n[0] && t.n[1] === n[1] && t.n[2] === n[2]
  );
}

function centerColor(s, n) {
  return stickerAt(s, n, n)?.c ?? null;
}

function assertWhiteCross(s, ctx) {
  assert.equal(centerColor(s, [0, -1, 0]), 'W', `${ctx}: D center must be W`);
  for (const p of [[0, -1, 1], [0, -1, -1], [1, -1, 0], [-1, -1, 0]]) {
    assert.equal(stickerAt(s, p, [0, -1, 0]).c, 'W', `${ctx}: edge ${p} down must be W`);
    const sideN = [p[0], 0, p[2]];
    assert.equal(stickerAt(s, p, sideN).c, centerColor(s, sideN), `${ctx}: edge ${p} side mismatch`);
  }
}

function countSolvedDownCorners(s) {
  let n = 0;
  for (const p of [[1, -1, 1], [1, -1, -1], [-1, -1, 1], [-1, -1, -1]]) {
    const st = s.filter((t) => t.p[0] === p[0] && t.p[1] === p[1] && t.p[2] === p[2]);
    if (st.every((t) => t.c === centerColor(s, t.n))) n++;
  }
  return n;
}

function assertBottomLayer(s, ctx) {
  assertWhiteCross(s, ctx);
  assert.equal(countSolvedDownCorners(s), 4, `${ctx}: all 4 white corners must be solved`);
}

function assertF2L(s, ctx) {
  assertBottomLayer(s, ctx);
  for (const p of [[1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1]]) {
    const st = s.filter((t) => t.p[0] === p[0] && t.p[1] === p[1] && t.p[2] === p[2]);
    assert.ok(st.every((t) => t.c === centerColor(s, t.n)), `${ctx}: middle edge ${p} must be solved`);
  }
}

function assertYellowCross(s, ctx) {
  assert.equal(centerColor(s, [0, 1, 0]), 'Y', `${ctx}: U center must be Y`);
  for (const p of [[0, 1, 1], [0, 1, -1], [1, 1, 0], [-1, 1, 0]]) {
    assert.equal(stickerAt(s, p, [0, 1, 0]).c, 'Y', `${ctx}: top edge ${p} must be Y`);
  }
}

function assertTopCornersPositioned(s, ctx) {
  for (const p of [[1, 1, 1], [1, 1, -1], [-1, 1, 1], [-1, 1, -1]]) {
    const st = s.filter((t) => t.p[0] === p[0] && t.p[1] === p[1] && t.p[2] === p[2]);
    const colors = st.map((t) => t.c).sort().join('');
    const home = st.map((t) => centerColor(s, t.n)).sort().join('');
    assert.equal(colors, home, `${ctx}: top corner ${p} must be in its matching room`);
  }
}

function assertYellowFace(s, ctx) {
  assert.equal(centerColor(s, [0, 1, 0]), 'Y', `${ctx}: U center must be Y`);
  const top = s.filter((t) => t.n[1] === 1);
  assert.ok(top.every((t) => t.c === 'Y'), `${ctx}: all 9 top stickers must be Y`);
}

function assertYellowCrossMatched(s, ctx) {
  assertYellowCross(s, ctx);
  for (const p of [[0, 1, 1], [0, 1, -1], [1, 1, 0], [-1, 1, 0]]) {
    const sn = [p[0], 0, p[2]];
    assert.equal(stickerAt(s, p, sn).c, centerColor(s, sn), `${ctx}: top edge ${p} side color mismatch`);
  }
}

function assertLeftWall(s, ctx) {
  for (const t of s.filter((x) => x.h[0] === -1 && x.h[1] <= 0)) {
    assert.equal(t.c, centerColor(s, t.n), `${ctx}: left wall sticker ${t.p}/${t.n} mismatch`);
  }
}

function assertBothWalls(s, ctx) {
  assertLeftWall(s, ctx);
  for (const t of s.filter((x) => x.h[0] === 1 && x.h[1] <= 0)) {
    assert.equal(t.c, centerColor(s, t.n), `${ctx}: right wall sticker ${t.p}/${t.n} mismatch`);
  }
}

function assertTopCornersSolved(s, ctx) {
  for (const p of [[1, 1, 1], [1, 1, -1], [-1, 1, 1], [-1, 1, -1]]) {
    const st = s.filter((t) => t.p[0] === p[0] && t.p[1] === p[1] && t.p[2] === p[2]);
    assert.ok(st.every((t) => t.c === centerColor(s, t.n)), `${ctx}: top corner ${p} must be solved`);
  }
}

// ---------------------------------------------------------------------------
// 1. swipe-math.js: computeArrowTransforms & resolveSwipeMove
// ---------------------------------------------------------------------------
{
  const invalidCases = ['', '   ', 'Q', 'R3', 'invalid', null, undefined];
  for (const bad of invalidCases) {
    const res = computeArrowTransforms(bad);
    assert.deepEqual(res, { isDouble: false, isWhole: false, face: '', arrows: [] });
  }

  const faceMoves = ['U', "U'", 'U2', 'D', "D'", 'D2', 'R', "R'", 'R2', 'L', "L'", 'L2', 'F', "F'", 'F2', 'B', "B'", 'B2'];
  const wholeMoves = ['y', "y'", 'y2', 'x', "x'", 'x2', 'z', "z'", 'z2'];
  const allMoves = [...faceMoves, ...wholeMoves, 'P', 'T'];

  for (const raw of allMoves) {
    const res = computeArrowTransforms(raw);
    const expanded = raw === 'P' ? 'R' : raw === 'T' ? "F'" : raw;
    const [ax, ly] = MV[expanded[0]];
    const axisVec = [0, 0, 0];
    axisVec[ax] = 1;
    const expectedSign = Math.sign(qOf(expanded));

    assert.equal(res.face, expanded[0], `${raw}: face`);
    assert.equal(res.isDouble, expanded.includes('2'), `${raw}: isDouble`);
    assert.equal(res.isWhole, ly === null, `${raw}: isWhole`);
    assert.equal(res.arrows.length, 4, `${raw}: 4 arrows`);

    for (const a of res.arrows) {
      assert.ok(noNegZero(a.pos) && noNegZero(a.dir) && noNegZero(a.normal), `${raw}: no -0`);
      assert.equal(a.pos[ax], ly ?? 0, `${raw}: pos[ax] matches slice`);
      const perpNorm = Math.hypot(
        ...a.pos.map((v, i) => (i === ax ? 0 : v))
      );
      assert.ok(Math.abs(perpNorm - 1.56) < 1e-9, `${raw}: radial distance 1.56`);
      assert.equal(dot(a.dir, axisVec), 0, `${raw}: tangent perp to axis`);
      assert.equal(dot(a.dir, a.normal), 0, `${raw}: tangent perp to normal`);
      assert.ok(Math.abs(Math.hypot(...a.dir) - 1) < 1e-9, `${raw}: unit dir`);

      // Compare tangent against actual 1-quarter rot() displacement on a cubie on that normal!
      const p0 = a.normal.map((c, i) => (i === ax ? (ly ?? 0) : c));
      const p1 = rot(p0, ax, expectedSign);
      const disp = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
      assert.ok(dot(disp, a.dir) > 0, `${raw}: arrow dir must point in rot() direction`);
    }
  }
  pass(`computeArrowTransforms verified for all ${allMoves.length} moves + invalid guards`);
}

{
  const faces = ['U', 'D', 'R', 'L', 'F', 'B'];
  let roundTrips = 0;

  for (const face of faces) {
    const [ax, ly] = MV[face];
    for (const mv of [face, `${face}'`]) {
      const { arrows } = computeArrowTransforms(mv);
      for (const a of arrows) {
        const cubiePos = a.normal.map((c, i) => (i === ax ? ly : c));
        const resolved = resolveSwipeMove(cubiePos, a.normal, a.dir);
        assert.equal(resolved, mv, `Round-trip failed for ${mv} on cubie ${cubiePos} normal ${a.normal} dir ${a.dir}`);
        roundTrips++;

        // Also test opposite corner cubies on the same outer slice face
        const otherAx = [0, 1, 2].find((i) => i !== ax && a.normal[i] === 0);
        for (const offset of [-1, 1]) {
          const cornerPos = [...cubiePos];
          cornerPos[otherAx] = offset;
          assert.equal(resolveSwipeMove(cornerPos, a.normal, a.dir), mv);
          roundTrips++;
        }
      }
    }
  }

  // Center slice must return null
  assert.equal(resolveSwipeMove([0, 0, 1], [0, 0, 1], [0, 1, 0]), null, 'x=0 center slice');
  assert.equal(resolveSwipeMove([1, 0, 0], [0, 0, 1], [1, 0, 0]), null, 'y=0 center slice');
  assert.equal(resolveSwipeMove([1, 1, 0], [0, 1, 0], [1, 0, 0]), null, 'z=0 center slice');

  // Parallel / diagonal / bad inputs return null
  assert.equal(resolveSwipeMove([1, 1, 1], [0, 0, 1], [0, 0, 1]), null, 'parallel normal/swipe');
  assert.equal(resolveSwipeMove([1, 1, 1], [0, 0, 1], [1, 1, 0]), null, 'non-unit swipe');
  assert.equal(resolveSwipeMove([1, 1, 1], [0, 0, 1], [0, 0, 0]), null, 'zero swipe');
  assert.equal(resolveSwipeMove(null, [0, 0, 1], [1, 0, 0]), null, 'null cubiePos');
  pass(`resolveSwipeMove verified across all 6 faces CW/CCW (${roundTrips} checks) + center/invalid nulls`);
}

// ---------------------------------------------------------------------------
// 2. step-practice.js: generateStepPractice & computeSpotlight
// ---------------------------------------------------------------------------
{
  const stepIds = ['1', '2', '3', '4', '5', '6', '7', 'e1', 'e2', 'e3', 'e4', 'r1', 'r2', 'r3', 'r4'];
  const seeds = [1, 2, 7, 13, 21, 34, 42, 55, 77, 88, 99, 123, 256, 333, 512, 777, 1024, 1337, 2026, 9999];

  for (const stepId of stepIds) {
    // Reproducibility
    const rA = generateStepPractice(stepId, 42);
    const rB = generateStepPractice(stepId, 42);
    assert.equal(rA.setupMoves, rB.setupMoves, `Step ${stepId}: deterministic setupMoves`);
    assert.equal(rA.stepId, stepId);
    assert.equal(rA.isStepDone(solved()), true, `Step ${stepId}: solved() must satisfy isStepDone`);
    assert.equal(rA.isStepDone(apply(solved(), 'y')), true, `Step ${stepId}: y-rotated solved() must pass`);
    assert.equal(rA.isStepDone(apply(solved(), 'z2')), true, `Step ${stepId}: z2-rotated solved() must pass`);
    assert.match(`${rA.title} ${rA.goalText}`, /bé|con/i, `Step ${stepId}: kid-friendly tone`);
    assert.doesNotMatch(`${rA.title} ${rA.goalText}`, /\banh\b/i, `Step ${stepId}: must never address child as anh`);

    for (const seed of seeds) {
      const p = generateStepPractice(stepId, seed);
      const s = p.startState;
      const ctx = `step=${stepId} seed=${seed} setup="${p.setupMoves}"`;

      assert.equal(p.isStepDone(s), false, `${ctx}: startState must NOT already be done`);
      assert.equal(centerColor(s, [0, 1, 0]), 'Y', `${ctx}: U center must stay Y`);
      assert.equal(centerColor(s, [0, 0, 1]), 'G', `${ctx}: F center must stay G`);
      assert.deepEqual(apply(solved(), p.setupMoves), s, `${ctx}: setupMoves must reproduce startState`);
      const rl = relink(cloneState(s));
      assert.equal(rl.ok, true, `${ctx}: relink failed (${rl.msg || ''})`);
      const sk = solveForKid(cloneState(s));
      assert.equal(sk.ok, true, `${ctx}: solveForKid failed (${sk.error || sk.msg || ''})`);

      if (stepId === '2') {
        assertWhiteCross(s, ctx);
      } else if (stepId === '3') {
        assertBottomLayer(s, ctx);
      } else if (stepId === 'e2') {
        assertWhiteCross(s, ctx);
        assert.ok(countSolvedDownCorners(s) >= 3, `${ctx}: e2 must preserve >=3 white corners`);
      } else if (stepId === '4' || stepId === 'e3') {
        assertF2L(s, ctx);
      } else if (stepId === '5') {
        assertF2L(s, ctx);
        assertYellowCross(s, ctx);
      } else if (stepId === '6') {
        assertF2L(s, ctx);
        assertYellowCrossMatched(s, ctx);
      } else if (stepId === '7' || stepId === 'e4') {
        assertF2L(s, ctx);
        assertYellowCrossMatched(s, ctx);
        assertTopCornersPositioned(s, ctx);
      } else if (stepId === 'r2') {
        assertLeftWall(s, ctx);
      } else if (stepId === 'r3') {
        assertBothWalls(s, ctx);
      } else if (stepId === 'r4') {
        assertBothWalls(s, ctx);
        assertTopCornersSolved(s, ctx);
      }
    }
  }

  // Unknown step fallback
  const fallback = generateStepPractice('unknown-xyz', 5);
  assert.equal(fallback.stepId, '1');
  pass(`generateStepPractice verified all ${stepIds.length} steps × ${seeds.length} seeds (invariants + relink + solveForKid + tone + y/z2)`);
}

{
  const demoStep = STEPS.find((st) => st.demo);
  const freeStep = STEPS.find((st) => st.free);
  const gameStep = STEPS.find((st) => st.mode === 'game');
  const s1 = generateStepPractice('1', 7).startState;

  assert.deepEqual(computeSpotlight(s1, demoStep, 'R'), { piecePos: null, homePos: null });
  assert.deepEqual(computeSpotlight(s1, freeStep, 'R'), { piecePos: null, homePos: null });
  assert.deepEqual(computeSpotlight(s1, gameStep, 'R'), { piecePos: null, homePos: null });
  assert.deepEqual(computeSpotlight(solved(), STEPS.find((st) => st.id === '2'), 'P'), { piecePos: null, homePos: null });
  assert.deepEqual(computeSpotlight(null, STEPS.find((st) => st.id === '2'), 'P'), { piecePos: null, homePos: null });

  const allStepDefs = [...STEPS, ...STEPS_8355, ...STEPS_ROUX];
  for (const id of ['1', '2', '3', '4', '5', '6', '7', 'e1', 'e2', 'e3', 'e4', 'r1', 'r2', 'r3', 'r4']) {
    const stepDef = allStepDefs.find((st) => st.id === id);
    const { startState } = generateStepPractice(id, 42);
    const spot = computeSpotlight(startState, stepDef, id === '7' ? 'P' : id === '3' ? 'U' : id === 'r4' ? 'M' : 'y');
    assert.ok(Array.isArray(spot.piecePos) && spot.piecePos.length === 3, `spot ${id}: valid piecePos`);
    assert.ok(Array.isArray(spot.homePos) && spot.homePos.length === 3, `spot ${id}: valid homePos`);
    assert.ok(spot.piecePos.every((v) => [-1, 0, 1].includes(v)));
    assert.ok(spot.homePos.every((v) => [-1, 0, 1].includes(v)));
  }
  pass('computeSpotlight verified valid coords across all 15 active steps + safe nulls');
}

// ---------------------------------------------------------------------------
// 3. rescue-helper.js: RESCUE_MOVES & computeRescueUndo
// ---------------------------------------------------------------------------
{
  assert.ok(RESCUE_MOVES.includes('P') && RESCUE_MOVES.includes('T'));
  assert.equal(RESCUE_MOVES.length, 14);

  const empty = computeRescueUndo([]);
  assert.equal(empty.ok, true);
  assert.deepEqual(empty.undoMoves, []);
  assert.equal(empty.count, 0);
  assert.match(empty.summary, /bé/i);

  assert.deepEqual(computeRescueUndo('   ').undoMoves, []);
  assert.deepEqual(computeRescueUndo(['INVALID', '', 'Q']).undoMoves, []);

  assert.deepEqual(computeRescueUndo(['R']).undoMoves, ["R'"]);
  assert.deepEqual(computeRescueUndo(["U'"]).undoMoves, ['U']);
  assert.deepEqual(computeRescueUndo(['F2']).undoMoves, ['F2']);
  assert.deepEqual(computeRescueUndo(['R', "R'"]).undoMoves, []);
  assert.deepEqual(computeRescueUndo('R U U\' R\'').undoMoves, []);
  assert.equal(computeRescueUndo('R U U\' R\'').count, 0);
  assert.deepEqual(computeRescueUndo('R R').undoMoves, ['R2']);
  assert.deepEqual(computeRescueUndo('R R R').undoMoves, ['R']);
  assert.deepEqual(computeRescueUndo('R\' R\' R\'').undoMoves, ['R\'']); // inv(R'3) = R3 = R'
  assert.deepEqual(computeRescueUndo('R R R R').undoMoves, []);

  // Wait: check inv(R R R) = R' R' R' = R! And inv(R R) = R' R' = R2!
  const testSeqs = [
    ['P'],
    ['T'],
    ['R', 'U', 'P', "F'"],
    ['D', 'B2', 'L', 'T', 'U2'],
  ];
  for (const seq of testSeqs) {
    const res = computeRescueUndo(seq);
    assert.equal(res.ok, true);
    assert.equal(res.count, res.undoMoves.length);
    const s = apply(solved(), seq.join(' '));
    apply(s, res.undoMoves.join(' '));
    assert.equal(isSolved(s), true, `Undo for [${seq.join(' ')}] must restore solved cube`);
    assert.doesNotMatch(res.summary, /\banh\b/i);
  }
  assert.equal(computeRescueUndo(['P']).undoMoves.length, moves('P').length);
  pass('computeRescueUndo verified inverses, cascading cancellations, merging, and P/T round-trip');
}

// ---------------------------------------------------------------------------
// 4. camera-scan.js: CIELAB color classification & CameraScanner
// ---------------------------------------------------------------------------
{
  assert.deepEqual(SCAN_ORDER, ['U', 'F', 'R', 'B', 'L', 'D']);
  for (const f of SCAN_ORDER) {
    assert.match(SCAN_INSTRUCTIONS[f], /bé/i, `Instruction ${f} must address bé`);
    assert.doesNotMatch(SCAN_INSTRUCTIONS[f], /\banh\b/i);
  }

  const blackLab = rgbToLab(0, 0, 0);
  const whiteLab = rgbToLab(255, 255, 255);
  assert.ok(Math.abs(blackLab[0]) < 0.01, 'Black L ≈ 0');
  assert.ok(Math.abs(whiteLab[0] - 100) < 0.1, 'White L ≈ 100');
  assert.equal(labDist(blackLab, blackLab), 0);
  assert.ok(Math.abs(labDist(blackLab, whiteLab) - labDist(whiteLab, blackLab)) < 1e-9);

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function buildRgbMap(colorGrid, tintFn) {
    const map = {};
    for (const f of SCAN_ORDER) {
      map[f] = colorGrid[f].map((c) => tintFn(hexToRgb(STD[c])));
    }
    return map;
  }

  // Realistic mixed cube state from scramble
  const scrState = apply(solved(), "R U' F2 D L' B R2 U");
  function stateToGrid(s) {
    const grid = {};
    for (const f of SCAN_ORDER) {
      const cells = [];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          let p;
          if (f === 'U') p = [c - 1, 1, r - 1];
          else if (f === 'F') p = [c - 1, 1 - r, 1];
          else if (f === 'R') p = [1, 1 - r, 1 - c];
          else if (f === 'B') p = [1 - c, 1 - r, -1];
          else if (f === 'L') p = [-1, 1 - r, c - 1];
          else p = [c - 1, -1, 1 - r];
          cells.push(stickerAt(s, p, FN[f]).c);
        }
      }
      grid[f] = cells;
    }
    return grid;
  }

  const trueGrid = stateToGrid(scrState);
  const lightings = {
    neutral: ([r, g, b]) => [r, g, b],
    warm: ([r, g, b]) => [Math.min(255, Math.round(r * 1.08 + 12)), Math.round(g * 0.96 + 4), Math.round(b * 0.82)],
    cool: ([r, g, b]) => [Math.round(r * 0.85), Math.round(g * 0.97 + 3), Math.min(255, Math.round(b * 1.08 + 14))],
  };

  for (const [mode, fn] of Object.entries(lightings)) {
    const res = classifyScannedGrid(buildRgbMap(trueGrid, fn));
    assert.ok(res.confidence > 0.35 && res.confidence <= 1, `${mode}: confidence ${res.confidence}`);
    for (const f of SCAN_ORDER) {
      assert.deepEqual(res.faces[f], trueGrid[f], `${mode}: face ${f} must classify 9/9 stickers accurately`);
      assert.equal(res.faces[f][4], COL[f], `${mode}: center pinned to ${COL[f]}`);
    }
  }

  const scanner = new CameraScanner();
  assert.equal(typeof scanner.start, 'function');
  assert.equal(typeof scanner.captureFace, 'function');
  assert.equal(typeof scanner.stop, 'function');
  const startRes = await scanner.start(null);
  assert.equal(startRes.ok, false, 'Node has no camera; start() must fail gracefully');
  assert.match(startRes.error, /bé/i);
  scanner.stop();

  // Race guard: stale start() resolution must stop leaked stream tracks
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    let callIdx = 0;
    const resolvers = [];
    const stoppedFlags = [false, false];
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        mediaDevices: {
          getUserMedia: () => {
            const idx = callIdx++;
            return new Promise((resolve) => {
              resolvers.push(() =>
                resolve({ getTracks: () => [{ stop: () => { stoppedFlags[idx] = true; } }] })
              );
            });
          },
        },
      },
    });
    const rScanner = new CameraScanner();
    const p1 = rScanner.start(null);
    const p2 = rScanner.start(null);
    resolvers[0]();
    const res1 = await p1;
    assert.equal(res1.ok, false, 'Superseded start() must cancel cleanly');
    assert.equal(stoppedFlags[0], true, 'Superseded stream track must be stopped');
    resolvers[1]();
    const res2 = await p2;
    assert.equal(res2.ok, true, 'Latest start() must succeed');
    assert.equal(stoppedFlags[1], false, 'Latest stream remains active until stop()');
    rScanner.stop();
    assert.equal(stoppedFlags[1], true, 'stop() must stop active stream track');
  } finally {
    if (prevNavDesc) Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    else delete globalThis.navigator;
  }

  pass('camera-scan verified CIELAB math, 54/54 accuracy under neutral/warm/cool tints & CameraScanner API + race guard');
}

// ---------------------------------------------------------------------------
// 5. daily-quests.js: quests, storage, streaks & skins
// ---------------------------------------------------------------------------
{
  assert.deepEqual(Object.keys(CUBE_SKINS), ['classic', 'candy', 'space', 'wood']);
  assert.equal(CUBE_SKINS.classic.bodyHex, 0x171b26);
  assert.equal(CUBE_SKINS.classic.palette, null);
  assert.equal(CUBE_SKINS.candy.unlockStars, 2);
  assert.equal(CUBE_SKINS.space.unlockQuests, 2);
  assert.equal(CUBE_SKINS.wood.unlockStars, 8);

  const dk = getTodayKey(new Date(2026, 11, 25)); // Dec 25, 2026
  assert.equal(dk, '2026-12-25');

  const q1 = getDailyQuestsForDate(dk);
  const q2 = getDailyQuestsForDate(dk);
  assert.deepEqual(q1, q2, 'Quests must be deterministic per dateKey');
  assert.equal(q1.length, 3);
  assert.deepEqual(q1.map((q) => q.type), ['case', 'swipe', 'quiz']);
  for (const q of q1) {
    assert.ok(q.target >= 1);
    assert.doesNotMatch(q.title, /\banh\b/i);
  }

  // Mock storage
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, v),
  };

  // Corrupted JSON recovers cleanly
  store.set('rubik-kids-daily', '{broken-json');
  let st = loadDailyState(mockStorage, '2026-12-24');
  assert.equal(st.dateKey, '2026-12-24');
  assert.equal(st.streak, 0);

  // Day 1: complete all 3 quests
  const day1Quests = getDailyQuestsForDate('2026-12-24');
  for (const q of day1Quests) {
    st = recordQuestEvent(st, q.type, q.target + 5, '2026-12-24');
    assert.equal(st.progress[q.type], q.target, 'Progress capped at target');
  }
  assert.equal(st.completedQuestIds.length, 3);
  assert.equal(st.completedQuestsTotal, 3);
  assert.equal(st.streak, 1);
  assert.equal(st.lastCompletedDate, '2026-12-24');
  // Recording again on same day does not double-increment streak or total
  st = recordQuestEvent(st, 'case', 1, '2026-12-24');
  assert.equal(st.streak, 1);
  assert.equal(st.completedQuestsTotal, 3);
  assert.equal(saveDailyState(mockStorage, st), true);

  // Consecutive Day 2: loads streak = 1, resets daily progress, increments streak to 2
  let st2 = loadDailyState(mockStorage, '2026-12-25');
  assert.equal(st2.streak, 1);
  assert.deepEqual(st2.progress, { case: 0, swipe: 0, quiz: 0 });
  assert.deepEqual(st2.completedQuestIds, []);
  const day2Quests = getDailyQuestsForDate('2026-12-25');
  for (const q of day2Quests) {
    st2 = recordQuestEvent(st2, q.type, q.target, '2026-12-25');
  }
  assert.equal(st2.streak, 2);
  assert.equal(st2.completedQuestsTotal, 6);
  saveDailyState(mockStorage, st2);

  // Gap of 2 days (skip Dec 26 -> Dec 27): streak resets to 0 on load, then 1 upon completing
  let stGap = loadDailyState(mockStorage, '2026-12-27');
  assert.equal(stGap.streak, 0, 'Skipped day must reset streak to 0');
  assert.equal(stGap.completedQuestsTotal, 6, 'Lifetime completedQuestsTotal preserved');
  for (const q of getDailyQuestsForDate('2026-12-27')) {
    stGap = recordQuestEvent(stGap, q.type, q.target, '2026-12-27');
  }
  assert.equal(stGap.streak, 1);

  // Skin unlocks
  assert.equal(isSkinUnlocked('classic', 0, 0, false), true);
  assert.equal(isSkinUnlocked('candy', 0, 0, false), false);
  assert.equal(isSkinUnlocked('candy', 2, 0, false), true);
  assert.equal(isSkinUnlocked('candy', 0, 1, false), true);
  assert.equal(isSkinUnlocked('space', 4, 1, false), false);
  assert.equal(isSkinUnlocked('space', 5, 0, false), true);
  assert.equal(isSkinUnlocked('space', 0, 2, false), true);
  assert.equal(isSkinUnlocked('wood', 7, 2, false), false);
  assert.equal(isSkinUnlocked('wood', 0, 0, true), true);
  assert.equal(isSkinUnlocked('nonexistent', 99, 99, false), false);
  pass('daily-quests verified skins, quests, storage recovery, streak rules & unlocks');
}

console.log(`\nALL ${passed} UPGRADE TEST SUITES PASSED!`);
