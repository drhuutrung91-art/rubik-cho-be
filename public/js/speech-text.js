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
  welcome_pick: 'Chào bé yêu! Hôm nay bé muốn học từ đầu, chơi vuốt khối, hay giải khối trên tay nào?',
  hold_check_ok: 'Cầm chuẩn rồi! Giờ mình cùng bắt đầu xoay thật vui nhé!',
};

/**
 * Lời động viên & hướng dẫn mới cho các tính năng nâng cấp (đọc qua Web Speech API vi-VN).
 * Tách riêng khỏi STATIC_CLIPS để giữ nguyên 154 file MP3 cache trong public/audio/.
 */
export const EXTRA_SPEECH_LINES = {
  swipe_on: 'Bé thử đặt tay lên khối Rubik rồi vuốt nhẹ theo mũi tên vàng nhé!',
  swipe_off: 'Đã tắt chế độ tự vuốt. Giờ bé kéo nhẹ để xoay xem quanh khối nha!',
  swipe_ok: 'Giỏi quá bé ơi! Bé vuốt đúng hướng rồi!',
  swipe_oops: 'Ối nhầm hướng một xíu thôi! Bé nhìn mũi tên vàng rồi vuốt lại nha!',
  swipe_done: 'Tuyệt vời quá! Bé đã tự vuốt xong cả tình huống này rồi!',
  focus_on: 'Chế độ Bé tự học đã bật! Màn hình gọn gàng hơn để bé tập trung nhé!',
  focus_off: 'Đã hiện lại đầy đủ các nút cho bé và ba mẹ nhé!',
  practice_ready: 'Bài luyện tập sẵn sàng rồi! Bé thử tự xoay hoàn thành bước này nha!',
  practice_win: 'Hoan hô bé siêu quá! Con đã tự hoàn thành bước này rồi!',
  practice_solve: 'Mình đã tìm ra cách giải rồi nè bé! Bé xem từng nước rồi làm theo nhé!',
  rescue_open: 'Đừng lo nha bé! Con bấm các nước vừa lỡ xoay để mình chỉ cách quay lại nhé!',
  rescue_apply: 'Mình đang xoay ngược lại để cứu khối cho bé đây!',
  rescue_done: 'Đã gỡ xong rồi! Khối về đúng chỗ cũ, mình tiếp tục nha bé!',
  scan_open: 'Bé đưa từng mặt khối Rubik vào khung vuông rồi bấm chụp nhé!',
  scan_fail: 'Chưa mở được camera lúc này. Bé tô màu bằng tay vẫn siêu vui nha!',
  scan_ready: 'Quét đủ sáu mặt rồi! Bé bấm nút Tô vào Khối của bé nhé!',
  scan_applied: 'Đã tô xong sáu mặt từ camera! Bé kiểm tra lại rồi bấm chỉ giải nha!',
  quest_done: 'Hoan hô! Bé vừa hoàn thành một nhiệm vụ vui hôm nay rồi!',
  streak_up: 'Tuyệt vời quá bé ơi! Bé đã hoàn thành cả ba nhiệm vụ và tăng chuỗi ngày chăm chỉ rồi!',
  skin_changed: 'Khối Rubik vừa thay bộ áo mới xinh quá nè bé!',
  doctor_healthy: 'Khối Rubik của bé hoàn toàn khỏe mạnh, không bị lắp ngược đâu! Mình giải được ngay!',
  doctor_disassembled: 'Phát hiện khối có mảnh bị lắp ngược hoặc xoay lệch rồi! Bé xem hướng dẫn sửa nhẹ bằng tay nhé!',
  doctor_repaired: 'Đã sửa thử trên khối ảo thành công! Ba mẹ làm giống vậy trên khối thật là bé giải được ngay!',
};

const NOTATION_RULES = [
  [/\b3x3\b/gi, 'ba nhân ba'],
  [/(?<![\p{L}\p{N}])R['’]/gu, 'Rờ phẩy'],
  [/(?<![\p{L}\p{N}])R2(?![\p{L}\p{N}])/gu, 'Rờ hai vòng'],
  [/(?<![\p{L}\p{N}])R(?![\p{L}\p{N}])/gu, 'Rờ'],
  [/(?<![\p{L}\p{N}])L['’]/gu, 'Lờ phẩy'],
  [/(?<![\p{L}\p{N}])L2(?![\p{L}\p{N}])/gu, 'Lờ hai vòng'],
  [/(?<![\p{L}\p{N}])L(?![\p{L}\p{N}])/gu, 'Lờ'],
  [/(?<![\p{L}\p{N}])M['’]/gu, 'Mờ phẩy'],
  [/(?<![\p{L}\p{N}])M2(?![\p{L}\p{N}])/gu, 'Mờ hai vòng'],
  [/(?<![\p{L}\p{N}])M(?![\p{L}\p{N}])/gu, 'Mờ'],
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
