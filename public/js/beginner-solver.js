/**
 * Bộ giải Rubik 3x3 dành riêng cho bé 7 tuổi (pure ES module, không phụ thuộc DOM).
 * Giải theo đúng 7 bước kể chuyện trong lessons.js để bé dễ nhìn, dễ làm theo.
 *
 * Quy ước `movesCount`: số nước xoay cơ bản đã mở rộng (theo `moves()` của cube-engine.js,
 * ví dụ `P` = 4 nước, `U` = 1 nước).
 */
import {
  apply,
  cloneState,
  isSolved,
  moves,
  solved,
  turn,
  validate,
} from './cube-engine.js';
import { NK, SUNE_U } from './lessons.js';

const FACE_MOVES = [
  'U', "U'", 'U2',
  'D', "D'", 'D2',
  'R', "R'", 'R2',
  'L', "L'", 'L2',
  'F', "F'", 'F2',
  'B', "B'", 'B2',
];
// Nhóm mặt để cắt tỉa BFS (tránh xoay cùng mặt liên tiếp hoặc đảo thứ tự 2 mặt đối diện)
const FACE_GROUP = [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5];
const AXIS_GROUP = [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2];

// Tiền tính toán bảng hoán vị 24 sticker cạnh cho 18 phép xoay mặt (siêu nhanh cho BFS Dấu Cộng Trắng)
const EDGE_SLOTS = [];
const EDGE_KEY_TO_IDX = new Map();
{
  const base = solved();
  let idx = 0;
  for (const t of base) {
    const zeros = (t.p[0] === 0) + (t.p[1] === 0) + (t.p[2] === 0);
    if (zeros === 1) {
      EDGE_SLOTS.push({ p: [...t.p], n: [...t.n], homeC: t.c });
      EDGE_KEY_TO_IDX.set(`${t.p.join()}|${t.n.join()}`, idx++);
    }
  }
}

const E_PERM = FACE_MOVES.map((m) => {
  const s = solved();
  turn(s, m);
  const perm = new Int8Array(24);
  for (const t of s) {
    const zeros = (t.p[0] === 0) + (t.p[1] === 0) + (t.p[2] === 0);
    if (zeros !== 1) continue;
    const dst = EDGE_KEY_TO_IDX.get(`${t.p.join()}|${t.n.join()}`);
    // Tìm chỉ số nguồn của sticker t dựa trên h và hướng gốc
    const srcFace = t.c === 'Y' ? [0, 1, 0] : t.c === 'W' ? [0, -1, 0] : t.c === 'G' ? [0, 0, 1] : t.c === 'B' ? [0, 0, -1] : t.c === 'O' ? [1, 0, 0] : [-1, 0, 0];
    const src = EDGE_KEY_TO_IDX.get(`${t.h.join()}|${srcFace.join()}`);
    perm[src] = dst;
  }
  return perm;
});

// 4 cạnh trắng ở đáy theo thứ tự: WG, WO, WB, WR
const WHITE_EDGES = [
  { side: 'G', name: 'Trắng–Xanh lá', sideN: [0, 0, 1], homeP: [0, -1, 1] },
  { side: 'O', name: 'Trắng–Cam', sideN: [1, 0, 0], homeP: [1, -1, 0] },
  { side: 'B', name: 'Trắng–Xanh dương', sideN: [0, 0, -1], homeP: [0, -1, -1] },
  { side: 'R', name: 'Trắng–Đỏ', sideN: [-1, 0, 0], homeP: [-1, -1, 0] },
];

const WHITE_GOAL_IDX = WHITE_EDGES.map((e) => EDGE_KEY_TO_IDX.get(`${e.homeP.join()}|0,-1,0`));

const COLOR_VI = {
  Y: 'Vàng',
  W: 'Trắng',
  G: 'Xanh lá',
  B: 'Xanh dương',
  O: 'Cam',
  R: 'Đỏ',
};

const CORNER_PAIRS = [
  ['G', 'O'],
  ['O', 'B'],
  ['B', 'R'],
  ['R', 'G'],
];

const TOP_CORNERS = [
  [1, 1, 1],
  [1, 1, -1],
  [-1, 1, 1],
  [-1, 1, -1],
];

const TOP_EDGES = [
  [0, 1, 1],
  [1, 1, 0],
  [0, 1, -1],
  [-1, 1, 0],
];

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

