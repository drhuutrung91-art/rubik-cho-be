/**
 * Bác Sĩ Rubik — Chẩn đoán khối Rubik 3x3 bị tháo rời, lắp nhầm chiều,
 * vặn lệch góc, lật ngược cạnh, đổi chỗ 2 mảnh hoặc lắp sai nắp tâm.
 * Pure ES module (không phụ thuộc DOM), kiểm chứng bằng tests/verify-doctor.mjs.
 */
import { HOMEC, NAME, apply, cloneState, solved, validate } from './cube-engine.js';

const OPP = { Y: 'W', W: 'Y', G: 'B', B: 'G', O: 'R', R: 'O' };

const CENTER_POS = [
  { key: 'U', p: [0, 1, 0], name: 'trên' },
  { key: 'D', p: [0, -1, 0], name: 'dưới' },
  { key: 'F', p: [0, 0, 1], name: 'trước' },
  { key: 'B', p: [0, 0, -1], name: 'sau' },
  { key: 'R', p: [1, 0, 0], name: 'phải' },
  { key: 'L', p: [-1, 0, 0], name: 'trái' },
];

const ALL_ORIENTATIONS = [
  '', 'y', 'y2', "y'",
  'x', 'x y', 'x y2', "x y'",
  "x'", "x' y", "x' y2", "x' y'",
  'x2', 'x2 y', 'x2 y2', "x2 y'",
  'z', 'z y', 'z y2', "z y'",
  "z'", "z' y", "z' y2", "z' y'",
];

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function parsePos(k) {
  return k.split(',').map(Number);
}

function centerColorAt(s, p) {
  const k = p.join();
  const t = s.find((x) => x.p.join() === k && x.n.join() === k);
  return t ? t.c : 'X';
}

function findOrientToStandard(s) {
  for (const seq of ALL_ORIENTATIONS) {
    const tmp = cloneState(s);
    if (seq) apply(tmp, seq);
    if (
      centerColorAt(tmp, [0, 1, 0]) === 'Y' &&
      centerColorAt(tmp, [0, 0, 1]) === 'G' &&
      centerColorAt(tmp, [0, -1, 0]) === 'W' &&
      centerColorAt(tmp, [1, 0, 0]) === 'O' &&
      centerColorAt(tmp, [-1, 0, 0]) === 'R' &&
      centerColorAt(tmp, [0, 0, -1]) === 'B'
    ) {
      return seq;
    }
  }
  return null;
}

export function describePosVi(pos) {
  const [x, y, z] = Array.isArray(pos) ? pos : parsePos(String(pos));
  const zeros = (x === 0) + (y === 0) + (z === 0);
  const parts = [];
  if (y === 1) parts.push('trên');
  else if (y === -1) parts.push('dưới');
  if (z === 1) parts.push('trước');
  else if (z === -1) parts.push('sau');
  if (x === 1) parts.push('phải');
  else if (x === -1) parts.push('trái');

  if (zeros === 2) return `Ô giữa mặt ${parts[0] || ''}`.trim();
  if (zeros === 1) return `Cạnh ${parts.join(' – ')}`;
  return `Góc ${parts.join(' – ')}`;
}

function pieceColorsLabel(stickers) {
  return stickers.map((t) => NAME[t.c] || '?').join(' – ');
}

function edgePrimaryColor(stickers) {
  return stickers.find((t) => 'YW'.includes(t.c)) || stickers.find((t) => 'GB'.includes(t.c));
}

function isEdgeFlipped(stickers, p) {
  const pr = edgePrimaryColor(stickers);
  if (!pr) return false;
  return p[1] !== 0 ? pr.n[1] === 0 : pr.n[2] === 0;
}

function cornerTwistVal(stickers, p) {
  const ud = stickers.find((t) => t.c === 'Y' || t.c === 'W');
  if (!ud || ud.n[1] !== 0) return 0;
  const a = [0, p[1], 0];
  const cr = cross(a, ud.n);
  return dot(cr, p) > 0 ? 1 : 2;
}

/**
 * Vặn vật lý 1 góc tại chỗ: dir = +1 (theo chiều kim đồng hồ khi nhìn thẳng vào góc),
 * dir = -1 (ngược chiều kim đồng hồ).
 * Theo kiểm chứng hình học: vặn CW (+1) làm tw%3 đổi +2 (mod 3); vặn CCW (-1) làm tw%3 đổi +1.
 */
