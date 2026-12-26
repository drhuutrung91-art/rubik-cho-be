/**
 * Lõi toán học khối Rubik 3x3 (pure ES module, không phụ thuộc DOM).
 * Hệ toạ độ:
 *   U (Trên)  = Vàng (Y),  +y
 *   D (Dưới)  = Trắng (W), -y
 *   F (Trước) = Xanh lá (G), +z
 *   B (Sau)   = Xanh dương (B), -z
 *   R (Phải)  = Cam (O),   +x
 *   L (Trái)  = Đỏ (R),    -x
 */

export const COL = { U: 'Y', D: 'W', F: 'G', B: 'B', R: 'O', L: 'R' };

export const FN = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0],
};

export const MV = {
  U: [1, 1, -1],
  D: [1, -1, 1],
  R: [0, 1, -1],
  L: [0, -1, 1],
  M: [0, 0, 1],
  F: [2, 1, -1],
  B: [2, -1, 1],
  y: [1, null, -1],
  z: [2, null, -1],
  x: [0, null, -1],
};

export const STD = {
  Y: '#ffd500',
  W: '#ffffff',
  G: '#00a859',
  B: '#146ef5',
  O: '#ff6d00',
  R: '#e5253f',
};

export const NAME = {
  Y: 'Vàng',
  W: 'Trắng',
  G: 'Xanh lá',
  B: 'Xanh dương',
  O: 'Cam',
  R: 'Đỏ',
};

export const GREY = '#5c6470';

export const FACES = [
  ['U', 1, 0],
  ['L', 0, 1],
  ['F', 1, 1],
  ['R', 2, 1],
  ['B', 3, 1],
  ['D', 1, 2],
];

export const FACE_LABELS = {
  U: '☀️ Trên (Vàng)',
  F: '🌿 Trước (Xanh lá)',
  R: '🍊 Phải (Cam)',
  L: '🍎 Trái (Đỏ)',
  B: '🌊 Sau (Xanh dương)',
  D: '❄️ Dưới (Trắng)',
};

export const MOVE_INFO = {
  R:  { icon: '⬆️', short: 'Phải LÊN', say: 'Xoay mặt bên phải đẩy lên trên' },
  "R'": { icon: '⬇️', short: 'Phải XUỐNG', say: 'Xoay mặt bên phải kéo xuống dưới' },
  R2: { icon: '🔄', short: 'Phải 2 lần', say: 'Xoay mặt bên phải nửa vòng tròn' },
  L:  { icon: '⬇️', short: 'Trái XUỐNG', say: 'Xoay mặt bên trái kéo xuống dưới' },
  "L'": { icon: '⬆️', short: 'Trái LÊN', say: 'Xoay mặt bên trái đẩy lên trên' },
  L2: { icon: '🔄', short: 'Trái 2 lần', say: 'Xoay mặt bên trái nửa vòng tròn' },
  M:  { icon: '⬇️', short: 'Lát giữa XUỐNG', say: 'Kéo lát ở giữa đi xuống dưới' },
  "M'": { icon: '⬆️', short: 'Lát giữa LÊN', say: 'Đẩy lát ở giữa đi lên trên' },
  M2: { icon: '🔄', short: 'Lát giữa 2 lần', say: 'Xoay lát ở giữa nửa vòng tròn' },
  U:  { icon: '⬅️', short: 'Trên sang TRÁI', say: 'Gạt tầng trên sang bên trái' },
  "U'": { icon: '➡️', short: 'Trên sang PHẢI', say: 'Gạt tầng trên sang bên phải' },
  U2: { icon: '🔄', short: 'Trên 2 lần', say: 'Gạt tầng trên nửa vòng tròn' },
  D:  { icon: '➡️', short: 'Đáy sang PHẢI', say: 'Gạt mặt đáy trắng sang bên phải' },
  "D'": { icon: '⬅️', short: 'Đáy sang TRÁI', say: 'Gạt mặt đáy trắng sang bên trái' },
  D2: { icon: '🔄', short: 'Đáy 2 lần', say: 'Gạt mặt đáy nửa vòng tròn' },
  F:  { icon: '↪️', short: 'Trước xoay PHẢI', say: 'Xoay mặt trước theo chiều kim đồng hồ' },
  "F'": { icon: '↩️', short: 'Trước xoay TRÁI', say: 'Xoay mặt trước ngược chiều kim đồng hồ' },
  F2: { icon: '🔄', short: 'Trước 2 lần', say: 'Xoay mặt trước nửa vòng tròn' },
  B:  { icon: '↩️', short: 'Sau TRÁI (từ trước)', say: 'Nhìn từ phía sau, xoay thuận chiều kim đồng hồ' },
  "B'": { icon: '↪️', short: 'Sau PHẢI (từ trước)', say: 'Nhìn từ phía sau, xoay ngược chiều kim đồng hồ' },
  B2: { icon: '🔄', short: 'Sau 2 lần', say: 'Xoay mặt sau nửa vòng tròn' },
  y:  { icon: '↩️', short: 'Xoay cả khối TRÁI', say: 'Cầm cả khối xoay sang trái như chiều tầng trên' },
  "y'": { icon: '↪️', short: 'Xoay cả khối PHẢI', say: 'Cầm cả khối xoay sang phải để nhìn cạnh bên trái' },
  y2: { icon: '🔄', short: 'Quay ra mặt sau', say: 'Cầm cả khối quay nửa vòng ra phía sau' },
  z2: { icon: '🙃', short: 'Lật úp cả khối', say: 'Lật ngược khối: vàng xuống dưới, trắng lên trên' },
  x:  { icon: '⤴️', short: 'Ngửa cả khối lên', say: 'Lăn cả khối hướng lên trên' },
  "x'": { icon: '⤵️', short: 'Cúi cả khối xuống', say: 'Lăn cả khối hướng xuống dưới' },
  P:  { icon: '🖐️', short: 'Tay phải: Lên-Qua-Xuống-Về', say: 'Nhịp tay phải thần kỳ: phải lên, trên qua trái, phải xuống, trên về phải' },
  T:  { icon: '🤚', short: 'Tay trái: Xoay-Qua-Về-Lại', say: 'Nhịp tay trái thần kỳ: trước xoay trái, trên qua phải, trước xoay về, trên về trái' },
};

