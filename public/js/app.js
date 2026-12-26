/**
 * Ứng dụng chính: kết nối giao diện bé 7 tuổi, khối Rubik 3D,
 * 3 phương pháp học (7 Bước chuẩn, Siêu dễ 8-3-5-5 & Roux cơ bản),
 * trình tìm bước bằng hình, 3 kiểu ký hiệu, bộ tự giải từng bước cho Khối của bé,
 * mini-game luyện nhịp, bảng sao thưởng và 8 nâng cấp tương tác thân thiện cho bé.
 */
import {
  COL,
  FACES,
  FACE_LABELS,
  GREY,
  MOVE_INFO,
  NAME,
  STD,
  apply,
  cellPN,
  cloneState,
  expand,
  inv,
  invM,
  isSolved,
  moves,
  relink,
  solved,
  toks,
  validate,
} from './cube-engine.js';
import { METHOD_COMPARISON, PARENT_GUIDE, PRACTICE_TIPS, STAR_IDS, STEPS } from './lessons.js';
import { STAR_IDS_8355, STEPS_8355 } from './lessons-8355.js';
import { STAR_IDS_ROUX, STEPS_ROUX } from './lessons-roux.js';
import { solveForKid } from './beginner-solver.js';
import { SYMPTOM_CARDS, applyVirtualRepair, diagnoseCube } from './cube-doctor.js';
import { WIZARD_NODES } from './wizard-data.js';
import {
  FACE_PRACTICE_ROWS,
  HOLD_FACES,
  PIECE_TYPES,
  SYMBOL_RULES,
  WHOLE_AND_MAGIC_MOVES,
} from './conventions-data.js';
import { DISPLAY_MODES, formatBanner, formatKeycap } from './move-display.js';
import {
  getActiveSpeechKey,
  isSoundEnabled,
  isSpeechEnabled,
  launchConfetti,
  loadVoiceManifest,
  onSpeechStateChange,
  playClick,
  playFanfare,
  playOops,
  playStepDing,
  setSoundEnabled,
  setSpeechEnabled,
  speakClip,
  speakVi,
  stopSpeech,
} from './audio-fx.js';
import { EXTRA_SPEECH_LINES, STATIC_CLIPS, moveClipId } from './speech-text.js';
import { Rubik3D } from './cube-3d.js';
import { MiniGameController } from './mini-game.js';
import { computeSpotlight, generateStepPractice } from './step-practice.js';
import { RESCUE_MOVES, computeRescueUndo } from './rescue-helper.js';
import {
  CameraScanner,
  SCAN_INSTRUCTIONS,
  SCAN_ORDER,
  classifyScannedGrid,
} from './camera-scan.js';
import {
  CUBE_SKINS,
  getDailyQuestsForDate,
  getTodayKey,
  isSkinUnlocked,
  loadDailyState,
  recordQuestEvent,
  saveDailyState,
} from './daily-quests.js';

const $ = (id) => document.getElementById(id);
const esc = (t) =>
  String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const STORAGE_TAB = 'rubik-kids-tab';
const STORAGE_STARS = 'rubik-kids-stars';
const STORAGE_COLORS = 'rubik-kids-colors';
const STORAGE_MINE = 'rubik-kids-mine';
const STORAGE_SOUND = 'rubik-kids-sound';
const STORAGE_SPEECH = 'rubik-kids-speech';
const STORAGE_METHOD = 'rubik-kids-method-v2';
const STORAGE_STYLE = 'rubik-kids-style';
const STORAGE_PLAYMODE = 'rubik-kids-playmode';
const STORAGE_FOCUS = 'rubik-kids-focus';
const STORAGE_WELCOMED = 'rubik-kids-welcomed';

const ALLOWED_METHODS = ['7step', '8355', 'roux', 'wizard', 'conventions'];
const LEARN_METHODS = ['7step', '8355', 'roux'];
const PLAY_MODES = ['step', 'auto'];
const PRACTICE_STEP_IDS = new Set([
  '1', '2', '3', '4', '5', '6', '7',
  'e1', 'e2', 'e3', 'e4',
  'r1', 'r2', 'r3', 'r4',
]);
const ALL_STAR_IDS = [...new Set([...STAR_IDS, ...STAR_IDS_8355, ...STAR_IDS_ROUX])];

const gameStep = STEPS.find((s) => s.id === 'game' || s.mode === 'game');
const mineStep = STEPS.find((s) => s.id === 'm' || s.free);

const isFinishStep = (s) => !!s && (s.id === '7' || s.id === 'e4' || s.id === 'r4');

const PARENT_8355_NOTES = [
  {
    day: '8-3-5-5',
    title: 'Chặng 8 · Cổng Thang Máy (Trống 1 Góc)',
    desc: 'Con xếp Dấu Cộng Trắng và 3 góc trắng, cố ý chừa trống 1 góc trước–phải làm ô cửa thần kỳ.',
  },
  {
    day: '8-3-5-5',
    title: 'Chặng 3 & 5 · Lắp siêu nhanh chỉ 3 nước',
    desc: "Dùng cửa R · U' · R' hoặc F' · U · F đưa cạnh tầng giữa vào gọn, rồi dùng thang máy 3 góc để về đích!",
  },
];

const PARENT_ROUX_NOTES = [
  {
    day: 'Roux',
    title: 'Bước 1–2 · Hai Bức Tường Trái – Phải',
    desc: 'Con xây bức tường trái rồi xây bức tường phải bằng mặt phải, tầng trên và lát giữa mà không làm hỏng tường trái.',
  },
  {
    day: 'Roux',
    title: 'Bước 3–4 · 4 Góc Trên & 6 Cạnh Cuối',
    desc: 'Xếp xong 4 góc tầng trên bằng công thức quen thuộc, rồi về đích cực mượt chỉ bằng lát giữa và tầng trên!',
  },
];

let PAL = { ...STD };
try {
  const c = JSON.parse(localStorage.getItem(STORAGE_COLORS) || 'null');
  if (c) {
    for (const k in STD) {
      if (/^#[0-9a-f]{6}$/i.test(c[k] || '')) PAL[k] = c[k];
    }
  }
} catch {}

let stars = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_STARS) || '[]');
  if (Array.isArray(saved)) saved.forEach((id) => stars.add(id));
} catch {}

let currentMethod = '7step';
try {
  const m = localStorage.getItem(STORAGE_METHOD);
  if (ALLOWED_METHODS.includes(m)) currentMethod = m;
} catch {}
let lastLearnMethod = LEARN_METHODS.includes(currentMethod) ? currentMethod : '7step';

let displayMode = 'kids';
try {
  const st = localStorage.getItem(STORAGE_STYLE);
  if (DISPLAY_MODES.includes(st)) displayMode = st;
} catch {}

let playMode = 'step'; // Mặc định dừng sau mỗi thao tác để bé kịp làm theo
try {
  const pm = localStorage.getItem(STORAGE_PLAYMODE);
  if (PLAY_MODES.includes(pm)) playMode = pm;
} catch {}

try {
  if (localStorage.getItem(STORAGE_SOUND) === '0') setSoundEnabled(false);
  if (localStorage.getItem(STORAGE_SPEECH) === '0') setSpeechEnabled(false);
} catch {}

let state = solved();
let step = STEPS[0];
let cas = null;
let caseIdx = 0;
let flat = [];
let idx = 0;
let moving = -1;
let movingM = '';
let playing = false;
let playTimer = 0;
let playRunId = 0;
let lastSpokenSeg = -1;
let speed = 1100; // Mặc định tốc độ chậm dễ nhìn cho bé 7 tuổi
let greyOn = true;
let brush = 'R';
let hist = [];
let resetArmed = false;

let wizardHistory = ['start'];
let mineGuide = null;
let stepPaused = false;
let lastGuideSpeech = '';
let lastConvNote = 'Chạm bất kỳ nút xoay nào bên dưới để xem khối 3D xoay trực tiếp ngay bên cạnh!';

let dailyState = loadDailyState(typeof localStorage !== 'undefined' ? localStorage : null, getTodayKey());
let kidsFocusOn = true;
try {
  if (localStorage.getItem(STORAGE_FOCUS) === '0') kidsFocusOn = false;
} catch {}
let parentToolbarOpen = false;
let swipePracticeOn = false;
let swipeHalfMove = '';
let practice = null;
let practiceRunId = 0;
let practiceTimer = 0;
let rescueTokens = [];
let rescueApplying = false;
let rescueRunId = 0;

const scanner = new CameraScanner();
let scanFaceIdx = 0;
let scanCaptured = {};
let scanClassified = null;
let scanSessionId = 0;

const confettiCanvas = $('confetti');

function countEarnedStars() {
  return ALL_STAR_IDS.filter((id) => stars.has(id)).length;
}

function getActiveSkin() {
  return CUBE_SKINS[dailyState.selectedSkin] || CUBE_SKINS.classic;
}

function getActivePalette() {
  const skin = getActiveSkin();
  return skin && skin.palette ? skin.palette : PAL;
}

function setMascot(face, text) {
  const faceEl = $('mascotFace');
  const textEl = $('mascotText');
  if (faceEl && face) faceEl.textContent = face;
  if (textEl && typeof text === 'string') textEl.textContent = text;
}

function setSwipeStatus(text, tone = '') {
  const el = $('swipeStatus');
  if (!el) return;
  if (!swipePracticeOn && !text) {
    el.hidden = true;
    el.className = 'swipe-status';
    el.textContent = '';
    return;
  }
  el.hidden = !text;
  el.className = `swipe-status${tone ? ` ${tone}` : ''}`;
  el.textContent = text;
}

function syncPracticeLauncher() {
  const btn = $('bStepPractice');
  if (!btn) return;
  const canPractice =
    !isPanelSpecial() &&
    !!step &&
    !step.free &&
    step.mode !== 'game' &&
    PRACTICE_STEP_IDS.has(String(step.id)) &&
    !(practice && practice.active);
  btn.hidden = !canPractice;
}

function syncSpotlight(activeMove = '') {
  if (isPanelSpecial() || !step || step.free || step.mode === 'game') {
    cube.setSpotlight(null, null);
    return;
  }
  const targetStep =
    practice && practice.active
      ? { id: practice.stepId, demo: false, free: false, mode: '' }
      : step;
  const spot = computeSpotlight(state, targetStep, activeMove || '');
  cube.setSpotlight(spot.piecePos, spot.homePos);
}

function cancelRescueApply() {
  rescueRunId++;
  rescueApplying = false;
}

function refreshDailyIfRolledOver() {
  const today = getTodayKey();
  if (dailyState.dateKey !== today) {
    dailyState = loadDailyState(typeof localStorage !== 'undefined' ? localStorage : null, today);
  }
}

function updateStreakBadge() {
  refreshDailyIfRolledOver();
  const el = $('streakCount');
  if (el) el.textContent = String(dailyState.streak || 0);
}

function trackDailyEvent(eventType, amount = 1) {
  refreshDailyIfRolledOver();
  const prevDone = new Set(dailyState.completedQuestIds || []);
  const prevStreak = dailyState.streak || 0;
  dailyState = recordQuestEvent(dailyState, eventType, amount, getTodayKey());
  try {
    saveDailyState(localStorage, dailyState);
  } catch {}
  updateStreakBadge();

  if (dailyState.streak > prevStreak) {
    playFanfare();
    launchConfetti(confettiCanvas);
    setMascot(
      '🔥',
      `Tuyệt vời quá bé ơi! Con đạt chuỗi ${dailyState.streak} ngày chăm chỉ rồi!`
    );
    if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.streak_up);
  } else if ((dailyState.completedQuestIds || []).length > prevDone.size) {
    playStepDing();
    setMascot('🎉', 'Hoan hô! Bé vừa hoàn thành một nhiệm vụ vui hôm nay rồi!');
    if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.quest_done);
  }

  const modal = $('dailyModal');
  if (modal && !modal.hidden) renderDailyModal();
}

function applySkin(skinId, announce = false) {
  const skinDef = CUBE_SKINS[skinId] || CUBE_SKINS.classic;
  const stageEl = document.querySelector('.stage');
  if (stageEl) {
    stageEl.classList.remove(...Object.values(CUBE_SKINS).map((s) => s.stageClass));
    stageEl.classList.add(skinDef.stageClass);
  }
  cube.setSkin(skinDef);
  if (step && step.free) {
    renderNet();
    if (mineGuide) renderMineGuide();
  } else if (currentMethod === 'conventions') {
    renderConventions();
  } else if (!isPanelSpecial() && step && step.mode !== 'game' && cas) {
    update({ skipMascot: true });
  }
  if (announce) {
    setMascot('✨', `Khối Rubik đã thay bộ áo ${skinDef.name} rồi nè bé!`);
    if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.skin_changed);
  }
}

function applyFocusMode(on, announce = false) {
  kidsFocusOn = Boolean(on);
  document.body.classList.toggle('kids-focus', kidsFocusOn);
  const btn = $('bKidsFocus');
  if (btn) {
    btn.setAttribute('aria-pressed', String(kidsFocusOn));
    btn.textContent = kidsFocusOn ? '📋 Hiện đầy đủ' : '🐣 Gọn cho bé';
  }
  if ($('bPlay') && !playing && idx === 0 && cas) {
    $('bPlay').textContent = kidsFocusOn && playMode === 'step' ? '▶ Bước tiếp' : '▶ Chạy';
  }
  if (!kidsFocusOn) {
    parentToolbarOpen = false;
    const tb = document.querySelector('.mode-toolbar');
    if (tb) tb.classList.remove('parent-open');
    const pBtn = $('bParentSettings');
    if (pBtn) pBtn.setAttribute('aria-pressed', 'false');
  }
  try {
    localStorage.setItem(STORAGE_FOCUS, kidsFocusOn ? '1' : '0');
  } catch {}
  if (announce) {
    setMascot(
      kidsFocusOn ? '🐣' : '🌟',
      kidsFocusOn
        ? 'Đã bật chế độ Bé tự học — màn hình thật gọn gàng!'
        : 'Đã hiện lại đầy đủ các nút cho bé và ba mẹ nhé!'
    );
    if (isSpeechEnabled()) {
      speakVi(kidsFocusOn ? EXTRA_SPEECH_LINES.focus_on : EXTRA_SPEECH_LINES.focus_off);
    }
  }
}

function cancelPracticeSolve() {
  practiceRunId++;
  if (practiceTimer) {
    clearTimeout(practiceTimer);
    practiceTimer = 0;
  }
  if (practice) practice.solving = false;
}

function syncLessonControlsForPractice() {
  const inPractice = !!(practice && practice.active);
  const bPlay = $('bPlay');
  const bNext = $('bNext');
  const bPrev = $('bPrev');
  if (bPlay) bPlay.disabled = inPractice;
  if (bNext) bNext.disabled = inPractice || idx >= flat.length;
  if (bPrev) bPrev.disabled = inPractice || idx === 0;
}

function guardPracticeNav() {
  if (!(practice && practice.active)) return false;
  setMascot('🎲', "Bé đang luyện riêng — bấm 'Về bài học' để quay lại xem các bước nhé!");
  return true;
}

const BASE_ORIENTS = ['', 'z2', 'x', "x'", 'z', "z'"];
const Y_ORIENTS = ['', 'y', "y'", 'y2'];

function centerColorAt(st, n) {
  const hit = st.find(
    (t) =>
      t.p[0] === n[0] &&
      t.p[1] === n[1] &&
      t.p[2] === n[2] &&
      t.n[0] === n[0] &&
      t.n[1] === n[1] &&
      t.n[2] === n[2]
  );
  return hit ? hit.c : '';
}

function orientMovesToStandard(st) {
  if (centerColorAt(st, [0, 1, 0]) === 'Y' && centerColorAt(st, [0, 0, 1]) === 'G') {
    return [];
  }
  const candidates = [];
  for (const base of BASE_ORIENTS) {
    for (const y of Y_ORIENTS) {
      const seq = [base, y].filter(Boolean).join(' ');
      const list = seq ? seq.split(/\s+/) : [];
      candidates.push({ seq, list });
    }
  }
  candidates.sort((a, b) => a.list.length - b.list.length);
  for (const cand of candidates) {
    const test = cand.seq ? apply(cloneState(st), cand.seq) : st;
    if (centerColorAt(test, [0, 1, 0]) === 'Y' && centerColorAt(test, [0, 0, 1]) === 'G') {
      return cand.list;
    }
  }
  return [];
}

function activeSteps(method = currentMethod) {
  const target = LEARN_METHODS.includes(method) ? method : lastLearnMethod;
  if (target === '8355') return [...STEPS_8355, gameStep, mineStep];
  if (target === 'roux') return [...STEPS_ROUX, gameStep, mineStep];
  return STEPS;
}

function saveStars() {
  try {
    localStorage.setItem(STORAGE_STARS, JSON.stringify([...stars]));
  } catch {}
}

function updateStarCounter() {
  const count = countEarnedStars();
  $('starCount').textContent = `${count}/${ALL_STAR_IDS.length}`;
}

function awardStar(id, showVictory = false, fromUserClick = false) {
  const isNew = !stars.has(id);
  stars.add(id);
  saveStars();
  updateStarCounter();
  renderTabs();
  renderStarBtn();
  const isWin = showVictory && (id === '7' || id === 'e4' || id === 'r4');
  if (isNew) {
    playFanfare();
    launchConfetti(confettiCanvas);
    if (!isWin) {
      speakClip('star_earned', STATIC_CLIPS.star_earned);
    }
    if (fromUserClick && id !== 'game') {
      trackDailyEvent('case', 1);
    }
    const dailyModal = $('dailyModal');
    if (dailyModal && !dailyModal.hidden) renderDailyModal();
  }
  if (isWin) {
    openVictoryModal();
  }
}

function setDirCue(arrowDir, label, faceColor) {
  const cue = $('dirCue');
  if (!cue) return;
  if (!arrowDir) {
    cue.hidden = true;
    cue.innerHTML = '';
    return;
  }
  cue.style.setProperty('--cue-color', faceColor || '#ffd500');
  cue.innerHTML = `<span class="dir-cue-arrow">${esc(arrowDir)}</span><span class="dir-cue-label">${esc(label || '')}</span>`;
  cue.hidden = false;
}