export function physicalTwistCorner(s, pos, dir) {
  const key = pos.join();
  const st = s.filter((t) => t.p.join() === key);
  if (st.length !== 3) return s;
  const s0 = st.find((t) => t.n[1] !== 0) || st[0];
  const others = st.filter((t) => t !== s0);
  const cw = dot(cross(s0.n, others[0].n), pos) < 0
    ? [s0, others[0], others[1]]
    : [s0, others[1], others[0]];
  const cols = cw.map((t) => t.c);
  if (dir === 1) {
    cw[0].c = cols[2];
    cw[1].c = cols[0];
    cw[2].c = cols[1];
  } else {
    cw[0].c = cols[1];
    cw[1].c = cols[2];
    cw[2].c = cols[0];
  }
  return s;
}

/**
 * Tháo và lật ngược 1 viên cạnh tại pos (giữ nguyên các miếng khác).
 */
export function physicalFlipEdge(s, pos) {
  const key = pos.join();
  const st = s.filter((t) => t.p.join() === key);
  if (st.length !== 2) return s;
  const tmp = st[0].c;
  st[0].c = st[1].c;
  st[1].c = tmp;
  return s;
}

/**
 * Tháo và đổi chỗ 2 viên cạnh posA và posB, đồng thời giữ nguyên cờ lật cạnh
 * để không vô tình làm phát sinh lỗi lật cạnh ngoài ý muốn.
 */
export function physicalSwapEdges(s, posA, posB) {
  const keyA = posA.join();
  const keyB = posB.join();
  if (keyA === keyB) return s;
  const stA = s.filter((t) => t.p.join() === keyA);
  const stB = s.filter((t) => t.p.join() === keyB);
  if (stA.length !== 2 || stB.length !== 2) return s;

  const flippedA = isEdgeFlipped(stA, posA);
  const flippedB = isEdgeFlipped(stB, posB);

  const prA = edgePrimaryColor(stA);
  const secA = stA.find((t) => t !== prA);
  const prB = edgePrimaryColor(stB);
  const secB = stB.find((t) => t !== prB);
  const colA = [prA.c, secA.c]; // [primary, secondary]
  const colB = [prB.c, secB.c];

  const place = (slot, slotPos, cols, flipped) => {
    const primaryStick =
      slotPos[1] !== 0
        ? slot.find((t) => (flipped ? t.n[1] === 0 : t.n[1] !== 0))
        : slot.find((t) => (flipped ? t.n[2] === 0 : t.n[2] !== 0));
    const secondaryStick = slot.find((t) => t !== primaryStick);
    primaryStick.c = cols[0];
    secondaryStick.c = cols[1];
  };

  // Bảo toàn parity lật cạnh của từng khe khi hoán đổi
  place(stA, posA, colB, flippedB);
  place(stB, posB, colA, flippedA);
  return s;
}

function checkCenters(s) {
  const colors = {};
  const list = [];
  for (const cp of CENTER_POS) {
    const c = centerColorAt(s, cp.p);
    colors[cp.key] = c;
    list.push({ ...cp, c });
  }
  const vals = Object.values(colors);
  const uniq = new Set(vals);
  if (uniq.size !== 6 || vals.some((v) => !NAME[v])) {
    const dupIssues = [];
    const seen = {};
    for (const item of list) {
      if (seen[item.c]) {
        dupIssues.push(`${describePosVi(item.p)} và ${describePosVi(seen[item.c].p)} đều là màu ${NAME[item.c] || '?'}`);
      } else {
        seen[item.c] = item;
      }
    }
    return {
      ok: false,
      code: 'center-swap',
      title: 'Nắp ô giữa bị lắp trùng hoặc thiếu màu',
      detail: dupIssues.join('; ') || 'Sáu ô giữa phải là 6 màu khác nhau hoàn toàn.',
      positions: list.map((x) => x.p),
      orientSeq: null,
    };
  }

  const badPairs = [];
  for (const [a, b, label] of [
    ['U', 'D', 'Trên – Dưới'],
    ['F', 'B', 'Trước – Sau'],
    ['R', 'L', 'Phải – Trái'],
  ]) {
    if (OPP[colors[a]] !== colors[b]) {
      badPairs.push(`cặp ${label} đang là ${NAME[colors[a]]} – ${NAME[colors[b]]}`);
    }
  }
  if (badPairs.length) {
    return {
      ok: false,
      code: 'center-swap',
      title: 'Nắp ô giữa lắp nhầm cặp đối diện!',
      detail: `Phát hiện ${badPairs.join(', ')}. Chuẩn luôn là: Vàng ↔ Trắng, Xanh lá ↔ Xanh dương, Cam ↔ Đỏ.`,
      positions: list.map((x) => x.p),
      orientSeq: null,
    };
  }

  const orientSeq = findOrientToStandard(s);
  if (orientSeq === null) {
    return {
      ok: false,
      code: 'center-swap',
      title: 'Hai mặt kề nhau của nắp tâm bị lắp ngược bên!',
      detail: 'Ba cặp đối diện đã đúng nhưng thứ tự xoay vòng bị ngược gương (thường do tháo 2 nắp tâm cạnh nhau như Cam ↔ Đỏ hoặc Xanh lá ↔ Xanh dương rồi lắp đổi chỗ).',
      positions: [
        [1, 0, 0],
        [-1, 0, 0],
      ],
      orientSeq: null,
    };
  }
  return { ok: true, orientSeq };
}

