/**
 * Bộ tạo bài luyện tập theo từng bước (7 bước cơ bản + 8-3-5-5)
 * và bộ tính viên gạch nổi bật (spotlight) cho hướng dẫn 3D.
 */
import { MV, apply, cloneState, isSolved, solved } from './cube-engine.js';
import { SUNE_U, NK, A, S } from './lessons.js';

const ALL_STEP_IDS = ['1', '2', '3', '4', '5', '6', '7', 'e1', 'e2', 'e3', 'e4', 'r1', 'r2', 'r3', 'r4'];
const INV_A = 'F U R U\' R\' F\'';
const TWIST_PATTERNS = [
  [2, 4, 0, 0],
  [2, 0, 4, 0],
  [0, 2, 2, 2],
  [2, 4, 2, 4],
];

const Y_TURNS = ['', 'y', "y'", 'y2'];
const U_TURNS = ['', 'U', "U'", 'U2'];
const SHORT_SCRAMBLE_POOL = ['R', "R'", 'R2', 'L', "L'", 'L2', 'U', "U'", 'U2', 'F', "F'", 'F2', 'D', "D'", 'B', "B'"];

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRng(seed) {
  if (seed === undefined || seed === null) return Math.random;
  if (typeof seed === 'number' && Number.isFinite(seed)) return mulberry32(seed);
  const text = String(seed);
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return mulberry32(h >>> 0);
}

function pick(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}

function stickerAt(s, p, n) {
  return s.find(
    (t) =>
      t.p[0] === p[0] && t.p[1] === p[1] && t.p[2] === p[2] &&
      t.n[0] === n[0] && t.n[1] === n[1] && t.n[2] === n[2]
  );
}

function centerColor(s, n) {
  const c = stickerAt(s, n, n);
  return c ? c.c : null;
}

function orientWhiteDown(state) {
  if (!Array.isArray(state) || state.length !== 54) return null;
  if (centerColor(state, [0, 1, 0]) === 'W') {
    return apply(cloneState(state), 'z2');
  }
  return state;
}

const DOWN_EDGES = [
  [0, -1, 1],
  [0, -1, -1],
  [1, -1, 0],
  [-1, -1, 0],
];

const DOWN_CORNERS = [
  [1, -1, 1],
  [1, -1, -1],
  [-1, -1, 1],
  [-1, -1, -1],
];

const MID_EDGES = [
  [1, 0, 1],
  [1, 0, -1],
  [-1, 0, 1],
  [-1, 0, -1],
];

const UP_EDGES = [
  [0, 1, 1],
  [0, 1, -1],
  [1, 1, 0],
  [-1, 1, 0],
];

const UP_CORNERS = [
  [1, 1, 1],
  [1, 1, -1],
  [-1, 1, 1],
  [-1, 1, -1],
];

function checkWhiteCross(s) {
  const downCenter = centerColor(s, [0, -1, 0]);
  if (downCenter !== 'W') return false;
  return DOWN_EDGES.every((p) => {
    const bot = stickerAt(s, p, [0, -1, 0]);
    const sideN = [p[0], 0, p[2]];
    const side = stickerAt(s, p, sideN);
    return bot && side && bot.c === downCenter && side.c === centerColor(s, sideN);
  });
}

function countSolvedCubies(s, positions) {
  let count = 0;
  for (const p of positions) {
    const st = s.filter((t) => t.p[0] === p[0] && t.p[1] === p[1] && t.p[2] === p[2]);
    if (st.length > 0 && st.every((t) => t.c === centerColor(s, t.n))) {
      count++;
    }
  }
  return count;
}

function checkBottomLayer(s) {
  return checkWhiteCross(s) && countSolvedCubies(s, DOWN_CORNERS) === 4;
}

function checkF2L(s) {
  return checkBottomLayer(s) && countSolvedCubies(s, MID_EDGES) === 4;
}