function pieceAt(s, p) {
  return s.filter((t) => t.p[0] === p[0] && t.p[1] === p[1] && t.p[2] === p[2]);
}

function findCornerPos(s, colors) {
  const key = [...colors].sort().join('');
  for (let x = -1; x <= 1; x += 2) {
    for (let y = -1; y <= 1; y += 2) {
      for (let z = -1; z <= 1; z += 2) {
        const st = pieceAt(s, [x, y, z]);
        if (st.map((t) => t.c).sort().join('') === key) return [x, y, z];
      }
    }
  }
  return null;
}

function findEdgePos(s, c1, c2) {
  const key = [c1, c2].sort().join('');
  const positions = [
    [0, 1, 1], [1, 1, 0], [0, 1, -1], [-1, 1, 0],
    [1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1],
    [0, -1, 1], [1, -1, 0], [0, -1, -1], [-1, -1, 0],
  ];
  for (const p of positions) {
    const st = pieceAt(s, p);
    if (st.map((t) => t.c).sort().join('') === key) return p;
  }
  return null;
}

function isCornerInRoom(s, p) {
  const st = pieceAt(s, p);
  const cols = st.map((t) => t.c).sort().join('');
  const home = st.map((t) => centerColor(s, t.n)).sort().join('');
  return cols === home;
}

function isCornerSolved(s, p) {
  return pieceAt(s, p).every((t) => t.c === centerColor(s, t.n));
}

function isEdgeSolved(s, p) {
  return pieceAt(s, p).every((t) => t.c === centerColor(s, t.n));
}

function emit(s, segs, mv, note) {
  if (!mv || !mv.trim()) return;
  apply(s, mv);
  segs.push([mv.trim(), note]);
}

function yTurnToFront(s, targetColor) {
  if (centerColor(s, [0, 0, 1]) === targetColor) return '';
  if (centerColor(s, [1, 0, 0]) === targetColor) return 'y';
  if (centerColor(s, [-1, 0, 0]) === targetColor) return "y'";
  return 'y2';
}

function rotateFrontTo(s, segs, targetColor, note) {
  const mv = yTurnToFront(s, targetColor);
  if (mv) emit(s, segs, mv, note || `Xoay cả khối để mặt ${COLOR_VI[targetColor]} quay về trước mặt bé.`);
}

function uMoveTo(fromPos, toPos) {
  // Thứ tự theo chiều U (nhìn từ trên xuống: UF -> UL -> UB -> UR -> UF)
  const ring = ['0,1,1', '-1,1,0', '0,1,-1', '1,1,0'];
  const cRing = ['1,1,1', '-1,1,1', '-1,1,-1', '1,1,-1'];
  const fk = fromPos.join();
  const tk = toPos.join();
  let a = ring.indexOf(fk);
  let b = ring.indexOf(tk);
  if (a === -1) {
    a = cRing.indexOf(fk);
    b = cRing.indexOf(tk);
  }
  const diff = ((b - a) % 4 + 4) % 4;
  if (diff === 0) return '';
  if (diff === 1) return 'U';
  if (diff === 2) return 'U2';
  return "U'";
}

function orientCubeStandard(s, segs) {
  // Đưa tâm Trắng (W) về mặt Dưới (D)
  const findCenterN = (col) => s.find((t) => {
    const z = (t.p[0] === 0) + (t.p[1] === 0) + (t.p[2] === 0);
    return z === 2 && t.c === col;
  }).n;
  const wn = findCenterN('W');
  const wk = wn.join();
  let pre = '';
  if (wk === '0,1,0') pre = 'z2';
  else if (wk === '0,0,1') pre = "x'";
  else if (wk === '0,0,-1') pre = 'x';
  else if (wk === '1,0,0') pre = "y x'";
  else if (wk === '-1,0,0') pre = "y' x'";
  if (pre) {
    emit(s, segs, pre, 'Lật khối cho mặt Trắng xuống đất, mặt Vàng lên trời nhé bé!');
  }
  rotateFrontTo(s, segs, 'G', 'Xoay cả khối cho mặt Xanh lá quay về phía bụng bé nha!');
}

function findWhiteEdgeStickerIdx(s, sideCol) {
  const p = findEdgePos(s, 'W', sideCol);
  const wSticker = pieceAt(s, p).find((t) => t.c === 'W');
  return EDGE_KEY_TO_IDX.get(`${p.join()}|${wSticker.n.join()}`);
}

