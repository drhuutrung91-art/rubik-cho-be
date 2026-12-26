import assert from 'node:assert/strict';
import {
  MOVE_INFO,
  MV,
  apply,
  cloneState,
  expand,
  inv,
  isSolved,
  moves,
  shown,
  solved,
  toks,
  twistSeq,
  validate,
} from '../public/js/cube-engine.js';
import { E7, NK, STEPS, SUNE_U } from '../public/js/lessons.js';
import { STAR_IDS_8355, STEPS_8355 } from '../public/js/lessons-8355.js';
import { STAR_IDS_ROUX, STEPS_ROUX } from '../public/js/lessons-roux.js';
import { solveForKid } from '../public/js/beginner-solver.js';
import { WIZARD_NODES } from '../public/js/wizard-data.js';

function stickerAt(s, p, n) {
  return s.find(
    (t) =>
      t.p[0] === p[0] &&
      t.p[1] === p[1] &&
      t.p[2] === p[2] &&
      t.n[0] === n[0] &&
      t.n[1] === n[1] &&
      t.n[2] === n[2]
  );
}

function centerColor(s, n) {
  return stickerAt(s, n, n).c;
}

function isCornerSolved(s, p) {
  return s
    .filter((t) => t.p[0] === p[0] && t.p[1] === p[1] && t.p[2] === p[2])
    .every((t) => t.c === centerColor(s, t.n));
}

function isEdgeSolved(s, p) {
  return s
    .filter((t) => t.p[0] === p[0] && t.p[1] === p[1] && t.p[2] === p[2])
    .every((t) => t.c === centerColor(s, t.n));
}

function checkWhiteCross(s) {
  for (const p of [
    [0, -1, 1],
    [0, -1, -1],
    [1, -1, 0],
    [-1, -1, 0],
  ]) {
    assert.equal(stickerAt(s, p, [0, -1, 0]).c, 'W', `Bottom edge ${p} must be white`);
    const sideN = [p[0], 0, p[2]];
    assert.equal(
      stickerAt(s, p, sideN).c,
      centerColor(s, sideN),
      `Side color of edge ${p} must match center`
    );
  }
}

function check3WhiteCorners(s) {
  for (const p of [
    [-1, -1, 1],
    [-1, -1, -1],
    [1, -1, -1],
  ]) {
    assert.ok(isCornerSolved(s, p), `Corner ${p} must be solved`);
  }
}

function check4MiddleEdges(s) {
  for (const p of [
    [1, 0, 1],
    [1, 0, -1],
    [-1, 0, 1],
    [-1, 0, -1],
  ]) {
    assert.ok(isEdgeSolved(s, p), `Middle edge ${p} must be solved`);
  }
}

function checkYellowCross(s) {
  checkWhiteCross(s);
  check3WhiteCorners(s);
  assert.ok(isCornerSolved(s, [1, -1, 1]), 'DFR corner must be solved in full F2L');
  check4MiddleEdges(s);
  for (const p of [
    [0, 1, 1],
    [0, 1, -1],
    [1, 1, 0],
    [-1, 1, 0],
  ]) {
    assert.equal(stickerAt(s, p, [0, 1, 0]).c, 'Y', `Top edge ${p} must be yellow`);
  }
}

function assertValidTokens(seq, ctx) {
  for (const tok of toks(seq)) {
    assert.ok(MOVE_INFO[tok], `Missing MOVE_INFO for "${tok}" in ${ctx}`);
    for (const m of expand(tok)) {
      assert.ok(MV[m[0]], `Invalid expanded move "${m}" in ${ctx}`);
    }
  }
}

function assertNoAnhWord(text, ctx) {
  // Kiểm tra không xưng hô "anh" với bé
  assert.ok(!/(^|[^a-zà-ỹ])anh([^a-zà-ỹ]|$)/i.test(text), `Found forbidden pronoun "anh" in ${ctx}: "${text}"`);
}

function assertNoJargon(text, ctx) {
  assert.ok(
    !/\b(DFR|UFR|UFL|UBR|UBL|R U' R'|F' U F|U P T|z2|y'|D'|U'|F2|R' D' R)\b/.test(text),
    `Found adult cubing jargon in 8355 prose ${ctx}: "${text}"`
  );
}

