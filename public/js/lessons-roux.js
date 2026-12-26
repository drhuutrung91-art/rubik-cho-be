/**
 * Phương pháp Roux "Hai Bức Tường" phiên bản thiếu nhi (pure ES module, không phụ thuộc DOM).
 * Bé học xây 2 bức tường trái – phải, xếp 4 góc tầng trên, rồi về đích siêu mượt bằng lát giữa M và tầng trên U!
 */
import { counts5, inv, twistSeq } from './cube-engine.js';
import { NK, S } from './lessons.js';

function buildRouxTwist(counts) {
  const segs = [
    ['z2', 'Lật úp cả khối để mặt vàng xuống đất nhé! Hai bức tường trái và phải vẫn giữ nguyên siêu đẹp.'],
  ];
  counts.forEach((n, i) => {
    if (n) {
      segs.push([
        Array(n).fill('P').join(' '),
        `Góc dưới–trước–phải chưa úp vàng xuống → bé làm nhịp Tay Phải P ${n} lần để xoay vàng xuống đất.${
          i === 0 ? ' Cứ bình tĩnh nếu các ô trên trông hơi rối — làm hết 4 góc là 2 bức tường tự đẹp lại ngay!' : ''
        }`,
      ]);
    }
    const skip = n ? '' : 'Góc này vàng úp sẵn rồi → bỏ qua luôn nha! ';
    segs.push([
      'D',
      skip +
        (i < 3
          ? 'Chỉ gạt nhẹ mặt đáy D để đón bạn góc tiếp theo vào chỗ.'
          : 'Gạt D lần cuối — cả 2 bức tường và 4 góc vàng đều khớp đẹp như mới!'),
    ]);
  });
  segs.push(['z2', 'Lật khối lại nào: 2 bức tường chắc chắn và cả 4 góc tầng trên đã xong!']);
  return segs;
}

const r3TwistSetup = inv(twistSeq([2, 4, 0, 0]));

export const STAR_IDS_ROUX = ['r0', 'r1', 'r2', 'r3', 'r4'];

