/**
 * Hiệu ứng âm thanh Web Audio API, giọng đọc cô giáo tiếng Việt (MP3 + dự phòng Web Speech API)
 * và pháo giấy chúc mừng. Không phụ thuộc thư viện ngoài.
 */
import { normalizeSpeechText } from './speech-text.js';

let audioCtx = null;
let soundOn = true;
let speechOn = true;

let voiceManifest = null;
let manifestPromise = null;
let voiceAudio = null;
let speakSeq = 0;
let activeSpeechKey = '';
let activeOnEnd = null;
let safetyTimer = 0;
let speechStateListener = null;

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
  if (!speechOn) stopSpeech();
}

export function isSoundEnabled() {
  return soundOn;
}

export function isSpeechEnabled() {
  return speechOn;
}

export function onSpeechStateChange(cb) {
  speechStateListener = cb;
}

export function getActiveSpeechKey() {
  return activeSpeechKey;
}

export function loadVoiceManifest() {
  if (!manifestPromise) {
    manifestPromise = fetch('./audio/manifest.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        voiceManifest = data && typeof data === 'object' ? data : null;
        return voiceManifest;
      })
      .catch(() => {
        voiceManifest = null;
        return null;
      });
  }
  return manifestPromise;
}

function clearSafetyTimer() {
  if (safetyTimer) {
    clearTimeout(safetyTimer);
    safetyTimer = 0;
  }
}

function notifyState() {
  if (speechStateListener) speechStateListener(activeSpeechKey);
}

function finishActive(invokeCallback) {
  clearSafetyTimer();
  const cb = activeOnEnd;
  activeOnEnd = null;
  activeSpeechKey = '';
  notifyState();
  if (invokeCallback && cb) cb();
}

export function stopSpeech() {
  speakSeq++;
  clearSafetyTimer();
  if (voiceAudio) {
    voiceAudio.onended = null;
    voiceAudio.onerror = null;
    try {
      voiceAudio.pause();
      voiceAudio.currentTime = 0;
    } catch {}
  }
  if (window.speechSynthesis) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
  if (activeSpeechKey || activeOnEnd) {
    finishActive(false);
  }
}

function pickVietnameseVoice() {
  if (!window.speechSynthesis || !window.speechSynthesis.getVoices) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  return (
    voices.find((v) => /^vi[-_]vn$/i.test(v.lang)) ||
    voices.find((v) => /^vi/i.test(v.lang)) ||
    null
  );
}

if (typeof window !== 'undefined' && window.speechSynthesis && 'onvoiceschanged' in window.speechSynthesis) {
  window.speechSynthesis.addEventListener('voiceschanged', () => {
    pickVietnameseVoice();
  });
}

function startSynthesis(rawText, mySeq) {
  if (mySeq !== speakSeq) return;
  const text = normalizeSpeechText(rawText);
  if (!text || !window.speechSynthesis) {
    finishActive(true);
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const viVoice = pickVietnameseVoice();
    if (viVoice) u.voice = viVoice;
    u.lang = 'vi-VN';
    u.rate = 0.94;
    u.pitch = 1.06;
    u.onend = () => {
      if (mySeq !== speakSeq) return;
      finishActive(true);
    };
    u.onerror = () => {
      if (mySeq !== speakSeq) return;
      finishActive(true);
    };
    clearSafetyTimer();
    safetyTimer = setTimeout(() => {
      if (mySeq !== speakSeq) return;
      finishActive(true);
    }, Math.max(4500, text.length * 145));
    window.speechSynthesis.speak(u);
  } catch {
    if (mySeq === speakSeq) finishActive(true);
  }
}

export function speakVi(text, optsOrForce = {}) {
  const opts =
    typeof optsOrForce === 'boolean' ? { force: optsOrForce } : optsOrForce || {};
  const { force = false, activeKey = '', onEnd = null } = opts;
  if (!force && !speechOn) {
    if (onEnd) onEnd();
    return false;
  }
  stopSpeech();
  const mySeq = ++speakSeq;
  activeSpeechKey = activeKey;
  activeOnEnd = onEnd;
  notifyState();
  startSynthesis(text, mySeq);
  return true;
}

export function speakClip(clipId, fallbackText, opts = {}) {
  const { force = false, activeKey = '', onEnd = null } = opts;
  if (!force && !speechOn) {
    if (onEnd) onEnd();
    return false;
  }
  stopSpeech();
  const mySeq = ++speakSeq;
  activeSpeechKey = activeKey;
  activeOnEnd = onEnd;
  notifyState();

  const playWithManifest = (manifest) => {
    if (mySeq !== speakSeq) return;
    const filename = manifest && clipId ? manifest[clipId] : null;
    if (!filename) {
      startSynthesis(fallbackText, mySeq);
      return;
    }
    if (!voiceAudio) {
      voiceAudio = new Audio();
      voiceAudio.preload = 'auto';
    }
    voiceAudio.onended = () => {
      if (mySeq !== speakSeq) return;
      finishActive(true);
    };
    voiceAudio.onerror = () => {
      if (mySeq !== speakSeq) return;
      startSynthesis(fallbackText, mySeq);
    };
    voiceAudio.src = `./audio/${filename}`;
    try {
      const p = voiceAudio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (mySeq !== speakSeq) return;
          startSynthesis(fallbackText, mySeq);
        });
      }
    } catch {
      startSynthesis(fallbackText, mySeq);
    }
  };

  if (voiceManifest) {
    playWithManifest(voiceManifest);
  } else {
    loadVoiceManifest().then(playWithManifest);
  }
  return true;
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