function bfsSingleCrossEdge(curIdxArr, targetIdx, maxDepth = 7) {
  const k = targetIdx;
  const pack = (a) => {
    let key = 0;
    for (let i = 0; i <= k; i++) key |= a[i] << (i * 5);
    return key;
  };
  const isGoal = (a) => {
    for (let i = 0; i <= k; i++) {
      if (a[i] !== WHITE_GOAL_IDX[i]) return false;
    }
    return true;
  };

  if (isGoal(curIdxArr)) return [];

  const visited = new Set();
  const startKey = pack(curIdxArr);
  visited.add(startKey);

  // Lưu mảng song song để tiết kiệm bộ nhớ & chạy rất nhanh
  let queue = [{ a: curIdxArr.slice(0, k + 1), path: [], lastF: -1, lastA: -1 }];
  for (let depth = 1; depth <= maxDepth; depth++) {
    const nextQ = [];
    for (const node of queue) {
      for (let m = 0; m < 18; m++) {
        const fg = FACE_GROUP[m];
        if (fg === node.lastF) continue;
        // Cắt tỉa đối xứng: nếu vừa xoay mặt cùng trục, bắt buộc thứ tự nhóm tăng dần
        if (AXIS_GROUP[m] === node.lastA && fg < node.lastF) continue;
        const perm = E_PERM[m];
        const na = new Array(k + 1);
        for (let i = 0; i <= k; i++) na[i] = perm[node.a[i]];
        if (isGoal(na)) return [...node.path, FACE_MOVES[m]];
        if (depth < maxDepth) {
          const nk = pack(na);
          if (!visited.has(nk)) {
            visited.add(nk);
            nextQ.push({ a: na, path: [...node.path, FACE_MOVES[m]], lastF: fg, lastA: AXIS_GROUP[m] });
            if (visited.size > 220000) return null;
          }
        }
      }
    }
    queue = nextQ;
    if (!queue.length) break;
  }
  return null;
}

function solveStage1WhiteCross(s) {
  const segs = [];
  orientCubeStandard(s, segs);

  for (let k = 0; k < 4; k++) {
    const cur = WHITE_EDGES.map((e) => findWhiteEdgeStickerIdx(s, e.side));
    if (cur.slice(0, k + 1).every((idx, i) => idx === WHITE_GOAL_IDX[i])) continue;

    let path = bfsSingleCrossEdge(cur, k, 6);
    if (!path) {
      // Dự phòng hiếm khi cần 7 nước
      path = bfsSingleCrossEdge(cur, k, 7);
    }
    if (!path) {
      // Dự phòng đẩy cạnh ra tầng trên rồi chạy lại BFS
      const e = WHITE_EDGES[k];
      const pos = findEdgePos(s, 'W', e.side);
      const kick =
        pos[0] === 1 && pos[2] === 1 ? 'R'
          : pos[0] === 1 && pos[2] === -1 ? "R'"
            : pos[0] === -1 && pos[2] === 1 ? "L'"
              : pos[0] === -1 && pos[2] === -1 ? 'L'
                : pos[2] === 1 ? 'F2'
                  : pos[2] === -1 ? 'B2'
                    : pos[0] === 1 ? 'R2' : 'L2';
      emit(s, segs, kick, `Đưa tạm bạn cạnh ${e.name} lên trên cho dễ xếp nhé.`);
      const cur2 = WHITE_EDGES.map((we) => findWhiteEdgeStickerIdx(s, we.side));
      path = bfsSingleCrossEdge(cur2, k, 7) || [];
    }
    if (path.length) {
      emit(
        s,
        segs,
        path.join(' '),
        `Đưa bạn cạnh ${WHITE_EDGES[k].name} về đúng vị trí trong Dấu Cộng Trắng nè!`
      );
    }
  }
  return segs;
}