function renderCurBadge(badge, subtitle, faceColor = '') {
  if (!badge) {
    $('cur').innerHTML = '';
    return;
  }
  const styleParts = [];
  if (faceColor) styleParts.push(`border-bottom:4px solid ${esc(faceColor)}`);
  if (badge.length > 4) styleParts.push('font-size:clamp(17px,2.2vw,24px);line-height:1.18');
  const styleAttr = styleParts.length ? ` style="${styleParts.join(';')}"` : '';
  $('cur').innerHTML = `<span class="cur-mv"${styleAttr}>${esc(badge)}</span>${subtitle ? `<small>${esc(subtitle)}</small>` : ''}`;
}

function setMoveBanner(move, tok, stepNum, totalNum) {
  if (!move) {
    renderCurBadge('', '');
    setDirCue('', '', '');
    return;
  }
  const b = formatBanner(move, tok, stepNum, totalNum, displayMode, getActivePalette());
  renderCurBadge(b.badge, b.subtitle, b.faceColor);
  const cueLabel = b.badge.startsWith(b.arrowDir)
    ? b.badge.slice(b.arrowDir.length).trim()
    : b.badge;
  setDirCue(b.arrowDir, cueLabel, b.faceColor);
}

function setBanner(move, subText) {
  if (!move) {
    renderCurBadge('', '');
    setDirCue('', '', '');
    return;
  }
  if (MOVE_INFO[move]) {
    const b = formatBanner(move, move, null, null, displayMode, getActivePalette());
    const subtitle = subText || b.subtitle;
    renderCurBadge(b.badge, subtitle, b.faceColor);
    const cueLabel = b.badge.startsWith(b.arrowDir)
      ? b.badge.slice(b.arrowDir.length).trim()
      : b.badge;
    setDirCue(b.arrowDir, cueLabel, b.faceColor);
    return;
  }
  renderCurBadge(move, subText || '');
  setDirCue('', '', '');
}

const isPanelSpecial = () => currentMethod === 'wizard' || currentMethod === 'conventions';

const cube = new Rubik3D($('fig'), $('load'), {
  getState: () => state,
  getPalette: () => getActivePalette(),
  getMask: () => (isPanelSpecial() || step.free || step.mode === 'game' ? 0 : step.mask),
  getGreyOn: () => greyOn,
  getSpeed: () => speed,
  isSwipeEnabled: () =>
    swipePracticeOn && !playing && !rescueApplying && !(mineGuide && mineGuide.playing),
  onSwipeMove: (move) => handleSwipeMove(move),
});

const game = new MiniGameController($('gameView'), {
  getCubeState: () => state,
  setCubeState: (s) => {
    cube.flush();
    state = s;
    cube.paint();
  },
  animMove: (m, done) => {
    if (game && game.active && game.tab === 'rhythm') {
      trackDailyEvent('swipe', 1);
    }
    cube.animMove(m, done);
  },
  setHighlight: (m) => cube.highlightMove(m),
  setBanner,
  playClick,
  playStepDing: () => {
    playStepDing();
    if (game && game.active && game.tab === 'quiz') {
      trackDailyEvent('quiz', 1);
    }
  },
  playFanfare: () => {
    playFanfare();
    if (game && game.active && game.tab === 'quiz') {
      trackDailyEvent('quiz', 1);
    }
  },
  playOops,
  confetti: () => launchConfetti(confettiCanvas),
  speak: (t) => speakVi(t),
  speakClip: (clipId, fallback) => speakClip(clipId, fallback),
  awardStar: () => awardStar('game', false),
});

function clearPlayTimer() {
  if (playTimer) {
    clearTimeout(playTimer);
    playTimer = 0;
  }
}

function stopMineGuidePlayback() {
  if (!mineGuide) return;
  mineGuide.playing = false;
  mineGuide.runId++;
  if (mineGuide.timer) {
    clearTimeout(mineGuide.timer);
    mineGuide.timer = 0;
  }
}

function closeMineGuide(syncDom = true) {
  if (!mineGuide) {
    const el = $('mineGuide');
    if (el) {
      el.hidden = true;
      el.innerHTML = '';
    }
    return;
  }
  stopMineGuidePlayback();
  mineGuide = null;
  cube.flush();
  cube.highlightMove('');
  const el = $('mineGuide');
  if (el) {
    el.hidden = true;
    el.innerHTML = '';
  }
  if (syncDom) {
    setBanner('', '');
    renderNet();
    saveMine();
  }
}

function stopPlaying() {
  playing = false;
  playRunId++;
  clearPlayTimer();
  cancelPracticeSolve();
  cancelRescueApply();
  stopMineGuidePlayback();
  stopSpeech();
}

function renderLegend() {
  const el = $('legend');
  if (!el) return;
  if (displayMode === 'kids') {
    el.innerHTML =
      '<span><b style="background:var(--orange)">🖐️</b>Tay phải = Phải LÊN · Nóc TRÁI · Phải XUỐNG · Nóc PHẢI</span>' +
      '<span><b style="background:var(--blue)">🤚</b>Tay trái = Trước TRÁI · Nóc PHẢI · Trước PHẢI · Nóc TRÁI</span>';
  } else if (displayMode === 'story') {
    el.innerHTML =
      "<span><b style=\"background:var(--orange)\">P</b>🖐️ Tay phải = R · U · R' · U' (Lên–Qua–Xuống–Về)</span>" +
      "<span><b style=\"background:var(--blue)\">T</b>🤚 Tay trái = F' · U' · F · U (Xoay–Qua–Về–Lại)</span>";
  } else {
    el.innerHTML =
      "<span><b style=\"background:var(--orange)\">P</b>Tay phải = R · U · R' · U'</span>" +
      "<span><b style=\"background:var(--blue)\">T</b>Tay trái = F' · U' · F · U</span>";
  }
}

function syncPlayModeBtns() {
  document.querySelectorAll('#playModeBar button[data-pm]').forEach((b) => {
    b.setAttribute('aria-pressed', b.dataset.pm === playMode);
  });
}

function syncModeBars() {
  document.querySelectorAll('#methodBar button[data-method]').forEach((b) => {
    b.setAttribute('aria-pressed', b.dataset.method === currentMethod);
  });
  document.querySelectorAll('#styleBar button[data-style]').forEach((b) => {
    b.setAttribute('aria-pressed', b.dataset.style === displayMode);
  });
  syncPlayModeBtns();
  renderLegend();
}

function formatMoveShort(move, tok = move) {
  const k = formatKeycap(move, displayMode);
  const label = displayMode === 'kids' ? `${k.main} ${k.sub}` : `${k.main} (${k.sub})`;
  if (tok && tok !== move && (tok === 'P' || tok === 'T')) {
    const tk = formatKeycap(tok, displayMode);
    return `${label} · nhịp ${tk.sub}`;
  }
  return label;
}

function centerColorCodeAtFace(face) {
  const normals = {
    U: [0, 1, 0],
    D: [0, -1, 0],
    F: [0, 0, 1],
    B: [0, 0, -1],
    R: [1, 0, 0],
    L: [-1, 0, 0],
  };
  const n = normals[face];
  if (!n || !Array.isArray(state)) return COL[face] || '';
  const hit = state.find(
    (t) => t.p[0] === n[0] && t.p[1] === n[1] && t.p[2] === n[2] && t.n[0] === n[0] && t.n[1] === n[1] && t.n[2] === n[2]
  );
  return hit && NAME[hit.c] ? hit.c : COL[face] || '';
}

function describeMoveCheck(move, tok, flatList, doneIdx) {
  if (!move) return '';
  if (move === 'z2') {
    return 'Cầm cả khối lật úp 180° (mặt trên xuống dưới, mặt dưới lên trên) rồi nhìn lại tâm trước khi xoay tiếp nhé!';
  }
  if (move === 'y' || move === "y'" || move === 'y2') {
    return 'Xoay CẢ khối trên tay (không xoay riêng 1 tầng đâu nha!), sao cho mặt mới quay thẳng về phía bé.';
  }
  const face = move[0];
  const isHalf = move.endsWith('2');
  if (face === 'M') {
    return isHalf
      ? 'Nhớ xoay lát ở chính giữa đủ NỬA vòng (2 lần ¼ vòng) nhé!'
      : 'Kiểm tra lát ở chính giữa đã xoay đúng chiều giống hình 3D trên màn hình chưa! (Hai bức tường trái–phải đứng yên nha!)';
  }
  const colorCode = centerColorCodeAtFace(face);
  const colorName = NAME[colorCode] || '';
  const faceLabelMap = {
    R: 'bên phải',
    L: 'bên trái',
    U: 'trên cùng',
    D: 'đáy dưới cùng',
    F: 'trước mặt',
    B: 'phía sau',
  };
  const where = faceLabelMap[face] || 'đang sáng';
  let msg = isHalf
    ? `Nhớ xoay mặt ${where}${colorName ? ` (màu ${colorName})` : ''} đủ NỬA vòng (2 lần ¼ vòng) nhé!`
    : `Kiểm tra mặt ${where}${colorName ? ` (màu ${colorName})` : ''} đã xoay đúng ¼ vòng giống hình 3D trên màn hình chưa!`;

  if (tok === 'P' || tok === 'T') {
    const startIdx = flatList.findIndex((x, i) => i <= doneIdx && x.ti === flatList[doneIdx]?.ti);
    const subStep = startIdx >= 0 ? doneIdx - startIdx + 1 : 1;
    const macroName = tok === 'P' ? 'Tay Phải' : 'Tay Trái';
    msg += ` (Đang ở bước ${subStep}/4 của nhịp ${macroName}.)`;
  }
  return msg;
}

function buildStepGuideHtml({
  mode,
  title,
  principle,
  flatList,
  doneIdx,
  segNoteAt,
  pausedFlag,
  runningFlag,
  speakAttr,
}) {
  const total = flatList.length;
  if (!total) return '';

  const holdLine = '☀️ Vàng trên · 🌿 Xanh lá trước · ❄️ Trắng dưới';
  if (doneIdx >= total) {
    lastGuideSpeech = `Hoan hô! Bé đã làm xong hết ${total} thao tác rồi!`;
    return `<div class="step-guide-box done">
      <div class="sg-head">
        <span class="sg-badge">🎉 Hoàn thành cả ${total} thao tác!</span>
      </div>
      <div class="sg-list">
        <div class="sg-row">Bé kiểm tra khối Rubik trên tay xem giống hình 3D chưa nhé! Muốn tập lại bé bấm <strong>“↻ Xem lại”</strong> hoặc chọn tình huống khác nha.</div>
      </div>
    </div>`;
  }

  if (doneIdx <= 0) {
    const first = flatList[0];
    const firstNote = segNoteAt(0);
    const firstDesc = formatMoveShort(first.m, first.tok);
    lastGuideSpeech = `Nguyên tắc cơ bản trước khi bắt đầu: ${principle}. Thao tác đầu tiên là ${formatKeycap(first.m, 'kids').ariaLabel}`;
    return `<div class="step-guide-box">
      <div class="sg-head">
        <span class="sg-badge">🧭 Nguyên tắc cơ bản trước khi xoay</span>
        <button type="button" class="sg-speak" ${speakAttr}>🔊 Nghe</button>
      </div>
      <div class="sg-list">
        <div class="sg-row"><strong>Cách cầm khối:</strong> ${holdLine}</div>
        <div class="sg-row"><strong>Nguyên tắc bước này:</strong> ${esc(principle)}</div>
        <div class="sg-row sg-next"><strong>Thao tác 1/${total} sắp xoay:</strong> ${esc(firstDesc)}${firstNote ? ` — ${esc(firstNote)}` : ''}</div>
      </div>
      <p class="sg-cta">${
        mode === 'step'
          ? 'Bấm “▶ Chạy” để máy xoay đúng 1 thao tác rồi dừng lại chờ bé làm theo nhé!'
          : 'Đang ở chế độ Liên tục — bé bấm “⏸ Từng bước” nếu muốn dừng sau mỗi thao tác nha!'
      }</p>
    </div>`;
  }

  const last = flatList[doneIdx - 1];
  const nextItem = flatList[doneIdx];
  const lastNote = segNoteAt(doneIdx - 1);
  const nextNote = segNoteAt(doneIdx);
  const sameSeg = nextNote && nextNote === lastNote;
  const lastDesc = formatMoveShort(last.m, last.tok);
  const nextDesc = formatMoveShort(nextItem.m, nextItem.tok);
  const checkMsg = describeMoveCheck(last.m, last.tok, flatList, doneIdx - 1);
  const badgeText = runningFlag
    ? `▶ Đang chạy · vừa xong ${doneIdx}/${total}`
    : pausedFlag
      ? `⏸ Đã dừng sau thao tác ${doneIdx}/${total} — Bé làm theo nhé!`
      : `📍 Đã đi đến thao tác ${doneIdx}/${total}`;

  lastGuideSpeech = `Vừa xong thao tác ${doneIdx} trên ${total}: ${formatKeycap(last.m, 'kids').label}. ${checkMsg} Tiếp theo là ${formatKeycap(nextItem.m, 'kids').label}.`;
  return `<div class="step-guide-box paused">
    <div class="sg-head">
      <span class="sg-badge">${esc(badgeText)}</span>
      <button type="button" class="sg-speak" ${speakAttr}>🔊 Nghe bước này</button>
    </div>
    <div class="sg-list">
      <div class="sg-row"><strong>✅ Vừa xong (${doneIdx}/${total}):</strong> ${esc(lastDesc)}${lastNote ? ` — ${esc(lastNote)}` : ''}</div>
      <div class="sg-row sg-check"><strong>👀 Bé kiểm tra:</strong> ${esc(checkMsg)}</div>
      <div class="sg-row sg-next"><strong>👉 Tiếp theo (${doneIdx + 1}/${total}):</strong> ${esc(nextDesc)}${!sameSeg && nextNote ? ` — ${esc(nextNote)}` : ''}</div>
    </div>
    <p class="sg-cta">${
      mode === 'step'
        ? 'Làm xong trên khối thật rồi bấm “▶ Tiếp tục” để xem thao tác kế tiếp nhé!'
        : 'Đang tự động chạy liên tục… bấm “❚❚ Dừng” bất cứ lúc nào để nghỉ nhé!'
    }</p>
  </div>`;
}

function syncSpeechButtons(activeKey = getActiveSpeechKey()) {
  const bRead = $('bReadStep');
  if (bRead) {
    const on = activeKey === 'step-intro';
    bRead.classList.toggle('speaking', on);
    if (on) {
      bRead.textContent = '⏹️ Dừng đọc hướng dẫn';
    } else {
      bRead.textContent =
        currentMethod === 'wizard'
          ? '🔊 Nghe hướng dẫn chọn hình'
          : currentMethod === 'conventions'
            ? '🔊 Nghe quy ước xoay'
            : '🔊 Nghe hướng dẫn bước này';
    }
  }
  const bTip = $('bReadTip');
  if (bTip) {
    const on = activeKey === 'step-tip';
    bTip.classList.toggle('speaking', on);
    bTip.textContent = on ? '⏹️ Dừng' : '🔊 Nghe mẹo';
  }
  document.querySelectorAll('.seg-speak[data-speak-seg]').forEach((btn) => {
    const on = activeKey === `seg:${btn.dataset.speakSeg}`;
    btn.classList.toggle('speaking', on);
    btn.textContent = on ? '⏹️' : '🔊';
  });
}

function renderTabs() {
  const list = activeSteps();
  const isSpecial = isPanelSpecial();
  $('tabs').setAttribute(
    'aria-label',
    lastLearnMethod === '8355'
      ? 'Bản đồ phương pháp Siêu dễ 8-3-5-5'
      : lastLearnMethod === 'roux'
        ? 'Bản đồ phương pháp Roux Hai Bức Tường'
        : 'Bản đồ 7 bước học Rubik'
  );
  $('tabs').innerHTML = list
    .map((s) => {
      const hasStar = stars.has(s.id);
      const badge = /^\d$/.test(s.id)
        ? `<b class="num">${s.id}</b>`
        : /^[er]\d$/.test(s.id)
          ? `<b class="num">${s.id.slice(1)}</b>`
          : '';
      const starBadge = hasStar ? '<span class="st" aria-label="Đã đạt sao">⭐</span>' : '';
      return `<button role="tab" aria-selected="${!isSpecial && s === step}" data-id="${s.id}">${badge}<span class="em">${s.emoji}</span>${esc(s.tab)}${starBadge}</button>`;
    })
    .join('');
}

function renderStarBtn() {
  const btn = $('bStar');
  if (!btn) return;
  if (isPanelSpecial() || step.free || step.mode === 'game') {
    btn.style.display = 'none';
    return;
  }
  btn.style.display = '';
  const done = stars.has(step.id);
  btn.classList.toggle('earned', done);
  btn.textContent = done
    ? `⭐ Bé đã nhận sao ${step.shortTitle}!`
    : `⭐ Đánh dấu bé đã xong ${step.shortTitle}!`;
}

function renderWizard() {
  const nodeId = wizardHistory[wizardHistory.length - 1] || 'start';
  const node = WIZARD_NODES[nodeId] || WIZARD_NODES.start;
  const canBack = wizardHistory.length > 1;
  const depth = wizardHistory.length;
  const crumb =
    nodeId === 'start'
      ? 'Bước 1/2 · Chọn nhóm hình'
      : `Bước ${Math.min(depth, 2)}/2 · Chọn đúng tình huống`;
  const optionsHtml = node.options
    .map(
      (opt, i) => `<button type="button" class="wiz-card" data-wopt="${i}">
        <span class="wiz-svg">${opt.svg}</span>
        <strong>${esc(opt.label)}</strong>
        <small>${esc(opt.desc)}</small>
      </button>`
    )
    .join('');

  $('wizardView').innerHTML = `
    <div class="wiz-head">
      <span class="wiz-breadcrumb">🧭 ${esc(crumb)}</span>
      ${canBack ? '<button type="button" class="wiz-back" data-wback="1">← Quay lại</button>' : ''}
    </div>
    <p class="wiz-prompt"><strong>${esc(node.question)}</strong>${node.hint ? `<br>${esc(node.hint)}` : ''}</p>
    <div class="wiz-grid">${optionsHtml}</div>
  `;
}

