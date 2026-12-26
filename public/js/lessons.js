/**
 * 7 bước kể chuyện vui nhộn giúp bé 7 tuổi tự giải Rubik 3x3.
 * Mọi chuỗi công thức giữ nguyên chuẩn toán học đã kiểm chứng.
 */
import { counts5, inv, twistSeq } from './cube-engine.js';

export const A = "F P F'";
export const S = "R U R' U R U2 R'";
export const SUNE_U = "R U R' U R U2 R' U";
export const UA = "R U' R U R U R U' R' U' R2";
export const NK = "U R U' L' U R' U' L";
export const E7 = "P P U P P U T T U' T T U'";
export const Y13 = "F R U R' U' F' U R U R' U R U2 R'";
export const Y5 = "R' F R' B2 R F' R' B2 R2 U R U' R U R U R U' R' U' R2";

function build5(counts) {
  const segs = [
    ['z2', 'Lật úp cả khối lại nè! Mặt vàng xuống đất, mặt trắng lên trời. Từ giờ bé chỉ nhìn góc ở Dưới – Trước – Phải thôi nhé.'],
  ];
  counts.forEach((n, i) => {
    if (n) {
      segs.push([
        Array(n).fill('P').join(' '),
        `Góc này chưa thấy màu vàng úp xuống đất → bé làm nhịp Tay Phải P cho tới khi ô vàng quay xuống (lần này làm ${n} lần).${
          i === 0
            ? ' Đừng lo nếu phía trên trông hơi rối nhé — xong góc cuối cùng phép màu sẽ tự xếp lại ngay!'
            : ''
        }`,
      ]);
    }
    const skip = n ? '' : 'Góc này có vàng úp xuống sẵn rồi, sướng quá → bỏ qua luôn! ';
    segs.push([
      'D',
      skip +
        (i < 3
          ? 'Chỉ gạt mặt đáy (D) thôi nha, đừng quay cả khối, để đón bạn góc tiếp theo vào chỗ.'
          : 'Gạt D lần cuối cho thẳng hàng. Phép màu hiện ra rồi — hai tầng trên tự về đẹp như mới!'),
    ]);
  });
  segs.push(['z2', 'Lật khối lại nào: Ông Mặt Trời Vàng đã sáng rực cả mặt trên!']);
  return segs;
}

const nota = [
  ['R', 'Mặt bên phải: bé đẩy đi LÊN (nhìn từ bên phải thì xoay cùng chiều kim đồng hồ).'],
  ["R'", 'Mặt bên phải: bé kéo đi XUỐNG.'],
  ['L', 'Mặt bên trái: bé kéo đi XUỐNG.'],
  ["L'", 'Mặt bên trái: bé đẩy đi LÊN.'],
  ['U', 'Tầng trên (Mặt Trời): bé gạt sang TRÁI.'],
  ["U'", 'Tầng trên (Mặt Trời): bé gạt sang PHẢI.'],
  ['D', 'Mặt đáy (Tuyết Trắng): bé gạt sang PHẢI.'],
  ["D'", 'Mặt đáy (Tuyết Trắng): bé gạt sang TRÁI.'],
  ['F', 'Mặt trước (Bãi Cỏ): bé xoay sang PHẢI theo chiều kim đồng hồ.'],
  ["F'", 'Mặt trước (Bãi Cỏ): bé xoay sang TRÁI ngược chiều kim đồng hồ.'],
  ['B', 'Mặt sau (Đại Dương): nhìn từ phía sau, xoay thuận chiều kim đồng hồ.'],
  ["B'", 'Mặt sau (Đại Dương): nhìn từ phía sau, xoay ngược chiều kim đồng hồ.'],
  ['U2', 'Thấy số 2 là bé xoay nửa vòng (2 lần liên tiếp) nha!'],
  ['P', "Nhịp Tay Phải thần kỳ P = Lên (R) · Qua trái (U) · Xuống (R') · Về phải (U')."],
  ['T', "Nhịp Tay Trái thần kỳ T = Trước trái (F') · Trên phải (U') · Trước về (F) · Trên về (U)."],
  ['y', 'Cầm cả khối xoay sang TRÁI để nhìn sang mặt bên phải.'],
  ["y'", 'Cầm cả khối xoay sang PHẢI để nhìn sang mặt bên trái.'],
  ['z2', 'Lật ngược cả khối lại: Vàng xuống dưới, Trắng lên trên.'],
];