function solveStage2WhiteCorners(s) {
  const segs = [];
  if (
    [
      [1, -1, 1],
      [1, -1, -1],
      [-1, -1, 1],
      [-1, -1, -1],
    ].every((p) => isCornerSolved(s, p))
  ) {
    return segs;
  }
  for (const [cF, cR] of CORNER_PAIRS) {
    rotateFrontTo(s, segs, cF);
    if (isCornerSolved(s, [1, -1, 1])) continue;

    let pos = findCornerPos(s, ['W', cF, cR]);
    if (pos[1] === -1) {
      if (!(pos[0] === 1 && pos[2] === 1)) {
        // Đưa phòng chứa góc đang kẹt ra góc trước–phải dưới đáy rồi làm 1 nhịp P mời lên trên
        const targetFront =
          pos[0] === 1 && pos[2] === -1 ? centerColor(s, [1, 0, 0])
            : pos[0] === -1 && pos[2] === -1 ? centerColor(s, [0, 0, -1])
              : centerColor(s, [-1, 0, 0]);
        rotateFrontTo(s, segs, targetFront, `Xoay khối tới góc Trắng–${COLOR_VI[cF]}–${COLOR_VI[cR]} đang nằm dưới đáy.`);
        emit(s, segs, 'P', `Làm 1 nhịp P mời bạn góc Trắng–${COLOR_VI[cF]}–${COLOR_VI[cR]} nhảy lên tầng trên!`);
        rotateFrontTo(s, segs, cF, `Quay lại đúng ngôi nhà mặt ${COLOR_VI[cF]}–${COLOR_VI[cR]} nha bé.`);
      } else {
        emit(s, segs, 'P', `Bạn góc đang ngồi lệch ở góc trước–phải dưới đáy → làm 1 nhịp P đẩy bạn ấy lên tầng trên nhé.`);
      }
      pos = findCornerPos(s, ['W', cF, cR]);
    }

    const uMv = uMoveTo(pos, [1, 1, 1]);
    if (uMv) {
      emit(s, segs, uMv, `Gạt tầng trên đưa bạn góc Trắng–${COLOR_VI[cF]}–${COLOR_VI[cR]} đứng ngay trên nhà của mình.`);
    }

    let n = 0;
    while (!isCornerSolved(s, [1, -1, 1]) && n < 5) {
      apply(s, 'P');
      n++;
    }
    if (n > 0) {
      const look = n === 1 ? 'nhìn sang phải' : n === 3 ? 'nhìn lên trời' : 'nhìn về phía bé';
      segs.push([
        Array(n).fill('P').join(' '),
        `Mặt trắng ${look} → làm ${n} nhịp Tay Phải P là bạn góc Trắng–${COLOR_VI[cF]}–${COLOR_VI[cR]} ngồi ngoan dưới đáy!`,
      ]);
    }
  }
  rotateFrontTo(s, segs, 'G', 'Xoay cả khối về lại mặt Xanh lá phía trước cho dễ nhìn nhé.');
  return segs;
}

function solveStage3MiddleEdges(s) {
  const segs = [];
  if (
    [
      [1, 0, 1],
      [1, 0, -1],
      [-1, 0, 1],
      [-1, 0, -1],
    ].every((p) => isEdgeSolved(s, p))
  ) {
    return segs;
  }
  for (const [c1, c2] of CORNER_PAIRS) {
    let pos = findEdgePos(s, c1, c2);
    if (isEdgeSolved(s, pos)) continue;

    if (pos[1] === 0) {
      // Kẹt ở tầng giữa → xoay khối đưa khe đó ra trước–phải rồi đẩy lên bằng công thức đi phải
      const frontCol =
        pos[0] === 1 && pos[2] === 1 ? centerColor(s, [0, 0, 1])
          : pos[0] === 1 && pos[2] === -1 ? centerColor(s, [1, 0, 0])
            : pos[0] === -1 && pos[2] === -1 ? centerColor(s, [0, 0, -1])
              : centerColor(s, [-1, 0, 0]);
      rotateFrontTo(s, segs, frontCol, `Xoay khối tới bạn cạnh ${COLOR_VI[c1]}–${COLOR_VI[c2]} đang ngồi nhầm ở tầng giữa.`);
      emit(s, segs, "U R U' R' U' F' U F", `Làm nhịp đi phải để mời bạn cạnh ${COLOR_VI[c1]}–${COLOR_VI[c2]} nhảy lên tầng trên!`);
      pos = findEdgePos(s, c1, c2);
    }

    const st = pieceAt(s, pos);
    const upSticker = st.find((t) => t.n[1] === 1);
    const sideSticker = st.find((t) => t.n[1] === 0);
    const frontColor = sideSticker.c;
    const topColor = upSticker.c;

    rotateFrontTo(s, segs, frontColor, `Xoay khối để mặt ${COLOR_VI[frontColor]} quay về phía bé.`);
    pos = findEdgePos(s, c1, c2);
    const uMv = uMoveTo(pos, [0, 1, 1]);
    if (uMv) {
      emit(s, segs, uMv, `Gạt tầng trên ghép bạn cạnh ${COLOR_VI[frontColor]}–${COLOR_VI[topColor]} thành chữ T ngược nhé!`);
    }

    if (topColor === centerColor(s, [1, 0, 0])) {
      emit(s, segs, "U R U' R' U' F' U F", `Màu ${COLOR_VI[topColor]} ở bên phải → làm U · R · U' · R' · U' · F' · U · F (không cần xoay khối)!`);
    } else {
      emit(s, segs, "U' L' U L U F U' F'", `Màu ${COLOR_VI[topColor]} ở bên trái → làm U' · L' · U · L · U · F · U' · F' (không cần xoay khối)!`);
    }
  }
  rotateFrontTo(s, segs, 'G', 'Xong tầng giữa rồi! Quay mặt Xanh lá về phía trước nè.');
  return segs;
}