function openWizard(speakIntro = true) {
  exitStepPractice(false);
  cancelRescueApply();
  if (currentMethod !== 'wizard' && step && step.free) saveMine();
  if (step && step.mode === 'game') game.exit();
  closeMineGuide(false);
  stopPlaying();
  cube.flush();
  cube.highlightMove('');
  cube.setSpotlight(null, null);
  currentMethod = 'wizard';
  wizardHistory = ['start'];
  try {
    localStorage.setItem(STORAGE_METHOD, 'wizard');
  } catch {}

  syncModeBars();
  renderTabs();
  renderStarBtn();
  syncPracticeLauncher();
  setSwipeStatus('', '');

  $('tTitle').textContent = '🧭 Tìm Bước Bằng Hình';
  $('tGoal').textContent =
    'Bé nhìn khối Rubik trên tay rồi chạm vào hình giống nhất — máy sẽ mở đúng bài học cho con ngay!';
  $('tHow').innerHTML = '';
  $('tHow').style.display = 'none';
  $('bReadStep').style.display = '';
  syncSpeechButtons();

  $('lesson').style.display = 'none';
  $('gameView').classList.remove('on');
  $('mine').classList.remove('on');
  $('pad').classList.remove('on');
  $('ctl').style.display = 'none';
  $('convView').hidden = true;
  $('wizardView').hidden = false;
  setBanner('', '');
  setMascot('🧭', 'Bé nhìn khối Rubik trên tay rồi chọn hình giống nhất nhé!');
  renderWizard();
  cube.paint();

  if (speakIntro && isSpeechEnabled()) {
    speakClip('wizard_intro', STATIC_CLIPS.wizard_intro, { activeKey: 'step-intro' });
  }
}

function renderConventions() {
  const activePal = getActivePalette();
  const piecesHtml = PIECE_TYPES.map(
    (p) => `<div class="conv-piece">
      ${p.svg}
      <span class="conv-badge">${esc(p.badge)}</span>
      <strong>${esc(p.name)}</strong>
      <small>${esc(p.desc)}</small>
    </div>`
  ).join('');

  const holdHtml = HOLD_FACES.map(
    (h) => `<div class="conv-hold-item">
      <span class="conv-swatch" style="background:${activePal[h.code] || STD[h.code]}" aria-hidden="true"></span>
      <div>
        <strong>${h.emoji} ${esc(h.label)}</strong>
        <small>${esc(h.colorName)} · ${esc(h.tip)}</small>
      </div>
    </div>`
  ).join('');

  const rulesHtml = SYMBOL_RULES.map(
    (r) => `<div class="conv-rule">
      <div class="conv-rule-top">
        <span class="conv-rule-ic">${esc(r.icon)}</span>
        <span class="conv-rule-tag">${esc(r.badge)}</span>
      </div>
      <strong>${esc(r.title)}</strong>
      <small>${esc(r.desc)}<br>Ví dụ: <strong>${esc(r.example)}</strong></small>
    </div>`
  ).join('');

  const facesHtml = FACE_PRACTICE_ROWS.map((row) => {
    const btns = row.moves
      .map((m) => {
        const k = formatKeycap(m.tok, 'story');
        return `<button type="button" class="conv-try-btn" data-conv-mv="${esc(m.tok)}" data-conv-note="${esc(m.note)}">
          <span>${esc(k.main)}</span>
          <small>${esc(k.sub)}</small>
        </button>`;
      })
      .join('');
    return `<div class="conv-face-row">
      <div class="conv-face-head">
        <span class="conv-face-dot" style="background:${activePal[row.colorCode] || STD[row.colorCode]}" aria-hidden="true"></span>
        <strong>${esc(row.title)}</strong>
        <span>${esc(row.hint)}</span>
      </div>
      <div class="conv-btn-row">${btns}</div>
    </div>`;
  }).join('');

  const extraBtns = WHOLE_AND_MAGIC_MOVES.map((m) => {
    const k = m.seq ? { main: '✨ P × 6', sub: 'Quay về cũ' } : formatKeycap(m.tok, 'story');
    return `<button type="button" class="conv-try-btn" data-conv-mv="${esc(m.seq || m.tok)}" data-conv-note="${esc(m.note)}">
      <span>${esc(m.label || k.main)}</span>
      <small>${esc(k.sub)}</small>
    </button>`;
  }).join('');

  $('convView').innerHTML = `
    <div class="conv-top-actions">
      <button type="button" class="conv-reset-btn" data-conv-reset="1">↺ Về khối đã giải đẹp</button>
    </div>
    <p class="conv-last" id="convLast">${esc(lastConvNote)}</p>

    <div class="conv-sec">
      <h3>1 · Làm quen 3 loại mảnh ghép trên khối Rubik</h3>
      <p class="conv-lead">Không có mảnh nào biến mất hay nhảy sang chỗ khác đâu bé — mỗi mảnh chỉ xoay đúng vị trí của loại nó thôi!</p>
      <div class="conv-pieces">${piecesHtml}</div>
    </div>

    <div class="conv-sec">
      <h3>2 · Cách cầm khối chuẩn (6 mặt cố định)</h3>
      <p class="conv-lead">Cầm đúng ngay từ đầu thì mọi hướng dẫn đều khớp như phép màu:</p>
      <div class="conv-hold-grid">${holdHtml}</div>
    </div>

    <div class="conv-sec">
      <h3>3 · 3 quy ước ký hiệu xoay siêu dễ nhớ</h3>
      <p class="conv-lead">Nguyên tắc vàng: <strong>tưởng tượng mắt bé nhìn thẳng vào mặt sắp xoay</strong> để biết chiều kim đồng hồ!</p>
      <div class="conv-rules">${rulesHtml}</div>
    </div>

    <div class="conv-sec">
      <h3>4 · Bấm thử từng mặt ngay trên khối 3D!</h3>
      <p class="conv-lead">Bé chạm từng nút để xem đúng mặt đó sáng lên và xoay trực tiếp bên cạnh nhé.</p>
      <div class="conv-face-list">${facesHtml}</div>
    </div>

    <div class="conv-sec">
      <h3>5 · Xoay cả khối &amp; 2 nhịp thần kỳ</h3>
      <p class="conv-lead">Hai nhịp Tay Phải và Tay Trái chính là bí kíp giải gần hết cả khối Rubik đó!</p>
      <div class="conv-btn-row">${extraBtns}</div>
    </div>
  `;
}

function openConventions(speakIntro = true) {
  exitStepPractice(false);
  cancelRescueApply();
  if (!isPanelSpecial() && step && step.free) saveMine();
  if (step && step.mode === 'game') game.exit();
  closeMineGuide(false);
  stopPlaying();
  cube.flush();
  cube.highlightMove('');
  cube.setSpotlight(null, null);
  state = solved();
  currentMethod = 'conventions';
  try {
    localStorage.setItem(STORAGE_METHOD, 'conventions');
  } catch {}

  syncModeBars();
  renderTabs();
  renderStarBtn();
  syncPracticeLauncher();
  setSwipeStatus('', '');

  $('tTitle').textContent = '📐 Quy Ước & Nguyên Tắc Xoay Rubik';
  $('tGoal').textContent =
    'Trước khi học giải, bé làm quen nhanh với 3 loại mảnh, cách cầm khối chuẩn và bấm thử từng mặt xoay ngay trên khối 3D!';
  $('tHow').innerHTML = '';
  $('tHow').style.display = 'none';
  $('bReadStep').style.display = '';
  syncSpeechButtons();

  $('lesson').style.display = 'none';
  $('gameView').classList.remove('on');
  $('mine').classList.remove('on');
  $('pad').classList.remove('on');
  $('ctl').style.display = 'none';
  $('wizardView').hidden = true;
  $('convView').hidden = false;
  setBanner('', '');
  setMascot('📐', 'Chạm thử từng nút xoay để xem khối 3D quay ngay bên cạnh nha bé!');
  renderConventions();
  cube.paint();

  if (speakIntro && isSpeechEnabled()) {
    speakVi(
      'Chào bé! Trước khi giải Rubik, mình cùng làm quen 3 loại mảnh: tâm, cạnh, góc, cách cầm vàng trên xanh lá trước, và bấm thử từng nút xoay ngay bên cạnh nhé!',
      { activeKey: 'step-intro' }
    );
  }
}

function selectStep(s, initialCaseIdx = 0) {
  exitStepPractice(false);
  cancelRescueApply();
  swipeHalfMove = '';
  if (!isPanelSpecial() && step && step.free) saveMine();
  if (step && step.mode === 'game') game.exit();
  closeMineGuide(false);
  stopPlaying();
  cube.flush();
  cube.highlightMove('');
  cube.setSpotlight(null, null);

  if (isPanelSpecial()) {
    currentMethod = lastLearnMethod;
    try {
      localStorage.setItem(STORAGE_METHOD, currentMethod);
    } catch {}
  }

  step = s;
  syncModeBars();
  renderTabs();
  try {
    localStorage.setItem(STORAGE_TAB, s.id);
  } catch {}

  $('wizardView').hidden = true;
  $('convView').hidden = true;
  $('tHow').style.display = '';
  $('bReadStep').style.display = '';
  $('tTitle').textContent = `${s.emoji} ${s.title}`;
  $('tGoal').textContent = s.goal;
  $('tHow').innerHTML = s.how.map((t) => `<li>${esc(t)}</li>`).join('');
  $('tTip').textContent = s.tip || '';
  $('tTipBox').style.display = s.tip ? '' : 'none';
  syncSpeechButtons();

  const isGame = s.mode === 'game';
  const isMine = !!s.free;
  $('lesson').style.display = isGame || isMine ? 'none' : '';
  $('gameView').classList.toggle('on', isGame);
  $('mine').classList.toggle('on', isMine);
  $('pad').classList.toggle('on', isMine);
  $('ctl').style.display = isGame || isMine ? 'none' : '';
  $('optGrey').style.display = s.mask ? '' : 'none';
  setBanner('', '');
  renderStarBtn();
  syncPracticeLauncher();

  if (isMine) {
    cas = null;
    flat = [];
    hist = [];
    loadMine();
    cube.paint();
    renderNet();
    setSwipeStatus('', '');
    setMascot('🎨', 'Bé tô màu giống khối thật hoặc bấm “📷 Quét bằng camera” nhé!');
    return;
  }
  if (isGame) {
    cas = null;
    flat = [];
    setSwipeStatus('', '');
    setMascot('🎮', 'Chơi vui cùng nhịp Tay Phải P / Tay Trái T và Đố Vui nào bé!');
    game.enter();
    return;
  }

  $('tCases').innerHTML = s.cases
    .map((c, i) => `<button data-i="${i}">${esc(c.name)}</button>`)
    .join('');
  const safeIdx = Math.max(0, Math.min(initialCaseIdx, s.cases.length - 1));
  selectCase(safeIdx);
}

function selectCase(i) {
  exitStepPractice(false);
  cancelRescueApply();
  swipeHalfMove = '';
  stopPlaying();
  stopSpeech();
  lastSpokenSeg = -1;
  cube.flush();
  cas = step.cases[i];
  caseIdx = i;
  [...$('tCases').children].forEach((b, j) => b.setAttribute('aria-pressed', j === i));
  flat = [];
  let ti = 0;
  cas.segs.forEach(([mv], si) => {
    toks(mv).forEach((tok) => {
      expand(tok).forEach((m) => flat.push({ m, si, ti, tok }));
      ti++;
    });
  });
  const sol = flat.map((f) => f.m).join(' ');
  if (cas.setup != null) {
    state = apply(solved(), cas.setup);
  } else {
    state = apply(solved(), step.Y);
    if (!step.demo) apply(state, inv(sol));
  }
  idx = 0;
  moving = -1;
  stepPaused = false;
  cube.paint();
  update();
}

function update(opts = {}) {
  if (!cas || isPanelSpecial() || (practice && practice.active)) return;
  const skipMascot = Boolean(opts && opts.skipMascot);
  const at = moving >= 0 ? moving : idx;
  const cur = flat[at];
  const curSeg = cur ? cur.si : -1;
  let ti = 0;

  syncPracticeLauncher();

  const sgBox = $('stepGuideBox');
  if (sgBox) {
    sgBox.innerHTML = buildStepGuideHtml({
      mode: playMode,
      title: step.shortTitle || step.title,
      principle: `${step.goal}${step.how && step.how[0] ? ` ${step.how[0]}` : ''}`,
      flatList: flat,
      doneIdx: moving >= 0 && moving < idx ? idx - 1 : idx,
      segNoteAt: (i) => {
        const item = flat[i];
        return item && cas.segs[item.si] ? cas.segs[item.si][1] : '';
      },
      pausedFlag: stepPaused && !playing && moving < 0,
      runningFlag: playing,
      speakAttr: 'data-sg-speak="lesson"',
    });
  }

  $('tSeq').innerHTML = cas.segs
    .map(([mv, note], si) => {
      const keys = toks(mv)
        .map((tok) => {
          const me = ti++;
          const last = flat.reduce((a, f, j) => (f.ti === me ? j : a), -1);
          const first = flat.findIndex((f) => f.ti === me);
          const cls =
            (tok === 'P' ? 'p ' : tok === 'T' ? 't ' : '') +
            (cur && cur.ti === me ? 'now' : last < idx ? 'done' : '');
          const k = formatKeycap(tok, displayMode);
          return `<button type="button" class="k ${cls}" data-jump="${first}" title="${esc(k.ariaLabel)}" aria-label="${esc(k.ariaLabel)}">${esc(k.main)}${k.sub ? `<small>${esc(k.sub)}</small>` : ''}</button>`;
        })
        .join('');
      const cls = si === curSeg ? 'now' : curSeg === -1 || si < curSeg ? 'done' : '';
      const isSp = getActiveSpeechKey() === `seg:${si}`;
      return `<div class="seg ${cls}"><div class="keys">${keys}</div><div class="seg-row"><p class="note">${esc(note)}</p><button type="button" class="seg-speak ${isSp ? 'speaking' : ''}" data-speak-seg="${si}" title="Nghe đọc đoạn này" aria-label="Nghe đọc đoạn hướng dẫn ${si + 1}">${isSp ? '⏹️' : '🔊'}</button></div></div>`;
    })
    .join('');

  const fin = idx >= flat.length && moving < 0;
  $('fin').classList.toggle('on', fin);
  if (fin) {
    const winStep = isFinishStep(step);
    $('finText').textContent = step.demo
      ? '🎉 Xong rồi! Bé bấm "⟲ Làm lại" hoặc chọn tình huống khác để xem tiếp nha!'
      : winStep
        ? '🏆 HOAN HÔ! Bé đã giải xong cả khối Rubik 3x3 rồi!'
        : '🎉 Giỏi quá! Bé đã xem xong tình huống này rồi!';
    cube.highlightMove('');
    syncSpotlight('');
    setBanner('🎉', winStep ? 'Chiến thắng rồi!' : 'Hoàn thành tình huống!');
    if (!skipMascot) {
      setMascot(
        winStep ? '🏆' : '🎉',
        winStep
          ? 'Hoan hô bé ơi! Con đã giải xong cả khối Rubik 3x3 rồi!'
          : 'Giỏi quá! Bé bấm “🎲 Luyện riêng bước này” hoặc chọn tình huống mới nha!'
      );
    }
    if (swipePracticeOn && !skipMascot) {
      setSwipeStatus('🎉 Bé đã xong tình huống này! Bấm “⟲ Làm lại” để vuốt lại nhé!', 'ok');
    }
  } else if (cur) {
    const activeM = moving >= 0 ? movingM : cur.m;
    setMoveBanner(activeM, cur.tok, at + 1, flat.length);
    cube.highlightMove(activeM);
    syncSpotlight(activeM);
    if (!skipMascot) {
      if (swipePracticeOn) {
        setMascot('🖐️', `Bé đặt tay lên khối và vuốt theo mũi tên: ${formatMoveShort(activeM, cur.tok)} nhé!`);
        setSwipeStatus(
          isWholeMove(activeM)
            ? `Nước này xoay CẢ khối (${formatMoveShort(activeM)}) — bé bấm “Tới ›” nhé!`
            : isMiddleMove(activeM)
              ? 'Lát ở giữa xoay bằng nút nhé bé! Con bấm ▶ Bước tiếp hoặc Tới › nha!'
              : `✋ Bé vuốt theo mũi tên vàng: ${formatMoveShort(activeM, cur.tok)}`
        );
      } else if (stepPaused && !playing && moving < 0) {
        setMascot('🐣', `Làm xong nước vừa rồi trên khối thật chưa bé? Tiếp theo: ${formatMoveShort(activeM, cur.tok)}!`);
      } else {
        setMascot('🐣', `${step.shortTitle || step.title}: sắp xoay ${formatMoveShort(activeM, cur.tok)}!`);
      }
    }
  } else {
    cube.highlightMove('');
    syncSpotlight('');
    setBanner('', '');
  }

  $('bPlay').textContent = playing
    ? '❚❚ Dừng'
    : fin
      ? '↻ Xem lại'
      : idx > 0 && playMode === 'step'
        ? `▶ Tiếp tục (${idx + 1}/${flat.length})`
        : kidsFocusOn && playMode === 'step'
          ? '▶ Bước tiếp'
          : '▶ Chạy';
  syncLessonControlsForPractice();
}

function isWholeMove(m) {
  return m === 'y' || m === "y'" || m === 'y2' || m === 'x' || m === "x'" || m === 'x2' || m === 'z' || m === "z'" || m === 'z2';
}

function isMiddleMove(m) {
  return m === 'M' || m === "M'" || m === 'M2';
}

function rollbackSwipeHalf() {
  if (!swipeHalfMove) return;
  const invHalf = invM(swipeHalfMove);
  swipeHalfMove = '';
  cancelRescueApply();
  cube.flush();
  state = apply(state, invHalf);
  cube.paint();
}