// ------------------------------------------------------------
// 1. Test shown() masks 7 and 8
// ------------------------------------------------------------
{
  const s = solved();
  const m7 = s.filter((t) => shown(t, 7, true));
  const m8 = s.filter((t) => shown(t, 8, true));
  // mask 7: 6 centers + 4 white cross edges (8) + 3 white corners (9) = 23 stickers
  assert.equal(m7.length, 23, 'mask 7 must show 23 stickers (centers + cross + 3 corners)');
  assert.equal(
    m7.filter((t) => t.h[0] === 1 && t.h[1] === -1 && t.h[2] === 1).length,
    0,
    'mask 7 must exclude DFR corner (1,-1,1)'
  );
  // mask 8: mask 7 (23) + 3 middle edges FL, BL, BR (6) = 29 stickers (FR & DFR both have x=1,z=1)
  assert.equal(m8.length, 29, 'mask 8 must show 29 stickers (mask 7 + 3 middle edges)');
  assert.equal(
    m8.filter((t) => t.h[0] === 1 && t.h[2] === 1).length,
    0,
    'mask 8 must exclude DFR corner and FR edge column (x=1,z=1)'
  );
  assert.equal(s.filter((t) => shown(t, 7, false)).length, 54, 'greyOn=false must show all 54 stickers');
  assert.equal(s.filter((t) => shown(t, 8, false)).length, 54, 'greyOn=false must show all 54 stickers');
  console.log('✓ Test 1: shown() masks 7 (23 stickers) & 8 (29 stickers) exclude DFR keyhole accurately');
}

// ------------------------------------------------------------
// 2. Test STEPS_8355 & STAR_IDS_8355
// ------------------------------------------------------------
{
  assert.deepEqual(STAR_IDS_8355, ['e0', 'e1', 'e2', 'e3', 'e4'], 'STAR_IDS_8355 mismatch');
  assert.equal(STEPS_8355.length, 5, 'STEPS_8355 must contain 5 steps');

  let total8355Cases = 0;
  for (const step of STEPS_8355) {
    for (const key of ['id', 'emoji', 'tab', 'shortTitle', 'title', 'goal', 'how', 'Y', 'mask', 'cases', 'tip']) {
      assert.ok(key in step, `Missing key "${key}" in step ${step.id}`);
    }
    assert.ok(STAR_IDS_8355.includes(step.id));
    assertNoAnhWord(step.title, step.id);
    assertNoAnhWord(step.goal, step.id);
    assertNoAnhWord(step.tip, step.id);
    assertNoJargon(step.title, step.id);
    assertNoJargon(step.goal, step.id);
    assertNoJargon(step.tip, step.id);
    step.how.forEach((line, i) => {
      assertNoAnhWord(line, `${step.id}.how[${i}]`);
      assertNoJargon(line, `${step.id}.how[${i}]`);
    });
    assert.ok(step.cases.length >= 3, `Step ${step.id} should have at least 3 cases`);

    for (const cas of step.cases) {
      assert.ok(cas.name && Array.isArray(cas.segs) && cas.segs.length > 0);
      assertNoAnhWord(cas.name, `${step.id}/${cas.name}`);
      assertNoJargon(cas.name, `${step.id}/${cas.name}`);
      if (cas.setup != null) {
        assertValidTokens(cas.setup, `${step.id}/${cas.name} setup`);
      }
      const seqParts = [];
      for (const [mv, note] of cas.segs) {
        assertValidTokens(mv, `${step.id}/${cas.name}`);
        assertNoAnhWord(note, `${step.id}/${cas.name} note`);
        assertNoJargon(note, `${step.id}/${cas.name} note`);
        seqParts.push(mv);
      }
      const sol = moves(seqParts.join(' ')).join(' ');

      const st0 = cas.setup != null
        ? apply(solved(), cas.setup)
        : step.demo
          ? apply(solved(), step.Y)
          : apply(apply(solved(), step.Y), inv(sol));

      const st1 = apply(cloneState(st0), sol);

      if (step.id === 'e0') {
        if (cas.setup == null) {
          assert.equal(isSolved(st0), true, `e0 "${cas.name}" should start solved`);
          if (cas.name.includes('6 lần') || cas.name.includes('P × 6')) {
            assert.equal(isSolved(st1), true, 'e0 P × 6 must finish solved');
          }
        } else {
          assert.equal(isSolved(st1), true, `e0 demo "${cas.name}" must finish solved`);
        }
      } else if (step.id === 'e1') {
        checkWhiteCross(st1);
        check3WhiteCorners(st1);
        assert.equal(isCornerSolved(st1, [1, -1, 1]), false, `e1 "${cas.name}" must keep DFR open`);
      } else if (step.id === 'e2') {
        checkWhiteCross(st1);
        check3WhiteCorners(st1);
        check4MiddleEdges(st1);
        assert.equal(isCornerSolved(st1, [1, -1, 1]), false, `e2 "${cas.name}" must keep DFR open`);
      } else if (step.id === 'e3') {
        checkYellowCross(st1);
      } else if (step.id === 'e4') {
        // Các case thang máy chỉ làm xáo trộn đúng 3 góc trước khi giải
        if (cas.name.includes('Thang máy')) {
          const changed = [...new Set(st0.map((t) => t.p.join()))].filter((pk) => {
            const p0 = st0.filter((t) => t.p.join() === pk);
            const pRef = solved().filter((t) => t.p.join() === pk);
            return p0.some((t) => pRef.find((r) => r.n.join() === t.n.join()).c !== t.c);
          });
          assert.equal(changed.length, 3, `e4 "${cas.name}" must cycle exactly 3 corners`);
        }
        assert.equal(isSolved(st1), true, `e4 "${cas.name}" must finish solved`);
      }
      total8355Cases++;
    }
  }
  console.log(`✓ Test 2: STEPS_8355 (${STEPS_8355.length} steps, ${total8355Cases} cases) verified mathematically & kid-friendly`);
}