export const STEPS = [
  {
    id: 'n',
    emoji: '🧸',
    tab: 'Làm quen',
    shortTitle: 'Làm quen',
    title: 'Làm quen khối Rubik & 2 Nhịp Thần Kỳ',
    goal: 'Học cách cầm khối đúng và làm quen 2 câu thần chú siêu dễ: Tay Phải (P) và Tay Trái (T).',
    how: [
      'Cách cầm: ☀️ Vàng ở trên, ❄️ Trắng ở dưới, 🌿 Xanh lá quay về phía bụng bé.',
      'Mỗi chữ cái là một mặt. Có dấu phẩy ( \x27 ) là xoay ngược lại. Có số 2 là xoay nửa vòng.',
      'Cả hành trình bé chỉ cần nhớ 2 nhịp: P (Tay Phải) và T (Tay Trái) — siêu ngắn luôn!',
    ],
    demo: true,
    Y: '',
    mask: 0,
    cases: [
      ...nota.map(([m, t]) => ({ name: m, segs: [[m, t]] })),
      {
        name: 'Phép màu P × 6',
        segs: Array.from({ length: 6 }, (_, i) => [
          'P',
          i < 5
            ? `Nhịp Tay Phải P — lần ${i + 1}/6. Khối đang nhảy múa nè!`
            : 'Lần 6/6: Ôi kỳ diệu chưa! Khối trở về nguyên vẹn như lúc đầu luôn!',
        ]),
      },
    ],
    tip: 'Mẹo vui: bé thử bấm "Phép màu P × 6" rồi đếm theo 1–2–3–4–5–6 nha. Khối sẽ tự quay về đúng chỗ đấy!',
  },
  {
    id: '1',
    emoji: '🌼',
    tab: 'Hoa Cúc',
    shortTitle: 'Bước 1',
    title: 'Bước 1 · Trồng Hoa Cúc & Dấu Cộng Trắng',
    goal: 'Xếp 4 cánh trắng quanh tâm vàng thành bông Hoa Cúc, rồi thả 4 cánh xuống đáy thành Dấu Cộng Trắng.',
    how: [
      'Đưa 4 bạn cạnh trắng lên quanh tâm vàng để nở thành “bông Hoa Cúc”.',
      'Xoay tầng trên (U) cho màu bên hông của cánh hoa trùng với ô tâm ngay dưới nó.',
      'Lật cánh hoa đó 2 vòng (ví dụ F2) thả xuống đáy. Làm đủ 4 cánh là xong!',
      'Nếu dấu cộng bị lệch màu: bé xoay đáy (D) hoặc đưa cạnh sai lên trên rồi thả về đúng tâm.',
    ],
    Y: Y13,
    mask: 1,
    cases: [
      {
        name: 'Hoa Cúc nở đủ',
        segs: [
          ['U', 'Bông Hoa Cúc có đủ 4 cánh trắng quanh tâm vàng rồi! Gạt U để cánh xanh lá đứng thẳng trên tâm xanh lá.'],
          ['F2', 'Trùng màu rồi → xoay F2 thả cánh trắng–xanh lá xuống đáy nhà!'],
          ['U', 'Gạt U đưa cánh màu cam về đúng trên tâm cam bên phải.'],
          ['R2', 'Xoay R2 thả xuống đáy.'],
          ['U2', 'Cánh màu xanh dương ở xa → xoay U2 đưa ra mặt sau gặp bạn xanh dương.'],
          ['B2', 'Xoay B2 thả xuống đáy.'],
          ['U', 'Cánh cuối màu đỏ! Gạt U về trên tâm đỏ bên trái.'],
          ['L2', 'Xoay L2 — Hoan hô! Dấu Cộng Trắng dưới đáy hoàn hảo rồi!'],
        ],
      },
      {
        name: 'Thiếu 1 cánh ở giữa',
        segs: [
          ['R', 'Mới có 3 cánh hoa thôi. Bạn cạnh trắng thứ 4 đang trốn ở tầng giữa bên phải → xoay R kéo bạn ấy lên!'],
          ['F2', 'Đủ 4 cánh rồi! Cánh xanh lá khớp sẵn → F2 thả xuống đáy.'],
          ['U', 'Gạt U đưa cánh cam về trên tâm cam.'],
          ['R2', 'Xoay R2 thả xuống đáy.'],
          ['U2', 'Gạt U2 đưa cánh xanh dương ra mặt sau.'],
          ['B2', 'Xoay B2 thả xuống đáy.'],
          ['U', 'Gạt U đưa cánh đỏ cuối cùng về tâm đỏ.'],
          ['L2', 'Xoay L2 — Xong bông hoa xinh đẹp!'],
        ],
      },
      {
        name: 'Cả dấu cộng bị xoay lệch',
        segs: [
          ['D', 'Đủ 4 cánh ở đáy nhưng bạn nào cũng đứng nhầm cửa! Chỉ cần gạt nhẹ mặt đáy D là cả 4 trùng màu ngay.'],
        ],
      },
      {
        name: '2 cánh kề nhau đổi chỗ',
        segs: [
          ['F2', 'Cạnh trước (cam) và cạnh phải (xanh lá) đứng nhầm nhà của nhau. Đưa cạnh cam lên trên bằng F2.'],
          ["U'", "Gạt U' để bạn ấy về đứng trên tâm cam."],
          ['R2', 'Xoay R2 đưa bạn cam xuống đúng nhà và đẩy bạn xanh lá lên trên.'],
          ['U', 'Gạt U đưa bạn xanh lá về trên tâm xanh lá.'],
          ['F2', 'Xoay F2 — Cả 4 cánh đều đúng màu rồi!'],
        ],
      },
      {
        name: '2 cánh đối diện đổi chỗ',
        segs: [
          ['F2', 'Bạn xanh dương (trước) và bạn xanh lá (sau) đổi nhà cho nhau. Xoay F2 đưa bạn xanh dương lên.'],
          ['U2', 'Xoay U2 đưa bạn ấy ra sau gặp tâm xanh dương.'],
          ['B2', 'Xoay B2 thả xuống và đẩy bạn xanh lá lên trên.'],
          ['U2', 'Xoay U2 đưa bạn xanh lá ra phía trước.'],
          ['F2', 'Xoay F2 — Xong rồi, giỏi quá!'],
        ],
      },
      {
        name: 'Chỉ có 1 cánh khớp màu',
        segs: [
          ['D', 'Mới có 1 cánh khớp. Bé gạt D cho tới khi thấy 2 cánh khớp (giờ mặt sau và mặt trái đã khớp, còn 2 bạn kề nhau bị đổi).'],
          ["F2 U' R2 U F2", 'Áp dụng mẹo đổi 2 cánh kề nhau: đưa lên, xoay về đúng tâm rồi thả xuống!'],
        ],
      },
    ],
    tip: 'Bước này không cần thuộc công thức đâu! Cứ tưởng tượng mình đang dẫn từng cánh Hoa Cúc về đúng ngôi nhà cùng màu nhé.',
  },
  {
    id: '2',
    emoji: '🏠',
    tab: 'Góc Trắng',
    shortTitle: 'Bước 2',
    title: 'Bước 2 · Đưa 4 Bạn Góc Trắng Về Nhà',
    goal: 'Cho 4 bạn góc có màu trắng ngồi đúng vị trí ở tầng dưới. Xong bước này là cả tầng 1 hoàn chỉnh!',
    how: [
      'Giữ mặt Trắng luôn ở dưới đất.',
      'Tìm một bạn góc có màu trắng ở tầng trên, gạt U đưa bạn ấy đứng ngay trên căn nhà đúng màu ở góc trước-phải.',
      'Làm nhịp Tay Phải P cho tới khi bạn trắng ngồi ngoan dưới đáy (chỉ 1, 3 hoặc 5 lần thôi!).',
    ],
    Y: Y13,
    mask: 2,
    cases: [
      {
        name: 'Trắng nhìn sang phải (1×P)',
        segs: [['P', 'Màu trắng đang nhìn sang phải → chỉ cần 1 nhịp Tay Phải P là bạn ấy nhảy vào nhà ngay!']],
      },
      {
        name: 'Trắng nhìn lên trời (3×P)',
        segs: [
          ['P', 'Màu trắng nhìn lên trời → cần 3 nhịp P. Nhịp 1 nè!'],
          ['P', 'Nhịp 2 nè!'],
          ['P', 'Nhịp 3 — Ting! Bạn góc đã về đúng nhà!'],
        ],
      },
      {
        name: 'Trắng nhìn về phía bé (5×P)',
        segs: [
          ['P', 'Màu trắng đang nhìn thẳng vào bé → cần 5 nhịp P. Nhịp 1!'],
          ['P', 'Nhịp 2!'],
          ['P', 'Nhịp 3!'],
          ['P', 'Nhịp 4!'],
          ['P', 'Nhịp 5 — Xong rồi, quá đỉnh luôn!'],
        ],
      },
    ],
    tip: 'Nếu có bạn góc trắng nằm sai chỗ ở dưới đáy: bé làm 1 nhịp P để mời bạn ấy nhảy lên tầng trên rồi đưa về lại nha!',
  },
  {
    id: '3',
    emoji: '🏢',
    tab: 'Tầng 2',
    shortTitle: 'Bước 3',
    title: 'Bước 3 · Xây Tầng Giữa Thật Đẹp',
    goal: 'Lấp đầy 4 viên cạnh ở tầng giữa bằng những bạn KHÔNG có màu vàng.',
    how: [
      'Tìm một cạnh ở tầng trên không có màu vàng. Xoay tầng trên (U) ghép màu mặt trước thẳng với ô tâm tạo hình chữ T ngược.',
      "Muốn bạn ấy đi sang PHẢI (không cần xoay cả khối!): làm U · R · U' · R' rồi U' · F' · U · F.",
      "Muốn bạn ấy đi sang TRÁI (không cần xoay cả khối!): làm U' · L' · U · L rồi U · F · U' · F'.",
      'Nếu bạn cạnh đã ngồi trong khe nhưng bị ngược màu: đẩy bạn lên tầng trên, gạt U2 đưa về trước rồi đưa xuống lại nha!',
    ],
    Y: Y13,
    mask: 3,
    cases: [
      {
        name: 'Cho bạn đi sang phải',
        segs: [
          ["U R U' R'", "Bạn xanh lá–cam: mặt trước trùng tâm xanh lá, màu cam ở trên → đi sang bên phải! Gạt U, đẩy phải lên, trả U', kéo phải xuống."],
          ["U' F' U F", "Không cần xoay cả khối đâu! Gạt U', mở mặt trước qua trái, trả U, khép mặt trước về — bạn đã vào khe cực gọn!"],
        ],
      },
      {
        name: 'Cho bạn đi sang trái',
        segs: [
          ["U' L' U L", "Bạn xanh lá–đỏ muốn đi sang bên trái! Gạt U', đẩy trái lên, trả U, kéo trái xuống — tay giữ nguyên mặt xanh lá nha!"],
          ["U F U' F'", "Gạt U, xoay mặt trước qua phải, trả U', khép mặt trước về — xong siêu nhanh luôn!"],
        ],
      },
      {
        name: 'Bạn vào nhà nhưng bị ngược',
        segs: [
          ["U R U' R' U' F' U F", 'Bạn xanh lá–cam đang ngồi ngược trong khe phải. Làm 1 lần nhịp đi phải để đẩy bạn ấy nhảy lên tầng trên!'],
          ['U2', 'Bạn ấy đang đứng ở phía sau → gạt U2 đưa bạn vòng về ngay mặt trước thành chữ T ngược.'],
          ["U R U' R' U' F' U F", 'Lần này làm lại nhịp đi phải — ting! Bạn xanh lá–cam ngồi ngay ngắn đúng màu rồi!'],
        ],
      },
    ],
    tip: 'Bí kíp dễ nhớ: thấy màu vàng trên viên cạnh thì bỏ qua nha — các bạn màu vàng ở tận tầng 3 cơ!',
  },
  {
    id: '4',
    emoji: '➕',
    tab: 'Cộng Vàng',
    shortTitle: 'Bước 4',
    title: 'Bước 4 · Vẽ Dấu Cộng Vàng Trên Trời',
    goal: 'Tạo thành dấu cộng màu vàng rực rỡ trên mặt trên cùng (chỉ cần nhìn các ô vàng thôi!).',
    how: [
      "Chỉ dùng đúng 1 câu thần chú: F · P · F' (Mặt trước xoay phải → Tay Phải P → Mặt trước trả về).",
      'Chỉ có 1 hạt vàng (chấm) → làm 1 lần sẽ thành chữ L.',
      'Chữ L → đặt ở góc sau-trái, làm 1 lần sẽ thành đường ngang.',
      'Đường ngang → để nằm ngang trước mặt, làm 1 lần là ra Dấu Cộng Vàng!',
    ],
    Y: S,
    mask: 4,
    cases: [
      {
        name: 'Chỉ có 1 chấm vàng',
        segs: [
          [A, "Chưa có cánh vàng nào → đọc thần chú F · P · F'!"],
          ['U2', 'A, ra hình chữ L rồi! Xoay U để chữ L nằm ở góc sau-trái.'],
          [A, "Làm F · P · F' lần nữa → hiện ra đường ngang!"],
          [A, "Làm F · P · F' lần cuối → Dấu Cộng Vàng xuất hiện!"],
        ],
      },
      {
        name: 'Hình chữ L vàng',
        segs: [
          [A, "Đặt chữ L ở góc sau-trái rồi đọc F · P · F' → ra đường ngang!"],
          [A, 'Làm thêm 1 lần nữa là có Dấu Cộng Vàng ngay!'],
        ],
      },
      {
        name: 'Đường ngang vàng',
        segs: [
          [A, "Để đường vàng nằm ngang trước mắt, làm F · P · F' đúng 1 lần là xong!"],
        ],
      },
    ],
    tip: 'Nhìn câu chuyện thú vị nè: Hạt giống (chấm) → Nảy mầm (chữ L) → Cầu ngang (đường thẳng) → Chữ thập vàng lấp lánh!',
  },
  {
    id: '5',
    emoji: '🌈',
    tab: 'Khớp Cạnh',
    shortTitle: 'Bước 5',
    title: 'Bước 5 · Khớp Màu 4 Cạnh Dấu Cộng Vàng',
    goal: 'Xoay tầng trên và đổi chỗ để cả 4 bạn cạnh của dấu cộng vàng đều trùng màu với 4 ô tâm xung quanh!',
    how: [
      'Gạt thử tầng trên (U) cho tới khi có ít nhất 2 bạn cạnh trùng màu với mặt bên (nếu cả 4 trùng luôn thì qua Bước 6 ngay!).',
      '2 cạnh kề nhau trùng màu: đặt 1 bạn ở PHÍA SAU và 1 bạn ở BÊN PHẢI.',
      "Đọc câu thần chú quen thuộc: R · U · R' · U · R · U2 · R' rồi gạt thêm 1 cái U ở cuối!",
      '2 cạnh đối diện trùng màu: làm thần chú 1 lần, gạt U tìm 2 bạn kề nhau, đặt ra sau–phải rồi làm thêm 1 lần là xong!',
    ],
    Y: '',
    mask: 5,
    cases: [
      {
        name: '2 cạnh kề nhau trùng màu',
        setup: inv(SUNE_U),
        segs: [
          [S, "Hai bạn cạnh ở Sau và Phải đã trùng màu rồi! Giữ yên vị trí đó rồi làm: R · U · R' · U · R · U2 · R'."],
          ['U', 'Thêm 1 cái gạt tầng trên (U) ở cuối — ting! Cả 4 bạn cạnh dấu cộng đều khớp màu rồi!'],
        ],
      },
      {
        name: '2 cạnh đối diện trùng màu',
        setup: inv(`${SUNE_U} U' y' ${SUNE_U} y`),
        segs: [
          [SUNE_U, 'Hai bạn Trước và Sau đang trùng màu (đối diện nhau). Làm thần chú lần 1 để đổi thế nhé!'],
          ["U'", "Gạt thử U' — kìa, 2 bạn Trước và Phải đã trùng màu kề nhau rồi!"],
          ["y'", 'Xoay cả khối sang phải để đưa 2 bạn trùng màu về đúng chỗ Sau và Phải nha.'],
          [SUNE_U, 'Làm thần chú thêm 1 lần nữa — cả 4 bạn cạnh đều trùng màu luôn!'],
          ['y', 'Quay khối về lại mặt xanh lá trước mặt cho dễ nhìn nè.'],
        ],
      },
      {
        name: 'Chỉ cần xoay tầng trên',
        setup: inv('U'),
        segs: [
          ['U', 'Ối, 4 bạn cạnh đúng thứ tự hết rồi! Bé chỉ cần gạt nhẹ tầng trên U là cả 4 khớp màu ngay!'],
        ],
      },
    ],
    tip: 'Câu thần chú này chỉ đổi 2 bạn cạnh trước và trái thôi — hai bạn ở sau và phải đứng yên ngoan lắm!',
  },
  {
    id: '6',
    emoji: '🎯',
    tab: 'Góc Đúng Phòng',
    shortTitle: 'Bước 6',
    title: 'Bước 6 · Đưa 4 Bạn Góc Vàng Về Đúng Phòng',
    goal: 'Cho cả 4 bạn góc tầng trên đứng đúng góc nhà của mình mà vẫn giữ 4 cạnh dấu cộng vàng trùng màu!',
    how: [
      '“Đúng phòng” nghĩa là 3 màu của bạn góc trùng với 3 màu mặt xung quanh (dù đang xoay nghiêng cũng được).',
      'Đừng xoay tầng trên (U) nữa nha — vì 4 cạnh dấu cộng đã trùng màu rồi! Cứ xoay cả khối để tìm 1 bạn góc đúng phòng.',
      "Đặt bạn đúng phòng đó ở góc trên–trước–phải, rồi làm: U · R · U' · L' · U · R' · U' · L.",
      'Chưa thấy bạn nào đúng phòng: cứ làm 1 lần bất kỳ rồi tìm lại nha.',
    ],
    Y: inv(twistSeq([2, 4, 0, 0])),
    mask: 0,
    cases: [
      {
        name: '1 góc đúng phòng · làm 1 lần',
        segs: [
          [
            NK,
            "Bạn góc trên–trước–phải đang đúng phòng rồi. Giữ bạn ấy đứng yên, làm: U (qua trái) – Phải lên – U' (về phải) – Trái lên – U – Phải xuống – U' – Trái xuống!",
          ],
        ],
      },
      {
        name: '1 góc đúng phòng · làm 2 lần',
        segs: [
          [NK, 'Làm lần 1 để 3 bạn góc kia đổi vòng cho nhau (4 cạnh dấu cộng vẫn đứng yên nguyên vẹn!).'],
          [NK, 'Chưa tới đúng phòng thì bé làm thêm 1 lần nữa nhé, giữ nguyên cách cầm!'],
        ],
      },
      {
        name: 'Xoay U tìm góc đúng trước',
        segs: [
          ["U'", "Nhìn thử xem 4 cạnh bị lệch 1 nấc nè. Bé gạt U' cho 4 cạnh trùng màu lại — kìa, bạn góc trên–trước–phải cũng đúng phòng luôn!"],
          [NK, 'Giờ làm công thức đổi vòng 1 lần là cả 4 bạn góc về đúng phòng ngay!'],
        ],
      },
      {
        name: 'Chưa thấy góc nào đúng',
        segs: [
          [NK, 'Chưa có bạn góc nào đúng phòng → làm công thức 1 lần ở góc bất kỳ nhé.'],
          ['y2', 'Nhìn kìa, giờ góc sau–trái đã đúng phòng! Xoay cả khối (y2) đưa bạn ấy về trên–trước–phải.'],
          [NK, 'Làm công thức lần 1.'],
          [NK, 'Làm lần 2 — cả 4 bạn góc đều về đúng phòng!'],
          ['y2', 'Quay khối về lại hướng xanh lá trước mặt.'],
        ],
      },
    ],
    tip: 'Bé bấm nút “🔄 Mặt sau” ở góc trên khối Rubik để ngó xem các bạn góc phía sau có đúng phòng chưa nha!',
  },
  {
    id: '7',
    emoji: '🏆',
    tab: 'Chiến thắng!',
    shortTitle: 'Bước 7',
    title: 'Bước 7 · Xoay Góc Vàng Về Đích!',
    goal: 'Bước cuối cùng siêu kỳ diệu! Chỉ cần nhịp Tay Phải P và gạt đáy D để xoay đúng chiều 4 góc vàng — HOÀN THÀNH CẢ KHỐI!',
    how: [
      'Lật úp cả khối (z2) cho mặt Vàng xuống đất, mặt Trắng lên trời.',
      'Nhìn góc Dưới–Trước–Phải: chưa có màu vàng úp xuống đất thì bé lặp nhịp Tay Phải P (2 hoặc 4 lần).',
      'Chỉ gạt mặt đáy D để đón góc tiếp theo vào chỗ đó — TUYỆT ĐỐI đừng xoay cả khối nha!',
      'Đừng dừng giữa chừng khi thấy khối hơi rối — làm đủ 4 góc là tự khớp đẹp ngay!',
    ],
    Y: '',
    mask: 0,
    cases: [
      [0, 2, 2, 2],
      [2, 4, 2, 4],
      [2, 4, 0, 0],
      [2, 0, 4, 0],
    ].map((c, i) => {
      const setup = inv(twistSeq(c));
      return {
        name: [
          'Có 1 góc vàng sẵn ở trên',
          'Chưa góc nào vàng ở trên',
          '2 góc vàng cạnh nhau',
          '2 góc vàng chéo nhau',
        ][i],
        setup,
        segs: build5(counts5(setup)),
      };
    }),
    tip: 'Đừng dừng giữa chừng khi thấy khối hơi rối — làm đủ 4 góc là tự khớp đẹp ngay! Chúc mừng siêu sao Rubik đã chiến thắng!',
  },
  {
    id: 'game',
    emoji: '🎮',
    tab: 'Trò chơi',
    shortTitle: 'Trò chơi',
    title: 'Góc Luyện Tay & Đố Vui Rubik',
    goal: 'Vừa chơi vừa thuộc làu 2 nhịp P / T và nhớ nhanh các ký hiệu xoay bằng hình khối 3D thật!',
    how: [
      'Chọn “Luyện nhịp P / T” để bấm theo 6 vòng phép màu.',
      'Chọn “Đố vui ký hiệu” để nhìn khối xoay rồi đoán đúng nước đi.',
      'Hoàn thành thử thách bé sẽ nhận ngay Ngôi Sao Trò Chơi ⭐!',
    ],
    mode: 'game',
    Y: '',
    mask: 0,
    cases: [],
    tip: '',
  },
  {
    id: 'm',
    emoji: '🎨',
    tab: 'Khối của bé',
    shortTitle: 'Khối của bé',
    title: 'Khối Rubik Của Bé — Tô Màu & Tự Xoay',
    goal: 'Tô đúng màu giống hệt khối Rubik bé đang cầm trên tay, rồi bấm xoay thử cho dễ làm theo!',
    how: [
      'Chạm vào ô màu để chọn cọ, rồi chạm vào từng ô trên bản đồ 6 mặt để tô.',
      'Bấm “✅ Kiểm tra khối” để xem bé đã tô đúng như khối thật chưa.',
      'Dùng các nút xoay to ở dưới khối 3D (có cả P, T, Quay lại, Xáo trộn) để luyện tay.',
    ],
    mode: 'mine',
    free: true,
    Y: '',
    mask: 0,
    cases: [],
    tip: '',
  },
];