function next(cb, silent = false, silentSpeech = false) {
  if (guardPracticeNav()) return;
  if (idx >= flat.length) {
    stopPlaying();
    update();
    return;
  }
  rollbackSwipeHalf();
  const f = flat[idx];
  const m = f.m;
  movingM = m;
  moving = idx;
  idx++;
  if (!silent) playClick();
  if (isSpeechEnabled() && !silent && !silentSpeech) {
    const info = MOVE_INFO[m];
    if (info) speakClip(moveClipId(m), info.say);
  }
  update();
  cube.animMove(m, () => {
    moving = -1;
    if (idx >= flat.length) {
      playStepDing();
      const solvedWin = isFinishStep(step) && isSolved(state);
      if (!silent && isSpeechEnabled()) {
        const doneId = solvedWin ? 'step7_done' : 'case_done';
        speakClip(doneId, STATIC_CLIPS[doneId]);
      }
      if (!silent && !step.demo) {
        trackDailyEvent('case', 1);
      }
      if (solvedWin) {
        awardStar(step.id, true);
      }
    }
    update();
    if (cb) cb();
  });
}

function prev() {
  if (guardPracticeNav()) return;
  if (idx <= 0) return;
  rollbackSwipeHalf();
  idx--;
  moving = idx;
  stepPaused = false;
  movingM = invM(flat[idx].m);
  playClick();
  update();
  cube.animMove(movingM, () => {
    moving = -1;
    update();
  });
}

function jumpTo(targetIdx) {
  if (guardPracticeNav()) return;
  if (!cas || targetIdx < 0 || targetIdx >= flat.length) return;
  swipeHalfMove = '';
  stopPlaying();
  cube.flush();
  const sol = flat.map((f) => f.m).join(' ');
  if (cas.setup != null) {
    state = apply(solved(), cas.setup);
  } else {
    state = apply(solved(), step.Y);
    if (!step.demo) apply(state, inv(sol));
  }
  for (let i = 0; i < targetIdx; i++) {
    state = apply(state, flat[i].m);
  }
  idx = targetIdx;
  moving = -1;
  stepPaused = targetIdx > 0;
  cube.paint();
  update();
  playClick();
}

function playLoop() {
  if (!playing) return;
  if (idx >= flat.length) {
    stopPlaying();
    update();
    return;
  }
  const myRun = playRunId;
  const cur = flat[idx];
  const stepThenLoop = () => {
    if (!playing || myRun !== playRunId) return;
    next(
      () => {
        if (!playing || myRun !== playRunId) return;
        playTimer = setTimeout(playLoop, Math.max(200, speed * 0.34));
      },
      false,
      true
    );
  };

  if (isSpeechEnabled() && cur && cur.si !== lastSpokenSeg) {
    lastSpokenSeg = cur.si;
    update();
    speakClip(`seg_${step.id}_${caseIdx}_${cur.si}`, cas.segs[cur.si][1], {
      activeKey: `seg:${cur.si}`,
      onEnd: () => {
        if (!playing || myRun !== playRunId) return;
        stepThenLoop();
      },
    });
  } else {
    stepThenLoop();
  }
}

function togglePlay() {
  if (guardPracticeNav()) return;
  if (!cas) return;
  if (playing) {
    stopPlaying();
    stepPaused = idx > 0 && idx < flat.length;
    update();
    return;
  }
  if (idx >= flat.length) {
    selectCase(step.cases.indexOf(cas));
  }
  rollbackSwipeHalf();
  if (playMode === 'step') {
    const myRun = ++playRunId;
    playing = true;
    stepPaused = false;
    next(
      () => {
        if (myRun !== playRunId) return;
        playing = false;
        clearPlayTimer();
        stepPaused = idx < flat.length;
        update();
        if (idx < flat.length && isSpeechEnabled() && lastGuideSpeech) {
          speakVi(lastGuideSpeech);
        }
      },
      false,
      true
    );
    return;
  }
  stepPaused = false;
  playing = true;
  update();
  playLoop();
}

/* ---------- Khối của bé: bảng màu, sơ đồ 6 mặt, bàn xoay, tự giải từng bước ---------- */
const findSt = (p, n) => state.find((t) => t.p.join() === p.join() && t.n.join() === n.join());

function renderPal() {
  $('pal').innerHTML = Object.keys(STD)
    .map(
      (k) => `<div class="sw">
        <button data-c="${k}" aria-pressed="${k === brush}" style="background:${PAL[k]}" aria-label="Chọn màu ${NAME[k]}"></button>
        <span>${NAME[k]}</span>
        <label>đổi sắc<input type="color" data-c="${k}" value="${PAL[k]}" aria-label="Đổi sắc ${NAME[k]}"></label>
      </div>`
    )
    .join('');
}

function renderNet() {
  const activePal = getActivePalette();
  const out = [];
  for (const [f, fc, fr] of FACES) {
    const labelRow = fr === 0 ? 1 : fr * 3 + 1;
    out.push(
      `<div class="net-lbl" style="grid-column:${fc * 3 + 1} / span 3;grid-row:${labelRow}">${FACE_LABELS[f]}</div>`
    );
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const [p, n] = cellPN(f, r, c);
        const t = findSt(p, n);
        const ctr = r === 1 && c === 1;
        out.push(
          `<button style="grid-column:${fc * 3 + c + 1};grid-row:${fr * 3 + r + 2};background:${t.c === 'X' ? GREY : activePal[t.c]}" data-f="${f}" data-r="${r}" data-c="${c}" class="${ctr ? 'ctr' : ''}" aria-label="Mặt ${f}, hàng ${r + 1}, cột ${c + 1}: ${t.c === 'X' ? 'chưa tô' : NAME[t.c]}"></button>`
        );
      }
    }
  }
  $('net').innerHTML = out.join('');

  const cnt = {};
  for (const t of state) cnt[t.c] = (cnt[t.c] || 0) + 1;
  $('counts').innerHTML =
    Object.keys(STD)
      .map(
        (k) =>
          `<span class="${cnt[k] === 9 ? 'ok' : ''}"><i style="background:${activePal[k]}"></i>${cnt[k] || 0}/9</span>`
      )
      .join('') + (cnt.X ? `<span class="miss">Chưa tô: ${cnt.X}</span>` : '');
}

const PAD = [
  ['U', "U'", 'D', "D'", 'R', "R'", 'L', "L'", 'F', "F'", 'B', "B'"],
  ['P', 'T', 'M', "M'", 'M2', 'y', "y'", 'z2'],
];

function renderPad() {
  const renderBtn = (m, extraCls = '') => {
    const k = formatKeycap(m, displayMode);
    const labelHtml =
      displayMode === 'pro'
        ? esc(k.main)
        : `<span>${esc(k.main)}</span><small style="display:block;font-size:10px;font-weight:700;line-height:1.1;margin-top:2px;white-space:nowrap">${esc(k.sub)}</small>`;
    const padStyle = displayMode === 'pro' ? '' : ' style="padding:4px 8px"';
    return `<button type="button" data-m="${m}" class="${extraCls}"${padStyle} title="${esc(k.ariaLabel)}" aria-label="${esc(k.ariaLabel)}">${labelHtml}</button>`;
  };

  $('pad').innerHTML =
    PAD[0].map((m) => renderBtn(m)).join('') +
    '<hr>' +
    PAD[1].map((m) => renderBtn(m, m === 'P' ? 'p' : m === 'T' ? 't' : '')).join('') +
    `<button type="button" class="wide" data-a="undo">↶ Quay lại</button><button type="button" class="wide" data-a="mix">🎲 Xáo trộn</button>`;
}

function saveMine() {
  try {
    localStorage.setItem(STORAGE_MINE, JSON.stringify(state.map((t) => [t.p, t.n, t.c])));
  } catch {}
}

function loadMine() {
  state = solved();
  try {
    const d = JSON.parse(localStorage.getItem(STORAGE_MINE) || 'null');
    if (Array.isArray(d) && d.length === 54) {
      state = d.map(([p, n, c]) => ({ p, n, c: /^[YWGBORX]$/.test(c) ? c : 'X', h: [...p] }));
      relink(state);
    }
  } catch {
    state = solved();
  }
}

function showMsg(ok, t) {
  const m = $('mMsg');
  m.className = 'msg ' + (ok ? 'ok' : 'bad');
  m.textContent = t;
}

function buildMineGuide(startState, res) {
  const flatMoves = [];
  const segs = [];
  let ti = 0;

  res.stages.forEach((stg, stageIdx) => {
    const stageFirst = flatMoves.length;
    stg.segs.forEach(([mv, note], segIdx) => {
      const segFirst = flatMoves.length;
      const segTokens = [];
      toks(mv).forEach((tok) => {
        const tokFirst = flatMoves.length;
        expand(tok).forEach((m) => {
          flatMoves.push({ m, tok, stageIdx, segIdx, ti });
        });
        const tokLast = flatMoves.length - 1;
        segTokens.push({ tok, ti, firstIdx: tokFirst, lastIdx: tokLast });
        ti++;
      });
      segs.push({
        stageIdx,
        segIdx,
        mv,
        note,
        tokens: segTokens,
        firstIdx: segFirst,
        lastIdx: flatMoves.length - 1,
      });
    });
    stg._firstIdx = stageFirst;
  });

  return {
    startState: cloneState(startState),
    stages: res.stages,
    totalMoves: res.totalMoves,
    flat: flatMoves,
    segs,
    idx: 0,
    moving: -1,
    movingM: '',
    playing: false,
    paused: false,
    lastSpeech: '',
    timer: 0,
    runId: 0,
  };
}

function renderMineGuide() {
  const el = $('mineGuide');
  if (!mineGuide) {
    el.hidden = true;
    el.innerHTML = '';
    return;
  }

  const g = mineGuide;
  const at = g.moving >= 0 ? g.moving : g.idx;
  const cur = g.flat[at];
  const fin = g.idx >= g.flat.length && g.moving < 0;
  const curStageIdx = cur ? cur.stageIdx : g.stages.length - 1;
  const stg = g.stages[curStageIdx];
  const curSeg = cur
    ? g.segs.find((sg) => sg.stageIdx === cur.stageIdx && sg.segIdx === cur.segIdx)
    : null;
  const doneCount = Math.min(g.idx, g.flat.length);
  const pct = g.flat.length ? Math.round((doneCount / g.flat.length) * 100) : 100;

  const pillsHtml = g.stages
    .map((s, si) => {
      const cls = fin || si < curStageIdx ? 'done' : si === curStageIdx ? 'now' : '';
      return `<button type="button" class="stage-pill ${cls}" data-mgjump="${s._firstIdx}" aria-current="${si === curStageIdx && !fin ? 'step' : 'false'}" title="${esc(s.title)}">${s.emoji} ${esc(s.id)} (${s.movesCount})</button>`;
    })
    .join('');

  const stageSegs = g.segs.filter((sg) => sg.stageIdx === curStageIdx);
  const keysHtml = stageSegs
    .flatMap((sg) =>
      sg.tokens.map((t) => {
        const cls =
          (t.tok === 'P' ? 'p ' : t.tok === 'T' ? 't ' : '') +
          (cur && cur.ti === t.ti ? 'now' : t.lastIdx < g.idx ? 'done' : '');
        const k = formatKeycap(t.tok, displayMode);
        return `<button type="button" class="k ${cls}" data-mgjump="${t.firstIdx}" title="${esc(k.ariaLabel)}" aria-label="${esc(k.ariaLabel)}">${esc(k.main)}${k.sub ? `<small>${esc(k.sub)}</small>` : ''}</button>`;
      })
    )
    .join('');

  const noteText = fin
    ? '🏆 Hoan hô! Bé đã xoay theo hướng dẫn và hoàn thành cả khối Rubik của mình rồi!'
    : curSeg
      ? curSeg.note
      : stg.goal;

  const mgDoneIdx = g.moving >= 0 && g.moving < g.idx ? g.idx - 1 : g.idx;
  const mgGuideHtml = buildStepGuideHtml({
    mode: playMode,
    title: stg.title,
    principle: stg.goal,
    flatList: g.flat,
    doneIdx: mgDoneIdx,
    segNoteAt: (i) => {
      const it = g.flat[i];
      if (!it) return '';
      const s = g.segs.find((sg) => sg.stageIdx === it.stageIdx && sg.segIdx === it.segIdx);
      return s ? s.note : '';
    },
    pausedFlag: g.paused && !g.playing && g.moving < 0,
    runningFlag: g.playing,
    speakAttr: 'data-mg="speak-step"',
  });
  g.lastSpeech = lastGuideSpeech;

  const playLabel = g.playing
    ? '⏸ Tạm dừng'
    : fin
      ? '↻ Xem lại'
      : g.idx > 0 && playMode === 'step'
        ? `▶ Tiếp tục (${g.idx + 1}/${g.flat.length})`
        : '▶ Chạy';

  el.hidden = false;
  el.innerHTML = `
    <div class="mine-guide-head">
      <h4>${esc(stg.emoji)} ${esc(stg.title)}</h4>
      <button type="button" class="mine-guide-exit" data-mg="exit">⏹️ Thoát hướng dẫn</button>
    </div>
    <p class="mine-guide-note" style="margin-top:0">${esc(stg.goal)}</p>
    <div class="mine-guide-stages" role="group" aria-label="Các bước giải khối của bé">${pillsHtml}</div>
    <div class="mine-guide-progress">
      <small><strong>Tiến độ: ${doneCount}/${g.flat.length} nước xoay</strong> (tổng ${g.totalMoves} nước)</small>
      <div class="mine-guide-bar"><i style="width:${pct}%"></i></div>
    </div>
    ${mgGuideHtml}
    <div class="mine-guide-keys">${keysHtml}</div>
    <p class="mine-guide-note">${esc(noteText)}</p>
    <div class="mine-guide-ctl">
      <button type="button" data-mg="prev" ${g.idx <= 0 ? 'disabled' : ''}>‹ Lùi</button>
      <button type="button" class="mg-play" data-mg="play">${playLabel}</button>
      <button type="button" data-mg="next" ${g.idx >= g.flat.length ? 'disabled' : ''}>Tới ›</button>
      <div class="play-mode" role="group" aria-label="Chế độ nút Chạy">
        <button type="button" data-mgpm="step" aria-pressed="${playMode === 'step'}">⏸ Từng bước</button>
        <button type="button" data-mgpm="auto" aria-pressed="${playMode === 'auto'}">⏩ Liên tục</button>
      </div>
    </div>
  `;

  if (fin) {
    cube.highlightMove('');
    cube.setSpotlight(null, null);
    setBanner('🏆', 'Giải xong khối của bé rồi!');
    setMascot('🏆', 'Hoan hô! Khối Rubik của bé đã giải xong rồi!');
  } else if (cur) {
    const activeM = g.moving >= 0 ? g.movingM : cur.m;
    setMoveBanner(activeM, cur.tok, at + 1, g.flat.length);
    cube.highlightMove(activeM);
    cube.setSpotlight(null, null);
    setMascot('🧭', `${stg.title}: tiếp theo xoay ${formatMoveShort(activeM, cur.tok)} nhé!`);
  }
}

function mineGuideNext(cb, silent = false) {
  if (!mineGuide) return;
  const g = mineGuide;
  if (g.idx >= g.flat.length) {
    stopMineGuidePlayback();
    renderMineGuide();
    return;
  }
  const f = g.flat[g.idx];
  const m = f.m;
  g.movingM = m;
  g.moving = g.idx;
  g.idx++;
  if (!silent) playClick();
  if (isSpeechEnabled() && !silent && playMode === 'auto') {
    const info = MOVE_INFO[m];
    if (info) speakClip(moveClipId(m), info.say);
  }
  renderMineGuide();
  cube.animMove(m, () => {
    if (mineGuide !== g) return;
    g.moving = -1;
    renderNet();
    saveMine();
    if (g.idx >= g.flat.length) {
      stopMineGuidePlayback();
      if (isSolved(state)) {
        playFanfare();
        launchConfetti(confettiCanvas);
        if (isSpeechEnabled()) speakClip('mine_solved', STATIC_CLIPS.mine_solved);
        showMsg(true, '🏆 Tuyệt vời! Khối Rubik của bé đã giải xong hoàn toàn rồi!');
      } else {
        playStepDing();
      }
    }
    renderMineGuide();
    if (cb) cb();
  });
}

function mineGuidePrev() {
  if (!mineGuide || mineGuide.idx <= 0) return;
  const g = mineGuide;
  g.idx--;
  g.moving = g.idx;
  g.paused = g.idx > 0;
  g.movingM = invM(g.flat[g.idx].m);
  playClick();
  renderMineGuide();
  cube.animMove(g.movingM, () => {
    if (mineGuide !== g) return;
    g.moving = -1;
    renderNet();
    saveMine();
    renderMineGuide();
  });
}

function mineGuideJump(targetIdx) {
  if (!mineGuide || targetIdx < 0 || targetIdx >= mineGuide.flat.length) return;
  const g = mineGuide;
  stopMineGuidePlayback();
  cube.flush();
  state = cloneState(g.startState);
  for (let i = 0; i < targetIdx; i++) {
    state = apply(state, g.flat[i].m);
  }
  g.idx = targetIdx;
  g.moving = -1;
  g.paused = targetIdx > 0;
  cube.paint();
  renderNet();
  saveMine();
  renderMineGuide();
  playClick();
}

function mineGuidePlayLoop() {
  if (!mineGuide || !mineGuide.playing) return;
  const g = mineGuide;
  if (g.idx >= g.flat.length) {
    stopMineGuidePlayback();
    renderMineGuide();
    return;
  }
  const myRun = g.runId;
  mineGuideNext(() => {
    if (mineGuide !== g || !g.playing || g.runId !== myRun) return;
    g.timer = setTimeout(mineGuidePlayLoop, Math.max(200, speed * 0.34));
  }, true);
}

function mineGuideTogglePlay() {
  if (!mineGuide) return;
  const g = mineGuide;
  if (g.playing) {
    stopMineGuidePlayback();
    g.paused = g.idx > 0 && g.idx < g.flat.length;
    renderMineGuide();
    return;
  }
  if (g.idx >= g.flat.length) {
    mineGuideJump(0);
  }
  if (playMode === 'step') {
    const myRun = ++g.runId;
    g.playing = true;
    g.paused = false;
    mineGuideNext(() => {
      if (mineGuide !== g || g.runId !== myRun) return;
      g.playing = false;
      g.paused = g.idx < g.flat.length;
      renderMineGuide();
      if (g.idx < g.flat.length && isSpeechEnabled() && g.lastSpeech) {
        speakVi(g.lastSpeech);
      }
    }, true);
    return;
  }
  g.paused = false;
  g.playing = true;
  renderMineGuide();
  mineGuidePlayLoop();
}

