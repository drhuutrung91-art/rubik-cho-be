/**
 * Hiệu ứng âm thanh Web Audio API, giọng đọc tiếng Việt (tuỳ chọn) và pháo giấy.
 * Không dùng file âm thanh ngoài, tự động tôn trọng prefers-reduced-motion.
 */

let audioCtx = null;
let soundOn = true;
let speechOn = false;

function getCtx() {
  if (!soundOn) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setSoundEnabled(on) {
  soundOn = !!on;
}

export function setSpeechEnabled(on) {
  speechOn = !!on;
  if (!speechOn && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}

export function isSoundEnabled() {
  return soundOn;
}

export function isSpeechEnabled() {
  return speechOn;
}

export function playClick() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(190, now + 0.055);
  gain.gain.setValueAtTime(0.14, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.07);
}

export function playNote(freq, delay, dur, vol = 0.14, type = 'sine') {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function playStepDing() {
  playNote(523.25, 0, 0.22, 0.14, 'triangle'); // C5
  playNote(783.99, 0.1, 0.34, 0.16, 'triangle'); // G5
}

export function playFanfare() {
  playNote(523.25, 0.0, 0.25, 0.14, 'triangle'); // C5
  playNote(659.25, 0.11, 0.25, 0.14, 'triangle'); // E5
  playNote(783.99, 0.22, 0.25, 0.15, 'triangle'); // G5
  playNote(1046.5, 0.34, 0.55, 0.18, 'triangle'); // C6
}

export function playOops() {
  playNote(260, 0, 0.14, 0.1, 'sine');
  playNote(205, 0.09, 0.18, 0.08, 'sine');
}

export function speakVi(text, force = false) {
  if (!force && !speechOn) return;
  if (!window.speechSynthesis || !text) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'vi-VN';
    u.rate = 0.95;
    u.pitch = 1.08;
    window.speechSynthesis.speak(u);
  } catch {
    // Bỏ qua nếu trình duyệt không hỗ trợ giọng đọc
  }
}

let confettiRaf = 0;

export function launchConfetti(canvas) {
  if (!canvas) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  cancelAnimationFrame(confettiRaf);

  const w = (canvas.width = window.innerWidth);
  const h = (canvas.height = window.innerHeight);
  const colors = ['#ffd500', '#00a859', '#146ef5', '#ff6d00', '#e5253f', '#ffffff', '#ff7eb6'];
  const pieces = Array.from({ length: 110 }, (_, i) => ({
    x: w * 0.5 + (Math.random() - 0.5) * w * 0.45,
    y: h * 0.25 + (Math.random() - 0.5) * 80,
    vx: (Math.random() - 0.5) * 11,
    vy: -6 - Math.random() * 9,
    rot: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 0.25,
    size: 7 + Math.random() * 9,
    color: colors[i % colors.length],
    shape: i % 3,
  }));

  const t0 = performance.now();
  const dur = 2600;

  function frame(now) {
    const elapsed = now - t0;
    ctx.clearRect(0, 0, w, h);
    const alpha = elapsed > dur - 600 ? Math.max(0, (dur - elapsed) / 600) : 1;
    ctx.globalAlpha = alpha;
    for (const p of pieces) {
      p.vy += 0.28;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 0) {
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
      } else if (p.shape === 1) {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size * 0.72, p.size * 0.72);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (elapsed < dur) {
      confettiRaf = requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, w, h);
    }
  }
  confettiRaf = requestAnimationFrame(frame);
}
