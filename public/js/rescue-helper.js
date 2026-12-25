/**
 * Trợ lý "Quay về chỗ cũ" khi bé lỡ tay xoay nhầm vài nước.
 * Đảo ngược, mở rộng P/T và rút gọn các nước cùng mặt mod 4.
 */
import { invM, moves } from './cube-engine.js';

export const RESCUE_MOVES = ['R', "R'", 'U', "U'", 'F', "F'", 'L', "L'", 'D', "D'", 'B', "B'", 'P', 'T'];

const VALID_TOKEN_RE = /^([URFDLByzx]('|2)?|P|T)$/;

function quarterOf(m) {
  if (m.includes('2')) return 2;
  if (m.includes("'")) return 3;
  return 1;
}

function formatEntry(face, q) {
  const mod = ((q % 4) + 4) % 4;
  if (mod === 1) return face;
  if (mod === 2) return `${face}2`;
  if (mod === 3) return `${face}'`;
  return '';
}

function extractTokens(input) {
  if (Array.isArray(input)) {
    return input.flatMap((item) => String(item ?? '').trim().split(/\s+/)).filter(Boolean);
  }
  if (typeof input === 'string') {
    return input.trim().split(/\s+/).filter(Boolean);
  }
  return [];
}

/**
 * Tính chuỗi nước xoay ngắn gọn giúp bé hoàn tác các nước xoay nhầm.
 */
export function computeRescueUndo(accidentalTokens) {
  const validTokens = extractTokens(accidentalTokens).filter((tok) => VALID_TOKEN_RE.test(tok));

  if (!validTokens.length) {
    return {
      ok: true,
      undoMoves: [],
      count: 0,
      summary: 'Bé bấm các nước bị xoay nhầm nhé, để mình tìm đường quay về thật nhanh cho!',
    };
  }

  const expanded = validTokens.flatMap((tok) => moves(tok));
  const reversed = expanded.reverse().map((m) => invM(m));

  const stack = [];
  for (const m of reversed) {
    const face = m[0];
    const q = quarterOf(m);
    const top = stack[stack.length - 1];
    if (top && top.face === face) {
      const merged = (top.q + q) % 4;
      if (merged === 0) stack.pop();
      else top.q = merged;
    } else {
      stack.push({ face, q });
    }
  }

  const undoMoves = stack.map((item) => formatEntry(item.face, item.q)).filter(Boolean);
  const count = undoMoves.length;

  const summary =
    count === 0
      ? 'Tuyệt quá! Mấy nước bé lỡ xoay tự triệt tiêu hết rồi — khối vẫn đang đúng y như cũ!'
      : `Chỉ cần làm ${count} nước nhỏ này là khối quay về đúng chỗ cũ ngay nè bé: ${undoMoves.join(' ')}`;

  return {
    ok: true,
    undoMoves,
    count,
    summary,
  };
}