export const STAR_IDS = ['n', '1', '2', '3', '4', '5', '6', '7', 'game'];

export const METHOD_COMPARISON = [
  {
    id: '7step',
    badge: 'Dễ nhất',
    name: '7 Bước Từng Tầng',
    formulas: 'Ít công thức (chủ yếu P, T, Sune và đổi góc)',
    strength: 'Rất trực quan, xong từng tầng rõ ràng, ít phải xoay cả khối.',
    bestFor: 'Bé mới bắt đầu và ba mẹ học cùng con lần đầu.',
  },
  {
    id: '8355',
    badge: 'Thông minh',
    name: 'Mẹo Cổng 8-3-5-5',
    formulas: 'Cực ít công thức, tận dụng góc trống làm thang máy',
    strength: 'Giải tầng giữa siêu ngắn chỉ 3 nước, hiểu bản chất khối sâu hơn.',
    bestFor: 'Bé đã quen 7 bước và thích chơi trò suy luận nhanh.',
  },
  {
    id: 'roux',
    badge: 'Nhanh & Gọn',
    name: 'Roux Hai Bức Tường',
    formulas: 'Xoay lát giữa M và tầng trên U cực mượt, không cần xây dấu cộng',
    strength: 'Tiết kiệm nước đi, giúp tay kéo lát giữa siêu linh hoạt.',
    bestFor: 'Bé đã tự giải được khối và muốn thử phong cách siêu tốc!',
  },
];

