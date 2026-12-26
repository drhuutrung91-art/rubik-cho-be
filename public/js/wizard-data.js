/**
 * Cây hỏi–đáp trực quan 6 bước giúp bé 7 tuổi tự nhận diện trạng thái khối Rubik
 * và nhảy thẳng tới đúng bài học / tình huống phù hợp (7 bước hoặc 8355).
 * Tất cả hình minh hoạ là inline SVG gọn nhẹ, không dùng tài nguyên ngoài.
 */

const C = {
  Y: '#ffd500',
  W: '#ffffff',
  G: '#00a859',
  B: '#146ef5',
  O: '#ff6d00',
  R: '#e5253f',
  X: '#64748b',
  K: '#f97316',
};

function svgGrid(cells, ring = '') {
  // cells: chuỗi 9 ký tự theo hàng từ trái→phải, trên→dưới (màu trong C)
  const rects = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const ch = cells[r * 3 + c] || 'X';
      const fill = C[ch] || C.X;
      const stroke = ch === 'W' ? '#cbd5e1' : '#1e293b';
      rects.push(
        `<rect x="${11 + c * 20}" y="${11 + r * 20}" width="18" height="18" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`
      );
    }
  }
  const extra =
    ring === 'keyhole'
      ? '<rect x="50" y="50" width="20" height="20" rx="5" fill="none" stroke="#ff6d00" stroke-width="3" stroke-dasharray="4 2"/>'
      : ring === 'star'
        ? '<circle cx="67" cy="14" r="7" fill="#fff7ed" stroke="#f59e0b" stroke-width="2"/><text x="67" y="18" text-anchor="middle" font-size="10" font-weight="700" fill="#d97706">✓</text>'
        : '';
  return `<svg viewBox="0 0 80 80" width="80" height="80" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true"><rect x="6" y="6" width="68" height="68" rx="10" fill="#1e293b"/>${rects.join('')}${extra}</svg>`;
}

function svgLayers(rows, keyhole = false, arrow = '') {
  // rows: 3 chuỗi 3 ký tự từ tầng trên xuống tầng dưới (mặt trước khối Rubik)
  const rects = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const ch = rows[r][c] || 'X';
      const fill = C[ch] || C.X;
      const stroke = ch === 'W' ? '#cbd5e1' : '#1e293b';
      const isHole = keyhole && r === 2 && c === 2;
      rects.push(
        `<rect x="${11 + c * 20}" y="${11 + r * 20}" width="18" height="18" rx="4" fill="${isHole ? '#334155' : fill}" stroke="${isHole ? '#ff9f1c' : stroke}" stroke-width="${isHole ? '2.5' : '1.5'}"${isHole ? ' stroke-dasharray="3 2"' : ''}/>`
      );
      if (isHole) {
        rects.push(`<text x="60" y="64" text-anchor="middle" font-size="12" font-weight="700" fill="#ffd166">?</text>`);
      }
    }
  }
  const arr =
    arrow === 'right'
      ? '<path d="M40 22 L58 22 L58 34" fill="none" stroke="#ffd500" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><polygon points="58,40 52,31 64,31" fill="#ffd500"/>'
      : arrow === 'left'
        ? '<path d="M40 22 L22 22 L22 34" fill="none" stroke="#ffd500" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><polygon points="22,40 16,31 28,31" fill="#ffd500"/>'
        : arrow === 'up'
          ? '<path d="M60 44 L60 22" fill="none" stroke="#ffd500" stroke-width="4" stroke-linecap="round"/><polygon points="60,16 54,25 66,25" fill="#ffd500"/>'
          : '';
  return `<svg viewBox="0 0 80 80" width="80" height="80" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true"><rect x="6" y="6" width="68" height="68" rx="10" fill="#1e293b"/>${rects.join('')}${arr}</svg>`;
}

