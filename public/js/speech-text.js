/**
 * Chuẩn hoá văn bản tiếng Việt để đọc giọng cô giáo tự nhiên, không nuốt/hỏng chữ.
 * Pure ES module (không phụ thuộc DOM), dùng chung cho trình duyệt và script tạo MP3.
 */

export function moveClipId(m) {
  return 'mv_' + String(m).replace(/'/g, 'p');
}

export const STATIC_CLIPS = {
  welcome: 'Xin chào bé! Mình cùng học giải khối Rubik 3x3 thật vui nhé!',
  case_done: 'Giỏi quá! Bé đã xem xong tình huống này rồi!',
  step7_done: 'Hoan hô! Bé đã giải xong cả khối Rubik 3x3 rồi! Bé siêu quá!',
  star_earned: 'Tuyệt vời! Bé vừa nhận được một ngôi sao lấp lánh!',
  game_win: 'Xuất sắc quá! Bé đã chiến thắng trò chơi và nhận ngôi sao rồi!',
  mine_valid: 'Khối của bé hợp lệ và giải được luôn! Bé dùng các nút dưới khối để xoay theo nhé!',
  mine_solved: 'Ôi giỏi quá! Bé đã tự xoay hoàn thành cả khối Rubik rồi!',
  solver_ready: 'Mình tìm ra cách giải rồi nè bé! Mình cùng xoay từng bước thật chậm nhé!',
  wizard_intro: 'Bé ơi, con nhìn khối Rubik của mình rồi chọn hình giống nhất nhé!',
};

const NOTATION_RULES = [
  [/\b3x3\b/gi, 'ba nhân ba'],
  [/(?<![\p{L}\p{N}])R['’]/gu, 'Rờ phẩy'],
  [/(?<![\p{L}\p{N}])R2(?![\p{L}\p{N}])/gu, 'Rờ hai vòng'],
  [/(?<![\p{L}\p{N}])R(?![\p{L}\p{N}])/gu, 'Rờ'],
  [/(?<![\p{L}\p{N}])L['’]/gu, 'Lờ phẩy'],
  [/(?<![\p{L}\p{N}])L2(?![\p{L}\p{N}])/gu, 'Lờ hai vòng'],
  [/(?<![\p{L}\p{N}])L(?![\p{L}\p{N}])/gu, 'Lờ'],
  [/(?<![\p{L}\p{N}])U['’]/gu, 'U phẩy'],
  [/(?<![\p{L}\p{N}])U2(?![\p{L}\p{N}])/gu, 'U hai vòng'],
  [/(?<![\p{L}\p{N}])D['’]/gu, 'Đê phẩy'],
  [/(?<![\p{L}\p{N}])D2(?![\p{L}\p{N}])/gu, 'Đê hai vòng'],
  [/(?<![\p{L}\p{N}])D(?![\p{L}\p{N}])/gu, 'Đê'],
  [/(?<![\p{L}\p{N}])F['’]/gu, 'Ép phẩy'],
  [/(?<![\p{L}\p{N}])F2(?![\p{L}\p{N}])/gu, 'Ép hai vòng'],
  [/(?<![\p{L}\p{N}])F(?![\p{L}\p{N}])/gu, 'Ép'],
  [/(?<![\p{L}\p{N}])B['’]/gu, 'Bê phẩy'],
  [/(?<![\p{L}\p{N}])B2(?![\p{L}\p{N}])/gu, 'Bê hai vòng'],
  [/(?<![\p{L}\p{N}])B(?![\p{L}\p{N}])/gu, 'Bê'],
  [/(?<![\p{L}\p{N}])y['’]/gu, 'y phẩy'],
  [/(?<![\p{L}\p{N}])y2(?![\p{L}\p{N}])/gu, 'y hai vòng'],
  [/(?<![\p{L}\p{N}])z2(?![\p{L}\p{N}])/gu, 'lật ngược khối'],
  [/(?<![\p{L}\p{N}])P(?![\p{L}\p{N}])/gu, 'Pê'],
  [/(?<![\p{L}\p{N}])T(?![\p{L}\p{N}])/gu, 'Tê'],
];

export function normalizeSpeechText(input) {
  let s = String(input || '');
  // Xoá emoji và ký tự điều khiển hiển thị
  s = s.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, ' ');
  // Chuyển ký hiệu mũi tên, dấu phân cách sang nhịp đọc tự nhiên
  s = s
    .replace(/\s*→\s*/g, ', rồi ')
    .replace(/\s*·\s*/g, ', ')
    .replace(/&/g, ' và ')
    .replace(/(\d+)\s*\/\s*(\d+)/g, '$1 trên $2')
    .replace(/[–—]/g, ', ')
    .replace(/×/g, ' lần ')
    .replace(/[‹›⟲▶❚❚↶]/g, ' ')
    .replace(/[“”"]/g, ' ')
    .replace(/[()]/g, ', ');

  for (const [re, rep] of NOTATION_RULES) {
    s = s.replace(re, rep);
  }

  // Xoá dấu nháy đơn lẻ còn sót (ví dụ "( ' )") và gạch nối giữa hai từ
  s = s
    .replace(/['’]/g, ' ')
    .replace(/(?<=\p{L})-(?=\p{L})/gu, ' ');

  // Làm sạch khoảng trắng & dấu câu trùng
  s = s
    .replace(/\s+/g, ' ')
    .replace(/\s*([,.;!?])\s*/g, '$1 ')
    .replace(/([!?])\s*\./g, '$1 ')
    .replace(/,\s*(?=[,.;!?])/g, '')
    .replace(/\.\s*\./g, '.')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.;:]+/, '')
    .trim();

  return s;
}

export function buildVoiceItems(STEPS, MOVE_INFO) {
  const items = [];
  const push = (id, raw) => {
    const text = normalizeSpeechText(raw);
    if (text) items.push({ id, raw, text });
  };

  for (const [id, raw] of Object.entries(STATIC_CLIPS)) {
    push(id, raw);
  }

  for (const [m, info] of Object.entries(MOVE_INFO)) {
    if (info && info.say) push(moveClipId(m), info.say);
  }

  for (const s of STEPS) {
    push(`step_${s.id}_intro`, `${s.title}. ${s.goal}. Cách làm như sau: ${s.how.join('. ')}`);
    if (s.tip) {
      push(`step_${s.id}_tip`, `Mẹo nhỏ cho bé: ${s.tip}`);
    }
    if (Array.isArray(s.cases)) {
      s.cases.forEach((cas, ci) => {
        if (!Array.isArray(cas.segs)) return;
        cas.segs.forEach(([, note], si) => {
          push(`seg_${s.id}_${ci}_${si}`, note);
        });
      });
    }
  }

  return items;
}
