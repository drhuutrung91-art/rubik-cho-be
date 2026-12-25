/**
 * Mini-game vui nhộn cho bé 7 tuổi:
 *  1) Luyện Nhịp Thần Kỳ P (Tay Phải) và T (Tay Trái) — làm đủ 6 vòng khối tự về chỗ!
 *  2) Đố Vui Ký Hiệu — nhìn khối 3D xoay rồi đoán đúng nước đi.
 */
import { MOVE_INFO, isSolved, solved } from './cube-engine.js';
import { STATIC_CLIPS, moveClipId } from './speech-text.js';

const RHYTHMS = {
  P: {
    name: '🖐️ Nhịp Tay Phải P',
    color: 'p',
    seq: ['R', 'U', "R'", "U'"],
    labels: ['Lên', 'Qua trái', 'Xuống', 'Về phải'],
    pool: ['R', 'U', "R'", "U'"],
    extra: ['F', "D'"],
  },
  T: {
    name: '🤚 Nhịp Tay Trái T',
    color: 't',
    seq: ["F'", "U'", 'F', 'U'],
    labels: ['Trước trái', 'Trên phải', 'Trước về', 'Trên về'],
    pool: ["F'", "U'", 'F', 'U'],
    extra: ['R', "L'"],
  },
};

const QUIZ_MOVES = ['R', "R'", 'U', "U'", 'F', "F'", 'L', "L'", 'D', "D'"];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class MiniGameController {
  constructor(rootEl, hooks) {
    this.rootEl = rootEl;
    this.hooks = hooks;
    this.tab = 'rhythm';
    this.rhythmKey = 'P';
    this.challenge = false;
    this.rStep = 0;
    this.rCycle = 0;
    this.rMsg = '';
    this.rMsgOk = true;
    this.busy = false;
    this.active = false;

    this.qMove = 'R';
    this.qChoices = [];
    this.qStreak = 0;
    this.qAnswered = false;
    this.qFeedback = '';
    this.qOk = true;
    this.token = 0;
  }

  enter() {
    this.active = true;
    this.token++;
    this.resetRhythm(false);
    this.render();
  }

  exit() {
    this.active = false;
    this.token++;
    this.busy = false;
    this.hooks.setHighlight('');
  }

  resetRhythm(speakHint = true) {
    this.rStep = 0;
    this.rCycle = 0;
    this.rMsg = `Bé bấm nút đầu tiên của ${RHYTHMS[this.rhythmKey].name} nhé!`;
    this.rMsgOk = true;
    this.busy = false;
    this.hooks.setCubeState(solved());
    const nextMove = RHYTHMS[this.rhythmKey].seq[0];
    this.hooks.setHighlight(nextMove);
    this.hooks.setBanner(nextMove, `Bước 1/4 · ${MOVE_INFO[nextMove].short}`);
    if (speakHint) this.hooks.speak(this.rMsg);
  }

  startQuizRound() {
    const myToken = ++this.token;
    this.hooks.setCubeState(solved());
    this.qAnswered = false;
    this.qFeedback = 'Bé nhìn kỹ xem mặt nào đang xoay rồi chọn đáp án nhé!';
    this.qOk = true;
    this.qMove = QUIZ_MOVES[(Math.random() * QUIZ_MOVES.length) | 0];
    const others = shuffle(QUIZ_MOVES.filter((m) => m !== this.qMove)).slice(0, 3);
    this.qChoices = shuffle([this.qMove, ...others]);
    this.hooks.setHighlight(this.qMove);
    this.hooks.setBanner('?', 'Bé đoán xem đây là nước nào?');
    this.busy = true;
    this.render();
    setTimeout(() => {
      if (!this.active || this.token !== myToken) return;
      this.hooks.animMove(this.qMove, () => {
        if (!this.active || this.token !== myToken) return;
        this.busy = false;
        this.hooks.setHighlight('');
        this.render();
      });
    }, 280);
  }

  replayQuizMove() {
    if (this.busy) return;
    const myToken = ++this.token;
    this.hooks.setCubeState(solved());
    this.hooks.setHighlight(this.qMove);
    this.busy = true;
    this.render();
    setTimeout(() => {
      if (!this.active || this.token !== myToken) return;
      this.hooks.animMove(this.qMove, () => {
        if (!this.active || this.token !== myToken) return;
        this.busy = false;
        this.hooks.setHighlight('');
        this.render();
      });
    }, 180);
  }

  tapRhythmMove(move) {
    if (this.busy || this.rCycle >= 6) return;
    const r = RHYTHMS[this.rhythmKey];
    const expected = r.seq[this.rStep];
    if (move !== expected) {
      this.hooks.playOops();
      this.rMsg = `Suýt trúng rồi! Nút cần bấm là ${expected} (${MOVE_INFO[expected].short}) nha bé!`;
      this.rMsgOk = false;
      this.render();
      return;
    }

    const myToken = this.token;
    this.busy = true;
    this.rMsg = `Đúng rồi! ${MOVE_INFO[move].icon} ${MOVE_INFO[move].short}!`;
    this.rMsgOk = true;
    this.hooks.setBanner(move, `${MOVE_INFO[move].icon} ${MOVE_INFO[move].short}`);
    this.hooks.playClick();
    if (this.hooks.speakClip) {
      this.hooks.speakClip(moveClipId(move), MOVE_INFO[move].say);
    }
    this.hooks.animMove(move, () => {
      if (!this.active || this.token !== myToken) return;
      this.busy = false;
      this.rStep++;
      if (this.rStep >= 4) {
        this.rStep = 0;
        this.rCycle++;
        if (this.rCycle >= 6) {
          const ok = isSolved(this.hooks.getCubeState());
          this.hooks.setHighlight('');
          this.rMsg = ok
            ? '🎉 PHÉP MÀU THÀNH CÔNG! Đủ 6 vòng và khối đã tự về đẹp như mới!'
            : '🎉 Tuyệt vời! Bé đã hoàn thành 6 vòng nhịp thần kỳ!';
          this.hooks.setBanner('⭐', 'Thắng rồi! Giỏi quá!');
          this.hooks.playFanfare();
          this.hooks.confetti();
          this.hooks.awardStar();
          if (this.hooks.speakClip) {
            this.hooks.speakClip('game_win', STATIC_CLIPS.game_win);
          } else {
            this.hooks.speak('Tuyệt vời! Bé đã làm đủ 6 vòng và nhận ngôi sao trò chơi!');
          }
          this.render();
          return;
        }
        this.hooks.playStepDing();
        this.rMsg = `Xong vòng ${this.rCycle}/6 rồi! Còn ${6 - this.rCycle} vòng nữa là phép màu hiện ra!`;
      }
      const nxt = r.seq[this.rStep];
      this.hooks.setHighlight(nxt);
      this.render();
    });
  }

  answerQuiz(choice) {
    if (this.busy || this.qAnswered) return;
    this.qAnswered = true;
    const info = MOVE_INFO[this.qMove];
    if (choice === this.qMove) {
      this.qStreak++;
      this.qOk = true;
      this.hooks.setBanner(this.qMove, `${info.icon} ${info.short}`);
      if (this.qStreak === 5) {
        this.qFeedback = '🎉 Xuất sắc! Bé trả lời đúng 5 câu liên tiếp và nhận Ngôi Sao Trò Chơi ⭐!';
        this.hooks.playFanfare();
        this.hooks.confetti();
        this.hooks.awardStar();
        if (this.hooks.speakClip) {
          this.hooks.speakClip('game_win', STATIC_CLIPS.game_win);
        } else {
          this.hooks.speak('Xuất sắc! Bé trả lời đúng 5 câu liên tiếp!');
        }
      } else {
        this.qFeedback = `Đúng rồi! Đó là ${this.qMove} (${info.short})! Chuỗi đúng: ${this.qStreak}/5 ⭐`;
        this.hooks.playStepDing();
      }
    } else {
      this.qStreak = 0;
      this.qOk = false;
      this.hooks.playOops();
      this.hooks.setBanner(this.qMove, `${info.icon} ${info.short}`);
      this.qFeedback = `Chưa trúng rồi — đáp án đúng là ${this.qMove} (${info.short}). Bé thử câu khác nhé!`;
    }
    this.render();
  }

  render() {
    if (!this.active) return;
    const tabBar = `
      <div class="game-tabs" role="tablist">
        <button role="tab" data-gtab="rhythm" aria-selected="${this.tab === 'rhythm'}">🥁 Luyện Nhịp P / T</button>
        <button role="tab" data-gtab="quiz" aria-selected="${this.tab === 'quiz'}">🔎 Đố Vui Ký Hiệu</button>
      </div>`;

    if (this.tab === 'rhythm') {
      const r = RHYTHMS[this.rhythmKey];
      const btns = this.challenge ? [...r.pool, ...r.extra] : r.pool;
      const doneAll = this.rCycle >= 6;
      const tiles = r.seq
        .map((m, i) => {
          const isNow = !doneAll && i === this.rStep;
          const isDone = doneAll || i < this.rStep;
          return `<div class="rtile ${r.color} ${isNow ? 'now' : ''} ${isDone ? 'done' : ''}">
            <strong>${m}</strong>
            <span>${r.labels[i]}</span>
          </div>`;
        })
        .join('');
      const moveButtons = btns
        .map((m) => {
          const info = MOVE_INFO[m];
          const isHint = !doneAll && !this.challenge && m === r.seq[this.rStep];
          return `<button class="gbtn ${isHint ? 'hint' : ''}" data-rmove="${m}" ${this.busy || doneAll ? 'disabled' : ''}>
            <span class="gbtn-ic">${info.icon}</span>
            <strong>${m}</strong>
            <small>${info.short}</small>
          </button>`;
        })
        .join('');

      this.rootEl.innerHTML = `${tabBar}
        <div class="game-pick">
          <button data-rkey="P" aria-pressed="${this.rhythmKey === 'P'}">🖐️ Tay Phải P</button>
          <button data-rkey="T" aria-pressed="${this.rhythmKey === 'T'}">🤚 Tay Trái T</button>
          <button data-rchal="1" aria-pressed="${this.challenge}">${this.challenge ? '🔥 Đang thử thách' : '✨ Dễ hơn (gợi ý)'}</button>
        </div>
        <div class="rprogress">
          <span>Vòng phép màu: <strong>${this.rCycle} / 6</strong></span>
          <div class="rbar"><i style="width:${Math.min(100, (this.rCycle / 6) * 100)}%"></i></div>
        </div>
        <div class="rtiles">${tiles}</div>
        <div class="gbtns">${moveButtons}</div>
        <p class="msg ${this.rMsg ? (this.rMsgOk ? 'ok' : 'bad') : ''}">${this.rMsg}</p>
        <div class="row">
          <button class="go" data-rreset="1">${doneAll ? '🔄 Chơi lại 6 vòng mới' : '⟲ Làm lại từ đầu'}</button>
        </div>`;
    } else {
      const choicesHtml = this.qChoices
        .map((c) => {
          const info = MOVE_INFO[c];
          let cls = 'qbtn';
          if (this.qAnswered) {
            if (c === this.qMove) cls += ' right';
            else cls += ' faded';
          }
          return `<button class="${cls}" data-qans="${c}" ${this.busy || this.qAnswered ? 'disabled' : ''}>
            <strong>${c}</strong>
            <span>${info.icon} ${info.short}</span>
          </button>`;
        })
        .join('');

      this.rootEl.innerHTML = `${tabBar}
        <div class="rprogress">
          <span>Chuỗi đúng liên tiếp: <strong>${this.qStreak} / 5</strong> ⭐</span>
          <div class="rbar"><i style="width:${Math.min(100, (this.qStreak / 5) * 100)}%"></i></div>
        </div>
        <div class="qbtns">${choicesHtml}</div>
        <p class="msg ${this.qFeedback ? (this.qOk ? 'ok' : 'bad') : ''}">${this.qFeedback}</p>
        <div class="row">
          <button data-qreplay="1" ${this.busy ? 'disabled' : ''}>🔁 Xem lại nước xoay</button>
          <button class="go" data-qnext="1" ${this.busy ? 'disabled' : ''}>${this.qAnswered ? '➡️ Câu tiếp theo' : '🎲 Đổi câu khác'}</button>
        </div>`;
    }

    this.bindEvents();
  }

  bindEvents() {
    this.rootEl.querySelectorAll('[data-gtab]').forEach((b) => {
      b.onclick = () => {
        this.tab = b.dataset.gtab;
        this.hooks.playClick();
        if (this.tab === 'rhythm') {
          this.resetRhythm(false);
          this.render();
        } else {
          this.startQuizRound();
        }
      };
    });
    this.rootEl.querySelectorAll('[data-rkey]').forEach((b) => {
      b.onclick = () => {
        this.rhythmKey = b.dataset.rkey;
        this.hooks.playClick();
        this.resetRhythm(false);
        this.render();
      };
    });
    this.rootEl.querySelectorAll('[data-rchal]').forEach((b) => {
      b.onclick = () => {
        this.challenge = !this.challenge;
        this.hooks.playClick();
        this.render();
      };
    });
    this.rootEl.querySelectorAll('[data-rmove]').forEach((b) => {
      b.onclick = () => this.tapRhythmMove(b.dataset.rmove);
    });
    this.rootEl.querySelectorAll('[data-rreset]').forEach((b) => {
      b.onclick = () => {
        this.hooks.playClick();
        this.resetRhythm(false);
        this.render();
      };
    });
    this.rootEl.querySelectorAll('[data-qans]').forEach((b) => {
      b.onclick = () => this.answerQuiz(b.dataset.qans);
    });
    this.rootEl.querySelectorAll('[data-qreplay]').forEach((b) => {
      b.onclick = () => this.replayQuizMove();
    });
    this.rootEl.querySelectorAll('[data-qnext]').forEach((b) => {
      b.onclick = () => this.startQuizRound();
    });
  }
}