function assertNoRouxJargon(text, ctx) {
  assert.ok(
    !/\b(DFR|UFR|UFL|UBR|UBL|CMLL|LSE|EOLR|F2L|OLL|PLL)\b/.test(text),
    `Found adult cubing jargon in Roux prose ${ctx}: "${text}"`
  );
}

function checkLeftWall(s, ctx) {
  for (const t of s.filter((x) => x.p[0] === -1 && x.p[1] <= 0)) {
    assert.equal(t.c, centerColor(s, t.n), `${ctx}: left wall sticker ${t.p}/${t.n} mismatch`);
  }
}

function checkRightWall(s, ctx) {
  for (const t of s.filter((x) => x.p[0] === 1 && x.p[1] <= 0)) {
    assert.equal(t.c, centerColor(s, t.n), `${ctx}: right wall sticker ${t.p}/${t.n} mismatch`);
  }
}

function checkBothWalls(s, ctx) {
  checkLeftWall(s, ctx);
  checkRightWall(s, ctx);
}

function checkTopCornersSolved(s, ctx) {
  for (const p of [[1, 1, 1], [1, 1, -1], [-1, 1, 1], [-1, 1, -1]]) {
    assert.ok(isCornerSolved(s, p), `${ctx}: top corner ${p} must be solved`);
  }
}