function solveStage4YellowCross(s) {
  const segs = [];
  const yellowUpEdges = () =>
    TOP_EDGES.filter((p) => stickerAt(s, p, [0, 1, 0]).c === 'Y').map((p) => p.join());

  for (let guard = 0; guard < 6; guard++) {
    const ys = yellowUpEdges();
    if (ys.length === 4) break;
    if (ys.length === 0) {
      emit(s, segs, "F P F'", "Chỉ có 1 chấm vàng → đọc thần chú F · P · F' để nảy mầm chữ L!");
    } else if (ys.length === 2) {
      const hasF = ys.includes('0,1,1');
      const hasB = ys.includes('0,1,-1');
      const hasR = ys.includes('1,1,0');
      const hasL = ys.includes('-1,1,0');
      if (hasF && hasB) {
        emit(s, segs, 'U', 'Đường vàng đang đứng dọc → gạt U cho nằm ngang trước mắt bé.');
      } else if (!(hasL && hasR)) {
        // Chữ L → đặt về góc sau–trái (UL + UB)
        let u = '';
        if (hasF && hasL) u = 'U';
        else if (hasF && hasR) u = 'U2';
        else if (hasB && hasR) u = "U'";
        if (u) emit(s, segs, u, 'Gạt U đặt chữ L vàng gọn vào góc sau–trái nhé!');
      }
      const desc = (hasF && hasB) || (hasL && hasR)
        ? "Đường ngang vàng sẵn sàng → làm F · P · F' là ra Dấu Cộng Vàng ngay!"
        : "Chữ L ở góc sau–trái → làm F · P · F' để biến thành đường ngang vàng!";
      emit(s, segs, "F P F'", desc);
    } else {
      // Trạng thái bất thường không xảy ra trên Rubik hợp lệ; vẫn chặn vòng lặp
      break;
    }
  }
  return segs;
}