function startMineSolver() {
  closeMineGuide(false);
  cube.flush();
  hist = [];
  const r = relink(state);
  if (!r.ok) {
    playOops();
    showMsg(false, r.msg);
    return;
  }
  const res = solveForKid(cloneState(state));
  if (!res.ok) {
    playOops();
    showMsg(false, res.error || 'Khối này chưa hợp lệ để giải. Bé kiểm tra lại màu nhé!');
    return;
  }
  if (res.alreadySolved) {
    playFanfare();
    launchConfetti(confettiCanvas);
    if (isSpeechEnabled()) speakClip('mine_solved', STATIC_CLIPS.mine_solved);
    showMsg(true, '🏆 Khối của bé đã giải xong rồi nè! Xáo trộn thử rồi nhờ mình chỉ tiếp nhé!');
    return;
  }
  mineGuide = buildMineGuide(state, res);
  showMsg(
    true,
    `✨ Tìm ra rồi! Khối của bé giải xong trong ${res.stages.length} bước (${res.totalMoves} nước xoay). Bé bấm “▶ Chạy” hoặc “Tới ›” nhé!`
  );
  playStepDing();
  if (isSpeechEnabled()) speakClip('solver_ready', STATIC_CLIPS.solver_ready);
  renderMineGuide();
}

$('pal').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-c]');
  if (!b) return;
  brush = b.dataset.c;
  playClick();
  renderPal();
});

$('pal').addEventListener('input', (e) => {
  const i = e.target.closest('input[data-c]');
  if (!i) return;
  PAL[i.dataset.c] = i.value;
  try {
    localStorage.setItem(STORAGE_COLORS, JSON.stringify(PAL));
  } catch {}
  const b = i.closest('.sw').querySelector('button');
  b.style.background = i.value;
  if (getActiveSkin().palette) {
    showMsg(true, 'Đã lưu màu riêng! Bé chọn bộ áo “🎲 Cổ điển” trong 🔥 để thấy màu vừa chỉnh nhé.');
  }
  cube.paint();
  renderNet();
  if (mineGuide) renderMineGuide();
});

$('net').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.classList.contains('ctr')) {
    playOops();
    showMsg(
      false,
      'Ô có chấm là ô giữa — không đổi màu được đâu nha bé! Bé cầm khối thật sao cho tâm vàng ở trên, tâm xanh lá ở trước nhé.'
    );
    return;
  }
  closeMineGuide(true);
  cube.flush();
  const [p, n] = cellPN(b.dataset.f, +b.dataset.r, +b.dataset.c);
  findSt(p, n).c = brush;
  hist = [];
  playClick();
  cube.paint();
  renderNet();
  saveMine();
  $('mMsg').className = 'msg';
  const md = $('mineDiagnosis');
  if (md) md.hidden = true;
});

$('mCheck').onclick = () => {
  const r = relink(state);
  const md = $('mineDiagnosis');
  if (r.ok) {
    if (md) md.hidden = true;
    playStepDing();
    speakClip('mine_valid', STATIC_CLIPS.mine_valid);
    showMsg(true, '🎉 Khối của bé hợp lệ và giải được luôn! Bé bấm nút chỉ giải hoặc các nút dưới khối để xoay nhé!');
  } else {
    playOops();
    showMsg(false, r.msg);
    if (md) {
      const diag = diagnoseCube(state);
      md.hidden = false;
      md.innerHTML = `<span>🩺 ${esc(diag.summary)}</span><button type="button" class="doctor-btn" data-open-doc="scan">Xem cách sửa từng miếng</button>`;
    }
  }
};

if ($('mineDiagnosis')) {
  $('mineDiagnosis').addEventListener('click', (e) => {
    if (e.target.closest('[data-open-doc="scan"]')) {
      openDoctorModal('scan');
    }
  });
}

$('mDiagnose').onclick = () => openDoctorModal('scan');

$('mSolve').onclick = startMineSolver;

$('mClear').onclick = () => {
  closeMineGuide(true);
  cube.flush();
  for (const t of state) {
    if (t.p.filter((v) => v === 0).length !== 2) t.c = 'X';
  }
  hist = [];
  playClick();
  cube.paint();
  renderNet();
  saveMine();
  const md = $('mineDiagnosis');
  if (md) md.hidden = true;
  showMsg(true, 'Đã xóa sạch rồi! Bé chọn màu rồi chạm từng ô để tô lại giống khối thật nhé.');
};

$('mSolved').onclick = () => {
  closeMineGuide(true);
  cube.flush();
  state = solved();
  hist = [];
  playStepDing();
  cube.paint();
  renderNet();
  saveMine();
  const md = $('mineDiagnosis');
  if (md) md.hidden = true;
  showMsg(true, 'Khối đã sáng đẹp như mới giải xong!');
};

$('mReset').onclick = () => {
  PAL = { ...STD };
  try {
    localStorage.removeItem(STORAGE_COLORS);
  } catch {}
  playClick();
  renderPal();
  cube.paint();
  renderNet();
  if (mineGuide) renderMineGuide();
};

$('mineGuide').addEventListener('click', (e) => {
  const pmBtn = e.target.closest('[data-mgpm]');
  if (pmBtn) {
    const pm = pmBtn.dataset.mgpm;
    if (PLAY_MODES.includes(pm)) {
      playMode = pm;
      try {
        localStorage.setItem(STORAGE_PLAYMODE, pm);
      } catch {}
      stopMineGuidePlayback();
      playClick();
      syncPlayModeBtns();
      renderMineGuide();
    }
    return;
  }
  const jumpBtn = e.target.closest('[data-mgjump]');
  if (jumpBtn) {
    mineGuideJump(+jumpBtn.dataset.mgjump);
    return;
  }
  const btn = e.target.closest('[data-mg]');
  if (!btn) return;
  const act = btn.dataset.mg;
  if (act === 'speak-step') {
    if (mineGuide && mineGuide.lastSpeech) speakVi(mineGuide.lastSpeech, { force: true });
  } else if (act === 'exit') {
    playClick();
    closeMineGuide(true);
    showMsg(true, 'Đã thoát hướng dẫn — bé có thể tiếp tục tô màu hoặc tự xoay khối nhé!');
  } else if (act === 'play') {
    mineGuideTogglePlay();
  } else if (act === 'next') {
    stopMineGuidePlayback();
    cube.flush();
    if (mineGuide) {
      mineGuide.moving = -1;
      mineGuide.paused = true;
    }
    mineGuideNext();
  } else if (act === 'prev') {
    stopMineGuidePlayback();
    cube.flush();
    if (mineGuide) mineGuide.moving = -1;
    mineGuidePrev();
  }
});

$('pad').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const inPractice = !!(practice && practice.active);
  if (b.dataset.m) {
    if (inPractice) {
      if (practice.solved) {
        playStepDing();
        setPracticeMsg('🏆 Bé đã hoàn thành bài này rồi! Bấm “🎲 Đổi bài khác” nha!', 'ok');
        return;
      }
      cancelPracticeSolve();
      const tok = b.dataset.m;
      const ms = moves(tok);
      hist.push(ms);
      playClick();
      const k = formatKeycap(tok, displayMode);
      setMoveBanner(ms[0] || tok, tok, null, null);
      if (displayMode === 'kids' && (tok === 'P' || tok === 'T')) {
        renderCurBadge(`${k.main} ${k.sub}`, 'Đang xoay theo nhịp');
      }
      cube.highlightMove(ms[0] || '');
      ms.forEach((m, i) =>
        cube.animMove(
          m,
          i === ms.length - 1
            ? () => onPracticeMoveFinished(tok)
            : null
        )
      );
      return;
    }
    closeMineGuide(false);
    const tok = b.dataset.m;
    const ms = moves(tok);
    hist.push(ms);
    playClick();
    const k = formatKeycap(tok, displayMode);
    setMoveBanner(ms[0] || tok, tok, null, null);
    if (displayMode === 'kids' && (tok === 'P' || tok === 'T')) {
      renderCurBadge(k.main + ' ' + k.sub, 'Đang xoay theo nhịp');
    }
    ms.forEach((m, i) =>
      cube.animMove(
        m,
        i === ms.length - 1
          ? () => {
              saveMine();
              renderNet();
              if (validate(state).ok && isSolved(state)) {
                playFanfare();
                launchConfetti(confettiCanvas);
                speakClip('mine_solved', STATIC_CLIPS.mine_solved);
                showMsg(true, '🏆 Ôi giỏi quá! Bé đã tự xoay hoàn thành cả khối Rubik!');
              }
            }
          : null
      )
    );
  } else if (b.dataset.a === 'undo') {
    const ms = hist.pop();
    if (!ms) return;
    if (inPractice) {
      if (practice.solved) {
        playStepDing();
        setPracticeMsg('🏆 Bé đã hoàn thành bài này rồi! Bấm “🎲 Đổi bài khác” nha!', 'ok');
        return;
      }
      cancelPracticeSolve();
      const iv = ms.slice().reverse().map(invM);
      playClick();
      setBanner('↶', displayMode === 'kids' ? 'Đang quay lại bước trước' : `Quay lại: ${iv.join(' ')}`);
      iv.forEach((m, i) =>
        cube.animMove(m, i === iv.length - 1 ? () => onPracticeMoveFinished('↶', true) : null)
      );
      return;
    }
    closeMineGuide(false);
    const iv = ms.slice().reverse().map(invM);
    playClick();
    setBanner('↶', displayMode === 'kids' ? 'Đang quay lại bước trước' : `Quay lại: ${iv.join(' ')}`);
    iv.forEach((m, i) =>
      cube.animMove(
        m,
        i === iv.length - 1
          ? () => {
              saveMine();
              renderNet();
            }
          : null
      )
    );
  } else {
    if (inPractice) {
      startStepPractice(true);
      return;
    }
    closeMineGuide(false);
    cube.flush();
    let last = '';
    const all = [];
    for (let i = 0; i < 18; i++) {
      let m;
      do {
        m = 'UDRLFB'[(Math.random() * 6) | 0];
      } while (m === last);
      last = m;
      all.push(m + ['', "'", '2'][(Math.random() * 3) | 0]);
    }
    hist = [];
    playClick();
    setBanner('🎲', 'Đang xáo trộn khối…');
    all.forEach((m, i) =>
      cube.animMove(
        m,
        i === all.length - 1
          ? () => {
              relink(state);
              saveMine();
              renderNet();
              setBanner('✨', 'Xáo trộn xong! Bé thử giải nha!');
            }
          : null,
        true
      )
    );
  }
});

/* ---------- 8 nâng cấp: Tự vuốt, Bé tự học, Luyện riêng, Cứu hộ, Quét camera, Nhiệm vụ & Skin ---------- */
function toggleSwipePractice(forceVal) {
  swipePracticeOn = typeof forceVal === 'boolean' ? forceVal : !swipePracticeOn;
  if (!swipePracticeOn) rollbackSwipeHalf();
  else swipeHalfMove = '';
  const btn = $('bSwipePractice');
  if (btn) btn.setAttribute('aria-pressed', String(swipePracticeOn));

  if (swipePracticeOn) {
    stopPlaying();
    playClick();
    if (practice && practice.active) {
      setSwipeStatus('✋ Bé vuốt trực tiếp lên mặt khối 3D để tự xoay nhé!');
      setMascot('🖐️', 'Chế độ tự vuốt đã bật! Bé vuốt nhẹ từng mặt khối nha!');
    } else if (cas && idx < flat.length) {
      const f = flat[idx];
      cube.highlightMove(f.m);
      syncSpotlight(f.m);
      setSwipeStatus(
        isWholeMove(f.m)
          ? `Nước này xoay CẢ khối (${formatMoveShort(f.m)}) — bé bấm “Tới ›” nhé!`
          : isMiddleMove(f.m)
            ? 'Lát ở giữa xoay bằng nút nhé bé! Con bấm ▶ Bước tiếp hoặc Tới › nha!'
            : `✋ Bé vuốt theo mũi tên vàng: ${formatMoveShort(f.m, f.tok)}`
      );
      setMascot('🖐️', `Đặt tay lên mặt có mũi tên vàng rồi vuốt nhẹ nhé bé!`);
    } else if (cas && idx >= flat.length) {
      setSwipeStatus('🎉 Bé đã xong tình huống! Bấm “⟲ Làm lại” để vuốt lại từ đầu nhé!', 'ok');
    } else {
      setSwipeStatus('✋ Bé vuốt tự do lên khối Rubik 3D nhé!');
    }
    if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.swipe_on);
  } else {
    playClick();
    setSwipeStatus('', '');
    if (!isPanelSpecial() && step && !step.free && step.mode !== 'game' && cas && !practice) {
      update();
    } else {
      setMascot('🐣', 'Đã tắt tự vuốt — giờ bé kéo để xoay xem quanh khối nha!');
    }
    if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.swipe_off);
  }
}

function handleSwipeMove(move) {
  if (!swipePracticeOn || !move || playing || rescueApplying) return;

  // 1) Trong chế độ Luyện riêng từng bước
  if (practice && practice.active) {
    if (practice.solving) return;
    if (practice.solved) {
      playStepDing();
      setSwipeStatus('🏆 Bé đã hoàn thành bài này rồi! Bấm “🎲 Đổi bài khác” nha!', 'ok');
      return;
    }
    hist.push([move]);
    playClick();
    setMoveBanner(move, move, null, null);
    trackDailyEvent('swipe', 1);
    cube.animMove(move, () => onPracticeMoveFinished(move));
    return;
  }

  // 2) Trong Khối của bé (xoay tự do)
  if (step && step.free) {
    closeMineGuide(false);
    hist.push([move]);
    playClick();
    setMoveBanner(move, move, null, null);
    trackDailyEvent('swipe', 1);
    cube.animMove(move, () => {
      saveMine();
      renderNet();
      if (validate(state).ok && isSolved(state)) {
        playFanfare();
        launchConfetti(confettiCanvas);
        speakClip('mine_solved', STATIC_CLIPS.mine_solved);
        showMsg(true, '🏆 Ôi giỏi quá! Bé đã tự vuốt hoàn thành cả khối Rubik!');
        setMascot('🏆', 'Bé tự vuốt giải xong cả khối rồi! Siêu quá!');
      }
    });
    return;
  }

  // 3) Trong bài học: đối chiếu nước xoay tiếp theo
  if (!cas || isPanelSpecial() || (step && step.mode === 'game')) return;
  if (idx >= flat.length) {
    setSwipeStatus('🎉 Hết tình huống rồi! Bé bấm “⟲ Làm lại” để vuốt lại nhé!', 'ok');
    return;
  }

  const f = flat[idx];
  const expected = f.m;
  if (isWholeMove(expected)) {
    playOops();
    setSwipeStatus(`Nước này xoay CẢ khối (${formatMoveShort(expected)}) — bé bấm “Tới ›” nhé!`, 'bad');
    setMascot('🙃', 'Nước này xoay cả khối, bé bấm nút “Tới ›” để máy lật giúp nha!');
    return;
  }
  if (isMiddleMove(expected)) {
    playOops();
    setSwipeStatus('Lát ở giữa xoay bằng nút nhé bé! Con bấm ▶ Bước tiếp hoặc Tới › nha!', 'bad');
    setMascot('🙃', 'Lát ở giữa xoay bằng nút nhé bé! Con bấm ▶ Bước tiếp hoặc Tới › nha!');
    return;
  }

  // Hỗ trợ nước xoay nửa vòng (R2, U2, F2, ...) bằng 2 lần vuốt liên tiếp cùng mặt
  if (expected.endsWith('2') && move[0] === expected[0] && (move === expected[0] || move === `${expected[0]}'`)) {
    if (!swipeHalfMove) {
      swipeHalfMove = move;
      playStepDing();
      trackDailyEvent('swipe', 1);
      setMoveBanner(move, f.tok, idx + 1, flat.length);
      setSwipeStatus(`👏 Được nửa vòng rồi! Bé vuốt ${formatMoveShort(move)} thêm 1 lần nữa nhé!`, 'ok');
      setMascot('😄', 'Được nửa vòng rồi! Bé vuốt thêm một lần cùng hướng nữa nha!');
      cube.animMove(move, () => {
        cube.highlightMove(move);
      });
      return;
    }
    if (move === swipeHalfMove) {
      swipeHalfMove = '';
      movingM = move;
      moving = idx;
      idx++;
      playStepDing();
      trackDailyEvent('swipe', 1);
      update({ skipMascot: true });
      cube.animMove(move, () => {
        moving = -1;
        finishLessonSwipeStep();
      });
      return;
    }
    // Vuốt ngược lại nửa vòng đầu: đưa về trạng thái ban đầu của nước 2
    swipeHalfMove = '';
    playOops();
    setSwipeStatus(`Ủa vừa xoay ngược lại rồi — bé vuốt lại ${formatMoveShort(expected, f.tok)} nhé!`, 'bad');
    setMascot('😅', 'Không sao đâu bé! Mình xoay lại nửa vòng cho đúng hướng nha!');
    cube.animMove(move, () => {
      cube.highlightMove(expected);
      syncSpotlight(expected);
    });
    return;
  }

  // Trường hợp nước đơn bình thường
  if (move === expected) {
    swipeHalfMove = '';
    movingM = move;
    moving = idx;
    idx++;
    playStepDing();
    trackDailyEvent('swipe', 1);
    update({ skipMascot: true });
    cube.animMove(move, () => {
      moving = -1;
      finishLessonSwipeStep();
    });
    return;
  }

  // Vuốt nhầm hướng: nảy nhẹ vui vẻ, không làm đổi trạng thái khối
  playOops();
  cube.bounceWrongMove(move);
  setSwipeStatus(`Ối nhầm hướng xíu thôi! Bé thử ${formatMoveShort(expected, f.tok)} nha!`, 'bad');
  setMascot('😅', `Ối nhầm hướng xíu thôi! Bé nhìn mũi tên vàng và thử ${formatMoveShort(expected, f.tok)} nha!`);
  if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.swipe_oops);
}