function checkYellowCross(s) {
  const upCenter = centerColor(s, [0, 1, 0]);
  if (upCenter !== 'Y') return false;
  return UP_EDGES.every((p) => {
    const top = stickerAt(s, p, [0, 1, 0]);
    return top && top.c === upCenter;
  });
}

function checkYellowCrossMatched(s) {
  if (!checkYellowCross(s)) return false;
  return UP_EDGES.every((p) => {
    const sideN = [p[0], 0, p[2]];
    const side = stickerAt(s, p, sideN);
    return side && side.c === centerColor(s, sideN);
  });
}

function checkLeftWall(s) {
  if (!Array.isArray(s) || s.length !== 54) return false;
  return s
    .filter((t) => t.h[0] === -1 && t.h[1] <= 0)
    .every((t) => t.c === centerColor(s, t.n));
}

function checkRightWall(s) {
  if (!Array.isArray(s) || s.length !== 54) return false;
  return s
    .filter((t) => t.h[0] === 1 && t.h[1] <= 0)
    .every((t) => t.c === centerColor(s, t.n));
}

function checkBothWalls(s) {
  return checkLeftWall(s) && checkRightWall(s);
}

function checkRouxCorners(s) {
  if (!checkBothWalls(s)) return false;
  return s
    .filter((t) => t.h[1] === 1 && t.h[0] !== 0 && t.h[2] !== 0)
    .every((t) => t.c === centerColor(s, t.n));
}

function checkTopCornersPositioned(s) {
  return UP_CORNERS.every((p) => {
    const st = s.filter((t) => t.p[0] === p[0] && t.p[1] === p[1] && t.p[2] === p[2]);
    if (st.length !== 3) return false;
    const colors = st.map((t) => t.c).sort().join('');
    const homeColors = st.map((t) => centerColor(s, t.n)).sort().join('');
    return colors === homeColors;
  });
}

function checkYellowFace(s) {
  const upCenter = centerColor(s, [0, 1, 0]);
  if (upCenter !== 'Y') return false;
  const topStickers = s.filter((t) => t.n[1] === 1);
  return topStickers.length === 9 && topStickers.every((t) => t.c === upCenter);
}

function checkTopCornersSolved(s) {
  return countSolvedCubies(s, UP_CORNERS) === 4;
}

function buildStepChecker(stepId) {
  return (state) => {
    if (stepId === '7' || stepId === 'r4') return isSolved(state);
    if (stepId === 'r1') return checkLeftWall(state);
    if (stepId === 'r2') return checkBothWalls(state);
    if (stepId === 'r3') return checkRouxCorners(state);
    const s = orientWhiteDown(state);
    if (!s) return false;
    switch (stepId) {
      case '1':
        return checkWhiteCross(s);
      case 'e1':
        return checkWhiteCross(s) && countSolvedCubies(s, DOWN_CORNERS) >= 3;
      case '2':
        return checkBottomLayer(s);
      case '3':
        return checkF2L(s);
      case 'e2':
        return (
          checkWhiteCross(s) &&
          countSolvedCubies(s, DOWN_CORNERS) >= 3 &&
          countSolvedCubies(s, MID_EDGES) >= 3
        );
      case '4':
        return checkF2L(s) && checkYellowCross(s);
      case 'e3':
        return (
          checkWhiteCross(s) &&
          countSolvedCubies(s, DOWN_CORNERS) >= 3 &&
          countSolvedCubies(s, MID_EDGES) >= 3 &&
          checkYellowCross(s)
        );
      case '5':
        return checkF2L(s) && checkYellowCrossMatched(s);
      case '6':
        return checkF2L(s) && checkYellowCrossMatched(s) && checkTopCornersPositioned(s);
      case 'e4':
        return checkF2L(s) && checkYellowFace(s) && checkTopCornersSolved(s);
      default:
        return checkWhiteCross(s);
    }
  };
}