function solveStage5YellowCrossEdges(s) {
  const segs = [];
  const edgeOrder = [
    { name: 'F', p: [0, 1, 1], n: [0, 0, 1] },
    { name: 'R', p: [1, 1, 0], n: [1, 0, 0] },
    { name: 'B', p: [0, 1, -1], n: [0, 0, -1] },
    { name: 'L', p: [-1, 1, 0], n: [-1, 0, 0] },
  ];
  const matchedAt = (st) =>
    edgeOrder.filter((e) => stickerAt(st, e.p, e.n).c === centerColor(st, e.n)).map((e) => e.name);

  for (let guard = 0; guard < 6; guard++) {
    const trials = ['', 'U', "U'", 'U2'].map((u) => {
      const tmp = cloneState(s);
      if (u) apply(tmp, u);
      return { u, m: matchedAt(tmp) };
    });

    const all4 = trials.find((t) => t.m.length === 4);
    if (all4) {
      if (all4.u) emit(s, segs, all4.u, 'Gạt tầng trên là cả 4 bạn cạnh dấu cộng vàng trùng màu ngay!');
      break;
    }

    // Ưu tiên 2 cạnh kề nhau → xoay khối đưa về Sau (B) & Phải (R) rồi làm Sune + U
    const adjPairs = [
      { pair: ['R', 'B'], y: '' },
      { pair: ['F', 'R'], y: "y'" },
      { pair: ['B', 'L'], y: 'y' },
      { pair: ['L', 'F'], y: 'y2' },
    ];
    let didAdj = false;
    for (const t of trials) {
      if (t.m.length === 2) {
        const hit = adjPairs.find(({ pair }) => t.m.includes(pair[0]) && t.m.includes(pair[1]));
        if (hit) {
          if (t.u) emit(s, segs, t.u, 'Gạt tầng trên để tìm 2 bạn cạnh kề nhau trùng màu nhé!');
          if (hit.y) emit(s, segs, hit.y, 'Xoay cả khối đặt 2 bạn cạnh trùng màu ở Sau và Phải nha.');
          emit(s, segs, SUNE_U, "Đọc thần chú Sune + U: R · U · R' · U · R · U2 · R' · U — cả 4 cạnh khớp màu rồi!");
          didAdj = true;
          break;
        }
      }
    }
    if (didAdj) continue;

    // 2 cạnh đối diện → làm Sune + U 1 lần để biến thành 2 cạnh kề nhau
    const opp = trials.find((t) => t.m.length === 2);
    if (opp && opp.u) emit(s, segs, opp.u, 'Gạt tầng trên cho 2 bạn cạnh đối diện trùng màu.');
    emit(s, segs, SUNE_U, 'Hai cạnh đối diện trùng màu → làm thần chú Sune + U 1 lần để chuyển sang 2 cạnh kề nhau nhé!');
  }

  if (segs.length) {
    rotateFrontTo(s, segs, 'G', 'Đủ 4 cạnh dấu cộng vàng trùng màu rồi! Quay mặt Xanh lá về phía bé nha.');
  }
  return segs;
}

function solveStage6YellowCorners(s) {
  const segs = [];
  for (let guard = 0; guard < 6; guard++) {
    const matched = TOP_CORNERS.filter((p) => isCornerInRoom(s, p));
    if (matched.length === 4) break;

    if (matched.length === 1) {
      const mk = matched[0].join();
      let yMv = '';
      if (mk === '1,1,-1') yMv = 'y';
      else if (mk === '-1,1,1') yMv = "y'";
      else if (mk === '-1,1,-1') yMv = 'y2';
      if (yMv) emit(s, segs, yMv, 'Xoay cả khối đưa bạn góc đúng phòng về góc trên–trước–phải (đừng xoay U nha!).');
      emit(s, segs, NK, "Giữ bạn đúng phòng đứng yên, làm: U · R · U' · L' · U · R' · U' · L!");
    } else {
      emit(s, segs, NK, 'Chưa thấy bạn góc nào đúng phòng → bé làm 1 lần công thức đổi vòng rồi tìm lại nhé!');
    }
  }
  if (segs.length) {
    rotateFrontTo(s, segs, 'G', 'Cả 4 bạn góc vàng về đúng phòng rồi! Quay mặt Xanh lá về trước nha.');
  }
  return segs;
}

function solveStage7Finish(s) {
  const segs = [];
  const allYellowUp = () => TOP_CORNERS.every((p) => stickerAt(s, p, [0, 1, 0]).c === 'Y');

  if (!allYellowUp()) {
    emit(s, segs, 'z2', 'Lật úp cả khối lại nè! Vàng xuống đất, Trắng lên trời. Bé chỉ nhìn góc dưới–trước–phải nhé.');
    for (let i = 0; i < 4; i++) {
      let n = 0;
      while (stickerAt(s, [1, -1, 1], [0, -1, 0]).c !== 'Y' && n < 5) {
        apply(s, 'P');
        n++;
      }
      if (n > 0) {
        segs.push([
          Array(n).fill('P').join(' '),
          `Góc này chưa thấy vàng úp xuống đất → lặp nhịp Tay Phải P ${n} lần!${
            i === 0 ? ' Đừng dừng giữa chừng khi thấy khối hơi rối nhé — làm đủ 4 góc là tự khớp đẹp ngay!' : ''
          }`,
        ]);
      }
      emit(
        s,
        segs,
        'D',
        (n ? '' : 'Góc này vàng úp sẵn rồi, thích quá! ') +
          (i < 3
            ? 'Chỉ gạt mặt đáy D để đón bạn góc tiếp theo vào chỗ nhé.'
            : 'Gạt D lần cuối — phép màu hoàn thành rồi!')
      );
    }
    emit(s, segs, 'z2', 'Lật khối lại nào — CHIẾN THẮNG! Cả khối Rubik đã hoàn chỉnh!');
  }

  for (const u of ['', 'U', "U'", 'U2']) {
    const tmp = cloneState(s);
    if (u) apply(tmp, u);
    if (isSolved(tmp)) {
      if (u) emit(s, segs, u, 'Gạt tầng trên 1 chút là khớp đẹp cả khối!');
      break;
    }
  }

  if (isSolved(s)) {
    rotateFrontTo(s, segs, 'G', 'Hoàn thành cả khối rồi! Quay mặt Xanh lá về phía bé để ăn mừng nha!');
  }
  return segs;
}