export function rot(v, ax, q) {
  let [x, y, z] = v;
  q = ((q % 4) + 4) % 4;
  for (let i = 0; i < q; i++) {
    if (ax === 0) [y, z] = [-z, y];
    else if (ax === 1) [x, z] = [z, -x];
    else [x, y] = [-y, x];
  }
  return [x, y, z];
}

export function solved() {
  const s = [];
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        const p = [x, y, z];
        if (!x && !y && !z) continue;
        for (const f in FN) {
          const n = FN[f];
          if (p[0] * n[0] + p[1] * n[1] + p[2] * n[2] === 1) {
            s.push({ p: [...p], n: [...n], c: COL[f], h: [...p] });
          }
        }
      }
    }
  }
  return s;
}

export function cloneState(s) {
  return s.map((t) => ({ p: [...t.p], n: [...t.n], c: t.c, h: [...t.h] }));
}

export const toks = (str) => String(str || '').trim().split(/\s+/).filter(Boolean);

export const expand = (t) =>
  t === 'P'
    ? ['R', 'U', "R'", "U'"]
    : t === 'T'
      ? ["F'", "U'", 'F', 'U']
      : [t];

export const moves = (str) => toks(str).flatMap(expand);

export const qOf = (m) => MV[m[0]][2] * (m.includes('2') ? 2 : m.includes("'") ? -1 : 1);

export function turn(s, m) {
  const [ax, ly] = MV[m[0]];
  const q = qOf(m);
  for (const t of s) {
    if (ly === null || t.p[ax] === ly) {
      t.p = rot(t.p, ax, q);
      t.n = rot(t.n, ax, q);
    }
  }
}

export const invM = (m) => (m.includes('2') ? m : m.includes("'") ? m[0] : m + "'");

export const inv = (seq) => moves(seq).reverse().map(invM).join(' ');

export const apply = (s, seq) => {
  for (const m of moves(seq)) turn(s, m);
  return s;
};

export const HOMEC = {};
{
  const b = {};
  for (const t of solved()) {
    const k = t.p.join();
    (b[k] = b[k] || []).push(t.c);
  }
  for (const k in b) {
    if (b[k].length > 1) HOMEC[k] = b[k].sort().join('');
  }
}

export function shown(t, mask, greyOn = true) {
  const [x, y, z] = t.h;
  const zeros = (x === 0) + (y === 0) + (z === 0);
  if (!mask || !greyOn || zeros === 2) return true;
  if (mask === 1) return y === -1 && zeros === 1;
  if (mask === 2) return y === -1;
  if (mask === 3) return y <= 0;
  if (mask === 4) return y <= 0 || t.c === 'Y';
  if (mask === 5) return y <= 0 || (y === 1 && zeros === 1);
  if (mask === 6) return y <= 0 || zeros === 0 || t.c === 'Y';
  if (mask === 7) return y === -1 && !(x === 1 && z === 1);
  if (mask === 8) return y <= 0 && !(x === 1 && z === 1);
  if (mask === 9) return x === -1 && y <= 0;
  if (mask === 10) return (x === -1 || x === 1) && y <= 0;
  if (mask === 11) return (x !== 0 && y <= 0) || (y === 1 && zeros === 0);
  return true;
}

export function cellPN(f, r, c) {
  switch (f) {
    case 'U': return [[c - 1, 1, r - 1], [0, 1, 0]];
    case 'F': return [[c - 1, 1 - r, 1], [0, 0, 1]];
    case 'R': return [[1, 1 - r, 1 - c], [1, 0, 0]];
    case 'B': return [[1 - c, 1 - r, -1], [0, 0, -1]];
    case 'L': return [[-1, 1 - r, c - 1], [-1, 0, 0]];
    default:  return [[c - 1, -1, 1 - r], [0, -1, 0]];
  }
}