const STEP_COPY = {
  '1': {
    title: 'Luyện Bước 1 · Dấu Cộng Trắng',
    goalText: 'Bé xếp 4 cánh trắng xuống đáy khớp đúng với 4 ô tâm xung quanh nhé!',
  },
  '2': {
    title: 'Luyện Bước 2 · 4 Góc Trắng Về Nhà',
    goalText: 'Dấu Cộng Trắng sẵn rồi! Bé dùng nhịp P đưa 4 bạn góc trắng về đủ tầng đáy nha.',
  },
  '3': {
    title: 'Luyện Bước 3 · Xây Tầng Giữa',
    goalText: 'Tầng 1 đẹp rồi! Bé lắp đầy 4 bạn cạnh tầng giữa không có màu vàng nhé.',
  },
  '4': {
    title: 'Luyện Bước 4 · Dấu Cộng Vàng',
    goalText: 'Hai tầng dưới xong rồi! Bé đọc thần chú F · P · F\' để vẽ Dấu Cộng Vàng trên trời nha.',
  },
  '5': {
    title: 'Luyện Bước 5 · Khớp Màu 4 Cạnh Vàng',
    goalText: 'Dấu Cộng Vàng đã sáng! Bé dùng Sune + U để cả 4 bạn cạnh dấu cộng trùng màu 4 mặt bên nhé.',
  },
  '6': {
    title: 'Luyện Bước 6 · Góc Vàng Đúng Phòng',
    goalText: '4 cạnh dấu cộng đã khớp màu rồi! Bé đưa cả 4 bạn góc về đúng phòng mà không xoay U nha.',
  },
  '7': {
    title: 'Luyện Bước 7 · Xoay Góc Vàng Về Đích!',
    goalText: 'Tất cả đã đúng phòng rồi! Bé lật úp khối, làm đều P + D đủ 4 góc để chiến thắng nha!',
  },
  r1: {
    title: 'Luyện Roux 1 · Bức Tường Trái',
    goalText: 'Bé lắp kín bức tường bên trái (2 tầng dưới mặt màu đỏ) cho khớp đúng màu nhé!',
  },
  r2: {
    title: 'Luyện Roux 2 · Bức Tường Phải',
    goalText: 'Bức tường trái vững rồi! Bé chỉ xoay R, U, M để xây bức tường phải mà không làm hỏng tường trái nha.',
  },
  r3: {
    title: 'Luyện Roux 3 · 4 Góc Tầng Trên',
    goalText: 'Hai bức tường đẹp lắm rồi! Bé xếp và xoay cả 4 bạn góc vàng trên cùng về đúng màu nhé.',
  },
  r4: {
    title: 'Luyện Roux 4 · 6 Cạnh Cuối Bằng M & U',
    goalText: 'Chỉ còn 6 bạn cạnh cuối thôi! Bé dùng lát giữa M và tầng trên U để hoàn thành cả khối nha!',
  },
  e1: {
    title: 'Luyện Chặng 8 · Dấu Cộng & 3 Góc Trắng',
    goalText: 'Bé xếp Dấu Cộng Trắng và ít nhất 3 góc trắng đúng màu, chừa trống 1 góc làm Cổng Thang Máy nhé!',
  },
  e2: {
    title: 'Luyện Chặng 3 · Cửa 3 Nước Tầng Giữa',
    goalText: 'Cổng Thang Máy đang mở sẵn rồi! Bé dùng cửa 3 nước thả đủ 3 cạnh tầng giữa về nhà nha.',
  },
  e3: {
    title: 'Luyện Chặng 5 Cạnh · Dấu Cộng Vàng',
    goalText: 'Hai tầng dưới đã sẵn sàng! Bé đọc thần chú F · P · F\' thắp sáng Dấu Cộng Vàng nhé.',
  },
  e4: {
    title: 'Luyện Chặng 5 Góc · Xoay Sáng Về Đích!',
    goalText: 'Các góc vàng đang nằm đúng phòng rồi! Bé lật úp z2 rồi dùng P + D hoàn thành cả khối nha!',
  },
};