function finishLessonSwipeStep() {
  if (idx >= flat.length) {
    update({ skipMascot: true });
    const solvedWin = isFinishStep(step) && isSolved(state);
    playFanfare();
    launchConfetti(confettiCanvas);
    if (!step.demo) trackDailyEvent('case', 1);
    setSwipeStatus('🎉 Xuất sắc! Bé đã tự vuốt xong cả tình huống này!', 'ok');
    setMascot('🏆', 'Hoan hô bé ơi! Con đã tự vuốt xong hết cả tình huống rồi!');
    if (solvedWin) {
      awardStar(step.id, true);
    } else if (isSpeechEnabled()) {
      speakVi(EXTRA_SPEECH_LINES.swipe_done);
    }
    return;
  }
  const nxt = flat[idx];
  update({ skipMascot: true });
  if (isWholeMove(nxt.m)) {
    setSwipeStatus(`✅ Giỏi quá bé ơi! Nước tiếp theo xoay CẢ khối (${formatMoveShort(nxt.m)}) — bấm “Tới ›” nhé!`, 'ok');
    setMascot('🤩', 'Giỏi quá bé ơi! Nước tiếp theo bé bấm nút “Tới ›” nhé!');
  } else if (isMiddleMove(nxt.m)) {
    setSwipeStatus('✅ Giỏi quá bé ơi! Lát ở giữa xoay bằng nút nhé bé! Con bấm ▶ Bước tiếp hoặc Tới › nha!', 'ok');
    setMascot('🤩', 'Giỏi quá bé ơi! Tiếp theo bé bấm ▶ Bước tiếp hoặc Tới › cho lát giữa nha!');
  } else {
    setSwipeStatus(`✅ Giỏi quá bé ơi! Tiếp theo: ${formatMoveShort(nxt.m, nxt.tok)}`, 'ok');
    setMascot('🤩', `Giỏi quá bé ơi! Tiếp theo bé vuốt ${formatMoveShort(nxt.m, nxt.tok)} nha!`);
  }
  if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.swipe_ok);
}

function setPracticeMsg(text, tone = '') {
  const el = $('practiceMsg');
  if (!el) return;
  el.className = `practice-msg${tone ? ` ${tone}` : ''}`;
  el.textContent = text;
}

function onPracticeMoveFinished(tok, isUndo = false) {
  if (!practice || !practice.active || practice.solved) return;
  if (!isUndo) practice.movesDone++;
  if (practice.isStepDone(state)) {
    practice.solved = true;
    cube.highlightMove('');
    syncSpotlight('');
    playFanfare();
    launchConfetti(confettiCanvas);
    trackDailyEvent('quiz', 1);
    setPracticeMsg(`🏆 Hoan hô! Bé tự hoàn thành sau ${practice.movesDone} nước xoay!`, 'ok');
    setMascot('🏆', 'Bé siêu quá! Con đã tự giải xong bài luyện tập này rồi!');
    setBanner('🏆', 'Xong bài luyện tập!');
    if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.practice_win);
    return;
  }
  cube.highlightMove('');
  syncSpotlight('');
  setPracticeMsg(
    isUndo
      ? 'Đã quay lại 1 nước. Bé thử tiếp nhé!'
      : `Đã xoay ${tok} (${practice.movesDone} nước) — cố lên bé sắp xong rồi!`
  );
  setMascot('💪', `Cố lên bé ơi! Con đã xoay ${practice.movesDone} nước rồi!`);
}

function startStepPractice(isNew = false) {
  if (isPanelSpecial() || !step || !PRACTICE_STEP_IDS.has(String(step.id))) return;
  stopPlaying();
  cancelPracticeSolve();
  cancelRescueApply();
  cube.flush();
  cube.highlightMove('');
  swipeHalfMove = '';
  hist = [];

  const challenge = generateStepPractice(step.id);
  practice = {
    active: true,
    ...challenge,
    movesDone: 0,
    solved: false,
    solving: false,
  };
  state = cloneState(challenge.startState);
  cube.paint();
  syncSpotlight('');
  setBanner('', '');

  const box = $('practiceBox');
  if (box) box.hidden = false;
  const goalEl = $('practiceGoal');
  if (goalEl) goalEl.textContent = `${challenge.title} — ${challenge.goalText}`;
  setPracticeMsg('Bé tự xoay bằng bàn nút bên dưới hoặc bật “✋ Bé tự vuốt” nhé!');
  $('pad').classList.add('on');
  syncPracticeLauncher();
  syncLessonControlsForPractice();
  setMascot('🎲', challenge.goalText);

  if (isNew) {
    playClick();
  } else {
    playStepDing();
  }
  if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.practice_ready);
}

function solveStepPractice() {
  if (!practice || !practice.active) return;
  if (practice.solved) {
    playStepDing();
    setPracticeMsg('🏆 Bé đã xong bài này rồi! Bấm “🎲 Đổi bài khác” nha!', 'ok');
    return;
  }
  if (practice.isStepDone(state)) {
    onPracticeMoveFinished('✓', true);
    return;
  }
  cancelPracticeSolve();
  cancelRescueApply();
  cube.flush();
  const orientMoves = orientMovesToStandard(state);
  const oriented = orientMoves.length
    ? apply(cloneState(state), orientMoves.join(' '))
    : cloneState(state);
  const r = relink(oriented);
  if (!r.ok) {
    playOops();
    setPracticeMsg(r.msg, 'bad');
    return;
  }
  const res = solveForKid(oriented);
  if (!res.ok) {
    playOops();
    setPracticeMsg(res.error || 'Chưa tìm được cách giải lúc này. Bé thử bấm “🎲 Đổi bài khác” nhé!', 'bad');
    return;
  }
  const solMoves = [
    ...orientMoves,
    ...res.stages.flatMap((stg) => stg.segs.flatMap(([mv]) => moves(mv))),
  ];
  if (!solMoves.length) {
    onPracticeMoveFinished('✓', true);
    return;
  }

  practice.solving = true;
  const myRun = ++practiceRunId;
  let i = 0;
  setPracticeMsg(`🧭 Đang chỉ từng nước cho bé (tổng ${solMoves.length} nước): ${solMoves.slice(0, 8).join(' ')}${solMoves.length > 8 ? ' …' : ''}`);
  setMascot('🧭', 'Bé nhìn mũi tên vàng trên khối xem cách giải từng bước nhé!');
  if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.practice_solve);

  const stepNext = () => {
    if (!practice || !practice.active || myRun !== practiceRunId) return;
    if (i >= solMoves.length || practice.isStepDone(state)) {
      practice.solving = false;
      cube.highlightMove('');
      syncSpotlight('');
      if (practice.isStepDone(state)) {
        practice.solved = true;
        playStepDing();
        setPracticeMsg('✨ Đã chỉ xong rồi! Bé bấm “🎲 Đổi bài khác” để tự thử sức nha!', 'ok');
        setMascot('😊', 'Xem xong rồi — giờ bé bấm “Đổi bài khác” để tự làm thử nhé!');
      }
      return;
    }
    const m = solMoves[i++];
    setMoveBanner(m, m, i, solMoves.length);
    cube.highlightMove(m);
    syncSpotlight(m);
    setPracticeMsg(`🧭 Nước ${i}/${solMoves.length}: ${formatMoveShort(m, m)}`);
    cube.animMove(m, () => {
      if (!practice || !practice.active || myRun !== practiceRunId) return;
      practiceTimer = setTimeout(stepNext, Math.max(180, speed * 0.25));
    });
  };
  stepNext();
}

function exitStepPractice(restoreCase = true) {
  cancelPracticeSolve();
  const wasActive = !!(practice && practice.active);
  practice = null;
  const box = $('practiceBox');
  if (box) box.hidden = true;
  if (!step || !step.free) {
    $('pad').classList.remove('on');
  }
  syncPracticeLauncher();
  syncLessonControlsForPractice();
  if (restoreCase && wasActive && !isPanelSpecial() && step && !step.free && step.mode !== 'game') {
    playClick();
    selectCase(caseIdx);
  }
}

/* ---------- Modal Cứu hộ xoay nhầm ---------- */
function renderRescueModal() {
  const btnsEl = $('rescueBtns');
  if (btnsEl) {
    btnsEl.innerHTML = RESCUE_MOVES.map((tok) => {
      const k = formatKeycap(tok, displayMode);
      return `<button type="button" data-rmv="${esc(tok)}" title="${esc(k.ariaLabel)}">${esc(k.main)}${k.sub ? `<br><small style="font-size:10px;opacity:0.8">${esc(k.sub)}</small>` : ''}</button>`;
    }).join('');
  }

  const pickedEl = $('rescuePicked');
  if (pickedEl) {
    pickedEl.innerHTML = rescueTokens.length
      ? rescueTokens.map((t) => `<span class="k">${esc(formatKeycap(t, displayMode).main)}</span>`).join('')
      : '<span style="color:var(--mute);font-weight:700">Chưa chọn nước nào</span>';
  }

  const res = computeRescueUndo(rescueTokens);
  const undoEl = $('rescueUndo');
  if (undoEl) {
    const chips = res.undoMoves
      .map((m) => `<span class="k now">${esc(formatKeycap(m, displayMode).main)}</span>`)
      .join('<span aria-hidden="true">→</span>');
    undoEl.innerHTML = `${chips ? `${chips}` : ''}<span style="width:100%;font-size:13.5px;font-weight:700;color:#0b6432;margin-top:4px">${esc(res.summary)}</span>`;
  }
  const applyBtn = $('bRescueApply');
  if (applyBtn) applyBtn.disabled = !res.undoMoves.length;
}

function openRescueModal() {
  stopPlaying();
  renderRescueModal();
  $('rescueModal').hidden = false;
  playClick();
  setMascot('🆘', 'Đừng lo nha bé! Con chọn các nước vừa lỡ xoay để mình cứu khối giúp!');
  if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.rescue_open);
}

function closeRescueModal() {
  $('rescueModal').hidden = true;
}

function applyRescueUndo() {
  const res = computeRescueUndo(rescueTokens);
  if (!res.undoMoves.length) {
    closeRescueModal();
    return;
  }
  closeRescueModal();
  stopPlaying();
  cube.flush();
  const myRun = ++rescueRunId;
  rescueApplying = true;
  cube.setSpotlight(null, null);
  setMascot('↩️', 'Đang xoay ngược lại để cứu khối cho bé đây!');
  if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.rescue_apply);

  const list = res.undoMoves;
  list.forEach((m, i) => {
    if (i === 0) {
      setMoveBanner(m, m, 1, list.length);
      cube.highlightMove(m);
    }
    cube.animMove(m, () => {
      if (myRun !== rescueRunId) return;
      if (i < list.length - 1) {
        setMoveBanner(list[i + 1], list[i + 1], i + 2, list.length);
        cube.highlightMove(list[i + 1]);
      } else {
        rescueApplying = false;
        rescueTokens = [];
        cube.highlightMove('');
        if (step && step.free) {
          saveMine();
          renderNet();
        }
        playStepDing();
        setMascot('😊', 'Đã gỡ xong rồi! Mình tiếp tục nha bé!');
        if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.rescue_done);
        if (!isPanelSpecial() && step && !step.free && step.mode !== 'game' && cas && !practice) {
          update({ skipMascot: true });
        } else if (practice && practice.active) {
          syncSpotlight('');
        }
      }
    });
  });
}