const STAGE_META = [
  { id: '1', emoji: '🌼', title: 'Bước 1 · Dấu Cộng Trắng', goal: 'Đưa 4 bạn cạnh trắng về đáy khớp màu 4 tâm xung quanh.' },
  { id: '2', emoji: '🏠', title: 'Bước 2 · Đưa 4 Góc Trắng Về Nhà', goal: 'Dùng nhịp Tay Phải P hoàn thiện cả tầng 1 trắng tinh.' },
  { id: '3', emoji: '🏢', title: 'Bước 3 · Xây Tầng Giữa', goal: 'Lắp 4 bạn cạnh tầng giữa không có màu vàng (không cần xoay cả khối).' },
  { id: '4', emoji: '➕', title: 'Bước 4 · Vẽ Dấu Cộng Vàng', goal: "Dùng F · P · F' tạo Dấu Cộng Vàng rực rỡ trên đỉnh." },
  { id: '5', emoji: '🌈', title: 'Bước 5 · Khớp Màu 4 Cạnh Vàng', goal: 'Khớp màu cả 4 bạn cạnh dấu cộng vàng với 4 mặt bên bằng Sune + U.' },
  { id: '6', emoji: '🎯', title: 'Bước 6 · Góc Vàng Đúng Phòng', goal: 'Đưa cả 4 bạn góc tầng trên đứng đúng phòng mà vẫn giữ 4 cạnh khớp màu.' },
  { id: '7', emoji: '🏆', title: 'Bước 7 · Xoay Góc Vàng Về Đích!', goal: 'Lật úp khối và xoay các góc vàng bằng nhịp P + D — CHIẾN THẮNG!' },
];

/**
 * Giải một trạng thái khối Rubik hợp lệ theo đúng 7 bước thiếu nhi.
 * @param {Array} startState Mảng 54 sticker của khối Rubik (từ cube-engine.js).
 * @returns {{
 *   ok: boolean,
 *   alreadySolved?: boolean,
 *   error?: string,
 *   stages: Array<{ id: string, emoji: string, title: string, goal: string, segs: Array<[string, string]>, movesCount: number }>,
 *   totalMoves: number
 * }}
 */
export function solveForKid(startState) {
  const r = validate(startState);
  if (!r.ok) {
    return { ok: false, error: r.msg, stages: [], totalMoves: 0 };
  }
  if (isSolved(startState)) {
    return { ok: true, alreadySolved: true, stages: [], totalMoves: 0 };
  }

  const s = cloneState(startState);
  const runners = [
    solveStage1WhiteCross,
    solveStage2WhiteCorners,
    solveStage3MiddleEdges,
    solveStage4YellowCross,
    solveStage5YellowCrossEdges,
    solveStage6YellowCorners,
    solveStage7Finish,
  ];

  const stages = [];
  let totalMoves = 0;

  runners.forEach((run, i) => {
    const segs = run(s);
    if (segs.length) {
      const movesCount = moves(segs.map(([mv]) => mv).join(' ')).length;
      stages.push({
        ...STAGE_META[i],
        segs,
        movesCount,
      });
      totalMoves += movesCount;
    }
  });

  if (!isSolved(s)) {
    return {
      ok: false,
      error: 'Ôi, khối này hơi khó quá nên bé chưa tự giải được ở lần này. Bé thử kiểm tra màu rồi giải lại nha!',
      stages,
      totalMoves,
    };
  }

  return {
    ok: true,
    alreadySolved: false,
    stages,
    totalMoves,
  };
}