export const PRACTICE_TIPS = [
  {
    emoji: '🧱',
    title: 'Học cuốn chiếu từng tầng',
    desc: 'Ba mẹ giúp con tập chắc từng tầng (Hoa Cúc → Tầng 1 → Tầng 2 → Dấu cộng vàng → Đích) cho quen tay rồi mới qua bước mới nha.',
  },
  {
    emoji: '🎯',
    title: 'Không dừng giữa chừng ở bước 7',
    desc: 'Lúc xoay các góc vàng bằng nhịp P và gạt đáy D, khối sẽ tạm rối vài giây — nhắc bé cứ bình tĩnh làm đủ 4 góc là tự khớp đẹp ngay!',
  },
];

export const PARENT_GUIDE = [
  {
    day: 'Ngày 1',
    title: 'Làm quen & phép màu P × 6 (10 phút)',
    desc: 'Chỉ con cách cầm Vàng trên – Trắng dưới – Xanh lá trước. Cùng con bấm “Phép màu P × 6” và cười ồ lên khi khối tự về chỗ cũ.',
  },
  {
    day: 'Ngày 2',
    title: 'Trò chơi Hoa Cúc Trắng (10–15 phút)',
    desc: 'Chưa cần nhớ chữ cái R, U. Chỉ cần gọi “tìm 4 cánh trắng trồng quanh nhụy vàng rồi thả về nhà cùng màu”.',
  },
  {
    day: 'Ngày 3',
    title: 'Đưa 4 bạn góc trắng về nhà (10 phút)',
    desc: 'Ôn lại nhịp Tay Phải P (Lên – Qua – Xuống – Về). Lặp đến khi bé tự đọc nhịp và thấy mặt Trắng hoàn chỉnh.',
  },
  {
    day: 'Ngày 4',
    title: 'Xây tầng 2 với cặp đôi P và T (15 phút)',
    desc: 'Vào mục “🎮 Trò chơi” luyện nhịp T trước vài phút. Sau đó tập đặt 1–2 cạnh tầng giữa không có màu vàng.',
  },
  {
    day: 'Ngày 5',
    title: 'Dấu cộng vàng & khớp màu 4 cạnh (15 phút)',
    desc: 'Dùng câu chuyện Chấm → Chữ L → Đường ngang → Dấu cộng. Sau đó đặt 2 cạnh trùng màu ở Sau–Phải rồi làm Sune + U.',
  },
  {
    day: 'Ngày 6',
    title: 'Đưa 4 góc vàng về đúng phòng (10 phút)',
    desc: 'Nhắc con đừng xoay tầng trên nữa vì 4 cạnh đã khớp rồi. Chỉ xoay cả khối tìm 1 góc đúng phòng rồi đổi vòng 3 góc còn lại.',
  },
  {
    day: 'Ngày 7',
    title: 'Xoay góc vàng về đích & trao huy chương! (10 phút)',
    desc: 'Lật úp khối, nhắc con giữ bình tĩnh khi khối hơi rối và làm đều P + D đủ 4 góc. Hoàn thành cả khối nhớ chụp hình khen thưởng bé nhé!',
  },
];