/* ---------- Modal Quét màu bằng camera ---------- */
function renderScanModal() {
  const activeFace = SCAN_ORDER[scanFaceIdx] || 'U';
  const stepsEl = $('scanSteps');
  if (stepsEl) {
    stepsEl.innerHTML = SCAN_ORDER.map((f, i) => {
      const done = Array.isArray(scanCaptured[f]) && scanCaptured[f].length === 9;
      const cls = `${done ? 'done ' : ''}${i === scanFaceIdx ? 'now' : ''}`.trim();
      return `<button type="button" data-sface="${i}" class="${cls}">${done ? '✅ ' : ''}${esc(f)}</button>`;
    }).join('');
  }

  const hintEl = $('scanHint');
  if (hintEl) hintEl.textContent = SCAN_INSTRUCTIONS[activeFace] || '';

  const previewEl = $('scanPreview');
  if (previewEl) {
    const samples = scanCaptured[activeFace];
    if (Array.isArray(samples) && samples.length === 9) {
      const activePal = getActivePalette();
      const classifiedFace = scanClassified && scanClassified.faces ? scanClassified.faces[activeFace] : null;
      previewEl.innerHTML = samples
        .map((rgb, i) => {
          const bg =
            classifiedFace && activePal[classifiedFace[i]]
              ? activePal[classifiedFace[i]]
              : `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
          const dot = i === 4 ? ' style="background:' + bg + ';outline:3px solid #24293d;outline-offset:-5px"' : ` style="background:${bg}"`;
          return `<span${dot} title="Ô ${i + 1}"></span>`;
        })
        .join('');
    } else {
      previewEl.innerHTML = Array.from({ length: 9 })
        .map((_, i) => `<span style="background:${i === 4 ? getActivePalette()[COL[activeFace]] : '#e7dfd0'}"></span>`)
        .join('');
    }
  }

  const allDone = SCAN_ORDER.every((f) => Array.isArray(scanCaptured[f]) && scanCaptured[f].length === 9);
  const applyBtn = $('bScanApply');
  if (applyBtn) applyBtn.disabled = !allDone;
}

async function openScanModal() {
  stopPlaying();
  const allDone = SCAN_ORDER.every((f) => Array.isArray(scanCaptured[f]) && scanCaptured[f].length === 9);
  if (allDone) {
    scanFaceIdx = 0;
  } else {
    const firstMissing = SCAN_ORDER.findIndex((f) => !(Array.isArray(scanCaptured[f]) && scanCaptured[f].length === 9));
    scanFaceIdx = firstMissing >= 0 ? firstMissing : 0;
  }

  const mySession = ++scanSessionId;
  $('scanModal').hidden = false;
  $('scanMsg').className = 'scan-msg';
  $('scanMsg').textContent = 'Đang mở camera cho bé…';
  renderScanModal();

  const res = await scanner.start($('scanVideo'));
  if (mySession !== scanSessionId || $('scanModal').hidden) {
    scanner.stop($('scanVideo'));
    return;
  }
  if (!res.ok) {
    $('scanMsg').className = 'scan-msg bad';
    $('scanMsg').textContent = res.error;
    setMascot('📷', res.error);
    if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.scan_fail);
  } else {
    $('scanMsg').className = 'scan-msg';
    $('scanMsg').textContent = 'Đưa mặt khối vào đúng khung 3×3 rồi bấm “📸 Chụp mặt này” nhé!';
    if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.scan_open);
  }
}

function closeScanModal() {
  scanSessionId++;
  scanner.stop($('scanVideo'));
  $('scanModal').hidden = true;
}

/* ---------- Modal Nhiệm vụ hằng ngày & Bộ áo khối ---------- */
function renderDailyModal() {
  refreshDailyIfRolledOver();
  const todayKey = getTodayKey();
  const quests = getDailyQuestsForDate(todayKey);
  const doneSet = new Set(dailyState.completedQuestIds || []);
  const streakEl = $('dailyStreakBox');
  if (streakEl) {
    streakEl.textContent =
      dailyState.streak > 0
        ? `🔥 Chuỗi chăm chỉ: ${dailyState.streak} ngày liên tiếp! (${dailyState.completedQuestsTotal || 0} nhiệm vụ đã xong)`
        : `🌱 Hoàn thành đủ 3 nhiệm vụ hôm nay để mở chuỗi ngày chăm chỉ nhé! (${dailyState.completedQuestsTotal || 0} nhiệm vụ đã xong)`;
  }

  const qEl = $('dailyQuestList');
  if (qEl) {
    qEl.innerHTML = quests
      .map((q) => {
        const val = Math.min(q.target, (dailyState.progress && dailyState.progress[q.type]) || 0);
        const done = doneSet.has(q.id) || val >= q.target;
        const pct = Math.round((val / q.target) * 100);
        return `<div class="daily-quest-item${done ? ' done' : ''}">
          <strong>${done ? '✅' : q.emoji} ${esc(q.title)} (${val}/${q.target})</strong>
          <div class="quest-bar"><i style="width:${pct}%"></i></div>
        </div>`;
      })
      .join('');
  }

  const earnedStars = countEarnedStars();
  const sEl = $('skinGrid');
  if (sEl) {
    sEl.innerHTML = Object.values(CUBE_SKINS)
      .map((skin) => {
        const unlocked = isSkinUnlocked(
          skin.id,
          earnedStars,
          dailyState.completedQuestsTotal || 0,
          dailyState.parentUnlockAll
        );
        const selected = dailyState.selectedSkin === skin.id;
        const statusText = selected
          ? 'Đang mặc'
          : unlocked
            ? 'Chạm để mặc'
            : `Cần ${skin.unlockStars} ⭐ hoặc ${skin.unlockQuests} nhiệm vụ`;
        return `<button type="button" class="skin-card${selected ? ' selected' : ''}${unlocked ? '' : ' locked'}" data-skin="${esc(skin.id)}" aria-pressed="${selected}" aria-disabled="${!unlocked}">
          <strong>${esc(skin.name)}</strong>
          <small>${esc(statusText)}</small>
        </button>`;
      })
      .join('');
  }

  const unlockChk = $('skinUnlockAll');
  if (unlockChk) unlockChk.checked = Boolean(dailyState.parentUnlockAll);
}

function openDailyModal() {
  renderDailyModal();
  $('dailyModal').hidden = false;
  playClick();
}

function closeDailyModal() {
  $('dailyModal').hidden = true;
}

/* ---------- Thanh chọn cách học, kiểu ký hiệu & tìm bước bằng hình ---------- */
function refreshStyleDisplay() {
  syncModeBars();
  renderPad();
  if (!$('rescueModal').hidden) renderRescueModal();
  if (practice && practice.active) return;
  if (currentMethod === 'wizard') {
    setBanner('', '');
    return;
  }
  if (currentMethod === 'conventions') {
    renderConventions();
    return;
  }
  if (step.free) {
    if (mineGuide) {
      renderMineGuide();
    } else {
      setBanner('', '');
    }
    return;
  }
  if (step.mode === 'game') {
    if (game && game.tab === 'rhythm' && game.rCycle < 6) {
      const seq =
        game.rhythmKey === 'P' ? ['R', 'U', "R'", "U'"] : ["F'", "U'", 'F', 'U'];
      const nxt = seq[game.rStep];
      if (nxt) setBanner(nxt, `Bước ${game.rStep + 1}/4 · ${MOVE_INFO[nxt]?.short || ''}`);
    }
    return;
  }
  update();
}

$('methodBar').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-method]');
  if (!b) return;
  const method = b.dataset.method;
  if (!ALLOWED_METHODS.includes(method) || method === currentMethod) return;
  playClick();
  if (method === 'wizard') {
    openWizard(true);
    return;
  }
  if (method === 'conventions') {
    openConventions(true);
    return;
  }
  lastLearnMethod = method;
  currentMethod = method;
  try {
    localStorage.setItem(STORAGE_METHOD, method);
  } catch {}
  const list = activeSteps(method);
  selectStep(list[0]);
});

$('playModeBar').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-pm]');
  if (!b) return;
  const pm = b.dataset.pm;
  if (!PLAY_MODES.includes(pm) || pm === playMode) return;
  playMode = pm;
  try {
    localStorage.setItem(STORAGE_PLAYMODE, pm);
  } catch {}
  stopPlaying();
  playClick();
  syncPlayModeBtns();
  if (step.free && mineGuide) {
    renderMineGuide();
  } else {
    update();
  }
});

$('stepGuideBox').addEventListener('click', (e) => {
  const sb = e.target.closest('[data-sg-speak="lesson"]');
  if (!sb) return;
  if (lastGuideSpeech) speakVi(lastGuideSpeech, { force: true });
});

$('convView').addEventListener('click', (e) => {
  const resetBtn = e.target.closest('[data-conv-reset]');
  if (resetBtn) {
    cube.flush();
    cube.highlightMove('');
    state = solved();
    cube.paint();
    lastConvNote = '✨ Đã đưa khối về trạng thái đã giải đẹp! Bé thử xoay tiếp nha.';
    const noteEl = $('convLast');
    if (noteEl) noteEl.textContent = lastConvNote;
    setBanner('', '');
    playStepDing();
    return;
  }
  const btn = e.target.closest('[data-conv-mv]');
  if (!btn) return;
  const rawMv = btn.dataset.convMv;
  const note = btn.dataset.convNote || '';
  const ms = moves(rawMv);
  if (!ms.length) return;
  cube.flush();
  playClick();
  lastConvNote = `▶ Đang thử: ${rawMv === 'P P P P P P' ? 'P × 6' : rawMv} — ${note}`;
  const noteEl = $('convLast');
  if (noteEl) noteEl.textContent = lastConvNote;
  if (isSpeechEnabled() && note) speakVi(note);
  if (window.innerWidth <= 860) {
    $('fig').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  const tokLabel = rawMv === 'P P P P P P' ? 'P' : rawMv;
  setMoveBanner(ms[0], tokLabel, 1, ms.length);
  ms.forEach((m, i) => {
    cube.animMove(m, () => {
      if (i < ms.length - 1) {
        setMoveBanner(ms[i + 1], tokLabel, i + 2, ms.length);
      } else {
        cube.highlightMove('');
        if (rawMv === 'P P P P P P' && isSolved(state)) {
          setBanner('✨', 'P × 6 quay về nguyên vẹn!');
          playStepDing();
          launchConfetti(confettiCanvas);
        } else {
          setBanner('', '');
        }
      }
    });
  });
});

$('styleBar').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-style]');
  if (!b) return;
  const style = b.dataset.style;
  if (!DISPLAY_MODES.includes(style) || style === displayMode) return;
  displayMode = style;
  try {
    localStorage.setItem(STORAGE_STYLE, style);
  } catch {}
  playClick();
  refreshStyleDisplay();
});

$('wizardView').addEventListener('click', (e) => {
  const backBtn = e.target.closest('[data-wback]');
  if (backBtn) {
    if (wizardHistory.length > 1) {
      wizardHistory.pop();
      playClick();
      renderWizard();
    }
    return;
  }
  const optBtn = e.target.closest('[data-wopt]');
  if (!optBtn) return;
  const nodeId = wizardHistory[wizardHistory.length - 1] || 'start';
  const node = WIZARD_NODES[nodeId] || WIZARD_NODES.start;
  const opt = node.options[+optBtn.dataset.wopt];
  if (!opt) return;
  playClick();
  if (opt.nextNodeId && WIZARD_NODES[opt.nextNodeId]) {
    wizardHistory.push(opt.nextNodeId);
    renderWizard();
    return;
  }
  if (opt.target) {
    const { method, stepId, caseIdx: targetCaseIdx } = opt.target;
    const validMethod = LEARN_METHODS.includes(method) ? method : lastLearnMethod;
    currentMethod = validMethod;
    lastLearnMethod = validMethod;
    try {
      localStorage.setItem(STORAGE_METHOD, validMethod);
    } catch {}
    const list = activeSteps(validMethod);
    const targetStep = list.find((s) => s.id === stepId) || list[0];
    selectStep(targetStep, targetCaseIdx || 0);
    if (isSpeechEnabled() && targetStep && !targetStep.free && !targetStep.mode) {
      const fallback = `${targetStep.title}. ${targetStep.goal}. Cách làm như sau: ${targetStep.how.join('. ')}`;
      speakClip(`step_${targetStep.id}_intro`, fallback, { activeKey: 'step-intro' });
    }
  }
});

/* ---------- Modals (không dùng alert/confirm/prompt) ---------- */
function renderMethodCompare() {
  const box = $('methodCompareBox');
  if (!box) return;
  const activeId = LEARN_METHODS.includes(currentMethod) ? currentMethod : lastLearnMethod;
  const rowsHtml = METHOD_COMPARISON.map((m) => {
    const isActive = m.id === activeId;
    return `<tr class="${isActive ? 'is-active' : ''}" data-active="${isActive}">
      <th scope="row"><strong>${esc(m.name)}</strong><br><small style="color:var(--mute);font-weight:700">${esc(m.badge)}</small></th>
      <td>${esc(m.formulas)}</td>
      <td>${esc(m.strength)}</td>
      <td>${esc(m.bestFor)}</td>
      <td>
        <button type="button" class="cmp-pick-btn${isActive ? ' is-active' : ''}" data-cmp-pick="${esc(m.id)}" aria-pressed="${isActive}">
          ${isActive ? '✅ Đang học' : 'Chọn cách này'}
        </button>
      </td>
    </tr>`;
  }).join('');

  box.innerHTML = `<div class="cmp-wrap">
    <table class="cmp-table" aria-label="Bảng so sánh 3 cách học Rubik">
      <thead>
        <tr>
          <th scope="col">Cách học</th>
          <th scope="col">Công thức</th>
          <th scope="col">Điểm mạnh</th>
          <th scope="col">Phù hợp với bé</th>
          <th scope="col">Chọn nhanh</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </div>`;
}

function renderCommunityTips() {
  const box = $('communityTipsBox');
  if (!box) return;
  const itemsHtml = PRACTICE_TIPS.map(
    (tip) => `<li><strong>${esc(tip.emoji)} ${esc(tip.title)}:</strong> ${esc(tip.desc)}</li>`
  ).join('');
  box.innerHTML = `<div class="comm-tips">
    <h3>💡 Mẹo nhỏ giúp bé học vui &amp; nhớ lâu</h3>
    <ul>${itemsHtml}</ul>
  </div>`;
}

function renderParentGuide() {
  renderMethodCompare();
  renderCommunityTips();
  const count7 = STAR_IDS.filter((id) => stars.has(id)).length;
  const count8355 = STAR_IDS_8355.filter((id) => stars.has(id)).length;
  const countRoux = STAR_IDS_ROUX.filter((id) => stars.has(id)).length;
  const total = ALL_STAR_IDS.filter((id) => stars.has(id)).length;

  const progressHtml = `
    <div class="pguide-item">
      <span class="pday">⭐ Tiến độ</span>
      <div>
        <strong>Tổng cộng: ${total}/${ALL_STAR_IDS.length} ngôi sao</strong>
        <p>7 Bước chuẩn & Trò chơi: <strong>${count7}/${STAR_IDS.length}</strong> ⭐ · Siêu dễ 8-3-5-5: <strong>${count8355}/${STAR_IDS_8355.length}</strong> ⭐ · Roux cơ bản: <strong>${countRoux}/${STAR_IDS_ROUX.length}</strong> ⭐</p>
      </div>
    </div>`;

  const sevenHtml = PARENT_GUIDE.map(
    (item) => `<div class="pguide-item">
      <span class="pday">${esc(item.day)}</span>
      <div><strong>${esc(item.title)}</strong><p>${esc(item.desc)}</p></div>
    </div>`
  ).join('');

  const easyHtml = PARENT_8355_NOTES.map(
    (item) => `<div class="pguide-item">
      <span class="pday" style="background:var(--orange-dark)">${esc(item.day)}</span>
      <div><strong>${esc(item.title)}</strong><p>${esc(item.desc)}</p></div>
    </div>`
  ).join('');

  const rouxHtml = PARENT_ROUX_NOTES.map(
    (item) => `<div class="pguide-item">
      <span class="pday" style="background:#6d28d9">${esc(item.day)}</span>
      <div><strong>${esc(item.title)}</strong><p>${esc(item.desc)}</p></div>
    </div>`
  ).join('');

  $('parentList').innerHTML = progressHtml + sevenHtml + easyHtml + rouxHtml;
}

function openParentModal(opts = {}) {
  resetArmed = false;
  renderParentGuide();
  $('bResetStars').textContent = '🗑️ Xóa sao để bé chơi lại từ đầu';
  $('bResetStars').classList.remove('danger-armed');
  $('parentModal').hidden = false;
  playClick();
  if (opts && opts.focusCompare) {
    const cmpBox = $('methodCompareBox');
    if (cmpBox) {
      requestAnimationFrame(() => {
        cmpBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }
}

function closeParentModal() {
  $('parentModal').hidden = true;
}

function openVictoryModal() {
  const count = ALL_STAR_IDS.filter((id) => stars.has(id)).length;
  $('victoryText').textContent = `Bé đã giải xong khối Rubik 3x3 và sưu tầm được ${count}/${ALL_STAR_IDS.length} ngôi sao lấp lánh!`;
  $('victoryModal').hidden = false;
  launchConfetti(confettiCanvas);
  playFanfare();
}

function closeVictoryModal() {
  $('victoryModal').hidden = true;
}

$('bParent').onclick = () => openParentModal();
if ($('bCompareMethods')) {
  $('bCompareMethods').onclick = () => openParentModal({ focusCompare: true });
}
if ($('methodCompareBox')) {
  $('methodCompareBox').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-cmp-pick]');
    if (!btn) return;
    const method = btn.dataset.cmpPick;
    if (!LEARN_METHODS.includes(method)) return;
    playClick();
    const alreadyOnMethod = currentMethod === method;
    lastLearnMethod = method;
    currentMethod = method;
    try {
      localStorage.setItem(STORAGE_METHOD, method);
    } catch {}
    if (!alreadyOnMethod) {
      const list = activeSteps(method);
      selectStep(list[0], 0);
    } else {
      syncModeBars();
      renderTabs();
    }
    renderMethodCompare();
    closeParentModal();
  });
}
$('closeParent').onclick = closeParentModal;
$('parentModal').addEventListener('click', (e) => {
  if (e.target === $('parentModal')) closeParentModal();
});
$('bResetStars').onclick = () => {
  if (!resetArmed) {
    resetArmed = true;
    $('bResetStars').textContent = '⚠️ Bấm lần nữa để chắc chắn xóa toàn bộ sao!';
    $('bResetStars').classList.add('danger-armed');
    return;
  }
  stars = new Set();
  saveStars();
  updateStarCounter();
  renderParentGuide();
  renderTabs();
  renderStarBtn();
  resetArmed = false;
  $('bResetStars').textContent = '✅ Đã xóa sao — bắt đầu hành trình mới!';
  $('bResetStars').classList.remove('danger-armed');
};

$('closeVictory').onclick = closeVictoryModal;
$('victoryModal').addEventListener('click', (e) => {
  if (e.target === $('victoryModal')) closeVictoryModal();
});
$('victoryToMine').onclick = () => {
  closeVictoryModal();
  selectStep(mineStep);
};

/* ---------- Sự kiện chung ---------- */
$('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-id]');
  if (!b) return;
  const list = activeSteps(lastLearnMethod);
  const found = list.find((s) => s.id === b.dataset.id);
  if (!found) return;
  playClick();
  selectStep(found);
});

$('tCases').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-i]');
  if (!b) return;
  playClick();
  selectCase(+b.dataset.i);
});

$('tSeq').addEventListener('click', (e) => {
  const sb = e.target.closest('button[data-speak-seg]');
  if (sb) {
    const si = +sb.dataset.speakSeg;
    const key = `seg:${si}`;
    if (getActiveSpeechKey() === key) {
      stopSpeech();
    } else if (cas && cas.segs[si]) {
      speakClip(`seg_${step.id}_${caseIdx}_${si}`, cas.segs[si][1], {
        force: true,
        activeKey: key,
      });
    }
    return;
  }
  const b = e.target.closest('button[data-jump]');
  if (!b) return;
  jumpTo(+b.dataset.jump);
});

$('bReadStep').onclick = () => {
  if (getActiveSpeechKey() === 'step-intro') {
    stopSpeech();
    return;
  }
  if (currentMethod === 'wizard') {
    speakClip('wizard_intro', STATIC_CLIPS.wizard_intro, {
      force: true,
      activeKey: 'step-intro',
    });
    return;
  }
  if (currentMethod === 'conventions') {
    speakVi(
      'Cách cầm khối đúng: màu Vàng ở trên, Xanh lá ở trước, Trắng ở dưới. Dấu phẩy là xoay ngược chiều kim đồng hồ, số hai là xoay nửa vòng. Bé bấm thử từng nút xoay ngay bên cạnh nhé!',
      { force: true, activeKey: 'step-intro' }
    );
    return;
  }
  const fallback = `${step.title}. ${step.goal}. Cách làm như sau: ${step.how.join('. ')}`;
  speakClip(`step_${step.id}_intro`, fallback, {
    force: true,
    activeKey: 'step-intro',
  });
};

$('bReadTip').onclick = () => {
  if (!step.tip) return;
  if (getActiveSpeechKey() === 'step-tip') {
    stopSpeech();
    return;
  }
  speakClip(`step_${step.id}_tip`, `Mẹo nhỏ cho bé: ${step.tip}`, {
    force: true,
    activeKey: 'step-tip',
  });
};

$('bStar').onclick = () => {
  awardStar(step.id, true, true);
};

$('bKidsFocus').onclick = () => {
  playClick();
  applyFocusMode(!kidsFocusOn, true);
};

function openWelcomeModal(speak = true) {
  const s1 = $('welcomeStep1');
  const s2 = $('welcomeStep2');
  if (s1) s1.hidden = false;
  if (s2) s2.hidden = true;
  const m = $('welcomeModal');
  if (m) m.hidden = false;
  if (speak && isSpeechEnabled()) {
    speakClip('welcome_pick', STATIC_CLIPS.welcome_pick);
  }
}

function closeWelcomeModal(markDone = true) {
  const m = $('welcomeModal');
  if (m) m.hidden = true;
  if (markDone) {
    try {
      localStorage.setItem(STORAGE_WELCOMED, '1');
    } catch {}
  }
}

function switchLearnMethodToStart(enableSwipe = false) {
  lastLearnMethod = '7step';
  currentMethod = '7step';
  try {
    localStorage.setItem(STORAGE_METHOD, '7step');
  } catch {}
  const list = activeSteps('7step');
  if (enableSwipe) {
    const nStep = list.find((s) => s.id === 'n') || list[0];
    const pIdx = Array.isArray(nStep.cases)
      ? Math.max(0, nStep.cases.findIndex((c) => c.name === 'P'))
      : 0;
    selectStep(nStep, pIdx);
    toggleSwipePractice(true);
  } else {
    const step1 = list.find((s) => s.id === '1') || list[0];
    selectStep(step1, 0);
  }
}

$('bStartHome').onclick = () => {
  playClick();
  openWelcomeModal(true);
};
$('wBtnLearn').onclick = () => {
  playClick();
  $('welcomeStep1').hidden = true;
  $('welcomeStep2').hidden = false;
};
$('wBtnBack').onclick = () => {
  playClick();
  $('welcomeStep2').hidden = true;
  $('welcomeStep1').hidden = false;
};
$('wBtnHoldOk').onclick = () => {
  closeWelcomeModal(true);
  switchLearnMethodToStart(false);
  playStepDing();
  if (isSpeechEnabled()) {
    speakClip('hold_check_ok', STATIC_CLIPS.hold_check_ok);
  }
};
$('wBtnSwipe').onclick = () => {
  closeWelcomeModal(true);
  switchLearnMethodToStart(true);
};
$('wBtnSolve').onclick = () => {
  closeWelcomeModal(true);
  playClick();
  selectStep(mineStep);
};
$('wBtnSkip').onclick = () => {
  playClick();
  closeWelcomeModal(true);
};
$('welcomeModal').addEventListener('click', (e) => {
  if (e.target === $('welcomeModal')) closeWelcomeModal(true);
});

$('bParentSettings').onclick = () => {
  parentToolbarOpen = !parentToolbarOpen;
  const tb = document.querySelector('.mode-toolbar');
  if (tb) tb.classList.toggle('parent-open', parentToolbarOpen);
  $('bParentSettings').setAttribute('aria-pressed', String(parentToolbarOpen));
  playClick();
  if (parentToolbarOpen && tb) tb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};

$('bSwipePractice').onclick = () => toggleSwipePractice();

$('bStepPractice').onclick = () => startStepPractice(false);
$('bPracticeNew').onclick = () => startStepPractice(true);
$('bPracticeSolve').onclick = () => solveStepPractice();
$('bPracticeExit').onclick = () => exitStepPractice(true);

$('bRescue').onclick = openRescueModal;
$('closeRescue').onclick = closeRescueModal;
$('rescueModal').addEventListener('click', (e) => {
  if (e.target === $('rescueModal')) closeRescueModal();
});
$('rescueBtns').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-rmv]');
  if (!b) return;
  rescueTokens.push(b.dataset.rmv);
  playClick();
  renderRescueModal();
});
$('bRescueClear').onclick = () => {
  rescueTokens = [];
  playClick();
  renderRescueModal();
};
$('bRescueApply').onclick = applyRescueUndo;
$('bRescueToMine').onclick = () => {
  closeRescueModal();
  playClick();
  selectStep(mineStep);
};

/* ---------- Bác Sĩ Rubik: chẩn đoán khối bị tháo rời / lắp nhầm ---------- */
let selectedSymptomId = SYMPTOM_CARDS[0].id;
let lastDoctorDiag = null;

function renderDoctorSymptoms() {
  const grid = $('docSymptomGrid');
  const detail = $('docSymptomDetail');
  if (!grid || !detail) return;
  grid.innerHTML = SYMPTOM_CARDS.map(
    (card) => `<button type="button" class="doc-sym-card" data-sym="${esc(card.id)}" aria-pressed="${card.id === selectedSymptomId}">
      ${card.svg}
      <strong>${esc(card.emoji)} ${esc(card.title)}</strong>
      <small>${esc(card.subtitle)}</small>
    </button>`
  ).join('');
  const active = SYMPTOM_CARDS.find((c) => c.id === selectedSymptomId);
  if (active) {
    detail.hidden = false;
    detail.innerHTML = `
      <h3>${esc(active.emoji)} ${esc(active.verdict)}</h3>
      <p style="margin:4px 0 6px;font-size:14px;color:var(--mute)"><strong>Nguyên nhân:</strong> ${esc(active.cause)}</p>
      <ol>${active.steps.map((st) => `<li>${esc(st)}</li>`).join('')}</ol>
      <p class="doc-safe">🛡️ ${esc(active.safetyTip)}</p>`;
  } else {
    detail.hidden = true;
  }
}

function getMineStateForDoctor() {
  if (step && step.free) return state;
  try {
    const d = JSON.parse(localStorage.getItem(STORAGE_MINE) || 'null');
    if (Array.isArray(d) && d.length === 54) {
      return d.map(([p, n, c]) => ({ p, n, c: /^[YWGBORX]$/.test(c) ? c : 'X', h: [...p] }));
    }
  } catch {}
  return solved();
}

function renderDoctorScan(announce = false) {
  const report = $('docReport');
  if (!report) return;
  const targetState = getMineStateForDoctor();
  const diag = diagnoseCube(targetState);
  lastDoctorDiag = diag;

  const tone = diag.status === 'healthy' ? 'healthy' : diag.status === 'incomplete' ? 'info' : 'bad';
  const issuesHtml = diag.issues
    .map(
      (iss) => `<div class="doc-issue">
        <strong>• ${esc(iss.title)}</strong>
        <p>${esc(iss.detail)}</p>
        <p class="doc-fix">🛠️ ${esc(iss.fixHint)}</p>
      </div>`
    )
    .join('');
  const healthyNote =
    diag.status === 'healthy'
      ? `<p style="margin:0;font-size:14.5px;color:#0b6432;font-weight:700">Nếu bé vẫn thấy khó giải, ba mẹ bấm “Về Khối của bé” rồi chọn “Chỉ bé giải khối này từng bước!” nhé.</p>`
      : '';
  report.innerHTML = `<p class="doc-summary ${tone}">${esc(diag.summary)}</p>${issuesHtml}${healthyNote}`;

  const firstPos = diag.issues.find((i) => i.positions && i.positions.length > 0)?.positions[0] || null;
  if ($('bDocSpotlight')) $('bDocSpotlight').disabled = !firstPos;
  if ($('bDocRepair')) $('bDocRepair').disabled = !diag.canVirtualRepair;

  if (announce && isSpeechEnabled()) {
    if (diag.status === 'healthy') speakVi(EXTRA_SPEECH_LINES.doctor_healthy);
    else if (diag.status === 'disassembled' || diag.status === 'center-error') {
      speakVi(EXTRA_SPEECH_LINES.doctor_disassembled);
    }
  }
}

function setDoctorTab(tab, announce = false) {
  const isScan = tab === 'scan';
  if ($('docTabQuick')) $('docTabQuick').setAttribute('aria-selected', String(!isScan));
  if ($('docTabScan')) $('docTabScan').setAttribute('aria-selected', String(isScan));
  if ($('docQuickView')) $('docQuickView').hidden = isScan;
  if ($('docScanView')) $('docScanView').hidden = !isScan;
  if (isScan) renderDoctorScan(announce);
  else renderDoctorSymptoms();
}

function openDoctorModal(tab = 'quick') {
  stopPlaying();
  setDoctorTab(tab, tab === 'scan');
  if ($('doctorModal')) $('doctorModal').hidden = false;
  playClick();
}

function closeDoctorModal() {
  if ($('doctorModal')) $('doctorModal').hidden = true;
}

if ($('bDoctor')) $('bDoctor').onclick = () => openDoctorModal('quick');
if ($('bRescueDoctor')) {
  $('bRescueDoctor').onclick = () => {
    closeRescueModal();
    openDoctorModal('quick');
  };
}
if ($('closeDoctor')) $('closeDoctor').onclick = closeDoctorModal;
if ($('doctorModal')) {
  $('doctorModal').addEventListener('click', (e) => {
    if (e.target === $('doctorModal')) closeDoctorModal();
  });
}
if ($('docTabQuick')) $('docTabQuick').onclick = () => { playClick(); setDoctorTab('quick', false); };
if ($('docTabScan')) $('docTabScan').onclick = () => { playClick(); setDoctorTab('scan', true); };
if ($('docSymptomGrid')) {
  $('docSymptomGrid').addEventListener('click', (e) => {
    const card = e.target.closest('button[data-sym]');
    if (!card) return;
    selectedSymptomId = card.dataset.sym;
    playClick();
    renderDoctorSymptoms();
  });
}
if ($('bDocSpotlight')) {
  $('bDocSpotlight').onclick = () => {
    const firstIssue = lastDoctorDiag?.issues?.find((i) => i.positions && i.positions.length > 0);
    if (!firstIssue) return;
    const pos = firstIssue.positions[0];
    closeDoctorModal();
    if (!step.free) selectStep(mineStep);
    cube.setSpotlight(pos, null);
    setMascot('🔦', `Chú ý ${firstIssue.title} trên khối 3D nhé!`);
    playClick();
  };
}
if ($('bDocRepair')) {
  $('bDocRepair').onclick = () => {
    if (!step.free) selectStep(mineStep);
    const diag = diagnoseCube(state);
    const res = applyVirtualRepair(state, diag);
    if (!res.ok) {
      playOops();
      showMsg(false, res.error);
      return;
    }
    closeMineGuide(true);
    cube.flush();
    state = res.state;
    relink(state);
    hist = [];
    cube.paint();
    cube.setSpotlight(null, null);
    renderNet();
    saveMine();
    const md = $('mineDiagnosis');
    if (md) md.hidden = true;
    showMsg(true, `✨ Đã sửa thử thành công trên khối ảo (${res.appliedSteps.join(' · ')}). Ba mẹ làm giống vậy trên khối thật là bé giải được ngay!`);
    playStepDing();
    launchConfetti(confettiCanvas);
    if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.doctor_repaired);
    renderDoctorScan(false);
  };
}
if ($('bDocToMine')) {
  $('bDocToMine').onclick = () => {
    closeDoctorModal();
    playClick();
    selectStep(mineStep);
  };
}
if ($('bDocScanCam')) {
  $('bDocScanCam').onclick = () => {
    closeDoctorModal();
    if (!step.free) selectStep(mineStep);
    if ($('mScan')) $('mScan').click();
  };
}

$('mScan').onclick = () => {
  openScanModal();
};
$('closeScan').onclick = closeScanModal;
$('scanModal').addEventListener('click', (e) => {
  if (e.target === $('scanModal')) closeScanModal();
});
$('scanSteps').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-sface]');
  if (!b) return;
  scanFaceIdx = +b.dataset.sface;
  playClick();
  renderScanModal();
});
$('bScanSnap').onclick = () => {
  if (!scanner.stream) {
    playOops();
    $('scanMsg').className = 'scan-msg bad';
    $('scanMsg').textContent = 'Camera chưa mở. Bé bấm “🔄 Chụp lại” để thử mở lại hoặc tô bằng tay nhé!';
    return;
  }
  const face = SCAN_ORDER[scanFaceIdx];
  const samples = scanner.captureFace($('scanVideo'), $('scanCanvas'));
  scanCaptured[face] = samples;
  scanClassified = null;
  playClick();

  const allDone = SCAN_ORDER.every((f) => Array.isArray(scanCaptured[f]) && scanCaptured[f].length === 9);
  if (allDone) {
    scanClassified = classifyScannedGrid(scanCaptured);
    const pct = Math.round(scanClassified.confidence * 100);
    $('scanMsg').className = 'scan-msg ok';
    $('scanMsg').textContent = `🎉 Quét đủ 6 mặt rồi! Độ chắc chắn: ${pct}%. Bé bấm “✅ Tô vào Khối của bé” nhé!`;
    playStepDing();
    if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.scan_ready);
  } else {
    const nextIdx = SCAN_ORDER.findIndex((f, i) => i > scanFaceIdx && !(Array.isArray(scanCaptured[f]) && scanCaptured[f].length === 9));
    const fallbackIdx = SCAN_ORDER.findIndex((f) => !(Array.isArray(scanCaptured[f]) && scanCaptured[f].length === 9));
    scanFaceIdx = nextIdx >= 0 ? nextIdx : fallbackIdx >= 0 ? fallbackIdx : scanFaceIdx;
    $('scanMsg').className = 'scan-msg ok';
    $('scanMsg').textContent = `Đã chụp mặt ${face}! Tiếp theo: ${SCAN_INSTRUCTIONS[SCAN_ORDER[scanFaceIdx]]}`;
  }
  renderScanModal();
};
$('bScanRetry').onclick = async () => {
  const face = SCAN_ORDER[scanFaceIdx];
  delete scanCaptured[face];
  scanClassified = null;
  playClick();
  if (!scanner.stream) {
    const mySession = ++scanSessionId;
    const res = await scanner.start($('scanVideo'));
    if (mySession !== scanSessionId || $('scanModal').hidden) {
      scanner.stop($('scanVideo'));
      return;
    }
    if (!res.ok) {
      $('scanMsg').className = 'scan-msg bad';
      $('scanMsg').textContent = res.error;
      renderScanModal();
      return;
    }
  }
  $('scanMsg').className = 'scan-msg';
  $('scanMsg').textContent = `Đã xóa ảnh mặt ${face}. Bé căn lại ngay ngắn rồi chụp nhé!`;
  renderScanModal();
};
$('bScanApply').onclick = () => {
  const allDone = SCAN_ORDER.every((f) => Array.isArray(scanCaptured[f]) && scanCaptured[f].length === 9);
  if (!allDone) {
    playOops();
    return;
  }
  const res = classifyScannedGrid(scanCaptured);
  cancelRescueApply();
  closeScanModal();
  if (!step || !step.free) selectStep(mineStep);
  closeMineGuide(false);
  cube.flush();
  hist = [];

  for (const f of SCAN_ORDER) {
    const cells = res.faces[f];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const [p, n] = cellPN(f, r, c);
        const tile = findSt(p, n);
        if (tile) tile.c = cells[r * 3 + c];
      }
    }
  }

  cube.paint();
  renderNet();
  saveMine();
  const check = relink(state);
  if (check.ok) {
    playFanfare();
    showMsg(true, `📷 Đã tô đủ 6 mặt từ camera (độ chắc ${Math.round(res.confidence * 100)}%)! Khối hợp lệ — bé bấm chỉ giải nhé!`);
    setMascot('🎉', 'Quét xong 6 mặt hợp lệ rồi! Bấm “Chỉ bé giải” thôi nào!');
    if (isSpeechEnabled()) speakVi(EXTRA_SPEECH_LINES.scan_applied);
  } else {
    playOops();
    showMsg(false, `📷 Đã tô 6 mặt từ camera! ${check.msg} (Bé chạm sửa nhẹ 1–2 ô lệch màu trên sơ đồ nha!)`);
    setMascot('📷', 'Đã tô xong! Có vài ô hơi lệch sáng, bé chạm sửa nhẹ nhé!');
  }
};

$('bDaily').onclick = openDailyModal;
$('closeDaily').onclick = closeDailyModal;
$('dailyModal').addEventListener('click', (e) => {
  if (e.target === $('dailyModal')) closeDailyModal();
});
$('skinGrid').addEventListener('click', (e) => {
  const card = e.target.closest('button[data-skin]');
  if (!card) return;
  const skinId = card.dataset.skin;
  const skin = CUBE_SKINS[skinId];
  if (!skin) return;
  const unlocked = isSkinUnlocked(
    skinId,
    countEarnedStars(),
    dailyState.completedQuestsTotal || 0,
    dailyState.parentUnlockAll
  );
  if (!unlocked) {
    playOops();
    const msg = `Bộ áo ${skin.name} cần ${skin.unlockStars} ⭐ hoặc hoàn thành ${skin.unlockQuests} nhiệm vụ nha bé!`;
    $('dailyStreakBox').textContent = `🔒 ${msg}`;
    setMascot('🔒', msg);
    return;
  }
  dailyState.selectedSkin = skinId;
  try {
    saveDailyState(localStorage, dailyState);
  } catch {}
  playStepDing();
  applySkin(skinId, true);
  renderDailyModal();
});
$('skinUnlockAll').addEventListener('change', (e) => {
  dailyState.parentUnlockAll = Boolean(e.target.checked);
  try {
    saveDailyState(localStorage, dailyState);
  } catch {}
  playClick();
  renderDailyModal();
});

$('bPlay').onclick = togglePlay;
$('bNext').onclick = () => {
  if (guardPracticeNav()) return;
  stopPlaying();
  cube.flush();
  moving = -1;
  stepPaused = idx < flat.length;
  next();
};
$('bPrev').onclick = () => {
  if (guardPracticeNav()) return;
  stopPlaying();
  cube.flush();
  moving = -1;
  prev();
};
$('bStart').onclick = () => {
  if (cas) {
    playClick();
    selectCase(step.cases.indexOf(cas));
  }
};

$('home').onclick = () => {
  playClick();
  cube.viewHome();
};
$('back').onclick = () => {
  playClick();
  cube.viewBack();
};
$('bottom').onclick = () => {
  playClick();
  cube.viewBottom();
};

document.querySelectorAll('.speed button').forEach((b) => {
  b.onclick = () => {
    speed = +b.dataset.s;
    playClick();
    document.querySelectorAll('.speed button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  };
});

$('grey').onchange = (e) => {
  greyOn = e.target.checked;
  cube.paint();
};

function syncAudioBtns() {
  $('bSound').setAttribute('aria-pressed', isSoundEnabled());
  $('bSound').textContent = isSoundEnabled() ? '🔊 Âm thanh' : '🔇 Tắt tiếng';
  $('bSpeech').setAttribute('aria-pressed', isSpeechEnabled());
  $('bSpeech').textContent = isSpeechEnabled() ? '🗣️ Giọng đọc: BẬT' : '🗣️ Giọng đọc: TẮT';
}

$('bSound').onclick = () => {
  const nextVal = !isSoundEnabled();
  setSoundEnabled(nextVal);
  try {
    localStorage.setItem(STORAGE_SOUND, nextVal ? '1' : '0');
  } catch {}
  syncAudioBtns();
  if (nextVal) playClick();
};

$('bSpeech').onclick = () => {
  const nextVal = !isSpeechEnabled();
  setSpeechEnabled(nextVal);
  try {
    localStorage.setItem(STORAGE_SPEECH, nextVal ? '1' : '0');
  } catch {}
  syncAudioBtns();
  if (nextVal) speakClip('welcome', STATIC_CLIPS.welcome, { force: true });
};

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeParentModal();
    closeVictoryModal();
    closeRescueModal();
    closeScanModal();
    closeDailyModal();
    closeDoctorModal();
    closeWelcomeModal(true);
    return;
  }
  if (e.target.closest('input,textarea') || isPanelSpecial() || step.mode === 'game' || (practice && practice.active)) {
    return;
  }
  if (step.free) {
    if (!mineGuide) return;
    if (e.key === ' ') {
      e.preventDefault();
      mineGuideTogglePlay();
    } else if (e.key === 'ArrowRight') {
      stopMineGuidePlayback();
      cube.flush();
      mineGuide.moving = -1;
      mineGuide.paused = true;
      mineGuideNext();
    } else if (e.key === 'ArrowLeft') {
      stopMineGuidePlayback();
      cube.flush();
      mineGuide.moving = -1;
      mineGuidePrev();
    }
    return;
  }
  if (e.key === ' ') {
    e.preventDefault();
    togglePlay();
  } else if (e.key === 'ArrowRight') {
    stopPlaying();
    cube.flush();
    moving = -1;
    stepPaused = true;
    next();
  } else if (e.key === 'ArrowLeft') {
    stopPlaying();
    cube.flush();
    moving = -1;
    prev();
  } else if (e.key === 'Home') {
    $('bStart').click();
  }
});

/* ---------- Khởi động ---------- */
onSpeechStateChange(syncSpeechButtons);
loadVoiceManifest();
renderPal();
renderPad();
renderParentGuide();
syncAudioBtns();
syncModeBars();
syncSpeechButtons('');
updateStarCounter();
updateStreakBadge();
applyFocusMode(kidsFocusOn, false);
cube.init();
applySkin(dailyState.selectedSkin, false);

if (currentMethod === 'wizard') {
  openWizard(false);
} else if (currentMethod === 'conventions') {
  openConventions(false);
} else {
  let startId = '';
  try {
    startId = localStorage.getItem(STORAGE_TAB) || '';
  } catch {}
  const list = activeSteps(currentMethod);
  selectStep(list.find((s) => s.id === startId) || list[0]);
}

let welcomed = false;
try {
  welcomed = localStorage.getItem(STORAGE_WELCOMED) === '1';
} catch {}
if (!welcomed) {
  openWelcomeModal(false);
}