function shortScramble(rng, minLen = 6, maxLen = 8) {
  const len = minLen + Math.floor(rng() * (maxLen - minLen + 1));
  const seq = [];
  let lastFace = '';
  for (let i = 0; i < len; i++) {
    const candidates = SHORT_SCRAMBLE_POOL.filter((m) => m[0] !== lastFace);
    const mv = pick(candidates, rng);
    seq.push(mv);
    lastFace = mv[0];
  }
  return seq.join(' ');
}

function invTwistSeq(pattern) {
  const segs = [];
  for (let i = 3; i >= 0; i--) {
    segs.push("D'");
    const count = (6 - (pattern[i] % 6)) % 6;
    if (count > 0) segs.push(Array(count).fill('P').join(' '));
  }
  return 'z2 ' + segs.join(' ') + ' z2';
}

function buildSetup(stepId, rng, attempt) {
  switch (stepId) {
    case '1':
    case 'e1':
      return shortScramble(rng, 6, 8);

    case '2': {
      const slotCount = 2 + Math.floor(rng() * 3); // 2..4
      const parts = [];
      for (let i = 0; i < slotCount; i++) {
        const y = i === 0 ? pick(Y_TURNS, rng) : pick(['y', "y'", 'y2'], rng);
        const u = pick(U_TURNS, rng);
        const pCount = 1 + Math.floor(rng() * 3); // 1, 2, or 3
        if (y) parts.push(y);
        if (u) parts.push(u);
        parts.push(Array(pCount).fill('P').join(' '));
      }
      const tailU = pick(U_TURNS, rng);
      if (tailU) parts.push(tailU);
      return parts.join(' ');
    }

    case '3': {
      const count = 2 + Math.floor(rng() * 2); // 2..3
      const parts = [];
      for (let i = 0; i < count; i++) {
        const y = i === 0 ? pick(Y_TURNS, rng) : pick(['y', "y'", 'y2'], rng);
        const u = pick(U_TURNS, rng);
        if (y) parts.push(y);
        if (u) parts.push(u);
        parts.push(rng() < 0.5 ? 'U P T' : "U' T P");
      }
      return parts.join(' ');
    }

    case 'e2': {
      // Bảo toàn dấu cộng trắng + ít nhất 3 góc trắng (DFL, DBL, DBR), đẩy 2–3 cạnh tầng giữa lên trên.
      const extraMoves = [
        "y' D' R U' R' D y",
        "y' D' F' U F D y",
        "y2 D2 R U' R' D2 y2",
      ];
      const parts = [];
      const first = rng() < 0.5 ? "R U' R'" : "F' U F";
      parts.push(first);
      const u1 = pick(U_TURNS, rng);
      if (u1) parts.push(u1);
      const second = pick(extraMoves, rng);
      parts.push(second);
      if (attempt > 0 || rng() < 0.5) {
        const u2 = pick(U_TURNS, rng);
        if (u2) parts.push(u2);
        parts.push(pick(extraMoves.filter((m) => m !== second), rng));
      }
      return parts.join(' ');
    }

    case '4':
    case 'e3': {
      const reps = 1 + Math.floor(rng() * 3); // 1..3
      const parts = [];
      for (let i = 0; i < reps; i++) {
        const u = i === 0 ? pick(U_TURNS, rng) : pick(['U', "U'", 'U2'], rng);
        if (u) parts.push(u);
        parts.push(rng() < 0.8 ? INV_A : A);
      }
      const tailU = pick(U_TURNS, rng);
      if (tailU) parts.push(tailU);
      return parts.join(' ');
    }

    case '5': {
      const y = pick(Y_TURNS, rng);
      const u = pick(U_TURNS, rng);
      const opp = attempt % 2 === 1 || rng() < 0.35;
      const parts = [];
      if (y) parts.push(y);
      parts.push(opp ? `${SUNE_U} U' y' ${SUNE_U} y` : SUNE_U);
      if (u) parts.push(u);
      return parts.join(' ');
    }

    case '6': {
      const y = pick(Y_TURNS, rng);
      const reps = 1 + (attempt % 2);
      const parts = [];
      if (y) parts.push(y);
      for (let i = 0; i < reps; i++) parts.push(NK);
      const endY = pick(Y_TURNS, rng);
      if (endY) parts.push(endY);
      return parts.join(' ');
    }

    case '7':
    case 'e4': {
      const pattern = TWIST_PATTERNS[(Math.floor(rng() * TWIST_PATTERNS.length) + attempt) % TWIST_PATTERNS.length];
      const y = pick(Y_TURNS, rng);
      const parts = [invTwistSeq(pattern)];
      if (y) parts.push(y);
      return parts.join(' ');
    }

    case 'r1':
      return shortScramble(rng, 6, 8);

    case 'r2': {
      const pool = ['R', "R'", 'R2', 'U', "U'", 'U2'];
      const mPairs = ["M' U2 M", "M U2 M'", "U' M' U2 M", 'M2 U2 M2', 'M2 U M2'];
      const parts = [];
      let lastKey = '';
      const len = 4 + Math.floor(rng() * 3);
      for (let i = 0; i < len; i++) {
        const cands = pool.filter((m) => m[0] !== lastKey);
        const mv = pick(cands, rng);
        parts.push(mv);
        lastKey = mv[0];
      }
      if (rng() < 0.7) {
        parts.push(pick(mPairs, rng));
      }
      return parts.join(' ');
    }

    case 'r3': {
      const choices = [
        NK,
        S,
        `${NK} ${S}`,
        invTwistSeq(TWIST_PATTERNS[Math.floor(rng() * TWIST_PATTERNS.length)]),
      ];
      const parts = [];
      const u1 = pick(U_TURNS, rng);
      if (u1) parts.push(u1);
      parts.push(pick(choices, rng));
      if (rng() < 0.5) {
        const u2 = pick(['U', "U'", 'U2'], rng);
        parts.push(u2);
        parts.push(pick([NK, S], rng));
      }
      return parts.join(' ');
    }

    case 'r4': {
      const lseAlgs = [
        "U2 M' U2 M",
        'M2 U2 M2 U2',
        "M' U M' U M' U2 M U M U M U2",
        'M2 U M2 U2 M2 U M2',
        "U' M2 U2 M2 U'",
      ];
      const parts = [pick(lseAlgs, rng)];
      if (attempt === 0 && rng() < 0.45) {
        parts.push(pick(lseAlgs, rng));
      }
      return parts.join(' ');
    }

    default:
      return shortScramble(rng, 6, 8);
  }
}