// ------------------------------------------------------------
// 2b. Test STEPS_ROUX & STAR_IDS_ROUX
// ------------------------------------------------------------
{
  assert.deepEqual(STAR_IDS_ROUX, ['r0', 'r1', 'r2', 'r3', 'r4'], 'STAR_IDS_ROUX mismatch');
  assert.equal(STEPS_ROUX.length, 5, 'STEPS_ROUX must contain 5 steps');

  let totalRouxCases = 0;
  for (const step of STEPS_ROUX) {
    for (const key of ['id', 'emoji', 'tab', 'shortTitle', 'title', 'goal', 'how', 'Y', 'mask', 'cases', 'tip']) {
      assert.ok(key in step, `Missing key "${key}" in Roux step ${step.id}`);
    }
    assert.ok(STAR_IDS_ROUX.includes(step.id));
    assertNoAnhWord(step.title, step.id);
    assertNoAnhWord(step.goal, step.id);
    assertNoAnhWord(step.tip, step.id);
    assertNoRouxJargon(step.title, step.id);
    assertNoRouxJargon(step.goal, step.id);
    assertNoRouxJargon(step.tip, step.id);
    step.how.forEach((line, i) => {
      assertNoAnhWord(line, `${step.id}.how[${i}]`);
      assertNoRouxJargon(line, `${step.id}.how[${i}]`);
    });
    assert.ok(step.cases.length >= 3, `Roux step ${step.id} should have at least 3 cases`);

    for (const cas of step.cases) {
      assert.ok(cas.name && Array.isArray(cas.segs) && cas.segs.length > 0);
      assertNoAnhWord(cas.name, `${step.id}/${cas.name}`);
      assertNoRouxJargon(cas.name, `${step.id}/${cas.name}`);
      if (cas.setup != null) assertValidTokens(cas.setup, `${step.id}/${cas.name} setup`);
      const seqParts = [];
      for (const [mv, note] of cas.segs) {
        assertValidTokens(mv, `${step.id}/${cas.name}`);
        assertNoAnhWord(note, `${step.id}/${cas.name} note`);
        assertNoRouxJargon(note, `${step.id}/${cas.name} note`);
        seqParts.push(mv);
      }
      const sol = moves(seqParts.join(' ')).join(' ');
      const st0 = cas.setup != null
        ? apply(solved(), cas.setup)
        : step.demo
          ? apply(solved(), step.Y)
          : apply(apply(solved(), step.Y), inv(sol));
      const st1 = apply(cloneState(st0), sol);

      if (step.id === 'r0') {
        assert.equal(isSolved(st0), true, `r0 "${cas.name}" must start solved`);
        if (cas.name.includes('M × 4') || cas.name.includes('M2 × 2')) {
          assert.equal(isSolved(st1), true, `r0 "${cas.name}" must finish solved`);
        }
      } else if (step.id === 'r1') {
        checkLeftWall(st1, `r1 "${cas.name}"`);
      } else if (step.id === 'r2') {
        checkLeftWall(st0, `r2 "${cas.name}" start`);
        checkBothWalls(st1, `r2 "${cas.name}" end`);
      } else if (step.id === 'r3') {
        checkBothWalls(st0, `r3 "${cas.name}" start`);
        checkBothWalls(st1, `r3 "${cas.name}" end`);
        checkTopCornersSolved(st1, `r3 "${cas.name}" end`);
      } else if (step.id === 'r4') {
        for (const tok of toks(seqParts.join(' '))) {
          assert.ok(['M', "M'", 'M2', 'U', "U'", 'U2'].includes(tok), `r4 "${cas.name}" must only use M/U, found "${tok}"`);
        }
        checkBothWalls(st0, `r4 "${cas.name}" start`);
        checkTopCornersSolved(st0, `r4 "${cas.name}" start`);
        assert.equal(isSolved(st1), true, `r4 "${cas.name}" must finish solved`);
      }
      totalRouxCases++;
    }
  }
  console.log(`✓ Test 2b: STEPS_ROUX (${STEPS_ROUX.length} steps, ${totalRouxCases} cases) verified mathematically & zero jargon`);
}