function parityOfPositions(posMap, filterKeys) {
  const seen = new Set();
  let swaps = 0;
  for (const k of filterKeys) {
    if (seen.has(k)) continue;
    let len = 0;
    let x = k;
    while (x && !seen.has(x)) {
      seen.add(x);
      x = posMap[x];
      len++;
    }
    if (len > 1) swaps += len - 1;
  }
  return swaps % 2;
}

function buildHomeByColors() {
  const homeBy = {};
  for (const k in HOMEC) homeBy[HOMEC[k]] = k;
  return homeBy;
}

function mapKeyThroughOrient(workState, orientSeq, targetKey) {
  // Tìm toạ độ gốc tương ứng với workKey bằng cách gắn ID từng sticker
  if (!orientSeq) return parsePos(targetKey);
  const idxMap = workState.filter((t) => t.p.join() === targetKey);
  return idxMap.length ? [...idxMap[0].origP] : parsePos(targetKey);
}

/**
 * Chẩn đoán đầy đủ tình trạng khối Rubik: khỏe mạnh, thiếu ô, sai màu/sticker,
 * lắp sai nắp tâm, vặn góc, lật cạnh, hay đổi chỗ 2 mảnh.
 */
export function diagnoseCube(state) {
  if (!Array.isArray(state) || state.length !== 54) {
    return {
      status: 'incomplete',
      solvable: false,
      summary: 'Chưa đủ dữ liệu 54 ô màu để khám khối.',
      issues: [],
      canVirtualRepair: false,
    };
  }

  // 1. Ô chưa tô
  const missing = state.filter((t) => t.c === 'X' || !NAME[t.c]);
  if (missing.length > 0) {
    const posList = [...new Set(missing.map((t) => t.p.join()))].slice(0, 4).map((k) => describePosVi(k));
    return {
      status: 'incomplete',
      solvable: false,
      summary: `Vẫn còn ${missing.length} ô chưa tô màu — bé tô đủ 54 ô để Bác Sĩ khám chính xác nhé!`,
      issues: [
        {
          code: 'incomplete',
          severity: 'info',
          title: `Còn ${missing.length} ô trống chưa có màu`,
          detail: `Một vài vị trí chưa tô: ${posList.join(', ')}.`,
          fixHint: 'Bé chạm chọn màu ở bảng màu rồi tô kín các ô màu xám trên sơ đồ nhé.',
          positions: missing.slice(0, 2).map((t) => [...t.p]),
        },
      ],
      canVirtualRepair: false,
    };
  }

  // 2. Kiểm tra 6 nắp tâm (trước khi dựa vào hệ màu chuẩn)
  const centerCheck = checkCenters(state);
  if (!centerCheck.ok) {
    return {
      status: 'center-error',
      solvable: false,
      summary: '🩺 Phát hiện nắp ô giữa (tâm) có dấu hiệu bị lắp nhầm mặt!',
      issues: [
        {
          code: centerCheck.code,
          severity: 'error',
          title: centerCheck.title,
          detail: centerCheck.detail,
          fixHint: 'Ba mẹ mở nhẹ nắp tròn ở giữa mặt bị nhầm rồi lắp đúng 3 cặp đối diện (Vàng ↔ Trắng, Xanh lá ↔ Xanh dương, Cam ↔ Đỏ).',
          positions: centerCheck.positions.slice(0, 2),
        },
      ],
      canVirtualRepair: false,
    };
  }

  // 3. Đếm số lượng từng màu (mỗi màu phải đúng 9 ô)
  const cnt = {};
  for (const t of state) cnt[t.c] = (cnt[t.c] || 0) + 1;
  const countIssues = [];
  for (const c of 'YWGBOR') {
    if (cnt[c] !== 9) {
      countIssues.push(`${NAME[c]}: ${cnt[c] || 0}/9`);
    }
  }

  // 4. Đưa bản sao làm việc về đúng hướng chuẩn (U=Y, F=G) nhưng giữ toạ độ gốc origP để soi đúng trên 3D
  const work = state.map((t) => ({ p: [...t.p], n: [...t.n], c: t.c, h: [...t.h], origP: [...t.p] }));
  if (centerCheck.orientSeq) apply(work, centerCheck.orientSeq);

  const byPos = {};
  for (const t of work) {
    const k = t.p.join();
    (byPos[k] = byPos[k] || []).push(t);
  }
  const homeBy = buildHomeByColors();
  const used = {};
  const map = {};
  const stickerIssues = [];

  if (countIssues.length) {
    stickerIssues.push({
      code: 'wrong-count',
      severity: 'error',
      title: 'Số lượng ô màu chưa cân bằng (cần đúng 9 ô/màu)',
      detail: `Hiện tại đang lệch: ${countIssues.join(', ')}.`,
      fixHint: 'Thường do bé tô nhầm hoặc quét nhầm ánh sáng (hay nhầm Đỏ ↔ Cam, Vàng ↔ Trắng). Nếu khối thật thật sự lệch số ô thì có thể sticker bị dán nhầm!',
      positions: [],
    });
  }

  for (const k of Object.keys(byPos).sort()) {
    const st = byPos[k];
    if (st.length < 2) continue;
    const sorted = st.map((t) => t.c).sort().join('');
    const h = homeBy[sorted];
    const origP = [...st[0].origP];
    if (!h) {
      stickerIssues.push({
        code: 'impossible-piece',
        severity: 'error',
        title: `Miếng ${describePosVi(origP)} có cặp màu không tồn tại`,
        detail: `Màu đang có: ${pieceColorsLabel(st)}. Trên Rubik chuẩn không có miếng nào chứa 2 màu đối diện nhau.`,
        fixHint: 'Bé soi lại xem có tô nhầm 1 mặt hoặc quét camera bị loá màu không. Nếu khối thật đúng vậy thì có miếng dán sai sticker hoặc lắp sai!',
        positions: [origP],
      });
    } else if (used[h]) {
      const otherOrig = [...byPos[used[h]][0].origP];
      stickerIssues.push({
        code: 'duplicate-piece',
        severity: 'error',
        title: `Có 2 miếng giống hệt nhau (${pieceColorsLabel(st)})`,
        detail: `Trùng ở ${describePosVi(otherOrig)} và ${describePosVi(origP)}.`,
        fixHint: 'Thường do bé tô hoặc quét trùng màu ở một trong hai miếng. Ba mẹ kiểm tra lại 2 vị trí này trên khối thật nhé!',
        positions: [otherOrig, origP],
      });
    } else {
      used[h] = k;
      map[k] = h;
    }
  }

  if (stickerIssues.length > 0) {
    return {
      status: 'sticker-error',
      solvable: false,
      summary: '🔍 Có lỗi màu sắc hoặc miếng trùng — bé kiểm tra lại ở các vị trí được đánh dấu nhé!',
      issues: stickerIssues,
      canVirtualRepair: false,
    };
  }

  // 5. Đủ 20 mảnh hợp lệ — kiểm tra đồng thời 3 định luật bất biến của Rubik!
  let tw = 0;
  let flip = 0;
  const twistedCorners = [];
  const flippedEdges = [];
  const displacedCorners = [];
  const displacedEdges = [];

  for (const k of Object.keys(byPos).sort()) {
    const st = byPos[k];
    const p = parsePos(k);
    if (st.length === 3) {
      const tv = cornerTwistVal(st, p);
      if (tv !== 0) twistedCorners.push({ k, p, tv, origP: [...st[0].origP] });
      tw += tv;
      if (map[k] !== k) displacedCorners.push({ k, p, origP: [...st[0].origP] });
    } else if (st.length === 2) {
      const fl = isEdgeFlipped(st, p);
      if (fl) flippedEdges.push({ k, p, origP: [...st[0].origP] });
      if (fl) flip++;
      if (map[k] !== k) displacedEdges.push({ k, p, origP: [...st[0].origP] });
    }
  }

  const cornerKeys = Object.keys(map).filter((k) => byPos[k].length === 3);
  const edgeKeys = Object.keys(map).filter((k) => byPos[k].length === 2);
  const cPar = parityOfPositions(map, cornerKeys);
  const ePar = parityOfPositions(map, edgeKeys);

  const issues = [];

  // 5a. Sai parity đổi chỗ 2 mảnh
  if (cPar !== ePar) {
    // Ưu tiên 2 cạnh đang bị đổi chỗ ở tầng trên hoặc đúng cặp 2 cạnh duy nhất sai chỗ
    let pair = [];
    if (displacedEdges.length === 2) {
      pair = displacedEdges;
    } else {
      // Tìm 1 chu trình lẻ trong các cạnh; nếu không có (chỉ góc lẻ) thì chọn 2 cạnh tầng trên để hoán đổi sửa parity
      const seen = new Set();
      let oddCycle = null;
      for (const ek of edgeKeys) {
        if (seen.has(ek)) continue;
        const cyc = [];
        let x = ek;
        while (!seen.has(x)) {
          seen.add(x);
          cyc.push(x);
          x = map[x];
        }
        if (cyc.length >= 2 && cyc.length % 2 === 0) {
          oddCycle = cyc;
          break;
        }
      }
      if (oddCycle) {
        const a = oddCycle[0];
        const b = oddCycle[1];
        pair = [
          { k: a, p: parsePos(a), origP: mapKeyThroughOrient(work, centerCheck.orientSeq, a) },
          { k: b, p: parsePos(b), origP: mapKeyThroughOrient(work, centerCheck.orientSeq, b) },
        ];
      } else {
        const topE = displacedEdges.filter((e) => e.p[1] === 1);
        const src = topE.length >= 2 ? topE : displacedEdges.length >= 2 ? displacedEdges : edgeKeys.slice(0, 2).map((ek) => ({ k: ek, p: parsePos(ek), origP: mapKeyThroughOrient(work, centerCheck.orientSeq, ek) }));
        pair = src.slice(0, 2);
      }
    }
    const labelA = describePosVi(pair[0].origP);
    const labelB = describePosVi(pair[1].origP);
    issues.push({
      code: 'parity-swap',
      severity: 'error',
      title: 'Hai miếng đang bị lắp đổi chỗ cho nhau!',
      detail: `Không có cách xoay bình thường nào sửa được lỗi lẻ cặp này. Cách nhanh nhất: đổi chỗ giữa ${labelA} và ${labelB}.`,
      fixHint: `Ba mẹ xoay tầng trên nghiêng 45°, nhẹ nhàng gỡ ${labelA} và ${labelB} ra rồi đổi chỗ lắp lại là xong!`,
      positions: [pair[0].origP, pair[1].origP],
      repair: { type: 'swap-edges', posA: pair[0].origP, posB: pair[1].origP },
    });
  }

  // 5b. Lật ngược cạnh
  if (flip % 2 !== 0) {
    let target;
    if (flippedEdges.length === 1) {
      target = flippedEdges[0];
    } else {
      const topFlip = flippedEdges.find((e) => e.p[1] === 1);
      target = topFlip || flippedEdges[0] || {
        k: '0,1,1',
        p: [0, 1, 1],
        origP: mapKeyThroughOrient(work, centerCheck.orientSeq, '0,1,1'),
      };
    }
    const posLabel = describePosVi(target.origP);
    issues.push({
      code: 'edge-flip',
      severity: 'error',
      title: flippedEdges.length === 1
        ? `1 viên cạnh bị lật ngược (${posLabel})`
        : 'Có số lẻ viên cạnh bị tháo lắp ngược mặt!',
      detail: `Chỉ cần tháo nhẹ và lật ngược 1 viên cạnh (gợi ý: ${posLabel}) là hết lỗi lật cạnh ngay.`,
      fixHint: `Ba mẹ xoay tầng trên nghiêng 45°, lấy nhẹ ${posLabel} ra, lật ngược 180° rồi ấn nhẹ lại vào khe.`,
      positions: [target.origP],
      repair: { type: 'flip-edge', pos: target.origP },
    });
  }

  // 5c. Vặn lệch góc
  if (tw % 3 !== 0) {
    const repairDir = tw % 3 === 1 ? 1 : -1;
    const dirText = repairDir === 1
      ? 'theo chiều kim đồng hồ ↻ (1/3 vòng)'
      : 'ngược chiều kim đồng hồ ↺ (1/3 vòng)';
    let target;
    if (twistedCorners.length === 1) {
      target = twistedCorners[0];
    } else {
      const topTw = twistedCorners.find((c) => c.p[1] === 1);
      target = topTw || twistedCorners[0] || {
        k: '1,1,1',
        p: [1, 1, 1],
        origP: mapKeyThroughOrient(work, centerCheck.orientSeq, '1,1,1'),
      };
    }
    const posLabel = describePosVi(target.origP);
    issues.push({
      code: 'corner-twist',
      severity: 'error',
      title: twistedCorners.length === 1
        ? `1 viên góc bị vặn lệch (${posLabel})`
        : 'Có góc bị vặn xoay sai chiều tại chỗ!',
      detail: `Gợi ý sửa nhanh nhất: vặn nhẹ ${posLabel} ${dirText} (khi nhìn thẳng từ ngoài vào góc đó).`,
      fixHint: `Ba mẹ giữ chặt thân khối, dùng 2 ngón tay xoay nhẹ ${posLabel} ${dirText} — nhớ xoay thật nhẹ, nếu khựng thì nghiêng tầng trên 1 chút rồi vặn lại.`,
      positions: [target.origP],
      repair: { type: 'twist-corner', pos: target.origP, dir: repairDir },
    });
  }

  if (issues.length === 0) {
    return {
      status: 'healthy',
      solvable: true,
      summary: '✅ Khối Rubik khỏe mạnh — KHÔNG bị lắp ngược! Giải được 100%!',
      issues: [],
      canVirtualRepair: false,
    };
  }

  return {
    status: 'disassembled',
    solvable: false,
    summary: `🩺 Phát hiện ${issues.length} lỗi lắp nhầm chiều trên khối Rubik — bé nhờ ba mẹ sửa nhẹ là giải được ngay!`,
    issues,
    canVirtualRepair: true,
  };
}