const ORIENT_MOVES = ['x', "x'", 'y', "y'", 'z', "z'"];

function findStandardOrientMoves(state) {
  const isStd = (s) =>
    centerColor(s, [0, 1, 0]) === 'Y' && centerColor(s, [0, 0, 1]) === 'G';
  if (isStd(state)) return '';
  for (const mv of ['y', "y'", 'y2']) {
    if (isStd(apply(cloneState(state), mv))) return mv;
  }
  const keyOf = (s) =>
    `${centerColor(s, [0, 1, 0])}${centerColor(s, [0, 0, 1])}`;
  const queue = [{ s: cloneState(state), seq: [] }];
  const seen = new Set([keyOf(state)]);
  while (queue.length) {
    const { s, seq } = queue.shift();
    for (const mv of ORIENT_MOVES) {
      const nextS = apply(cloneState(s), mv);
      if (isStd(nextS)) return [...seq, mv].join(' ');
      const k = keyOf(nextS);
      if (!seen.has(k)) {
        seen.add(k);
        queue.push({ s: nextS, seq: [...seq, mv] });
      }
    }
  }
  return '';
}

function finalizeSetup(rawSetup) {
  const state = apply(solved(), rawSetup);
  const orient = findStandardOrientMoves(state);
  if (!orient) return { setupMoves: rawSetup, startState: state };
  apply(state, orient);
  return {
    setupMoves: rawSetup ? `${rawSetup} ${orient}` : orient,
    startState: state,
  };
}

