/**
 * Bộ chuyển đổi ký hiệu bước xoay Rubik sang 3 chế độ thân thiện với bé:
 * - 'kids':  Không chữ cái tiếng Anh (chỉ mũi tên + tên gọi dễ hình dung)
 * - 'story': Hình + Ký hiệu + Tên gọi vui (cầu nối sang ký hiệu chuẩn)
 * - 'pro':   Ký hiệu Rubik chuẩn + gợi ý ngắn
 *
 * Pure ES module, không phụ thuộc DOM.
 */
import { COL, MOVE_INFO, STD } from './cube-engine.js';

export const DISPLAY_MODES = ['kids', 'story', 'pro'];

export const DISPLAY_LABELS = {
  kids: '🧒 Không chữ',
  story: '📖 Hình + Chữ',
  pro: '⚡ Ký hiệu',
};

const HEX_RE = /^#[0-9a-f]{6}$/i;
const DEFAULT_GOLD = '#ffd500';

/**
 * Bản đồ mũi tên và tên gọi theo hướng nhìn trực diện từ phía trước.
 * Đã đối chiếu với trục quay MV trong cube-engine.js (U=+y, D=-y, F=+z, B=-z, R=+x, L=-x).
 */
const KID_MOVES = {
  R:    { icon: '⬆️', label: 'Phải LÊN',    say: 'Đẩy mặt bên phải lên trên' },
  "R'": { icon: '⬇️', label: 'Phải XUỐNG',  say: 'Kéo mặt bên phải xuống dưới' },
  R2:   { icon: '↕️', label: 'Phải ×2',     say: 'Xoay mặt bên phải nửa vòng tròn' },

  L:    { icon: '⬇️', label: 'Trái XUỐNG',  say: 'Kéo mặt bên trái xuống dưới' },
  "L'": { icon: '⬆️', label: 'Trái LÊN',    say: 'Đẩy mặt bên trái lên trên' },
  L2:   { icon: '↕️', label: 'Trái ×2',     say: 'Xoay mặt bên trái nửa vòng tròn' },

  U:    { icon: '⬅️', label: 'Nóc TRÁI',    say: 'Gạt tầng trên cùng sang bên trái' },
  "U'": { icon: '➡️', label: 'Nóc PHẢI',    say: 'Gạt tầng trên cùng sang bên phải' },
  U2:   { icon: '↔️', label: 'Nóc ×2',      say: 'Gạt tầng trên cùng nửa vòng tròn' },

  D:    { icon: '➡️', label: 'Đáy PHẢI',    say: 'Gạt tầng đáy dưới cùng sang bên phải' },
  "D'": { icon: '⬅️', label: 'Đáy TRÁI',    say: 'Gạt tầng đáy dưới cùng sang bên trái' },
  D2:   { icon: '↔️', label: 'Đáy ×2',      say: 'Gạt tầng đáy nửa vòng tròn' },

  F:    { icon: '↪️', label: 'Trước PHẢI',  say: 'Xoay mặt trước sang phải theo chiều kim đồng hồ' },
  "F'": { icon: '↩️', label: 'Trước TRÁI',  say: 'Xoay mặt trước sang trái ngược chiều kim đồng hồ' },
  F2:   { icon: '🔄', label: 'Trước ×2',    say: 'Xoay mặt trước nửa vòng tròn' },

  // Nhìn từ trước: đỉnh mặt sau quay sang trái (-x) khi thực hiện B, sang phải (+x) khi B'
  B:    { icon: '↩️', label: 'Sau TRÁI',    say: 'Xoay mặt sau sao cho cạnh trên chạy sang bên trái' },
  "B'": { icon: '↪️', label: 'Sau PHẢI',    say: 'Xoay mặt sau sao cho cạnh trên chạy sang bên phải' },
  B2:   { icon: '🔄', label: 'Sau ×2',      say: 'Xoay mặt sau nửa vòng tròn' },

  // Lát giữa M đi cùng chiều với mặt Trái (L): mặt trước đi xuống
  M:    { icon: '⬇️', label: 'Lát giữa XUỐNG', say: 'Kéo lát ở chính giữa xuống dưới như mặt trái' },
  "M'": { icon: '⬆️', label: 'Lát giữa LÊN',   say: 'Đẩy lát ở chính giữa lên trên' },
  M2:   { icon: '🔄', label: 'Lát giữa 2 vòng', say: 'Xoay lát ở chính giữa hai lần (nửa vòng tròn)' },

  y:    { icon: '🔄', label: 'Xoay bàn',    say: 'Cầm cả khối xoay sang bên trái như xoay bàn tròn' },
  "y'": { icon: '↺',  label: 'Xoay ngược',  say: 'Cầm cả khối xoay sang bên phải ngược lại' },
  y2:   { icon: '🔁', label: 'Xoay nửa',    say: 'Cầm cả khối quay nửa vòng ra phía sau' },

  z:    { icon: '↪️', label: 'Nghiêng phải', say: 'Nghiêng cả khối sang bên phải' },
  "z'": { icon: '↩️', label: 'Nghiêng trái', say: 'Nghiêng cả khối sang bên trái' },
  z2:   { icon: '🙃', label: 'Lật khối',    say: 'Lật ngược cả khối từ trên xuống dưới' },

  x:    { icon: '⤴️', label: 'Ngửa khối',   say: 'Lăn cả khối ngửa hướng lên trên' },
  "x'": { icon: '⤵️', label: 'Cúi khối',    say: 'Lăn cả khối cúi hướng xuống dưới' },
  x2:   { icon: '🔃', label: 'Lăn nửa',     say: 'Lăn cả khối nửa vòng theo chiều dọc' },

  P:    { icon: '🖐️', label: 'Thang Phải',  say: 'Nhịp tay phải: phải lên, nóc trái, phải xuống, nóc phải' },
  T:    { icon: '🤚', label: 'Thang Trái',  say: 'Nhịp tay trái: trước trái, nóc phải, trước phải, nóc trái' },
};

