/**
 * Ứng dụng chính: kết nối giao diện bé 7 tuổi, khối Rubik 3D,
 * 2 phương pháp học (8-3-5-5 "Cổng Thang Máy" & 7 Bước chuẩn),
 * trình tìm bước bằng hình, 3 kiểu ký hiệu, bộ tự giải từng bước cho Khối của bé,
 * mini-game luyện nhịp và bảng sao thưởng.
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
import { PARENT_GUIDE, STAR_IDS, STEPS } from './lessons.js';
import { STAR_IDS_8355, STEPS_8355 } from './lessons-8355.js';
import { solveForKid } from './beginner-solver.js';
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
import { STATIC_CLIPS, moveClipId } from './speech-text.js';
import { Rubik3D } from './cube-3d.js';
import { MiniGameController } from './mini-game.js';

const $ = (id) => document.getElementById(id);
const esc = (t) =>
  String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const STORAGE_TAB = 'rubik-kids-tab';
const STORAGE_STARS = 'rubik-kids-stars';
const STORAGE_COLORS = 'rubik-kids-colors';
const STORAGE_MINE = 'rubik-kids-mine';
const STORAGE_SOUND = 'rubik-kids-sound';
const STORAGE_SPEECH = 'rubik-kids-speech';
const STORAGE_METHOD = 'rubik-kids-method';
const STORAGE_STYLE = 'rubik-kids-style';
const STORAGE_PLAYMODE = 'rubik-kids-playmode';

const ALLOWED_METHODS = ['8355', '7step', 'wizard', 'conventions'];
const LEARN_METHODS = ['8355', '7step'];
const PLAY_MODES = ['step', 'auto'];
const ALL_STAR_IDS = [...new Set([...STAR_IDS_8355, ...STAR_IDS])];

const gameStep = STEPS.find((s) => s.id === 'game' || s.mode === 'game');
const mineStep = STEPS.find((s) => s.id === 'm' || s.free);

const isFinishStep = (s) => !!s && (s.id === '7' || s.id === 'e4');

const PARENT_8355_NOTES = [
  {
    day: '8-3-5-5',
    title: 'Chặng 8 · Cổng Thang Máy (DFR)',
    desc: 'Con xếp Dấu Cộng Trắng và 3 góc trắng, cố ý chừa trống 1 góc trước–phải làm ô cửa thần kỳ.',
  },
  {
    day: '8-3-5-5',
    title: 'Chặng 3 & 5 · Lắp siêu nhanh chỉ 3 nước',
    desc: "Dùng cửa R · U' · R' hoặc F' · U · F đưa cạnh tầng giữa vào gọn, rồi dùng thang máy 3 góc để về đích!",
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

let currentMethod = '8355';
try {
  const m = localStorage.getItem(STORAGE_METHOD);
  if (ALLOWED_METHODS.includes(m)) currentMethod = m;
} catch {}
let lastLearnMethod = LEARN_METHODS.includes(currentMethod) ? currentMethod : '8355';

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
let step = STEPS_8355[0];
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

const confettiCanvas = $('confetti');

function activeSteps(method = currentMethod) {
  const target = LEARN_METHODS.includes(method) ? method : lastLearnMethod;
  return target === '8355' ? [...STEPS_8355, gameStep, mineStep] : STEPS;
}

function saveStars() {
  try {
    localStorage.setItem(STORAGE_STARS, JSON.stringify([...stars]));
  } catch {}
}

function updateStarCounter() {
  const count = ALL_STAR_IDS.filter((id) => stars.has(id)).length;
  $('starCount').textContent = `${count}/${ALL_STAR_IDS.length}`;
}

function awardStar(id, showVictory = false) {
  const isNew = !stars.has(id);
  stars.add(id);
  saveStars();
  updateStarCounter();
  renderTabs();
  renderStarBtn();
  const isWin = showVictory && (id === '7' || id === 'e4');
  if (isNew) {
    playFanfare();
    launchConfetti(confettiCanvas);
    if (!isWin) {
      speakClip('star_earned', STATIC_CLIPS.star_earned);
    }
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
  const b = formatBanner(move, tok, stepNum, totalNum, displayMode, PAL);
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
    const b = formatBanner(move, move, null, null, displayMode, PAL);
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
  getPalette: () => PAL,
  getMask: () => (isPanelSpecial() || step.free || step.mode === 'game' ? 0 : step.mask),
  getGreyOn: () => greyOn,
  getSpeed: () => speed,
});

const game = new MiniGameController($('gameView'), {
  getCubeState: () => state,
  setCubeState: (s) => {
    cube.flush();
    state = s;
    cube.paint();
  },
  animMove: (m, done) => cube.animMove(m, done),
  setHighlight: (m) => cube.highlightMove(m),
  setBanner,
  playClick,
  playStepDing,
  playFanfare,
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
  const colorCode = centerColorCodeAtFace(face);
  const colorName = NAME[colorCode] || '';
  const isHalf = move.endsWith('2');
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
      : 'Bản đồ 7 bước học Rubik'
  );
  $('tabs').innerHTML = list
    .map((s) => {
      const hasStar = stars.has(s.id);
      const badge = /^\d$/.test(s.id)
        ? `<b class="num">${s.id}</b>`
        : /^e\d$/.test(s.id)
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
  if (currentMethod !== 'wizard' && step && step.free) saveMine();
  if (step && step.mode === 'game') game.exit();
  closeMineGuide(false);
  stopPlaying();
  cube.flush();
  cube.highlightMove('');
  currentMethod = 'wizard';
  wizardHistory = ['start'];
  try {
    localStorage.setItem(STORAGE_METHOD, 'wizard');
  } catch {}

  syncModeBars();
  renderTabs();
  renderStarBtn();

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
  renderWizard();
  cube.paint();

  if (speakIntro && isSpeechEnabled()) {
    speakClip('wizard_intro', STATIC_CLIPS.wizard_intro, { activeKey: 'step-intro' });
  }
}

function renderConventions() {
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
      <span class="conv-swatch" style="background:${PAL[h.code] || STD[h.code]}" aria-hidden="true"></span>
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
        <span class="conv-face-dot" style="background:${PAL[row.colorCode] || STD[row.colorCode]}" aria-hidden="true"></span>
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
  if (!isPanelSpecial() && step && step.free) saveMine();
  if (step && step.mode === 'game') game.exit();
  closeMineGuide(false);
  stopPlaying();
  cube.flush();
  cube.highlightMove('');
  state = solved();
  currentMethod = 'conventions';
  try {
    localStorage.setItem(STORAGE_METHOD, 'conventions');
  } catch {}

  syncModeBars();
  renderTabs();
  renderStarBtn();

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
  if (!isPanelSpecial() && step && step.free) saveMine();
  if (step && step.mode === 'game') game.exit();
  closeMineGuide(false);
  stopPlaying();
  cube.flush();
  cube.highlightMove('');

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

  if (isMine) {
    cas = null;
    flat = [];
    hist = [];
    loadMine();
    cube.paint();
    renderNet();
    return;
  }
  if (isGame) {
    cas = null;
    flat = [];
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

function update() {
  if (!cas || isPanelSpecial()) return;
  const at = moving >= 0 ? moving : idx;
  const cur = flat[at];
  const curSeg = cur ? cur.si : -1;
  let ti = 0;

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
    setBanner('🎉', winStep ? 'Chiến thắng rồi!' : 'Hoàn thành tình huống!');
  } else if (cur) {
    const activeM = moving >= 0 ? movingM : cur.m;
    setMoveBanner(activeM, cur.tok, at + 1, flat.length);
    cube.highlightMove(activeM);
  } else {
    cube.highlightMove('');
    setBanner('', '');
  }

  $('bPlay').textContent = playing
    ? '❚❚ Dừng'
    : fin
      ? '↻ Xem lại'
      : idx > 0 && playMode === 'step'
        ? `▶ Tiếp tục (${idx + 1}/${flat.length})`
        : '▶ Chạy';
  $('bPrev').disabled = idx === 0;
  $('bNext').disabled = idx >= flat.length;
}

function next(cb, silent = false, silentSpeech = false) {
  if (idx >= flat.length) {
    stopPlaying();
    update();
    return;
  }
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
      if (solvedWin) {
        awardStar(step.id, true);
      }
    }
    update();
    if (cb) cb();
  });
}

function prev() {
  if (idx <= 0) return;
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
  if (!cas || targetIdx < 0 || targetIdx >= flat.length) return;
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
          `<button style="grid-column:${fc * 3 + c + 1};grid-row:${fr * 3 + r + 2};background:${t.c === 'X' ? GREY : PAL[t.c]}" data-f="${f}" data-r="${r}" data-c="${c}" class="${ctr ? 'ctr' : ''}" aria-label="Mặt ${f}, hàng ${r + 1}, cột ${c + 1}: ${t.c === 'X' ? 'chưa tô' : NAME[t.c]}"></button>`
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
          `<span class="${cnt[k] === 9 ? 'ok' : ''}"><i style="background:${PAL[k]}"></i>${cnt[k] || 0}/9</span>`
      )
      .join('') + (cnt.X ? `<span class="miss">Chưa tô: ${cnt.X}</span>` : '');
}

const PAD = [
  ['U', "U'", 'D', "D'", 'R', "R'", 'L', "L'", 'F', "F'", 'B', "B'"],
  ['P', 'T', 'y', "y'", 'z2'],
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
    setBanner('🏆', 'Giải xong khối của bé rồi!');
  } else if (cur) {
    const activeM = g.moving >= 0 ? g.movingM : cur.m;
    setMoveBanner(activeM, cur.tok, at + 1, g.flat.length);
    cube.highlightMove(activeM);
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
});

$('mCheck').onclick = () => {
  const r = relink(state);
  if (r.ok) {
    playStepDing();
    speakClip('mine_valid', STATIC_CLIPS.mine_valid);
    showMsg(true, '🎉 Khối của bé hợp lệ và giải được luôn! Bé bấm nút chỉ giải hoặc các nút dưới khối để xoay nhé!');
  } else {
    playOops();
    showMsg(false, r.msg);
  }
};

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
  if (b.dataset.m) {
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

/* ---------- Thanh chọn cách học, kiểu ký hiệu & tìm bước bằng hình ---------- */
function refreshStyleDisplay() {
  syncModeBars();
  renderPad();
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
function renderParentGuide() {
  const count8355 = STAR_IDS_8355.filter((id) => stars.has(id)).length;
  const count7 = STAR_IDS.filter((id) => stars.has(id)).length;
  const total = ALL_STAR_IDS.filter((id) => stars.has(id)).length;

  const progressHtml = `
    <div class="pguide-item">
      <span class="pday">⭐ Tiến độ</span>
      <div>
        <strong>Tổng cộng: ${total}/${ALL_STAR_IDS.length} ngôi sao</strong>
        <p>Siêu dễ 8-3-5-5: <strong>${count8355}/${STAR_IDS_8355.length}</strong> ⭐ · 7 Bước chuẩn & Trò chơi: <strong>${count7}/${STAR_IDS.length}</strong> ⭐</p>
      </div>
    </div>`;

  const easyHtml = PARENT_8355_NOTES.map(
    (item) => `<div class="pguide-item">
      <span class="pday" style="background:var(--orange-dark)">${esc(item.day)}</span>
      <div><strong>${esc(item.title)}</strong><p>${esc(item.desc)}</p></div>
    </div>`
  ).join('');

  const sevenHtml = PARENT_GUIDE.map(
    (item) => `<div class="pguide-item">
      <span class="pday">${esc(item.day)}</span>
      <div><strong>${esc(item.title)}</strong><p>${esc(item.desc)}</p></div>
    </div>`
  ).join('');

  $('parentList').innerHTML = progressHtml + easyHtml + sevenHtml;
}

function openParentModal() {
  resetArmed = false;
  renderParentGuide();
  $('bResetStars').textContent = '🗑️ Xóa sao để bé chơi lại từ đầu';
  $('bResetStars').classList.remove('danger-armed');
  $('parentModal').hidden = false;
  playClick();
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

$('bParent').onclick = openParentModal;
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
  awardStar(step.id, true);
};

$('bPlay').onclick = togglePlay;
$('bNext').onclick = () => {
  stopPlaying();
  cube.flush();
  moving = -1;
  stepPaused = idx < flat.length;
  next();
};
$('bPrev').onclick = () => {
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
    return;
  }
  if (e.target.closest('input,textarea') || isPanelSpecial() || step.mode === 'game') {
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
cube.init();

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