/**
 * Tạo trạng thái luyện tập cho từng bước, đảm bảo các tầng trước vẫn nguyên vẹn,
 * hướng tâm chuẩn (Vàng trên U, Xanh lá trước F) và chưa hoàn thành bước mục tiêu.
 */
export function generateStepPractice(stepId, seed) {
  const id = ALL_STEP_IDS.includes(String(stepId)) ? String(stepId) : '1';
  const rng = makeRng(seed);
  const isStepDone = buildStepChecker(id);
  const copy = STEP_COPY[id];

  let setupMoves = '';
  let startState = solved();

  for (let attempt = 0; attempt < 25; attempt++) {
    const finalized = finalizeSetup(buildSetup(id, rng, attempt));
    if (!isStepDone(finalized.startState)) {
      setupMoves = finalized.setupMoves;
      startState = finalized.startState;
      break;
    }
  }

  // Phương án dự phòng chắc chắn khác solved nếu PRNG rơi vào chu kỳ trùng
  if (isStepDone(startState)) {
    const fallback = {
      '1': "R U F' D' L U2",
      e1: "R U F' D' L U2",
      '2': 'P y P P',
      '3': "U R U' R' U' F' U F y U' L' U L U F U' F'",
      e2: "R U' R' U y' D' R U' R' D y",
      '4': INV_A,
      e3: INV_A,
      '5': SUNE_U,
      '6': NK,
      '7': invTwistSeq([2, 4, 0, 0]),
      e4: invTwistSeq([2, 4, 0, 0]),
      r1: "R U F' D' L U2",
      r2: "R U R' U' M' U2 M",
      r3: NK,
      r4: "U2 M' U2 M",
    }[id];
    const finalized = finalizeSetup(fallback);
    setupMoves = finalized.setupMoves;
    startState = finalized.startState;
  }

  return {
    stepId: id,
    title: copy.title,
    goalText: copy.goalText,
    setupMoves,
    startState,
    isStepDone,
  };
}

function groupCubies(state) {
  const map = new Map();
  for (const t of state) {
    const key = `${t.p[0]},${t.p[1]},${t.p[2]}`;
    let list = map.get(key);
    if (!list) {
      list = [];
      map.set(key, list);
    }
    list.push(t);
  }
  return Array.from(map.values()).map((stickers) => {
    const p = stickers[0].p;
    const h = stickers[0].h;
    const hZeros = (h[0] === 0 ? 1 : 0) + (h[1] === 0 ? 1 : 0) + (h[2] === 0 ? 1 : 0);
    const misplaced = p[0] !== h[0] || p[1] !== h[1] || p[2] !== h[2];
    const wrongColor = stickers.some((t) => t.c !== centerColor(state, t.n));
    const yellowUnoriented = stickers.some((t) => t.c === 'Y' && t.n[1] !== 1);
    const whiteUnoriented = stickers.some((t) => t.c === 'W' && t.n[1] !== -1);
    return {
      p,
      h,
      hZeros,
      stickers,
      unsolved: misplaced || wrongColor,
      misplaced,
      yellowUnoriented,
      whiteUnoriented,
    };
  });
}

function expandFirstMove(nextMove) {
  const raw = String(nextMove || '').trim();
  if (!raw) return '';
  if (raw === 'P') return 'R';
  if (raw === 'T') return "F'";
  return raw;
}