function normalizeMode(mode) {
  return DISPLAY_MODES.includes(mode) ? mode : 'kids';
}

function getMoveMeta(tok) {
  const key = typeof tok === 'string' ? tok.trim() : '';
  const kid = KID_MOVES[key];
  const info = MOVE_INFO[key];
  if (kid) {
    return {
      key,
      icon: kid.icon,
      label: kid.label,
      proSub: kid.label,
      say: kid.say || info?.say || kid.label,
    };
  }
  if (info) {
    return {
      key,
      icon: info.icon || '🔄',
      label: info.short || 'Xoay khối',
      proSub: info.short || 'Xoay khối',
      say: info.say || info.short || 'Xoay khối theo hình sáng trên màn hình',
    };
  }
  return {
    key,
    icon: '🔄',
    label: 'Xoay theo hình',
    proSub: key || 'Xoay khối',
    say: 'Xoay khối theo mũi tên sáng trên màn hình',
  };
}

/**
 * Xác định mã màu hex của mặt đang xoay.
 * Tránh nhầm giữa chữ cái mặt ('R'=phải, 'B'=sau) và mã màu ('R'=đỏ, 'B'=xanh dương)
 * bằng cách kiểm tra loại bảng màu được truyền vào.
 */
function resolveFaceColor(move, pal = null) {
  if (!move || typeof move !== 'string') return DEFAULT_GOLD;
  const face = move[0];
  const code = COL[face];
  if (!code) return DEFAULT_GOLD;

  if (pal && typeof pal === 'object') {
    const isStickerPal = 'Y' in pal || 'W' in pal || 'G' in pal || 'O' in pal;
    const isFacePal = !isStickerPal && ('U' in pal || 'D' in pal || 'F' in pal || 'L' in pal);
    const candidate = isStickerPal ? pal[code] : isFacePal ? pal[face] : null;
    if (typeof candidate === 'string' && HEX_RE.test(candidate)) {
      return candidate;
    }
  }
  return STD[code] || DEFAULT_GOLD;
}

/**
 * Định dạng một phím bước xoay trên danh sách công thức hoặc bàn phím.
 * @param {string} tok
 * @param {'kids'|'story'|'pro'} [mode='kids']
 * @returns {{ main: string, sub: string, ariaLabel: string }}
 */
export function formatKeycap(tok, mode = 'kids') {
  const m = normalizeMode(mode);
  const meta = getMoveMeta(tok);

  if (m === 'story') {
    const displayTok = meta.key || '?';
    return {
      main: `${meta.icon} ${displayTok}`,
      sub: meta.label,
      ariaLabel: `${displayTok}: ${meta.say}`,
    };
  }

  if (m === 'pro') {
    const displayTok = meta.key || '?';
    return {
      main: displayTok,
      sub: meta.proSub,
      ariaLabel: `${displayTok}: ${meta.say}`,
    };
  }

  // Chế độ 'kids': ẩn hoàn toàn ký hiệu chữ cái Rubik
  return {
    main: meta.icon,
    sub: meta.label,
    ariaLabel: `${meta.label}. ${meta.say}`,
  };
}

/**
 * Định dạng huy hiệu chỉ dẫn hiện tại trên sân khấu 3D (#cur & #dirCue).
 * @param {string|null} move - Nước xoay đơn đang chạy/sắp chạy (ví dụ 'R', "U'", 'F2')
 * @param {string|null} tok - Nhịp cha chứa nước này (ví dụ 'P', 'T', hoặc bằng move)
 * @param {number|null} stepNum - Số thứ tự bước hiện tại (bắt đầu từ 1)
 * @param {number|null} totalNum - Tổng số bước
 * @param {'kids'|'story'|'pro'} [mode='kids']
 * @param {Record<string,string>|null} [pal=null]
 * @returns {{ badge: string, subtitle: string, faceColor: string, arrowDir: string }}
 */
export function formatBanner(move, tok, stepNum, totalNum, mode = 'kids', pal = null) {
  if (!move || typeof move !== 'string' || !move.trim()) {
    return { badge: '', subtitle: '', faceColor: DEFAULT_GOLD, arrowDir: '' };
  }

  const m = normalizeMode(mode);
  const moveMeta = getMoveMeta(move);
  const faceColor = resolveFaceColor(moveMeta.key, pal);
  const arrowDir = moveMeta.icon;

  let badge;
  if (m === 'story') {
    badge = `${arrowDir} ${moveMeta.key} · ${moveMeta.label}`;
  } else if (m === 'pro') {
    badge = `${moveMeta.key} · ${moveMeta.proSub}`;
  } else {
    badge = `${arrowDir} ${moveMeta.label}`;
  }

  const parts = [];
  if (stepNum && totalNum) {
    parts.push(`Bước ${stepNum}/${totalNum}`);
  }
  if (tok && typeof tok === 'string' && tok.trim() && tok.trim() !== moveMeta.key) {
    const tokMeta = getMoveMeta(tok);
    if (m === 'kids') {
      parts.push(`Trong nhịp ${tokMeta.label}`);
    } else if (m === 'story') {
      parts.push(`Trong nhịp ${tokMeta.label} (${tokMeta.key})`);
    } else {
      parts.push(`Trong nhịp ${tokMeta.key}`);
    }
  }

  return {
    badge,
    subtitle: parts.join(' · '),
    faceColor,
    arrowDir,
  };
}