export const STEPS_ROUX = [
  {
    id: 'r0',
    emoji: '🧩',
    tab: 'Làm quen Roux',
    shortTitle: 'Làm quen',
    title: 'Làm quen cách xếp Hai Bức Tường & Lát Giữa',
    goal: 'Biết cách kéo lát giữa M siêu vui và hiểu đường đi của cách xếp 2 bức tường gọn gàng.',
    how: [
      'Thay vì làm dấu cộng trước, bé sẽ xây 2 bức tường đứng: bức tường TRÁI và bức tường PHẢI.',
      'Ở giữa 2 bức tường là khe “lát giữa” tự do! Bé tha hồ xoay mà không sợ hỏng 2 bức tường.',
      "Nhớ 3 động tác lát giữa siêu dễ: M (kéo xuống như mặt trái), M' (đẩy lên), M2 (xoay nửa vòng).",
    ],
    demo: true,
    Y: '',
    mask: 0,
    cases: [
      {
        name: 'M (kéo lát giữa xuống)',
        segs: [
          ['M', 'Kéo lát ở giữa đi xuống dưới (giống chiều xoay mặt trái L). Hai bức tường hai bên đứng yên hoàn toàn!'],
        ],
      },
      {
        name: "M' (đẩy lát giữa lên)",
        segs: [
          ["M'", 'Đẩy lát ở giữa đi lên trên về lại phía mặt trời vàng. Siêu mượt luôn nè!'],
        ],
      },
      {
        name: 'M2 (xoay lát giữa nửa vòng)',
        segs: [
          ['M2', 'Xoay lát ở giữa đúng nửa vòng tròn (2 lần liên tiếp). Bé thử đẩy bằng ngón áp út nha!'],
        ],
      },
      {
        name: 'Phép màu M × 4',
        segs: [
          ['M', 'Kéo lát giữa xuống — lần 1/4. Các ô giữa bắt đầu chạy vòng nè!'],
          ['M', 'Lần 2/4: mặt vàng và mặt trắng đổi chỗ cho nhau rồi!'],
          ['M', 'Lần 3/4: cố lên, sắp về nhà cũ rồi bé ơi!'],
          ['M', 'Lần 4/4: Ting! Cả khối trở về nguyên vẹn như lúc ban đầu!'],
        ],
      },
      {
        name: 'Phép màu M2 × 2',
        segs: [
          ['M2', 'Lần 1/2: xoay lát giữa nửa vòng tròn — mặt vàng nhảy xuống đáy!'],
          ['M2', 'Lần 2/2: xoay thêm nửa vòng nữa là về chỗ cũ ngay!'],
        ],
      },
    ],
    tip: 'Mẹo vui: bé bấm “Phép màu M × 4” vài lần để tay quen kéo lát giữa mà không làm xê dịch 2 bức tường hai bên nhé!',
  },
  {
    id: 'r1',
    emoji: '🧱',
    tab: 'Khối Trái',
    shortTitle: 'Bước 1',
    title: 'Bước 1 · Xây Bức Tường Trái',
    goal: 'Ghép kín bức tường bên trái (gồm 2 tầng dưới của mặt màu đỏ) đúng màu cả mặt trước, sau, trái và đáy.',
    how: [
      'Cầm khối chuẩn: Vàng ở trên, Trắng ở dưới, Xanh lá quay về bụng bé, Đỏ ở bên trái.',
      'Bức tường trái gồm 6 viên nhỏ xếp thành 2 hàng cao × 3 ô sâu ngay bên tay trái.',
      'Lắp từng góc trắng–đỏ và từng cạnh bên trái vào cho kín khít một bức tường vững chắc!',
    ],
    Y: '',
    mask: 9,
    cases: [
      {
        name: 'Đưa góc trắng–xanh lá–đỏ vào tường trái',
        segs: [
          ["L'", 'Đẩy mặt trái lên để mở chỗ đón bạn góc trước–trái và bạn cạnh đỏ–xanh lá.'],
          ["U'", "Gạt nhẹ tầng trên sang phải để hai bạn ghép sát vào nhau."],
          ['L', 'Kéo mặt trái xuống — cả góc lẫn cạnh ngồi ngay ngắn vào bức tường trái!'],
        ],
      },
      {
        name: 'Đưa góc trắng–xanh dương–đỏ vào tường trái',
        segs: [
          ['L', 'Kéo mặt trái xuống để mở khe phía sau bên trái đón bạn góc sau–trái.'],
          ['U', 'Gạt tầng trên sang trái đưa bạn góc khớp vào đúng hàng.'],
          ["L'", 'Đẩy mặt trái lên — phần sau bức tường trái đã kín mít siêu đẹp!'],
        ],
      },
      {
        name: 'Lắp nốt bạn cạnh giữa–trước bên trái',
        segs: [
          ["U' L' U L", 'Gạt tầng trên tránh sang bên, mở khe trái lên rồi khép bạn cạnh xanh lá–đỏ sát góc trắng.'],
          ["U F U' F'", 'Đưa cặp đôi nhẹ nhàng lọt vào khe — xong trọn vẹn bức tường bên trái rồi!'],
        ],
      },
    ],
    tip: 'Khi mới học, bé chỉ cần nhìn các ô sáng màu ở bên trái thôi (các ô xám cứ kệ nó nha cho đỡ rối mắt)!',
  },
  {
    id: 'r2',
    emoji: '🏗️',
    tab: 'Khối Phải',
    shortTitle: 'Bước 2',
    title: 'Bước 2 · Xây Bức Tường Phải',
    goal: 'Hoàn thiện bức tường bên phải (mặt cam) mà KHÔNG làm hỏng bức tường bên trái đã xây xong!',
    how: [
      'Từ bước này, bé chỉ dùng mặt PHẢI (R), tầng trên (U) và lát giữa (M) — nhờ vậy bức tường trái luôn đứng yên an toàn!',
      'Đưa từng cặp góc–cạnh màu cam vào bên phải cho đủ 2 hàng cao × 3 ô sâu.',
      'Thử tận dụng lát giữa M để kéo viên cạnh từ đáy lên cực nhanh nhé!',
    ],
    Y: '',
    mask: 10,
    cases: [
      {
        name: 'Đưa góc phải–trước bằng 3 nhịp',
        segs: [
          ['R', 'Đẩy mặt phải lên đón bạn góc trước–phải và cạnh cam–xanh lá. Bức tường trái vẫn đứng yên nha!'],
          ['U', 'Gạt tầng trên sang trái cho hai bạn ghép chặt vào khe.'],
          ["R'", 'Kéo mặt phải xuống — bức tường phải sáng bóng luôn!'],
        ],
      },
      {
        name: 'Ghép cặp góc–cạnh bằng 4 nhịp',
        segs: [
          ['U', 'Gạt tầng trên sang trái đưa bạn góc trắng–xanh lá–cam sẵn sàng ngay phía trên.'],
          ["R U' R'", 'Đẩy mặt phải lên, trả tầng trên sang phải rồi kéo mặt phải xuống — hai bức tường khớp đôi hoàn hảo!'],
        ],
      },
      {
        name: 'Dùng lát giữa M lắp gọn tường phải',
        segs: [
          ["U' M' U2 M", 'Đẩy lát giữa lên rồi xoay U2 kéo lát giữa xuống để đưa bạn cạnh bên phải lên đúng chỗ!'],
          ["R U' R'", 'Gạt và đóng mặt phải 3 nhịp thật gọn — cả hai bức tường trái và phải đều vững như núi!'],
        ],
      },
    ],
    tip: 'Bí kíp xịn: chỉ xoay R, U và M thì bức tường bên trái của con chẳng bao giờ bị vỡ đâu!',
  },
  {
    id: 'r3',
    emoji: '👑',
    tab: '4 Góc Trên',
    shortTitle: 'Bước 3',
    title: 'Bước 3 · Xếp Đẹp 4 Góc Tầng Trên',
    goal: 'Đưa 4 bạn góc ở tầng trên cùng về đúng phòng và ngửa màu vàng lên trời, vẫn giữ nguyên 2 bức tường hai bên!',
    how: [
      'Bé cứ dùng lại những câu thần chú đã quen: đổi vòng 3 góc để đặt góc về đúng phòng.',
      'Sau đó dùng thần chú xoay góc hoặc lật úp làm nhịp Tay Phải P + gạt đáy D để 4 góc vàng đều ngửa lên trời.',
      'Lúc này các ô cạnh ở giữa kệ tạm đó — bước cuối mình xử lý trong chớp mắt thôi!',
    ],
    Y: '',
    mask: 11,
    cases: [
      {
        name: 'Đổi vòng 3 góc về đúng phòng',
        segs: [
          [NK, "Giữ góc trên–trước–phải đứng yên, làm U · R · U' · L' · U · R' · U' · L — cả 4 góc đều về đúng màu, 2 bức tường vẫn nguyên vẹn!"],
        ],
      },
      {
        name: 'Xoay 3 góc cho vàng ngửa lên trời',
        segs: [
          [S, "Đọc câu thần chú quen thuộc R · U · R' · U · R · U2 · R' — ba góc xoay thẳng lên, cả 2 bức tường không hề bị hỏng!"],
        ],
      },
      {
        name: 'Lật úp chỉnh từng góc bằng nhịp P',
        setup: r3TwistSetup,
        segs: buildRouxTwist(counts5(r3TwistSetup)),
      },
    ],
    tip: 'Thích quá phải không bé! Mọi công thức góc bé đã học ở cách 7 bước đều dùng lại được hết ở bước này luôn!',
  },
  {
    id: 'r4',
    emoji: '⚡',
    tab: '6 Cạnh Cuối',
    shortTitle: 'Bước 4',
    title: 'Bước 4 · Giải 6 Cạnh Cuối Bằng M & U!',
    goal: 'Chỉ dùng đúng 2 động tác: lát giữa M và tầng trên U để hoàn thành trọn vẹn cả khối Rubik!',
    how: [
      'Hai bức tường và 4 góc trên đều đã hoàn hảo — giờ chỉ còn 6 bạn cạnh ở giữa và tầng trên thôi.',
      'Chỉ được phép xoay lát giữa (M, M\', M2) và tầng trên (U, U\', U2) — siêu dễ nhớ và tay chạy cực nhanh!',
      'Đưa các bạn cạnh vàng ngửa lên đúng mặt, rồi đổi vòng về đúng chỗ là CHIẾN THẮNG!',
    ],
    Y: '',
    mask: 0,
    cases: [
      {
        name: 'Đổi vòng 3 cạnh siêu nhanh',
        segs: [
          ['U2', 'Gạt tầng trên nửa vòng để đưa cạnh bị lạc ra phía trước.'],
          ["M'", 'Đẩy lát giữa lên đón bạn cạnh từ đáy bay lên trên!'],
          ['U2', 'Xoay tầng trên nửa vòng lần nữa để đổi chỗ cho khớp màu.'],
          ['M', 'Kéo lát giữa xuống — Ting! Cả 6 bạn cạnh về nhà hết rồi!'],
        ],
      },
      {
        name: 'Đổi chéo 2 cặp cạnh đối diện',
        segs: [
          ['M2 U2', 'Đổi chỗ nửa vòng lát giữa và nửa vòng tầng trên lần thứ nhất.'],
          ['M2 U2', 'Lặp lại thêm đúng 1 lần nữa — BÙM! Cả khối Rubik hoàn thành sạch đẹp!'],
        ],
      },
      {
        name: 'Lật 2 cạnh trước–sau cho vàng ngửa lên',
        segs: [
          ["M' U M' U M' U2", 'Nửa đầu: đẩy lát giữa lên và gạt U ba nhịp, rồi xoay nửa vòng U2 để lật đôi cạnh trước–sau!'],
          ['M U M U M U2', 'Nửa sau: kéo lát giữa xuống và gạt U ba nhịp, kết bằng U2 — sáng rực cả khối!'],
        ],
      },
      {
        name: 'Đổi cùng lúc 2 cặp cạnh tầng trên',
        segs: [
          ['M2 U M2', 'Xoay nửa vòng lát giữa, gạt tầng trên sang trái, rồi xoay nửa vòng lát giữa.'],
          ['U2 M2 U M2', 'Xoay nửa vòng U2 rồi lặp lại M2 · U · M2 — hoàn thành cực chất luôn bé ơi!'],
        ],
      },
    ],
    tip: 'Thử bấm chạy chậm rồi nhìn mỗi ngón tay kéo M và gạt U — bé sẽ thấy cách này mượt như ảo thuật gia luôn!',
  },
];