/**
 * Sửa thử trên khối ảo để xác nhận các bước hướng dẫn sửa thật sẽ đưa khối về trạng thái giải được.
 */
export function applyVirtualRepair(state, diagnosis = null) {
  const diag = diagnosis || diagnoseCube(state);
  if (!diag.canVirtualRepair || !diag.issues.length) {
    return {
      ok: false,
      error: 'Khối hiện chưa thể sửa tự động trên khối ảo (hãy tô đủ màu và sửa nắp tâm trước).',
      state: cloneState(state),
      appliedSteps: [],
    };
  }

  const repaired = cloneState(state);
  const appliedSteps = [];

  // Thứ tự an toàn: đổi chỗ 2 cạnh trước -> lật cạnh -> vặn góc
  const order = { 'swap-edges': 1, 'flip-edge': 2, 'twist-corner': 3 };
  const repairs = diag.issues
    .filter((i) => i.repair)
    .map((i) => ({ ...i.repair, title: i.title }))
    .sort((a, b) => (order[a.type] || 9) - (order[b.type] || 9));

  for (const r of repairs) {
    if (r.type === 'swap-edges') {
      physicalSwapEdges(repaired, r.posA, r.posB);
      appliedSteps.push(`Đổi chỗ ${describePosVi(r.posA)} ↔ ${describePosVi(r.posB)}`);
    } else if (r.type === 'flip-edge') {
      physicalFlipEdge(repaired, r.pos);
      appliedSteps.push(`Lật ngược ${describePosVi(r.pos)}`);
    } else if (r.type === 'twist-corner') {
      physicalTwistCorner(repaired, r.pos, r.dir);
      const dirWord = r.dir === 1 ? 'theo chiều kim đồng hồ ↻' : 'ngược chiều kim đồng hồ ↺';
      appliedSteps.push(`Vặn ${describePosVi(r.pos)} ${dirWord}`);
    }
  }

  // Bảo đảm an toàn tuyệt đối: kiểm tra lại bằng diagnoseCube (hỗ trợ cả khối đang xoay hướng khác)
  const check = diagnoseCube(repaired);
  if (!check.solvable) {
    return {
      ok: false,
      error: check.issues[0]?.title || check.summary,
      state: cloneState(state),
      appliedSteps,
    };
  }

  return {
    ok: true,
    state: repaired,
    appliedSteps,
  };
}

