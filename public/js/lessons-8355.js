/**
 * Phương pháp 8355 ("Cổng Thang Máy") siêu dễ thương cho bé 7 tuổi.
 * Giữ lại 1 góc Dưới–Trước–Phải (DFR) làm "Cổng Thang Máy" để lắp tầng giữa chỉ 3 nước,
 * rồi dùng thang máy 3 góc hoàn thành cả khối Rubik!
 */
import { counts5, inv, twistSeq } from './cube-engine.js';
import { A, S, Y13 } from './lessons.js';

const COMM_UBR = "R' D' R U R' D R U'";
const COMM_UFL = "R' D' R U' R' D R U";
const COMM_UBL = "R' D' R U2 R' D R U2";

// Khởi tạo trạng thái có Dấu Cộng Trắng + 3 góc trắng (DFL, DBL, DBR) xong,
// chừa trống góc DFR (1,-1,1) chứa 1 mảnh vàng làm Cổng Thang Máy.
const BASE_KEYHOLE = `${Y13} ${COMM_UBR}`;

function buildTwistSegs(counts) {
  const segs = [
    [
      'z2',
      'Lật úp cả khối lại nè! Vàng xuống đất, Trắng lên trời. Bé chỉ nhìn góc Dưới–Trước–Phải thôi nhé.',
    ],
  ];
  counts.forEach((n, i) => {
    if (n) {
      segs.push([
        Array(n).fill('P').join(' '),
        `Góc này chưa thấy màu vàng úp xuống đất → bé làm nhịp Tay Phải P ${n} lần để xoay vàng xuống nhé.${
          i === 0 ? ' Đừng lo nếu phía trên hơi rối — xong góc cuối phép màu sẽ tự xếp đẹp lại!' : ''
        }`,
      ]);
    }
    const skip = n ? '' : 'Góc này vàng úp sẵn rồi, thích quá → bỏ qua luôn! ';
    segs.push([
      'D',
      skip +
        (i < 3
          ? 'Chỉ gạt mặt đáy D thôi nha, đừng quay cả khối, để đón bạn góc tiếp theo.'
          : 'Gạt D lần cuối cho thẳng hàng. Kỳ diệu chưa — cả khối khớp đẹp rồi nè!'),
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
    shortTitle: 'Làm quen 8355',
    title: 'Làm quen 8355 · Cổng Thang Máy Thần Kỳ',
    goal: 'Khám phá bí kíp 8355: chỉ cần 1 nhịp P và chừa 1 ô cửa trống làm Cổng Thang Máy siêu nhanh!',
    how: [
      '8355 nghĩa là: 8 mảnh tầng đáy (chừa trống 1 góc làm Cổng Thang Máy), 3 cạnh tầng giữa, 5 cạnh vàng + cuối, và 5 góc cuối!',
      'Cả chặng đường đầu bé chỉ cần nhớ đúng 1 nhịp P (Lên – Qua – Xuống – Về) và 2 cửa mở 3 nước siêu ngắn.',
      'Ô cửa trống ở góc Dưới–Trước–Phải (DFR) chính là chiếc thang máy kỳ diệu giúp bé đi siêu nhanh!',
    ],
    demo: true,
    Y: '',
    mask: 0,
    cases: [
      {
        name: 'Nhịp P (Lên–Qua–Xuống–Về)',
        segs: [
          ['P', "1 nhịp thần kỳ P = Phải LÊN (R) · Trên QUA (U) · Phải XUỐNG (R') · Trên VỀ (U'). Bé thử đếm theo nha!"],
        ],
      },
      {
        name: "Cửa 3 nước bên phải (R U' R')",
        setup: inv("R U' R'"),
        segs: [
          ['R', 'Mở cửa bên phải lên nè!'],
          ["U'", 'Đưa bạn cạnh ở trước–trên lướt nhẹ vào khe cửa.'],
          ["R'", 'Đóng cửa phải xuống — Cạnh tầng giữa nằm gọn chỉ sau đúng 3 nước!'],
        ],
      },
      {
        name: "Cửa 3 nước phía trước (F' U F)",
        setup: inv("F' U F"),
        segs: [
          ["F'", 'Mở cửa mặt trước xoay sang trái nè!'],
          ['U', 'Đưa bạn cạnh ở phải–trên trượt nhẹ qua trước.'],
          ['F', 'Đóng cửa trước lại — Xong rồi, nhanh ơi là nhanh!'],
        ],
      },
      {
        name: 'Phép màu P × 6',
        segs: Array.from({ length: 6 }, (_, i) => [
          'P',
          i < 5
            ? `Nhịp Tay Phải P — lần ${i + 1}/6. Khối đang nhảy múa nè!`
            : 'Lần 6/6: Tuyệt vời quá! Khối tự quay về nguyên vẹn như ban đầu luôn!',
        ]),
      },
    ],
    tip: 'Mẹo vui cho bé: nhớ “Chừa 1 cánh cửa trống ở góc trước–phải” để làm Cổng Thang Máy đón bạn cạnh nhé!',
  },
  {
    id: 'e1',
    emoji: '🌼',
    tab: 'Chặng 8',
    shortTitle: 'Chặng 8',
    title: 'Chặng 8 · Dấu Cộng Trắng & 3 Góc Trắng',
    goal: 'Hoàn thành Dấu Cộng Trắng và đưa đúng 3 bạn góc trắng về nhà, cố ý chừa trống góc DFR làm Cổng Thang Máy!',
    how: [
      'Trồng Hoa Cúc quanh tâm vàng rồi thả 4 cánh trắng xuống đáy tạo Dấu Cộng Trắng như cũ.',
      'Đưa 3 bạn góc trắng về 3 phòng (trước–trái, sau–trái, sau–phải) bằng nhịp P — riêng góc trước–phải (DFR) mình chừa trống nha!',
      'Mẹo siêu hay: gạt đáy D để đưa phòng trống qua góc DFR, làm P (1, 3 hoặc 5 lần), rồi gạt D trả lại là góc DFR vẫn luôn mở!',
    ],
    Y: Y13,
    mask: 7,
    cases: [
      {
        name: 'Thả cánh hoa cúc cuối (U F2)',
        setup: `${BASE_KEYHOLE} ${inv('U F2')}`,
        segs: [
          ['U', 'Bông hoa cúc còn 1 cánh trắng ở tầng trên! Gạt U để cánh trắng trùng màu tâm xanh lá.'],
          ['F2', 'Xoay F2 thả xuống đáy — Dấu Cộng Trắng hoàn chỉnh và 3 góc trắng đã sẵn sàng, chừa trống cổng DFR!'],
        ],
      },
      {
        name: 'Góc trắng nhìn phải (1×P)',
        setup: `${BASE_KEYHOLE} ${inv("D P D'")}`,
        segs: [
          ['D', 'Bạn góc trắng–xanh lá–đỏ ở trên đang có mặt trắng nhìn sang phải! Gạt đáy D để đón phòng trống trước–trái sang cổng DFR.'],
          ['P', 'Làm đúng 1 nhịp P — bạn ấy nhảy xuống nhà ngay!'],
          ["D'", "Gạt D' trả đáy về chỗ cũ. Đủ 3 góc trắng, cổng DFR vẫn mở sẵn!"],
        ],
      },
      {
        name: 'Góc trắng nhìn lên trời (3×P)',
        setup: `${BASE_KEYHOLE} ${inv("D P P P D'")}`,
        segs: [
          ['D', 'Mặt trắng của bạn góc nhìn thẳng lên trời → cần 3 nhịp P! Gạt D đưa phòng trước–trái sang cổng DFR.'],
          ['P', 'Nhịp P thứ 1/3 nè!'],
          ['P', 'Nhịp P thứ 2/3 nè!'],
          ['P', 'Nhịp P thứ 3/3 — Ting! Bạn góc ngồi ngoan rồi!'],
          ["D'", "Gạt D' trả về vị trí ban đầu, chừa trống cổng DFR."],
        ],
      },
      {
        name: 'Góc trắng nhìn vào bé (5×P)',
        setup: `${BASE_KEYHOLE} ${inv("D' P P P P P D")}`,
        segs: [
          ["D'", "Bạn góc trắng–xanh dương–cam có mặt trắng nhìn thẳng vào bé → cần 5 nhịp P! Gạt D' đưa phòng sau–phải lên cổng DFR."],
          ['P', 'Nhịp P 1/5!'],
          ['P', 'Nhịp P 2/5!'],
          ['P', 'Nhịp P 3/5!'],
          ['P', 'Nhịp P 4/5!'],
          ['P', 'Nhịp P 5/5 — Xong rồi, quá siêu luôn!'],
          ['D', 'Gạt D trả đáy về chỗ cũ. 3 góc đã kín, cổng DFR sẵn sàng!'],
        ],
      },
      {
        name: 'Mở cổng thang máy DFR',
        setup: Y13,
        segs: [
          ['P', 'Ôi, cả 4 góc trắng đều kín rồi! Bé làm 1 nhịp P nhẹ để mời bạn góc DFR lên trên, mở rộng Cổng Thang Máy nhé!'],
        ],
      },
    ],
    tip: 'Con nhìn góc DFR bị tô xám nhé — đó chính là ô cửa trống thần kỳ mình giữ lại cho Chặng 3 đấy!',
  },
  {
    id: 'e2',
    emoji: '🚪',
    tab: 'Chặng 3',
    shortTitle: 'Chặng 3',
    title: 'Chặng 3 · Lắp Cạnh Tầng Giữa Chỉ 3 Nước!',
    goal: 'Tận dụng Cổng Thang Máy DFR đang mở để thả các bạn cạnh tầng giữa vào nhà cực nhanh — chỉ đúng 3 nước!',
    how: [
      'Không cần nhớ công thức dài nữa! Cứ đặt ô cửa trống DFR ngay dưới khe tầng giữa cần lắp.',
      "Nếu bạn cạnh ở trên–trước (mặt trước trùng màu tâm bên phải) → mở cửa phải: R · U' · R'.",
      "Nếu bạn cạnh ở trên–phải (mặt phải trùng màu tâm phía trước) → mở cửa trước: F' · U · F.",
      "Muốn lắp khe khác thì xoay cả khối (y') và gạt đáy D để đưa cổng thang máy trượt tới ngay dưới khe đó!",
    ],
    Y: Y13,
    mask: 8,
    cases: [
      {
        name: "Mở cửa phải 3 nước (R U' R')",
        setup: `${BASE_KEYHOLE} ${inv("R U' R'")}`,
        segs: [
          ['R', 'Bạn xanh lá–cam ở trên–trước có mặt cam khớp tâm bên phải. Mở cửa phải R lên nào!'],
          ["U'", "Gạt U' đưa bạn ấy lướt qua ngay trên khe."],
          ["R'", "Đóng R' xuống — BỤP! Bạn cạnh ngồi đúng nhà chỉ sau 3 nước!"],
        ],
      },
      {
        name: "Mở cửa trước 3 nước (F' U F)",
        setup: `${BASE_KEYHOLE} ${inv("F' U F")}`,
        segs: [
          ["F'", "Bạn xanh lá–cam ở trên–phải có mặt xanh lá khớp tâm trước. Mở cửa trước F' ra đón!"],
          ['U', 'Gạt U đưa bạn ấy trượt nhẹ qua khe cửa.'],
          ['F', 'Đóng F lại — Chỉ 3 nước là xong luôn, sướng quá!'],
        ],
      },
      {
        name: 'Trượt đáy D lắp khe khác',
        setup: `${BASE_KEYHOLE} ${inv("y' D' R U' R' D y")}`,
        segs: [
          ["y'", "Khe trước–trái (xanh lá–đỏ) chưa có bạn! Xoay cả khối sang phải (y') để đưa khe đó ra trước–phải."],
          ["D'", "Gạt đáy D' trượt Cổng Thang Máy tới ngay dưới khe mới."],
          ["R U' R'", "Thả bạn xanh lá–đỏ vào khe bằng đúng 3 nước R · U' · R'!"],
          ['D', 'Trượt đáy D đưa Cổng Thang Máy về lại góc cũ.'],
          ['y', 'Quay khối về lại mặt xanh lá phía trước. Đẹp mê ly luôn!'],
        ],
      },
      {
        name: 'Đẩy cạnh ngược ra rồi thả lại',
        setup: `${BASE_KEYHOLE} ${inv("R U' R' U F' U F")}`,
        segs: [
          ["R U' R'", "Bạn xanh lá–cam đang ngồi ngược trong khe. Dùng cửa 3 nước R · U' · R' mời bạn ấy lên tầng trên!"],
          ['U', 'Gạt U cho bạn ấy đứng ngay ngắn trên tầng trên (xanh lá khớp tâm trước).'],
          ["F' U F", "Lần này mở cửa trước F' · U · F — bạn ấy ngồi đúng màu hoàn hảo rồi!"],
        ],
      },
    ],
    tip: 'Thật thần kỳ phải không bé? Chừa đúng 1 góc trống giúp tầng 2 lắp nhanh gấp đôi mà không sợ nhầm tay trái/phải!',
  },
  {
    id: 'e3',
    emoji: '➕',
    tab: 'Chặng 5 Cạnh',
    shortTitle: 'Chặng 5 Cạnh',
    title: 'Chặng 5 Cạnh · Cạnh Cuối & Dấu Cộng Vàng',
    goal: 'Lấp kín cạnh tầng giữa cuối cùng và thắp sáng Dấu Cộng Vàng bằng câu thần chú quen thuộc F · P · F\'.',
    how: [
      'Còn đúng 1 cạnh tầng giữa: bé đưa cạnh đó vào nhà bằng nhịp U · P · T (hoặc cửa 3 nước nếu vẫn giữ cổng trống).',
      "Rồi dùng đúng 1 câu thần chú F · P · F' để biến: Chấm vàng → Chữ L → Đường ngang → Dấu Cộng Vàng!",
      'Chữ L nhớ để ở góc sau–trái, đường ngang nhớ để nằm ngang trước mắt con nhé.',
    ],
    Y: S,
    mask: 4,
    cases: [
      {
        name: 'Cạnh tầng giữa cuối + Cộng Vàng',
        setup: `${S} ${inv(`U P T ${A}`)}`,
        segs: [
          ['U P T', 'Lấp nốt bạn xanh lá–cam vào tầng giữa bằng U · P · T nè!'],
          [A, "Trên mặt vàng đang có đường ngang rồi! Đọc F · P · F' đúng 1 lần là hiện Dấu Cộng Vàng ngay!"],
        ],
      },
      {
        name: 'Từ 1 chấm vàng → Cộng Vàng',
        setup: `${S} ${inv(`${A} U2 ${A} ${A}`)}`,
        segs: [
          [A, "Chỉ có 1 chấm vàng ở giữa → đọc F · P · F' lần 1 để nảy mầm chữ L!"],
          ['U2', 'Xoay U2 đặt chữ L ở góc sau–trái nha bé.'],
          [A, "Đọc F · P · F' lần 2 → hiện ra đường ngang vàng!"],
          [A, "Đọc F · P · F' lần 3 → Dấu Cộng Vàng rực rỡ xuất hiện!"],
        ],
      },
      {
        name: 'Từ đường ngang → Cộng Vàng',
        setup: `${S} ${inv(A)}`,
        segs: [
          [A, "Đường vàng đã nằm ngang trước mặt → đọc F · P · F' đúng 1 lần là xong Dấu Cộng Vàng!"],
        ],
      },
    ],
    tip: 'Bé nhớ câu chuyện vui: Hạt giống (chấm) → Nảy mầm (chữ L) → Cầu ngang (đường thẳng) → Chữ thập vàng lấp lánh!',
  },
  {
    id: 'e4',
    emoji: '🎵',
    tab: 'Chặng 5 Góc',
    shortTitle: 'Chặng 5 Góc',
    title: 'Chặng 5 Góc · Thang Máy 3 Góc & Về Đích!',
    goal: 'Dùng chiếc thang máy ở góc DFR đưa các bạn góc vàng về đúng phòng, rồi lật khối xoay sáng mặt vàng để CHIẾN THẮNG!',
    how: [
      "Câu thần chú thang máy: R' · D' · R (Hạ thang máy đón bạn xuống) → Xoay U / U' / U2 (Xoay vòng tròn trên) → R' · D · R (Đẩy bạn lên đúng phòng!) → trả U lại.",
      'Công thức này chỉ đổi chỗ đúng 3 bạn góc (DFR, UFR và 1 góc ở trên), giữ nguyên toàn bộ các mảnh còn lại!',
      'Nếu các góc đã đứng đúng phòng nhưng chưa ngửa vàng: lật úp z2 rồi dùng P + D như Bước 6 là hoàn thành cả khối!',
    ],
    Y: '',
    mask: 0,
    cases: [
      {
        name: 'Thang máy sang góc sau–phải',
        setup: inv(COMM_UBR),
        segs: [
          ["R' D' R", 'Hạ thang máy đón bạn xuống đáy nè!'],
          ['U', 'Xoay vòng tròn trên sang trái đưa phòng sau–phải lại gần.'],
          ["R' D R", 'Đẩy bạn lên đúng phòng!'],
          ["U'", 'Trả vòng tròn trên về chỗ cũ — HOÀN THÀNH cả khối luôn!'],
        ],
      },
      {
        name: 'Thang máy sang góc trước–trái',
        setup: inv(COMM_UFL),
        segs: [
          ["R' D' R", 'Hạ thang máy đón bạn xuống nào!'],
          ["U'", 'Xoay vòng tròn trên sang phải để đón phòng trước–trái.'],
          ["R' D R", 'Đẩy bạn lên đúng phòng!'],
          ['U', 'Trả vòng tròn trên về chỗ cũ — Ting! Xong rồi, quá đỉnh!'],
        ],
      },
      {
        name: 'Thang máy đi chéo sau–trái',
        setup: inv(COMM_UBL),
        segs: [
          ["R' D' R", 'Hạ thang máy đón bạn xuống nhé!'],
          ['U2', 'Xoay nửa vòng U2 đưa phòng chéo sau–trái tới cửa thang máy.'],
          ["R' D R", 'Đẩy bạn lên đúng phòng!'],
          ['U2', 'Trả U2 về chỗ cũ — Cả khối Rubik đẹp không tì vết!'],
        ],
      },
      (() => {
        const setup = inv(twistSeq([2, 4, 0, 0]));
        return {
          name: 'Xoay sáng góc vàng cuối (z2 · P · D)',
          setup,
          segs: buildTwistSegs(counts5(setup)),
        };
      })(),
    ],
    tip: 'Siêu giỏi luôn bé ơi! Nhớ đọc thành nhịp hát: “Hạ thang máy xuống – Xoay vòng tròn trên – Đẩy lên đúng phòng – Trả vòng về cũ” nhé!',
  },
];
