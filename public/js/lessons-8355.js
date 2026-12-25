/**
 * Phương pháp 8355 ("Cổng Thang Máy") siêu dễ thương, câu chữ đời thường cho bé 7 tuổi.
 * Giữ nguyên toàn bộ chuỗi nước xoay toán học; lời hướng dẫn không dùng ký hiệu khó hiểu.
 */
import { counts5, inv, twistSeq } from './cube-engine.js';
import { A, S, Y13 } from './lessons.js';

const COMM_UBR = "R' D' R U R' D R U'";
const COMM_UFL = "R' D' R U' R' D R U";
const COMM_UBL = "R' D' R U2 R' D R U2";

// Khởi tạo trạng thái có Dấu Cộng Trắng + 3 góc trắng xong,
// chừa trống ô cửa dưới bên phải làm Cổng Thang Máy.
const BASE_KEYHOLE = `${Y13} ${COMM_UBR}`;

function buildTwistSegs(counts) {
  const segs = [
    [
      'z2',
      'Lật úp cả khối lại nè! Vàng xuống đất, Trắng lên trời. Bé chỉ nhìn góc dưới bên phải thôi nhé.',
    ],
  ];
  counts.forEach((n, i) => {
    if (n) {
      segs.push([
        Array(n).fill('P').join(' '),
        `Góc này chưa thấy màu vàng úp xuống → bé làm nhịp Tay Phải ${n} lần để xoay vàng xuống nhé.${
          i === 0 ? ' Phía trên trông hơi rối cũng đừng lo — xong góc cuối là đẹp ngay!' : ''
        }`,
      ]);
    }
    const skip = n ? '' : 'Góc này có vàng úp sẵn rồi, thích quá → bỏ qua luôn! ';
    segs.push([
      'D',
      skip +
        (i < 3
          ? 'Chỉ xoay tầng đáy sang phải thôi nha, đừng quay cả khối, để đón bạn góc tiếp theo.'
          : 'Xoay tầng đáy lần cuối cho thẳng hàng. Kỳ diệu chưa — cả khối khớp đẹp rồi nè!'),
    ]);
  });
  segs.push(['z2', 'Lật lại nào: cả khối Rubik đã sáng rực hoàn thành rồi! Bé giỏi quá!']);
  return segs;
}

export const STAR_IDS_8355 = ['e0', 'e1', 'e2', 'e3', 'e4'];