/**
 * 5 thẻ triệu chứng "Khám nhanh 5 giây" — phụ huynh & bé nhìn mắt thường là biết ngay lỗi!
 */
export const SYMPTOM_CARDS = [
  {
    id: 'odd-yellow-edges',
    emoji: '➕',
    title: 'Mặt vàng chỉ có 1 hoặc 3 cánh',
    subtitle: 'Không thể ra Dấu Cộng vàng dù thử mãi',
    svg: '<svg viewBox="0 0 90 90" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="6" width="78" height="78" rx="12" fill="#24293d"/><rect x="12" y="12" width="20" height="20" rx="4" fill="#636b82"/><rect x="35" y="12" width="20" height="20" rx="4" fill="#ffd500"/><rect x="58" y="12" width="20" height="20" rx="4" fill="#636b82"/><rect x="12" y="35" width="20" height="20" rx="4" fill="#ffd500"/><rect x="35" y="35" width="20" height="20" rx="4" fill="#ffd500"/><rect x="58" y="35" width="20" height="20" rx="4" fill="#ffd500"/><rect x="12" y="58" width="20" height="20" rx="4" fill="#636b82"/><rect x="35" y="58" width="20" height="20" rx="4" fill="#ff5252" stroke="#ffffff" stroke-width="2.5"/><rect x="58" y="58" width="20" height="20" rx="4" fill="#636b82"/></svg>',
    verdict: '100% có ít nhất 1 viên cạnh bị tháo lắp ngược mặt!',
    cause: 'Khi khối bung ra và lắp lại, lỡ gắn ngược 1 miếng cạnh (2 màu đổi chiều cho nhau).',
    steps: [
      'Xoay nhẹ tầng trên nghiêng khoảng 45 độ.',
      'Dùng ngón tay lấy 1 viên cạnh vàng–màu ở tầng trên ra (thường là viên đang quay sai màu).',
      'Lật ngược viên đó lại 180 độ rồi ấn nhẹ vào khe cũ.',
      'Xoay lại bình thường — giờ mặt vàng sẽ có số cánh chẵn (0, 2 hoặc 4) và giải được ngay!',
    ],
    safetyTip: 'Nhớ nhẹ tay khi tháo! Xoay nghiêng 45 độ giúp cạnh trượt ra rất dễ mà không làm gãy ngàm nhựa.',
  },
  {
    id: 'single-twisted-corner',
    emoji: '🌀',
    title: 'Đúng hết rồi, dư đúng 1 góc lệch màu',
    subtitle: 'Mọi mặt xong xuôi trừ 1 góc bị xoay nghiêng',
    svg: '<svg viewBox="0 0 90 90" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="6" width="78" height="78" rx="12" fill="#24293d"/><rect x="12" y="12" width="20" height="20" rx="4" fill="#ffd500"/><rect x="35" y="12" width="20" height="20" rx="4" fill="#ffd500"/><rect x="58" y="12" width="20" height="20" rx="4" fill="#ffd500"/><rect x="12" y="35" width="20" height="20" rx="4" fill="#ffd500"/><rect x="35" y="35" width="20" height="20" rx="4" fill="#ffd500"/><rect x="58" y="35" width="20" height="20" rx="4" fill="#ffd500"/><rect x="12" y="58" width="20" height="20" rx="4" fill="#ffd500"/><rect x="35" y="58" width="20" height="20" rx="4" fill="#ffd500"/><rect x="58" y="58" width="20" height="20" rx="4" fill="#ff7a2f" stroke="#ffffff" stroke-width="2.5"/></svg>',
    verdict: 'Chắc chắn 1 viên góc bị vặn xoay tại chỗ!',
    cause: 'Trong lúc bé chơi hoặc rơi khối, 1 viên góc bị vặn 1/3 vòng — không công thức xoay nào tự sửa được 1 góc lẻ.',
    steps: [
      'Giữ chặt 2 tầng dưới của khối Rubik cho khỏi xê dịch.',
      'Dùng ngón cái và ngón trỏ nắm nhẹ đúng viên góc bị lệch màu.',
      'Xoay tại chỗ 1/3 vòng cho tới khi mặt vàng ngửa lên trên khớp với cả 3 mặt.',
      'Nếu hơi cứng, xoay lệch tầng trên một xíu rồi vặn thật nhẹ là vào khớp!',
    ],
    safetyTip: 'Chỉ vặn đúng 1 viên góc đó — không cần tháo bung cả khối đâu ba mẹ nhé!',
  },
  {
    id: 'two-swapped-pieces',
    emoji: '🔄',
    title: 'Chỉ còn đúng 2 miếng đổi chỗ nhau',
    subtitle: 'Ví dụ 2 cạnh hoặc 2 góc đổi nhà cho nhau',
    svg: '<svg viewBox="0 0 90 90" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="6" width="78" height="78" rx="12" fill="#24293d"/><rect x="12" y="12" width="20" height="20" rx="4" fill="#ffd500"/><rect x="35" y="12" width="20" height="20" rx="4" fill="#00a859" stroke="#ffffff" stroke-width="2"/><rect x="58" y="12" width="20" height="20" rx="4" fill="#ffd500"/><rect x="12" y="35" width="20" height="20" rx="4" fill="#ffd500"/><rect x="35" y="35" width="20" height="20" rx="4" fill="#ffd500"/><rect x="58" y="35" width="20" height="20" rx="4" fill="#ffd500"/><rect x="12" y="58" width="20" height="20" rx="4" fill="#ffd500"/><rect x="35" y="58" width="20" height="20" rx="4" fill="#146ef5" stroke="#ffffff" stroke-width="2"/><rect x="58" y="58" width="20" height="20" rx="4" fill="#ffd500"/><path d="M45 26 L45 64" stroke="#ffffff" stroke-width="3" stroke-dasharray="4 4"/></svg>',
    verdict: 'Có 2 miếng bị lắp đổi chỗ cho nhau!',
    cause: 'Trên khối Rubik 3x3 chuẩn, không thể chỉ đổi đúng 2 miếng mà mọi miếng khác đều đứng yên.',
    steps: [
      'Xoay tầng trên nghiêng khoảng 45 độ.',
      'Tháo nhẹ 2 viên cạnh đang đứng sai chỗ (nếu đang là 2 góc sai thì tháo 2 viên cạnh bất kỳ ở tầng trên cũng sửa được lẻ cặp!).',
      'Đổi chỗ 2 viên đó rồi ấn nhẹ lại vào khe.',
      'Giờ bé xoay lại theo bài học là cả khối sẽ khớp hết 100%!',
    ],
    safetyTip: 'Nếu khó tháo 2 viên góc thì ba mẹ cứ đổi chỗ 2 viên cạnh bất kỳ ở tầng trên rồi cho bé giải lại là tự hết lỗi luôn!',
  },
  {
    id: 'wrong-centers',
    emoji: '🎯',
    title: 'Sai màu đối diện hoặc nắp giữa nhầm mặt',
    subtitle: 'Ví dụ Vàng không đối Trắng, hoặc Cam cạnh Đỏ',
    svg: '<svg viewBox="0 0 90 90" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="6" width="78" height="78" rx="12" fill="#24293d"/><circle cx="28" cy="30" r="14" fill="#ffd500"/><circle cx="62" cy="30" r="14" fill="#ffffff"/><circle cx="28" cy="62" r="14" fill="#00a859"/><circle cx="62" cy="62" r="14" fill="#146ef5"/><path d="M40 30 L50 30 M40 62 L50 62" stroke="#ffd500" stroke-width="3" stroke-linecap="round"/></svg>',
    verdict: 'Nắp tròn ở giữa bị tháo ra lắp nhầm mặt!',
    cause: 'Nắp tâm 6 mặt có thể rơi hoặc bị tháo nhầm vị trí làm lệch thứ tự màu chuẩn của khối.',
    steps: [
      'Kiểm tra 3 cặp đối diện chuẩn: Vàng đối diện Trắng, Xanh lá đối diện Xanh dương, Cam đối diện Đỏ.',
      'Cầm khối sao cho Vàng ở trên, Trắng ở dưới, Xanh lá quay về mình → bên phải PHẢI là Cam, bên trái PHẢI là Đỏ!',
      'Dùng móng tay hoặc đầu nhựa mỏng cạy nhẹ 2 nắp tròn bị sai rồi gắn đổi lại.',
    ],
    safetyTip: 'Kiểm tra bằng 1 viên góc Trắng–Xanh lá–Cam có sẵn trên khối: 3 mặt kề nhau quanh góc đó luôn là thứ tự đúng!',
  },
  {
    id: 'full-reassembly',
    emoji: '🧰',
    title: 'Khối bung rời nhiều mảnh tung toé',
    subtitle: 'Hướng dẫn lắp lại từ đầu chuẩn 100%',
    svg: '<svg viewBox="0 0 90 90" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="6" width="78" height="78" rx="12" fill="#24293d"/><rect x="18" y="54" width="54" height="18" rx="4" fill="#ffffff"/><rect x="18" y="34" width="54" height="18" rx="4" fill="#00a859"/><rect x="18" y="14" width="54" height="18" rx="4" fill="#ffd500"/><text x="45" y="67" text-anchor="middle" font-size="11" font-weight="800" fill="#24293d">1 · ĐÁY</text><text x="45" y="47" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff">2 · GIỮA</text><text x="45" y="27" text-anchor="middle" font-size="11" font-weight="800" fill="#24293d">3 · ĐỈNH</text></svg>',
    verdict: 'Lắp thẳng theo trạng thái ĐÃ GIẢI SẴN để không bao giờ bị lỗi!',
    cause: 'Nếu lắp bừa các mảnh vào trục chữ thập thì rất dễ bị 1 góc lệch hoặc 1 cạnh ngược.',
    steps: [
      'Bước 1 (Tầng đáy): đặt tâm Trắng ở dưới, gắn 4 viên cạnh Trắng trước rồi thả 4 viên góc Trắng đúng màu xung quanh.',
      'Bước 2 (Tầng giữa): đặt 4 viên cạnh không có màu Vàng đúng màu 2 mặt bên (giờ cả 2 tầng dưới đã phẳng màu!).',
      'Bước 3 (Tầng đỉnh): đặt 4 góc Vàng đúng chỗ trước, cuối cùng xoay tầng đỉnh nghiêng 45° rồi ấn nhẹ viên cạnh Vàng cuối cùng xuống là khít!',
    ],
    safetyTip: 'Bí kíp vàng: lắp xong màu nào trùng màu đó ngay từ đầu — vừa nhanh vừa đảm bảo giải được 100%!',
  },
];

// Đảm bảo export helper tìm nhanh lỗi để test
export { findOrientToStandard, solved };