// ------------------------------------------------------------
// 3. Test solveForKid()
// ------------------------------------------------------------
{
  // Already solved
  const resSolved = solveForKid(solved());
  assert.equal(resSolved.ok, true);
  assert.equal(resSolved.alreadySolved, true);
  assert.equal(resSolved.totalMoves, 0);
  assert.deepEqual(resSolved.stages, []);

  // Invalid state
  const bad = solved();
  bad[0].c = bad[0].c === 'Y' ? 'W' : 'Y';
  const resBad = solveForKid(bad);
  assert.equal(resBad.ok, false);
  assert.ok(resBad.error && resBad.error.length > 0);
  assertNoAnhWord(resBad.error, 'solveForKid invalid error');

  const checkSolveCase = (label, state) => {
    assert.equal(validate(state).ok, true, `Setup for "${label}" must be valid`);
    const t0 = performance.now();
    const res = solveForKid(state);
    const dt = performance.now() - t0;
    assert.equal(res.ok, true, `solveForKid failed on "${label}": ${res.error || 'unknown'}`);
    assert.equal(res.alreadySolved, false, `"${label}" should not be alreadySolved`);
    assert.ok(res.stages.length > 0, `"${label}" should have at least 1 stage`);

    const replay = cloneState(state);
    let sumMoves = 0;
    for (const st of res.stages) {
      assert.ok(st.id && st.emoji && st.title && st.goal && st.segs.length > 0);
      assertNoAnhWord(st.title, `${label}/${st.id}`);
      assertNoAnhWord(st.goal, `${label}/${st.id}`);
      const stageSeq = [];
      for (const [mv, note] of st.segs) {
        assertValidTokens(mv, `${label}/stage-${st.id}`);
        assertNoAnhWord(note, `${label}/stage-${st.id}`);
        apply(replay, mv);
        stageSeq.push(mv);
      }
      const mc = moves(stageSeq.join(' ')).length;
      assert.equal(st.movesCount, mc, `movesCount mismatch in ${label}/stage-${st.id}`);
      sumMoves += mc;
    }
    assert.equal(res.totalMoves, sumMoves, `totalMoves mismatch in ${label}`);
    assert.equal(isSolved(replay), true, `Replaying solution for "${label}" must yield solved cube`);
    return { dt, totalMoves: res.totalMoves };
  };

  // Edge cases (including J Perm Step 5/6/7 isolated states)
  checkSolveCase('1-move R', apply(solved(), 'R'));
  checkSolveCase('Step5 adj edges', apply(solved(), inv(SUNE_U)));
  checkSolveCase('Step5 opp edges', apply(solved(), inv(`${SUNE_U} U' y' ${SUNE_U} y`)));
  checkSolveCase('Step6 1 corner matched', apply(solved(), inv(NK)));
  checkSolveCase('Step6 0 corners matched', apply(solved(), inv(`${NK} y2 ${NK} ${NK} y2`)));
  checkSolveCase('2-corner twist', apply(solved(), twistSeq([2, 4, 0, 0])));
  checkSolveCase('3-corner twist', apply(solved(), twistSeq([0, 2, 2, 2])));
  checkSolveCase('4-corner twist', apply(solved(), twistSeq([2, 4, 2, 4])));
  checkSolveCase('Ua-perm', apply(solved(), E7));
  checkSolveCase('Ub-perm', apply(solved(), `${E7} ${E7}`));
  // H-perm & Z-perm
  const hPerm = apply(solved(), "R2 L2 D R2 L2 U2 R2 L2 D R2 L2");
  const zPerm = apply(solved(), `${E7} U ${E7} U'`);
  checkSolveCase('H-perm', hPerm);
  checkSolveCase('Z-perm', zPerm);

  // Confirm J Perm solver uses Stage 5 SUNE_U / Stage 6 NK / Stage 7 z2+P+D+z2 (no E7)
  {
    const res5 = solveForKid(apply(solved(), inv(SUNE_U)));
    assert.ok(res5.stages.some((st) => st.id === '5' && st.segs.some(([mv]) => mv.includes(SUNE_U))));
    const res6 = solveForKid(apply(solved(), inv(NK)));
    assert.ok(res6.stages.some((st) => st.id === '6' && st.segs.some(([mv]) => mv.includes(NK))));
    const res7 = solveForKid(apply(solved(), inv(twistSeq([2, 4, 0, 0]))));
    assert.ok(res7.stages.some((st) => st.id === '7' && st.segs.some(([mv]) => mv === 'z2')));
  }

  // Non-standard orientations that pass validate() (even center permutations)
  for (const ori of ['z2', 'y2', "y x'", "y' x'"]) {
    checkSolveCase(`orientation ${ori} + scramble`, apply(solved(), `R U' F2 D L' ${ori}`));
  }

  // 50 deterministic seeded scrambles (15–25 moves each)
  let seed = 20261225;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const faces = ['U', 'D', 'R', 'L', 'F', 'B'];
  const mods = ['', "'", '2'];
  const times = [];
  const moveCounts = [];

  for (let i = 0; i < 50; i++) {
    const len = 15 + Math.floor(rand() * 11); // 15..25 moves
    let last = -1;
    const scr = [];
    for (let j = 0; j < len; j++) {
      let f = Math.floor(rand() * 6);
      while (f === last) f = Math.floor(rand() * 6);
      last = f;
      scr.push(faces[f] + mods[Math.floor(rand() * 3)]);
    }
    const st = apply(solved(), scr.join(' '));
    const { dt, totalMoves } = checkSolveCase(`scramble-${i + 1} (${scr.join(' ')})`, st);
    times.push(dt);
    moveCounts.push(totalMoves);
  }
  const totalMs = times.reduce((a, b) => a + b, 0);
  const maxMs = Math.max(...times);
  const avgMoves = (moveCounts.reduce((a, b) => a + b, 0) / moveCounts.length).toFixed(1);
  console.log(
    `✓ Test 3: solveForKid() solved 100% (50/50 scrambles + 16 solve edge cases + solved + invalid). ` +
      `Avg moves: ${avgMoves}, total 50-scramble time: ${totalMs.toFixed(1)} ms, max: ${maxMs.toFixed(1)} ms`
  );
}