/**
 * Tìm viên gạch mục tiêu và ô nhà tương ứng để làm nổi bật 3D.
 */
export function computeSpotlight(state, step, nextMove) {
  if (
    !Array.isArray(state) ||
    state.length !== 54 ||
    !step ||
    step.demo ||
    step.free ||
    step.mode === 'game' ||
    isSolved(state)
  ) {
    return { piecePos: null, homePos: null };
  }

  const m = expandFirstMove(nextMove);
  const def = m && MV[m[0]] ? MV[m[0]] : null;
  const sliceAxis = def && def[1] !== null ? def[0] : -1;
  const sliceLayer = def && def[1] !== null ? def[1] : null;
  const inSlice = (c) => sliceAxis !== -1 && c.p[sliceAxis] === sliceLayer;

  const cubies = groupCubies(state);
  const id = String(step.id || '');

  let candidates = [];
  if (id === '1') {
    candidates = cubies.filter((c) => c.h[1] === -1 && c.hZeros === 1 && c.unsolved);
  } else if (id === 'e1') {
    candidates = cubies.filter((c) => c.h[1] === -1 && c.hZeros === 1 && c.unsolved);
    if (!candidates.length) {
      candidates = cubies.filter((c) => c.h[1] === -1 && c.hZeros === 0 && c.unsolved);
    }
  } else if (id === '2') {
    candidates = cubies.filter((c) => c.h[1] === -1 && c.hZeros === 0 && c.unsolved);
  } else if (id === '3' || id === 'e2') {
    candidates = cubies.filter((c) => c.h[1] === 0 && c.hZeros === 1 && c.unsolved);
  } else if (id === '4' || id === 'e3') {
    candidates = cubies.filter((c) => c.h[1] === 1 && c.hZeros === 1 && c.yellowUnoriented);
    if (!candidates.length) {
      candidates = cubies.filter((c) => c.h[1] === 1 && c.hZeros === 1 && c.unsolved);
    }
  } else if (id === '5') {
    candidates = cubies.filter((c) => c.h[1] === 1 && c.hZeros === 1 && c.unsolved);
  } else if (id === '6') {
    candidates = cubies.filter((c) => c.h[1] === 1 && c.hZeros === 0 && c.misplaced);
    if (!candidates.length) {
      candidates = cubies.filter((c) => c.h[1] === 1 && c.hZeros === 0 && c.unsolved);
    }
  } else if (id === '7' || id === 'e4') {
    candidates = cubies.filter((c) => c.h[1] === 1 && c.hZeros === 0 && c.yellowUnoriented);
    if (!candidates.length) {
      candidates = cubies.filter((c) => c.h[1] === 1 && c.hZeros === 0 && c.unsolved);
    }
  } else if (id === 'r1') {
    candidates = cubies.filter((c) => c.h[0] === -1 && c.h[1] <= 0 && c.hZeros < 2 && c.unsolved);
  } else if (id === 'r2') {
    candidates = cubies.filter((c) => c.h[0] === 1 && c.h[1] <= 0 && c.hZeros < 2 && c.unsolved);
  } else if (id === 'r3') {
    candidates = cubies.filter((c) => c.h[1] === 1 && c.hZeros === 0 && c.unsolved);
  } else if (id === 'r4') {
    candidates = cubies.filter((c) => c.h[0] === 0 && c.hZeros === 1 && c.unsolved);
    if (!candidates.length) {
      candidates = cubies.filter((c) => c.hZeros === 1 && c.unsolved);
    }
  }

  if (!candidates.length) {
    candidates = cubies.filter((c) => c.hZeros < 2 && c.unsolved);
  }

  if (!candidates.length) {
    return { piecePos: null, homePos: null };
  }

  const best = candidates.find(inSlice) || candidates[0];
  return {
    piecePos: [best.p[0], best.p[1], best.p[2]],
    homePos: [best.h[0], best.h[1], best.h[2]],
  };
}