export const STEPS_8355 = [
  {
    id: 'e0',
    emoji: '🧸',
    tab: 'Cổng Thang Máy',
    shortTitle: 'Làm quen',
    title: 'Làm quen · Cổng Thang Máy Thần Kỳ',
    goal: 'Chỉ cần nhớ 1 nhịp Tay Phải (Lên – Qua – Xuống – Về) và 1 ô cửa trống làm thang máy siêu nhanh!',
    how: [
      'Cách chơi 8-3-5-5 siêu vui: xếp 8 miếng tầng đáy (chừa trống 1 góc làm Cổng Thang Máy), rồi 3 miếng tầng giữa, rồi 5 miếng cuối!',
      'Bé chỉ cần tập thuộc 1 nhịp Tay Phải: Phải lên – Trên sang trái – Phải xuống – Trên sang phải.',
      'Ô cửa trống ở góc dưới bên phải chính là thang máy thần kỳ giúp bé thả miếng vào cực nhanh!',
    ],
    demo: true,
    Y: '',
    mask: 0,
    cases: [
      {
        name: 'Nhịp Tay Phải (Lên–Qua–Xuống–Về)',
        segs: [
          ['P', '1 nhịp Tay Phải gồm 4 bước: Phải lên, Trên sang trái, Phải xuống, Trên sang phải. Bé đếm theo nha!'],
        ],
      },
      {
        name: 'Cửa 3 bước bên phải',
        setup: inv("R U' R'"),
        segs: [
          ['R', 'Mở cửa bên phải đẩy lên nè!'],
          ["U'", 'Gạt tầng trên sang phải để đẩy bạn ấy vào khe.'],
          ["R'", 'Đóng cửa bên phải xuống — xong gọn chỉ trong 3 bước!'],
        ],
      },
      {
        name: 'Cửa 3 bước phía trước',
        setup: inv("F' U F"),
        segs: [
          ["F'", 'Mở cửa mặt trước xoay sang trái nè!'],
          ['U', 'Gạt tầng trên sang trái cho bạn ấy trượt vào khe.'],
          ['F', 'Đóng cửa mặt trước lại — nhanh ơi là nhanh!'],
        ],
      },
      {
        name: 'Phép màu làm 6 lần',
        segs: Array.from({ length: 6 }, (_, i) => [
          'P',
          i < 5
            ? `Nhịp Tay Phải — lần ${i + 1}/6. Khối đang nhảy múa nè!`
            : 'Lần 6/6: Ôi kỳ diệu chưa! Khối tự quay về nguyên vẹn như lúc đầu luôn!',
        ]),
      },
    ],
    tip: 'Mẹo vui: nhớ “Chừa trống 1 góc dưới bên phải” để làm Cổng Thang Máy đón bạn cạnh nhé!',
  },
  {
    id: 'e1',
    emoji: '🌼',
    tab: 'Chặng 8',
    shortTitle: 'Chặng 8',
    title: 'Chặng 8 · Dấu Cộng Trắng & 3 Góc Trắng',
    goal: 'Xếp Dấu Cộng Trắng và đưa 3 bạn góc trắng về nhà, chừa trống góc dưới bên phải làm Cổng Thang Máy!',
    how: [
      'Tìm 4 cánh trắng trồng quanh tâm vàng thành bông Hoa Cúc, rồi lật từng cánh xuống đáy thành Dấu Cộng Trắng.',
      'Dùng nhịp Tay Phải thả 3 bạn góc trắng về 3 phòng; riêng ô cửa dưới bên phải bé nhớ chừa trống nha!',
      'Mẹo hay: xoay tầng đáy đưa phòng trống sang ô cửa đó, làm nhịp Tay Phải tới khi xong, rồi xoay trả lại.',
    ],
    Y: Y13,
    mask: 7,
    cases: [
      {
        name: 'Thả cánh hoa cúc cuối cùng',
        setup: `${BASE_KEYHOLE} ${inv('U F2')}`,
        segs: [
          ['U', 'Còn 1 cánh trắng ở trên nè! Gạt tầng trên sang trái cho trùng màu tâm xanh lá.'],
          ['F2', 'Xoay mặt trước nửa vòng thả xuống đáy — xong Dấu Cộng Trắng và vẫn chừa trống Cổng Thang Máy!'],
        ],
      },
      {
        name: 'Góc trắng nhìn phải (1 nhịp)',
        setup: `${BASE_KEYHOLE} ${inv("D P D'")}`,
        segs: [
          ['D', 'Màu trắng đang nhìn sang phải! Xoay tầng đáy sang phải để đưa phòng trống sang ô cửa bên phải.'],
          ['P', 'Làm đúng 1 nhịp Tay Phải — bạn ấy nhảy tọt vào nhà ngay!'],
          ["D'", 'Xoay tầng đáy trả về chỗ cũ. Đủ 3 góc trắng, ô cửa vẫn mở sẵn!'],
        ],
      },
      {
        name: 'Góc trắng nhìn lên (3 nhịp)',
        setup: `${BASE_KEYHOLE} ${inv("D P P P D'")}`,
        segs: [
          ['D', 'Màu trắng nhìn thẳng lên trời → cần 3 nhịp! Xoay tầng đáy sang phải để mở phòng trống.'],
          ['P', 'Nhịp Tay Phải thứ 1 trên 3 nè!'],
          ['P', 'Nhịp Tay Phải thứ 2 trên 3 nè!'],
          ['P', 'Nhịp Tay Phải thứ 3 trên 3 — Ting! Bạn góc ngồi ngoan rồi!'],
          ["D'", 'Xoay tầng đáy trả về chỗ cũ, vẫn giữ trống Cổng Thang Máy.'],
        ],
      },
      {
        name: 'Góc trắng nhìn bé (5 nhịp)',
        setup: `${BASE_KEYHOLE} ${inv("D' P P P P P D")}`,
        segs: [
          ["D'", 'Màu trắng nhìn thẳng vào bé → cần 5 nhịp! Xoay tầng đáy sang trái để đưa phòng trống ra trước.'],
          ['P', 'Nhịp thứ 1 trên 5!'],
          ['P', 'Nhịp thứ 2 trên 5!'],
          ['P', 'Nhịp thứ 3 trên 5!'],
          ['P', 'Nhịp thứ 4 trên 5!'],
          ['P', 'Nhịp thứ 5 trên 5 — Xong rồi, bé quá siêu luôn!'],
          ['D', 'Xoay tầng đáy trả về chỗ cũ. 3 góc đã kín, Cổng Thang Máy sẵn sàng!'],
        ],
      },
      {
        name: 'Mở ô cửa trống khi đã kín',
        setup: Y13,
        segs: [
          ['P', 'Cả 4 góc trắng kín hết rồi! Bé làm 1 nhịp Tay Phải để đẩy 1 bạn lên trên, mở lại Cổng Thang Máy nhé!'],
        ],
      },
    ],
    tip: 'Bé nhìn góc dưới bên phải bị tô xám nhé — đó chính là ô cửa trống thần kỳ cho chặng sau đấy!',
  },
  {
    id: 'e2',
    emoji: '🚪',
    tab: 'Chặng 3',
    shortTitle: 'Chặng 3',
    title: 'Chặng 3 · Lắp Tầng Giữa Chỉ 3 Bước!',
    goal: 'Nhờ ô cửa trống đang mở, bé thả các bạn cạnh tầng giữa vào nhà siêu nhanh chỉ sau đúng 3 bước!',
    how: [
      'Đặt ô cửa trống nằm ngay dưới khe tầng giữa bé muốn lắp.',
      'Nếu bạn cạnh đứng phía trước (màu trước khớp tâm phải) → dùng Cửa 3 bước bên phải: Mở lên – Đẩy vào – Đóng xuống.',
      'Nếu bạn cạnh đứng bên phải (màu phải khớp tâm trước) → dùng Cửa 3 bước phía trước: Mở cửa – Trượt vào – Đóng lại.',
      'Muốn lắp khe khác, bé quay cả khối rồi xoay tầng đáy cho ô cửa trống trượt tới ngay dưới khe đó!',
    ],
    Y: Y13,
    mask: 8,
    cases: [
      {
        name: 'Cửa 3 bước bên phải',
        setup: `${BASE_KEYHOLE} ${inv("R U' R'")}`,
        segs: [
          ['R', 'Bạn xanh lá cam khớp tâm bên phải. Mở cửa bên phải đẩy lên nào!'],
          ["U'", 'Gạt tầng trên sang phải để đưa bạn ấy vào khe.'],
          ["R'", 'Đóng cửa bên phải xuống — Bụp! Vào đúng nhà chỉ sau 3 bước!'],
        ],
      },
      {
        name: 'Cửa 3 bước phía trước',
        setup: `${BASE_KEYHOLE} ${inv("F' U F")}`,
        segs: [
          ["F'", 'Bạn xanh lá cam khớp tâm phía trước. Mở cửa mặt trước sang trái ra đón!'],
          ['U', 'Gạt tầng trên sang trái cho bạn ấy trượt nhẹ qua khe cửa.'],
          ['F', 'Đóng cửa mặt trước lại — chỉ 3 bước là xong, thích quá!'],
        ],
      },
      {
        name: 'Trượt ô cửa sang khe khác',
        setup: `${BASE_KEYHOLE} ${inv("y' D' R U' R' D y")}`,
        segs: [
          ["y'", 'Khe trước bên trái còn trống! Quay cả khối sang phải để đưa khe đó ra trước.'],
          ["D'", 'Xoay tầng đáy sang trái để ô cửa trống trượt tới ngay dưới khe mới.'],
          ["R U' R'", 'Thả bạn xanh lá đỏ vào khe bằng Cửa 3 bước bên phải!'],
          ['D', 'Xoay tầng đáy sang phải đưa ô cửa trống về chỗ cũ.'],
          ['y', 'Quay khối về lại mặt xanh lá phía trước. Đẹp mê ly luôn!'],
        ],
      },
      {
        name: 'Đẩy bạn bị ngược ra rồi lắp lại',
        setup: `${BASE_KEYHOLE} ${inv("R U' R' U F' U F")}`,
        segs: [
          ["R U' R'", 'Bạn xanh lá cam đang ngồi ngược chiều. Dùng Cửa 3 bước bên phải mời bạn ấy lên tầng trên!'],
          ['U', 'Gạt tầng trên sang trái cho bạn ấy đứng đúng tâm phía trước.'],
          ["F' U F", 'Lần này dùng Cửa 3 bước phía trước — bạn ấy ngồi ngay ngắn đúng màu rồi!'],
        ],
      },
    ],
    tip: 'Hay quá phải không bé? Chừa 1 ô cửa trống giúp xây tầng giữa nhanh gấp đôi mà chẳng cần nhớ nhiều!',
  },
  {
    id: 'e3',
    emoji: '➕',
    tab: 'Chặng 5 Cạnh',
    shortTitle: 'Chặng 5 Cạnh',
    title: 'Chặng 5 Cạnh · Cạnh Cuối & Dấu Cộng Vàng',
    goal: 'Lắp nốt bạn cạnh tầng giữa cuối cùng rồi thắp sáng Dấu Cộng Vàng trên nóc nhà!',
    how: [
      'Đưa bạn cạnh cuối cùng vào khe tầng giữa bằng nhịp Gạt tầng trên – Tay Phải – Tay Trái.',
      'Sau đó đọc câu thần chú ngắn: Mở mặt trước – Nhịp Tay Phải – Đóng mặt trước!',
      'Từ Chấm vàng → Chữ L (để góc sau bên trái) → Đường ngang (để nằm ngang trước mắt) → Dấu Cộng Vàng!',
    ],
    Y: S,
    mask: 4,
    cases: [
      {
        name: 'Cạnh cuối và Dấu Cộng Vàng',
        setup: `${S} ${inv(`U P T ${A}`)}`,
        segs: [
          ['U P T', 'Lắp nốt bạn xanh lá cam cuối cùng: Gạt trên – Tay Phải – Tay Trái!'],
          [A, 'Trên nóc đang có đường ngang vàng rồi! Mở trước – Tay Phải – Đóng trước là hiện Dấu Cộng Vàng ngay!'],
        ],
      },
      {
        name: 'Từ 1 chấm vàng lên Dấu Cộng',
        setup: `${S} ${inv(`${A} U2 ${A} ${A}`)}`,
        segs: [
          [A, 'Mới có 1 chấm vàng ở giữa → Mở trước – Tay Phải – Đóng trước để mọc hình chữ L!'],
          ['U2', 'Gạt tầng trên nửa vòng để đặt chữ L ở góc sau bên trái nha bé.'],
          [A, 'Làm thêm 1 lần nữa → hiện ra đường ngang vàng!'],
          [A, 'Làm lần cuối → Dấu Cộng Vàng rực rỡ hiện ra rồi!'],
        ],
      },
      {
        name: 'Từ đường ngang lên Dấu Cộng',
        setup: `${S} ${inv(A)}`,
        segs: [
          [A, 'Đường vàng nằm ngang trước mắt rồi → Mở trước – Tay Phải – Đóng trước đúng 1 lần là xong!'],
        ],
      },
    ],
    tip: 'Câu chuyện dễ nhớ: Hạt giống → Mọc chữ L → Bắc cầu ngang → Dấu cộng vàng lấp lánh!',
  },
  {
    id: 'e4',
    emoji: '🎵',
    tab: 'Chặng 5 Góc',
    shortTitle: 'Chặng 5 Góc',
    title: 'Chặng 5 Góc · Thang Máy Đưa Góc Về Phòng!',
    goal: 'Dùng thang máy đón từng bạn góc vàng về đúng phòng, rồi lật khối xoay sáng mặt vàng để CHIẾN THẮNG!',
    how: [
      'Nhịp hát thang máy: Hạ thang máy đón bạn xuống → Xoay vòng tròn trên → Đẩy bạn lên đúng phòng → Trả vòng trên về cũ!',
      'Chiếc thang máy chỉ đổi chỗ đúng 3 bạn góc, mọi miếng khác đứng ngoan nguyên chỗ!',
      'Góc nào đứng đúng phòng mà chưa sáng mặt vàng: lật úp khối rồi lặp nhịp Tay Phải và xoay đáy là xong cả khối!',
    ],
    Y: '',
    mask: 0,
    cases: [
      {
        name: 'Đưa bạn sang phòng sau bên phải',
        setup: inv(COMM_UBR),
        segs: [
          ["R' D' R", 'Hạ thang máy đón bạn xuống đáy nè!'],
          ['U', 'Gạt vòng tròn trên sang trái để đưa phòng sau bên phải lại gần.'],
          ["R' D R", 'Đẩy bạn lên đúng phòng!'],
          ["U'", 'Trả vòng tròn trên sang phải — HOÀN THÀNH cả khối luôn!'],
        ],
      },
      {
        name: 'Đưa bạn sang phòng trước bên trái',
        setup: inv(COMM_UFL),
        segs: [
          ["R' D' R", 'Hạ thang máy đón bạn xuống nào!'],
          ["U'", 'Gạt vòng tròn trên sang phải để đón phòng trước bên trái.'],
          ["R' D R", 'Đẩy bạn lên đúng phòng!'],
          ['U', 'Trả vòng tròn trên sang trái — Ting! Xong rồi, quá đỉnh!'],
        ],
      },
      {
        name: 'Đưa bạn sang phòng chéo phía sau',
        setup: inv(COMM_UBL),
        segs: [
          ["R' D' R", 'Hạ thang máy đón bạn xuống nhé!'],
          ['U2', 'Xoay vòng tròn trên nửa vòng để phòng chéo phía sau tới cửa thang máy.'],
          ["R' D R", 'Đẩy bạn lên đúng phòng!'],
          ['U2', 'Trả vòng tròn trên nửa vòng về cũ — cả khối đẹp không tì vết!'],
        ],
      },
      (() => {
        const setup = inv(twistSeq([2, 4, 0, 0]));
        return {
          name: 'Xoay sáng các góc vàng cuối',
          setup,
          segs: buildTwistSegs(counts5(setup)),
        };
      })(),
    ],
    tip: 'Siêu giỏi luôn bé ơi! Cứ hát theo nhịp: “Hạ thang máy – Xoay vòng trên – Đẩy lên phòng – Trả vòng cũ” nhé!',
  },
];