// ------------------------------------------------------------
// 4. Test WIZARD_NODES
// ------------------------------------------------------------
{
  const nodeIds = Object.keys(WIZARD_NODES);
  assert.equal(nodeIds.length, 6, 'WIZARD_NODES must have exactly 6 nodes');
  assert.ok(WIZARD_NODES.start, 'WIZARD_NODES must contain start node');

  const stepMap7 = new Map(STEPS.map((s) => [s.id, s]));
  const stepMap8 = new Map(STEPS_8355.map((s) => [s.id, s]));

  let targetCount = 0;
  let linkCount = 0;
  for (const id of nodeIds) {
    const node = WIZARD_NODES[id];
    assert.equal(node.id, id, `Node key "${id}" must match node.id`);
    assert.ok(node.question, `Node "${id}" must have question`);
    assertNoAnhWord(node.question, `wizard/${id}.question`);
    if (node.hint) assertNoAnhWord(node.hint, `wizard/${id}.hint`);
    assert.ok(Array.isArray(node.options) && node.options.length >= 2);

    for (const opt of node.options) {
      assert.ok(opt.label && opt.desc && opt.svg);
      assertNoAnhWord(opt.label, `wizard/${id}/${opt.label}`);
      assertNoAnhWord(opt.desc, `wizard/${id}/${opt.label}`);
      assert.match(opt.svg, /^<svg\b[^>]*viewBox="[^"]+"[^>]*>[\s\S]*<\/svg>$/, `Invalid inline SVG in ${id}/${opt.label}`);
      assert.ok(!/(<image|src=|href=)/i.test(opt.svg), `External asset forbidden in SVG ${id}/${opt.label}`);

      const hasNext = opt.nextNodeId != null;
      const hasTarget = opt.target != null;
      assert.equal(hasNext !== hasTarget, true, `Option "${opt.label}" must have either nextNodeId or target`);

      if (hasNext) {
        assert.ok(WIZARD_NODES[opt.nextNodeId], `Broken nextNodeId "${opt.nextNodeId}" in ${id}`);
        linkCount++;
      }
      if (hasTarget) {
        const { method, stepId, caseIdx } = opt.target;
        assert.ok(method === '7step' || method === '8355', `Invalid method "${method}"`);
        const map = method === '8355' ? stepMap8 : stepMap7;
        const step = map.get(stepId);
        assert.ok(step, `Missing stepId "${stepId}" for method "${method}"`);
        assert.ok(
          Number.isInteger(caseIdx) && caseIdx >= 0 && caseIdx < step.cases.length,
          `Invalid caseIdx ${caseIdx} for ${method}/${stepId}`
        );
        targetCount++;
      }
    }
  }

  // Cycle check via DFS from start
  const visiting = new Set();
  const visited = new Set();
  const dfs = (id) => {
    assert.ok(!visiting.has(id), `Cycle detected at wizard node "${id}"`);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const opt of WIZARD_NODES[id].options) {
      if (opt.nextNodeId) dfs(opt.nextNodeId);
    }
    visiting.delete(id);
    visited.add(id);
  };
  dfs('start');
  assert.equal(visited.size, nodeIds.length, 'All 6 wizard nodes must be reachable from start');
  console.log(`✓ Test 4: WIZARD_NODES (6 nodes, ${linkCount} links, ${targetCount} targets, all SVGs inline, zero cycles) verified`);
}

console.log('ALL METHOD TESTS PASSED!');
