/**
 * Toán học mũi tên chỉ hướng 3D và nhận diện cử chỉ vuốt trên khối Rubik.
 * Dùng quy tắc bàn tay phải: v = ω × P, khớp 100% với hàm rot() trong cube-engine.js.
 */
import { FN, MV, qOf } from './cube-engine.js';

const VALID_MOVE_RE = /^[URFDLBMyzx]('|2)?$/;
const FACE_KEYS = ['U', 'D', 'R', 'L', 'F', 'B'];
const ARROW_RADIUS = 1.56;

const cleanZero = (n) => (n === 0 ? 0 : n);

function cross(a, b) {
  return [
    cleanZero(a[1] * b[2] - a[2] * b[1]),
    cleanZero(a[2] * b[0] - a[0] * b[2]),
    cleanZero(a[0] * b[1] - a[1] * b[0]),
  ];
}

function normalizeMoveToken(move) {
  const raw = String(move || '').trim();
  if (raw === 'P') return 'R';
  if (raw === 'T') return "F'";
  return raw;
}

/**
 * Tính vị trí, hướng tiếp tuyến và pháp tuyến cho 4 mũi tên dải băng quanh lát đang xoay.
 */
export function computeArrowTransforms(move) {
  const m = normalizeMoveToken(move);
  if (!m || !VALID_MOVE_RE.test(m)) {
    return { isDouble: false, isWhole: false, face: '', arrows: [] };
  }

  const face = m[0];
  const def = MV[face];
  if (!def) {
    return { isDouble: false, isWhole: false, face: '', arrows: [] };
  }

  const [ax, ly] = def;
  const q = qOf(m);
  const s = Math.sign(q) || 1;
  const omega = [0, 0, 0];
  omega[ax] = s;

  const isDouble = m.includes('2');
  const isWhole = ly === null;
  const sliceOffset = isWhole ? 0 : ly;

  const sideNormals = Object.values(FN).filter((n) => n[ax] === 0);
  const arrows = sideNormals.map((n) => {
    const normal = n.map(cleanZero);
    const pos = normal.map((c, i) => cleanZero(i === ax ? sliceOffset : c * ARROW_RADIUS));
    const rawDir = cross(omega, normal);
    const len = Math.hypot(rawDir[0], rawDir[1], rawDir[2]) || 1;
    const dir = rawDir.map((c) => cleanZero(c / len));
    return { pos, dir, normal };
  });

  return { isDouble, isWhole, face, arrows };
}

/**
 * Suy ra ký hiệu nước xoay từ vị trí viên cubie, pháp tuyến mặt chạm và hướng vuốt trục.
 */
export function resolveSwipeMove(cubiePos, faceNormal, swipeDir) {
  if (
    !Array.isArray(cubiePos) || cubiePos.length < 3 ||
    !Array.isArray(faceNormal) || faceNormal.length < 3 ||
    !Array.isArray(swipeDir) || swipeDir.length < 3
  ) {
    return null;
  }

  const omega = cross(faceNormal, swipeDir);
  const isUnitAxis =
    omega.every((v) => v === 0 || v === 1 || v === -1) &&
    Math.abs(omega[0]) + Math.abs(omega[1]) + Math.abs(omega[2]) === 1;

  if (!isUnitAxis) return null;

  const ax = omega.findIndex((v) => v !== 0);
  const s = omega[ax];
  const layer = cubiePos[ax];

  if (layer === 0) return null;

  for (const face of FACE_KEYS) {
    const [fAx, fLy, fSign] = MV[face];
    if (fAx === ax && fLy === layer) {
      return s === fSign ? face : `${face}'`;
    }
  }

  return null;
}