export const WIZARD_NODES = {
  start: {
    id: 'start',
    question: 'Bé ơi, khối Rubik của con đang giống hình nào nhất nè?',
    hint: 'Con cầm khối sao cho tâm Vàng ở trên, tâm Trắng ở dưới rồi chọn nhé!',
    options: [
      {
        label: 'Tầng đáy Trắng chưa xong',
        desc: 'Bé đang xếp Hoa Cúc, Dấu Cộng Trắng hoặc 4 góc Trắng.',
        svg: svgLayers(['XXX', 'XGX', 'XWX']),
        nextNodeId: 'white',
      },
      {
        label: 'Xong đáy Trắng, đang xây tầng 2',
        desc: 'Dấu cộng và mặt Trắng ổn rồi, còn mấy viên cạnh tầng giữa.',
        svg: svgLayers(['XXX', 'XGX', 'WWW']),
        nextNodeId: 'middle',
      },
      {
        label: 'Xong 2 tầng, chưa có Cộng Vàng',
        desc: 'Hai tầng dưới đẹp lắm rồi, mặt trên mới có chấm/chữ L/đường thẳng.',
        svg: svgGrid('XXXXYXXXX'),
        nextNodeId: 'yellow-cross',
      },
      {
        label: 'Có Cộng Vàng, cạnh hoặc góc chưa khớp',
        desc: 'Đã thấy dấu cộng vàng nhưng cạnh bên hoặc góc vàng chưa đứng đúng nhà.',
        svg: svgGrid('XYXYYYXYX'),
        nextNodeId: 'yellow-corners',
      },
      {
        label: '4 góc đúng phòng rồi, sắp thắng!',
        desc: 'Chỉ còn xoay các góc vàng ngửa lên trời bằng nhịp P + D là xong!',
        svg: svgGrid('YYYYYYYYY', 'star'),
        nextNodeId: 'yellow-finish',
      },
    ],
  },

  white: {
    id: 'white',
    question: 'Ở mặt Trắng dưới đáy, bé đang dừng ở đâu rồi?',
    hint: 'Chọn hình giống khối của con để mở đúng bài học ngay nha!',
    options: [
      {
        label: 'Hoa Cúc nở đủ 4 cánh',
        desc: 'Có 4 cánh trắng quanh tâm vàng, sẵn sàng thả xuống đáy.',
        svg: svgGrid('XWXWYWXWX'),
        target: { method: '7step', stepId: '1', caseIdx: 0 },
      },
      {
        label: 'Thiếu 1 cánh Hoa Cúc ở giữa',
        desc: 'Mới có 3 cánh trên tâm vàng, 1 cánh đang trốn ở tầng giữa.',
        svg: svgGrid('XWXWYXXXX'),
        target: { method: '7step', stepId: '1', caseIdx: 1 },
      },
      {
        label: 'Có Dấu Cộng, muốn thử Cổng 8355',
        desc: 'Chừa trống 1 góc trước–phải dưới đáy làm Cổng Thang Máy lắp tầng 2 siêu nhanh!',
        svg: svgLayers(['XXX', 'XGX', 'WWX'], true),
        target: { method: '8355', stepId: 'e1', caseIdx: 1 },
      },
      {
        label: 'Có Dấu Cộng, lắp đủ 4 góc Trắng',
        desc: 'Đưa 4 bạn góc trắng về nhà bằng nhịp Tay Phải P (7 bước).',
        svg: svgLayers(['XXW', 'XGX', 'WWX']),
        target: { method: '7step', stepId: '2', caseIdx: 0 },
      },
    ],
  },

  middle: {
    id: 'middle',
    question: 'Tầng giữa của con đang cần lắp thế nào?',
    hint: 'Bé nhìn xem góc trước–phải dưới đáy có đang chừa trống không nhé!',
    options: [
      {
        label: 'Chừa góc trống · mở cửa phải (3 nước)',
        desc: "Cách 8355 siêu nhanh: R · U' · R' khi cạnh ở trên–trước.",
        svg: svgLayers(['XOX', 'XGX', 'GGX'], true, 'right'),
        target: { method: '8355', stepId: 'e2', caseIdx: 0 },
      },
      {
        label: 'Chừa góc trống · mở cửa trước (3 nước)',
        desc: "Cách 8355 siêu nhanh: F' · U · F khi cạnh ở trên–phải.",
        svg: svgLayers(['XXG', 'XGX', 'GGX'], true, 'right'),
        target: { method: '8355', stepId: 'e2', caseIdx: 1 },
      },
      {
        label: 'Đủ 4 góc Trắng · đưa cạnh sang PHẢI',
        desc: "Cách 7 bước: không cần xoay khối — U · R · U' · R' · U' · F' · U · F.",
        svg: svgLayers(['XGX', 'XGX', 'GGG'], false, 'right'),
        target: { method: '7step', stepId: '3', caseIdx: 0 },
      },
      {
        label: 'Đủ 4 góc Trắng · đưa cạnh sang TRÁI',
        desc: "Cách 7 bước: không cần xoay khối — U' · L' · U · L · U · F · U' · F'.",
        svg: svgLayers(['XGX', 'XGX', 'GGG'], false, 'left'),
        target: { method: '7step', stepId: '3', caseIdx: 1 },
      },
    ],
  },

  'yellow-cross': {
    id: 'yellow-cross',
    question: 'Nhìn thẳng từ trên xuống, mặt Vàng đang có hình gì?',
    hint: 'Bé chỉ cần để ý ô tâm và 4 ô cạnh màu vàng thôi nha (bỏ qua 4 góc).',
    options: [
      {
        label: 'Chỉ có 1 chấm vàng ở giữa',
        desc: "Hạt giống nhỏ xinh → đọc F · P · F' sẽ nảy mầm chữ L!",
        svg: svgGrid('XXXXYXXXX'),
        target: { method: '7step', stepId: '4', caseIdx: 0 },
      },
      {
        label: 'Hình chữ L vàng',
        desc: "Đặt chữ L ở góc sau–trái, làm F · P · F' ra đường ngang.",
        svg: svgGrid('XYXYYXXXX'),
        target: { method: '7step', stepId: '4', caseIdx: 1 },
      },
      {
        label: 'Đường ngang màu vàng',
        desc: "Để đường vàng nằm ngang, làm F · P · F' 1 lần là xong!",
        svg: svgGrid('XXXYYYXXX'),
        target: { method: '7step', stepId: '4', caseIdx: 2 },
      },
      {
        label: 'Còn 1 cạnh tầng giữa + Cộng Vàng',
        desc: 'Kiểu 8355: lấp nốt cạnh cuối bằng U · P · T rồi vẽ dấu cộng!',
        svg: svgLayers(['XGX', 'GGX', 'GGG'], false, 'up'),
        target: { method: '8355', stepId: 'e3', caseIdx: 0 },
      },
    ],
  },

  'yellow-corners': {
    id: 'yellow-corners',
    question: 'Cạnh dấu cộng vàng khớp màu chưa? Và có mấy góc đúng phòng?',
    hint: 'Khớp 4 cạnh dấu cộng trước (Bước 5), rồi mới đưa 4 góc về đúng phòng (Bước 6) nha!',
    options: [
      {
        label: '2 cạnh kề nhau trùng màu (Bước 5)',
        desc: 'Đặt 2 cạnh trùng màu ở Sau–Phải rồi làm Sune + U để khớp cả 4!',
        svg: svgGrid('XYXYYYXYO'),
        target: { method: '7step', stepId: '5', caseIdx: 0 },
      },
      {
        label: '2 cạnh đối diện trùng màu (Bước 5)',
        desc: 'Làm Sune + U một lần để đổi thành 2 cạnh kề nhau rồi làm tiếp nha.',
        svg: svgGrid('XYBYYYXYG'),
        target: { method: '7step', stepId: '5', caseIdx: 1 },
      },
      {
        label: '4 cạnh khớp rồi · đúng 1 góc (Bước 6)',
        desc: 'Giữ góc đúng ở trên–trước–phải rồi đổi vòng 3 góc còn lại.',
        svg: svgGrid('XYXYYYXYO', 'star'),
        target: { method: '7step', stepId: '6', caseIdx: 0 },
      },
      {
        label: '4 cạnh khớp rồi · chưa góc nào đúng (Bước 6)',
        desc: 'Cứ làm công thức đổi vòng 1 lần bất kỳ rồi tìm lại góc đúng nhé.',
        svg: svgGrid('RYBYYYGXO'),
        target: { method: '7step', stepId: '6', caseIdx: 3 },
      },
      {
        label: 'Thang Máy 8355 → góc sau–phải',
        desc: "Hạ thang máy R' · D' · R, xoay U rồi đẩy bạn lên phòng sau–phải.",
        svg: svgGrid('XYBYYYXYG', 'keyhole'),
        target: { method: '8355', stepId: 'e4', caseIdx: 0 },
      },
      {
        label: 'Thang Máy 8355 → góc trước–trái',
        desc: "Hạ thang máy R' · D' · R, xoay U' rồi đẩy bạn lên phòng trước–trái.",
        svg: svgGrid('XYXYYYRYG', 'keyhole'),
        target: { method: '8355', stepId: 'e4', caseIdx: 1 },
      },
    ],
  },

  'yellow-finish': {
    id: 'yellow-finish',
    question: 'Sắp chiến thắng rồi! Mặt trên của bé có mấy góc màu vàng?',
    hint: 'Lật úp khối rồi lặp P + D đủ 4 góc — đừng dừng giữa chừng là thắng ngay!',
    options: [
      {
        label: 'Có 1 góc vàng ngửa lên trời',
        desc: 'Lật úp z2 rồi dùng nhịp Tay Phải P + gạt đáy D để về đích!',
        svg: svgGrid('XYXYYYYYX'),
        target: { method: '7step', stepId: '7', caseIdx: 0 },
      },
      {
        label: 'Có 2 góc vàng cạnh nhau',
        desc: 'Bình tĩnh xoay lần lượt từng góc vàng xuống đất bằng P + D.',
        svg: svgGrid('YYYXYXYYX'),
        target: { method: '7step', stepId: '7', caseIdx: 2 },
      },
      {
        label: 'Chưa có góc vàng nào ở trên',
        desc: 'Không sao đâu bé! Làm đều nhịp P + D đủ 4 góc là chiến thắng ngay.',
        svg: svgGrid('XYXYYYXYX'),
        target: { method: '7step', stepId: '7', caseIdx: 1 },
      },
      {
        label: 'Có 2 góc vàng chéo nhau',
        desc: 'Chỉ cần P + D lần lượt qua 4 góc là cả khối sáng bóng hoàn chỉnh!',
        svg: svgGrid('YYXYYYXYX', 'star'),
        target: { method: '7step', stepId: '7', caseIdx: 3 },
      },
    ],
  },
};
