/**
 * Ứng dụng chính: kết nối giao diện bé 7 tuổi, khối Rubik 3D, 7 bước kể chuyện,
 * mini-game luyện nhịp, chế độ tô màu khối của bé và bảng sao thưởng.
 */
import {
  FACES,
  FACE_LABELS,
  GREY,
  MOVE_INFO,
  NAME,
  STD,
  apply,
  cellPN,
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

try {
  if (localStorage.getItem(STORAGE_SOUND) === '0') setSoundEnabled(false);
  if (localStorage.getItem(STORAGE_SPEECH) === '0') setSpeechEnabled(false);
} catch {}

let state = solved();
let step = STEPS[1];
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

const confettiCanvas = $('confetti');

function saveStars() {
  try {
    localStorage.setItem(STORAGE_STARS, JSON.stringify([...stars]));
  } catch {}
}

function updateStarCounter() {
  const count = STAR_IDS.filter((id) => stars.has(id)).length;
  $('starCount').textContent = `${count}/${STAR_IDS.length}`;
}

function awardStar(id, showVictoryIfStep7 = false) {
  const isNew = !stars.has(id);
  stars.add(id);
  saveStars();
  updateStarCounter();
  renderTabs();
  renderStarBtn();
  if (isNew) {
    playFanfare();
    launchConfetti(confettiCanvas);
    if (!showVictoryIfStep7 || id !== '7') {
      speakClip('star_earned', STATIC_CLIPS.star_earned);
    }
  }
  if (showVictoryIfStep7 && id === '7') {
    openVictoryModal();
  }
}

function setBanner(move, subText) {
  if (!move) {
    $('cur').innerHTML = '';
    return;
  }
  $('cur').innerHTML = `<span class="cur-mv">${esc(move)}</span><small>${esc(subText || '')}</small>`;
}

const cube = new Rubik3D($('fig'), $('load'), {
  getState: () => state,
  getPalette: () => PAL,
  getMask: () => (step.free || step.mode === 'game' ? 0 : step.mask),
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

function stopPlaying() {
  playing = false;
  playRunId++;
  clearPlayTimer();
  stopSpeech();
}

function syncSpeechButtons(activeKey = getActiveSpeechKey()) {
  const bRead = $('bReadStep');
  if (bRead) {
    const on = activeKey === 'step-intro';
    bRead.classList.toggle('speaking', on);
    bRead.textContent = on ? '⏹️ Dừng đọc hướng dẫn' : '🔊 Nghe hướng dẫn bước này';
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
  $('tabs').innerHTML = STEPS.map((s) => {
    const hasStar = stars.has(s.id);
    const num = /^\d$/.test(s.id) ? `<b class="num">${s.id}</b>` : '';
    const starBadge = hasStar ? '<span class="st" aria-label="Đã đạt sao">⭐</span>' : '';
    return `<button role="tab" aria-selected="${s === step}" data-id="${s.id}">${num}<span class="em">${s.emoji}</span>${esc(s.tab)}${starBadge}</button>`;
  }).join('');
}

function renderStarBtn() {
  const btn = $('bStar');
  if (!btn) return;
  if (step.free || step.mode === 'game') {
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

function selectStep(s) {
  if (step && step.free) saveMine();
  if (step && step.mode === 'game') game.exit();
  stopPlaying();
  cube.flush();
  cube.highlightMove('');
  step = s;
  renderTabs();
  try {
    localStorage.setItem(STORAGE_TAB, s.id);
  } catch {}

  $('tTitle').textContent = `${s.emoji} ${s.title}`;
  $('tGoal').textContent = s.goal;
  $('tHow').innerHTML = s.how.map((t) => `<li>${esc(t)}</li>`).join('');
  $('tTip').textContent = s.tip || '';
  $('tTipBox').style.display = s.tip ? '' : 'none';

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
  selectCase(0);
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
  cube.paint();
  update();
}

function update() {
  if (!cas) return;
  const at = moving >= 0 ? moving : idx;
  const cur = flat[at];
  const curSeg = cur ? cur.si : -1;
  let ti = 0;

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
          const sub =
            tok === 'P'
              ? "R U R' U'"
              : tok === 'T'
                ? "F' U' F U"
                : MOVE_INFO[tok]
                  ? MOVE_INFO[tok].icon
                  : '';
          return `<button type="button" class="k ${cls}" data-jump="${first}" title="${esc(MOVE_INFO[tok]?.say || tok)}">${esc(tok)}${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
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
    $('finText').textContent = step.demo
      ? '🎉 Xong rồi! Bé bấm "⟲ Làm lại" hoặc chọn ký hiệu khác để xem tiếp nha!'
      : step.id === '7'
        ? '🏆 HOAN HÔ! Bé đã giải xong cả khối Rubik 3x3 rồi!'
        : '🎉 Giỏi quá! Bé đã xem xong tình huống này rồi!';
    cube.highlightMove('');
    setBanner('🎉', step.id === '7' ? 'Chiến thắng rồi!' : 'Hoàn thành tình huống!');
  } else if (cur) {
    const activeM = moving >= 0 ? movingM : cur.m;
    const info = MOVE_INFO[activeM] || { icon: '', short: '' };
    const hand = cur.tok === 'P' ? 'Tay Phải P · ' : cur.tok === 'T' ? 'Tay Trái T · ' : '';
    setBanner(activeM, `${hand}${info.icon} ${info.short} (${at + 1}/${flat.length})`);
    cube.highlightMove(activeM);
  } else {
    cube.highlightMove('');
    setBanner('', '');
  }

  $('bPlay').textContent = playing ? '❚❚ Dừng' : fin ? '↻ Xem lại' : '▶ Chạy';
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
      if (!silent && isSpeechEnabled()) {
        const doneId = step.id === '7' ? 'step7_done' : 'case_done';
        speakClip(doneId, STATIC_CLIPS[doneId]);
      }
      if (step.id === '7' && isSolved(state)) {
        awardStar('7', true);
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
    update();
    return;
  }
  if (idx >= flat.length) {
    selectCase(step.cases.indexOf(cas));
  }
  playing = true;
  update();
  playLoop();
}

/* ---------- Khối của bé: bảng màu, sơ đồ 6 mặt, bàn xoay ---------- */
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
    showMsg(true, '🎉 Khối của bé hợp lệ và giải được luôn! Bé dùng các nút dưới khối 3D để xoay theo nhé!');
  } else {
    playOops();
    showMsg(false, r.msg);
  }
};

$('mClear').onclick = () => {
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
};

const PAD = [
  ['U', "U'", 'D', "D'", 'R', "R'", 'L', "L'", 'F', "F'", 'B', "B'"],
  ['P', 'T', 'y', "y'", 'z2'],
];

$('pad').innerHTML =
  PAD[0].map((m) => `<button data-m="${m}" title="${esc(MOVE_INFO[m]?.say || m)}">${m}</button>`).join('') +
  '<hr>' +
  PAD[1]
    .map(
      (m) =>
        `<button data-m="${m}" class="${m === 'P' ? 'p' : m === 'T' ? 't' : ''}" title="${esc(MOVE_INFO[m]?.say || m)}">${m === 'P' ? '🖐️ P' : m === 'T' ? '🤚 T' : m}</button>`
    )
    .join('') +
  `<button class="wide" data-a="undo">↶ Quay lại</button><button class="wide" data-a="mix">🎲 Xáo trộn</button>`;

$('pad').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.m) {
    const tok = b.dataset.m;
    const ms = moves(tok);
    hist.push(ms);
    playClick();
    setBanner(tok, `${MOVE_INFO[tok]?.icon || ''} ${MOVE_INFO[tok]?.short || ''}`);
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
    const iv = ms.slice().reverse().map(invM);
    playClick();
    setBanner('↶', `Quay lại: ${iv.join(' ')}`);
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

/* ---------- Modals (không dùng alert/confirm/prompt) ---------- */
function renderParentGuide() {
  $('parentList').innerHTML = PARENT_GUIDE.map(
    (item) => `<div class="pguide-item">
      <span class="pday">${esc(item.day)}</span>
      <div><strong>${esc(item.title)}</strong><p>${esc(item.desc)}</p></div>
    </div>`
  ).join('');
}

function openParentModal() {
  resetArmed = false;
  $('bResetStars').textContent = '🗑️ Xóa sao để bé chơi lại từ đầu';
  $('bResetStars').classList.remove('danger-armed');
  $('parentModal').hidden = false;
  playClick();
}

function closeParentModal() {
  $('parentModal').hidden = true;
}

function openVictoryModal() {
  const count = STAR_IDS.filter((id) => stars.has(id)).length;
  $('victoryText').textContent = `Bé đã giải xong khối Rubik 3x3 và sưu tầm được ${count}/${STAR_IDS.length} ngôi sao lấp lánh!`;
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
  selectStep(STEPS.find((s) => s.id === 'm'));
};

/* ---------- Sự kiện chung ---------- */
$('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-id]');
  if (!b) return;
  playClick();
  selectStep(STEPS.find((s) => s.id === b.dataset.id));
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
  next();
};
$('bPrev').onclick = () => {
  stopPlaying();
  cube.flush();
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
  if (e.target.closest('input,textarea') || step.free || step.mode === 'game') return;
  if (e.key === ' ') {
    e.preventDefault();
    togglePlay();
  } else if (e.key === 'ArrowRight') {
    stopPlaying();
    cube.flush();
    next();
  } else if (e.key === 'ArrowLeft') {
    stopPlaying();
    cube.flush();
    prev();
  } else if (e.key === 'Home') {
    $('bStart').click();
  }
});

/* ---------- Khởi động ---------- */
onSpeechStateChange(syncSpeechButtons);
loadVoiceManifest();
renderPal();
renderParentGuide();
syncAudioBtns();
syncSpeechButtons('');
updateStarCounter();
cube.init();

let startId = 'n';
try {
  startId = localStorage.getItem(STORAGE_TAB) || 'n';
} catch {}
selectStep(STEPS.find((s) => s.id === startId) || STEPS[0]);
