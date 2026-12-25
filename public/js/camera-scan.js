/**
 * Quét 6 mặt Rubik bằng camera và phân loại màu trong không gian màu CIELAB (D65)
 * có cân bằng ánh sáng dựa trên 6 ô tâm thật của khối.
 */
import { COL } from './cube-engine.js';

export const SCAN_ORDER = ['U', 'F', 'R', 'B', 'L', 'D'];

export const SCAN_INSTRUCTIONS = {
  U: 'Bé đưa mặt TRÊN (tâm Vàng ☀️) vào khung vuông nhé!',
  F: 'Bé đưa mặt TRƯỚC (tâm Xanh lá 🌿) vào khung vuông nha!',
  R: 'Bé đưa mặt PHẢI (tâm Cam 🍊) vào khung vuông nhé!',
  B: 'Bé đưa mặt SAU (tâm Xanh dương 🌊) vào khung vuông nào!',
  L: 'Bé đưa mặt TRÁI (tâm Đỏ 🍎) vào khung vuông nha!',
  D: 'Bé đưa mặt DƯỚI (tâm Trắng ❄️) vào khung vuông — sắp xong rồi!',
};

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function srgbToLinear(c) {
  const s = clamp01(c / 255);
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function labF(t) {
  const eps = 216 / 24389;
  const kappa = 24389 / 27;
  return t > eps ? Math.cbrt(t) : (kappa * t + 16) / 116;
}

/**
 * Chuyển màu sRGB [0..255] sang không gian màu CIELAB [L, a, b] (chuẩn sáng D65).
 */
export function rgbToLab(r, g, b) {
  const rl = srgbToLinear(r);
  const gl = srgbToLinear(g);
  const bl = srgbToLinear(b);

  const x = (0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / 0.95047;
  const y = (0.2126729 * rl + 0.7151522 * gl + 0.0721750 * bl) / 1.0;
  const z = (0.0193339 * rl + 0.1191920 * gl + 0.9503041 * bl) / 1.08883;

  const fx = labF(x);
  const fy = labF(y);
  const fz = labF(z);

  return [
    116 * fy - 16,
    500 * (fx - fy),
    200 * (fy - fz),
  ];
}

/**
 * Khoảng cách Euclidean ΔE trong không gian CIELAB.
 */
export function labDist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Phân loại 6 mặt × 9 ô RGB dựa trên 6 ô tâm làm mẫu cân bằng màu.
 */
export function classifyScannedGrid(faceRgbMap) {
  const prototypes = {};
  for (const face of SCAN_ORDER) {
    const samples = faceRgbMap?.[face];
    const center = Array.isArray(samples) && Array.isArray(samples[4]) ? samples[4] : [128, 128, 128];
    prototypes[COL[face]] = rgbToLab(center[0], center[1], center[2]);
  }

  const protoEntries = Object.entries(prototypes);
  const faces = {};
  let marginSum = 0;
  let marginCount = 0;

  for (const face of SCAN_ORDER) {
    const samples = faceRgbMap?.[face] || [];
    const out = new Array(9);
    for (let i = 0; i < 9; i++) {
      if (i === 4) {
        out[i] = COL[face];
        continue;
      }
      const rgb = Array.isArray(samples[i]) ? samples[i] : [128, 128, 128];
      const lab = rgbToLab(rgb[0], rgb[1], rgb[2]);
      const dists = protoEntries
        .map(([color, protoLab]) => ({ color, dist: labDist(lab, protoLab) }))
        .sort((x, y) => x.dist - y.dist);

      out[i] = dists[0].color;
      const d1 = dists[0].dist;
      const d2 = dists[1] ? dists[1].dist : d1 + 1;
      const margin = d2 > 0 ? clamp01((d2 - d1) / d2) : 1;
      marginSum += margin;
      marginCount++;
    }
    faces[face] = out;
  }

  const confidence = marginCount > 0 ? clamp01(marginSum / marginCount) : 0;
  return { faces, confidence };
}

function mapCameraError(err) {
  const name = err?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Chưa có quyền mở camera nè bé. Nhờ ba mẹ bấm "Cho phép" camera rồi thử lại nhé!';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Không tìm thấy camera trên thiết bị này. Bé tô màu bằng tay vẫn rất vui nha!';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Camera đang bận ở ứng dụng khác rồi. Bé đóng ứng dụng kia rồi thử mở lại nhé!';
  }
  return 'Chưa mở được camera lúc này. Bé kiểm tra lại quyền truy cập hoặc tô màu bằng tay nha!';
}

function stopStreamTracks(stream) {
  if (!stream) return;
  const tracks = typeof stream.getTracks === 'function' ? stream.getTracks() : [];
  for (const track of tracks) {
    if (typeof track.stop === 'function') track.stop();
  }
}

/**
 * Bộ điều khiển camera an toàn trên trình duyệt điện thoại & máy tính.
 */
export class CameraScanner {
  constructor() {
    this.stream = null;
    this._videoEl = null;
    this._startSeq = 0;
  }

  _stopTracks(videoEl) {
    const targetVideo = videoEl || this._videoEl;
    if (this.stream) {
      stopStreamTracks(this.stream);
      this.stream = null;
    }
    if (targetVideo) {
      targetVideo.srcObject = null;
    }
    this._videoEl = null;
  }

  async start(videoEl) {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      return {
        ok: false,
        error: 'Trình duyệt này chưa hỗ trợ quét camera. Bé hãy chạm màu tô bằng tay nhé!',
      };
    }

    this._stopTracks();
    const seq = ++this._startSeq;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (seq !== this._startSeq) {
        stopStreamTracks(stream);
        return { ok: false, error: 'Đã hủy mở camera.' };
      }
      this.stream = stream;
      this._videoEl = videoEl || null;
      if (videoEl) {
        videoEl.srcObject = stream;
        if (typeof videoEl.play === 'function') {
          await videoEl.play();
        }
      }
      if (seq !== this._startSeq) {
        stopStreamTracks(stream);
        if (this.stream === stream) this._stopTracks(videoEl);
        return { ok: false, error: 'Đã hủy mở camera.' };
      }
      return { ok: true };
    } catch (err) {
      if (seq === this._startSeq) this._stopTracks();
      return { ok: false, error: mapCameraError(err) };
    }
  }

  captureFace(videoEl, canvasEl) {
    const size = 300;
    canvasEl.width = size;
    canvasEl.height = size;
    const ctx = canvasEl.getContext('2d', { willReadFrequently: true });

    const vw = videoEl.videoWidth || size;
    const vh = videoEl.videoHeight || size;
    const side = Math.min(vw, vh);
    const sx = (vw - side) / 2;
    const sy = (vh - side) / 2;

    ctx.drawImage(videoEl, sx, sy, side, side, 0, 0, size, size);
    const imgData = ctx.getImageData(0, 0, size, size).data;

    const cellSize = size / 3;
    const out = [];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const x0 = Math.floor((col + 0.3) * cellSize);
        const x1 = Math.ceil((col + 0.7) * cellSize);
        const y0 = Math.floor((row + 0.3) * cellSize);
        const y1 = Math.ceil((row + 0.7) * cellSize);

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let count = 0;

        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const idx = (y * size + x) * 4;
            rSum += imgData[idx];
            gSum += imgData[idx + 1];
            bSum += imgData[idx + 2];
            count++;
          }
        }

        out.push(
          count > 0
            ? [Math.round(rSum / count), Math.round(gSum / count), Math.round(bSum / count)]
            : [128, 128, 128]
        );
      }
    }
    return out;
  }

  stop(videoEl) {
    this._startSeq++;
    this._stopTracks(videoEl);
  }
}