export function validate(s) {
  const cnt = {};
  for (const t of s) cnt[t.c] = (cnt[t.c] || 0) + 1;
  if (cnt.X) return { ok: false, msg: `Vẫn còn ${cnt.X} ô chưa tô màu nè bé ơi!` };
  for (const c of 'YWGBOR') {
    if (cnt[c] !== 9) {
      return {
        ok: false,
        msg: `Màu ${NAME[c]} đang có ${cnt[c] || 0} ô — mỗi màu cần đúng 9 ô nha bé!`,
      };
    }
  }
  const byPos = {};
  for (const t of s) {
    const k = t.p.join();
    (byPos[k] = byPos[k] || []).push(t);
  }
  const homeBy = {};
  for (const k in HOMEC) homeBy[HOMEC[k]] = k;
  const used = {};
  const map = {};
  for (const k in byPos) {
    const st = byPos[k];
    if (st.length < 2) continue;
    const h = homeBy[st.map((t) => t.c).sort().join('')];
    if (!h) {
      return {
        ok: false,
        msg: `Ối! Có một miếng có màu lạ không có trên Rubik thật (${st.map((t) => NAME[t.c]).join(' – ')}). Bé kiểm tra lại nhé!`,
      };
    }
    if (used[h]) {
      return {
        ok: false,
        msg: `Mảnh ${st.map((t) => NAME[t.c]).join(' – ')} bị tô giống nhau hai lần rồi. Bé xem lại nha!`,
      };
    }
    used[h] = 1;
    map[k] = h;
  }
  let tw = 0;
  let flip = 0;
  const C = (k) => k.split(',').map(Number);
  for (const k in byPos) {
    const st = byPos[k];
    const p = C(k);
    if (st.length === 3) {
      const ud = st.find((t) => t.c === 'Y' || t.c === 'W');
      if (ud.n[1] === 0) {
        const a = [0, p[1], 0];
        const b = ud.n;
        const cr = [
          a[1] * b[2] - a[2] * b[1],
          a[2] * b[0] - a[0] * b[2],
          a[0] * b[1] - a[1] * b[0],
        ];
        tw += cr[0] * p[0] + cr[1] * p[1] + cr[2] * p[2] > 0 ? 1 : 2;
      }
    }
    if (st.length === 2) {
      const pr = st.find((t) => 'YW'.includes(t.c)) || st.find((t) => 'GB'.includes(t.c));
      if (p[1] !== 0 ? pr.n[1] === 0 : pr.n[2] === 0) flip++;
    }
  }
  if (tw % 3) {
    return {
      ok: false,
      msg: 'Có một ô góc bị tô lệch chiều rồi — khối Rubik thật không ra thế được. Bé kiểm tra lại các góc nhé!',
    };
  }
  if (flip % 2) {
    return {
      ok: false,
      msg: 'Có một ô cạnh bị tô ngược màu rồi. Bé nhìn lại các cạnh trên khối thật nha!',
    };
  }
  const par = (n) => {
    const ks = Object.keys(map).filter((k) => byPos[k].length === n);
    const seen = new Set();
    let q = 0;
    for (const k of ks) {
      if (seen.has(k)) continue;
      let len = 0;
      let x = k;
      while (!seen.has(x)) {
        seen.add(x);
        x = map[x];
        len++;
      }
      q += len - 1;
    }
    return q % 2;
  };
  if (par(3) !== par(2)) {
    return {
      ok: false,
      msg: 'Có hai miếng bị tô đổi chỗ cho nhau rồi. Bé soi lại với khối Rubik thật một chút nhé!',
    };
  }
  return { ok: true, map };
}

export function relink(s) {
  const r = validate(s);
  if (r.ok) {
    for (const t of s) {
      const pk = t.p.join();
      const hk = r.map[pk];
      t.h = hk ? hk.split(',').map(Number) : [...t.p];
    }
  }
  return r;
}

export function isSolved(s) {
  const byFace = {};
  for (const t of s) {
    const k = t.n.join();
    if (!byFace[k]) byFace[k] = t.c;
    else if (byFace[k] !== t.c) return false;
  }
  return Object.keys(byFace).length === 6;
}

export const twistSeq = (c) =>
  'z2 ' + c.map((n) => Array(n).fill('P').join(' ') + ' D').join(' ') + ' z2';

export function counts5(setup) {
  const s = apply(solved(), setup + ' z2');
  const at = () => s.find((t) => t.p.join() === '1,-1,1' && t.n.join() === '0,-1,0').c;
  const out = [];
  for (let k = 0; k < 4; k++) {
    let n = 0;
    while (at() !== 'Y' && n < 6) {
      apply(s, 'P');
      n++;
    }
    out.push(n);
    apply(s, 'D');
  }
  return out;
}
