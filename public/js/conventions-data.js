/**
 * Dữ liệu trực quan hướng dẫn bé 7 tuổi các quy ước & nguyên tắc cơ bản khi xoay Rubik 3x3.
 * Pure ES module, không phụ thuộc DOM hay tài nguyên ngoài (chỉ dùng inline SVG).
 */

export const PIECE_TYPES = [
  {
    id: 'center',
    name: 'Ô Tâm (1 màu)',
    badge: 'Đội trưởng',
    desc: 'Nằm chính giữa mỗi mặt, luôn đứng yên cố định. Ô tâm màu nào thì cả mặt đó phải màu ấy!',
    svg: `<svg viewBox="0 0 80 80" aria-hidden="true">
      <rect x="6" y="6" width="68" height="68" rx="12" fill="#2b3348"/>
      <rect x="12" y="12" width="17" height="17" rx="3" fill="#c9d2e3"/>
      <rect x="31.5" y="12" width="17" height="17" rx="3" fill="#c9d2e3"/>
      <rect x="51" y="12" width="17" height="17" rx="3" fill="#c9d2e3"/>
      <rect x="12" y="31.5" width="17" height="17" rx="3" fill="#c9d2e3"/>
      <rect x="31.5" y="31.5" width="17" height="17" rx="3" fill="#ffd500" stroke="#ff6d00" stroke-width="2.5"/>
      <circle cx="40" cy="40" r="3.5" fill="#9a5200"/>
      <rect x="51" y="31.5" width="17" height="17" rx="3" fill="#c9d2e3"/>
      <rect x="12" y="51" width="17" height="17" rx="3" fill="#c9d2e3"/>
      <rect x="31.5" y="51" width="17" height="17" rx="3" fill="#c9d2e3"/>
      <rect x="51" y="51" width="17" height="17" rx="3" fill="#c9d2e3"/>
    </svg>`,
  },
  {
    id: 'edge',
    name: 'Mảnh Cạnh (2 màu)',
    badge: '12 bạn',
    desc: 'Nằm ở giữa mỗi cạnh của khối. Mỗi mảnh cạnh có 2 màu liền nhau (không bao giờ tách rời!).',
    svg: `<svg viewBox="0 0 80 80" aria-hidden="true">
      <rect x="6" y="6" width="68" height="68" rx="12" fill="#2b3348"/>
      <rect x="12" y="12" width="17" height="17" rx="3" fill="#c9d2e3"/>
      <rect x="31.5" y="12" width="17" height="17" rx="3" fill="#00a859" stroke="#ffffff" stroke-width="2.2"/>
      <rect x="51" y="12" width="17" height="17" rx="3" fill="#c9d2e3"/>
      <rect x="12" y="31.5" width="17" height="17" rx="3" fill="#ff6d00" stroke="#ffffff" stroke-width="2.2"/>
      <rect x="31.5" y="31.5" width="17" height="17" rx="3" fill="#d9e0ec"/>
      <rect x="51" y="31.5" width="17" height="17" rx="3" fill="#ff6d00" stroke="#ffffff" stroke-width="2.2"/>
      <rect x="12" y="51" width="17" height="17" rx="3" fill="#c9d2e3"/>
      <rect x="31.5" y="51" width="17" height="17" rx="3" fill="#00a859" stroke="#ffffff" stroke-width="2.2"/>
      <rect x="51" y="51" width="17" height="17" rx="3" fill="#c9d2e3"/>
    </svg>`,
  },
  {
    id: 'corner',
    name: 'Mảnh Góc (3 màu)',
    badge: '8 bạn',
    desc: 'Nằm ở 4 góc nhọn mỗi mặt. Mỗi mảnh góc luôn mang 3 màu khác nhau đi cùng nhau như 1 gia đình!',
    svg: `<svg viewBox="0 0 80 80" aria-hidden="true">
      <rect x="6" y="6" width="68" height="68" rx="12" fill="#2b3348"/>
      <rect x="12" y="12" width="17" height="17" rx="3" fill="#e5253f" stroke="#ffffff" stroke-width="2.2"/>
      <rect x="31.5" y="12" width="17" height="17" rx="3" fill="#c9d2e3"/>
      <rect x="51" y="12" width="17" height="17" rx="3" fill="#146ef5" stroke="#ffffff" stroke-width="2.2"/>
      <rect x="12" y="31.5" width="17" height="17" rx="3" fill="#c9d2e3"/>
      <rect x="31.5" y="31.5" width="17" height="17" rx="3" fill="#d9e0ec"/>
      <rect x="51" y="31.5" width="17" height="17" rx="3" fill="#c9d2e3"/>
      <rect x="12" y="51" width="17" height="17" rx="3" fill="#ffd500" stroke="#ffffff" stroke-width="2.2"/>
      <rect x="31.5" y="51" width="17" height="17" rx="3" fill="#c9d2e3"/>
      <rect x="51" y="51" width="17" height="17" rx="3" fill="#00a859" stroke="#ffffff" stroke-width="2.2"/>
    </svg>`,
  },
];

export const HOLD_FACES = [
  { code: 'Y', label: 'U · Mặt TRÊN', colorName: 'Vàng', emoji: '☀️', tip: 'Luôn hướng lên trần nhà' },
  { code: 'G', label: 'F · Mặt TRƯỚC', colorName: 'Xanh lá', emoji: '🌿', tip: 'Luôn hướng vào bụng bé' },
  { code: 'W', label: 'D · Mặt DƯỚI', colorName: 'Trắng', emoji: '❄️', tip: 'Luôn úp xuống mặt bàn' },
  { code: 'O', label: 'R · Mặt PHẢI', colorName: 'Cam', emoji: '🍊', tip: 'Bên tay phải của bé' },
  { code: 'R', label: 'L · Mặt TRÁI', colorName: 'Đỏ', emoji: '🍎', tip: 'Bên tay trái của bé' },
  { code: 'B', label: 'B · Mặt SAU', colorName: 'Xanh dương', emoji: '🌊', tip: 'Mặt quay ra phía xa bé' },
];

export const SYMBOL_RULES = [
  {
    badge: 'Không dấu',
    example: 'R · U · F',
    icon: '↻',
    title: 'Quay ¼ vòng theo kim đồng hồ',
    desc: 'Nhìn thẳng vào mặt đang xoay, quay một góc vuông thuận chiều kim đồng hồ chạy.',
  },
  {
    badge: "Dấu phẩy '",
    example: "R' · U' · F'",
    icon: '↺',
    title: 'Quay ¼ vòng ngược kim đồng hồ',
    desc: 'Cứ thấy dấu phẩy là bé quay ngược lại so với bình thường — giống như tua lại!',
  },
  {
    badge: 'Số 2',
    example: 'R2 · U2 · F2',
    icon: '🔄',
    title: 'Quay nửa vòng (2 lần liên tiếp)',
    desc: 'Xoay đủ 2 lần ¼ vòng (180°). Đặc biệt: quay sang trái hay sang phải đều ra kết quả giống hệt nhau!',
  },
];

export const FACE_PRACTICE_ROWS = [
  {
    face: 'R',
    colorCode: 'O',
    title: 'Mặt PHẢI (Cam)',
    hint: 'Giữ tay trái chắc, tay phải đẩy/kéo cột bên phải.',
    moves: [
      { tok: 'R', note: 'Đẩy cột bên phải LÊN trên' },
      { tok: "R'", note: 'Kéo cột bên phải XUỐNG dưới' },
      { tok: 'R2', note: 'Xoay cột phải nửa vòng' },
    ],
  },
  {
    face: 'L',
    colorCode: 'R',
    title: 'Mặt TRÁI (Đỏ)',
    hint: 'Nhớ ngược chiều với tay phải: chữ L không dấu là kéo XUỐNG!',
    moves: [
      { tok: 'L', note: 'Kéo cột bên trái XUỐNG dưới' },
      { tok: "L'", note: 'Đẩy cột bên trái LÊN trên' },
      { tok: 'L2', note: 'Xoay cột trái nửa vòng' },
    ],
  },
  {
    face: 'U',
    colorCode: 'Y',
    title: 'Mặt TRÊN (Vàng)',
    hint: 'Dùng ngón trỏ gạt nhẹ hàng trên cùng.',
    moves: [
      { tok: 'U', note: 'Gạt tầng trên sang TRÁI' },
      { tok: "U'", note: 'Gạt tầng trên sang PHẢI' },
      { tok: 'U2', note: 'Gạt tầng trên nửa vòng' },
    ],
  },
  {
    face: 'D',
    colorCode: 'W',
    title: 'Mặt DƯỚI (Trắng)',
    hint: 'Gạt tầng sát bàn: D đi sang PHẢI (ngược chiều với U).',
    moves: [
      { tok: 'D', note: 'Gạt tầng đáy sang PHẢI' },
      { tok: "D'", note: 'Gạt tầng đáy sang TRÁI' },
      { tok: 'D2', note: 'Gạt tầng đáy nửa vòng' },
    ],
  },
  {
    face: 'F',
    colorCode: 'G',
    title: 'Mặt TRƯỚC (Xanh lá)',
    hint: 'Xoay mặt đang nhìn thẳng giống vặn nắp chai hoặc vô lăng!',
    moves: [
      { tok: 'F', note: 'Vặn mặt trước sang PHẢI (theo kim đồng hồ)' },
      { tok: "F'", note: 'Vặn mặt trước sang TRÁI (ngược kim đồng hồ)' },
      { tok: 'F2', note: 'Vặn mặt trước nửa vòng' },
    ],
  },
  {
    face: 'B',
    colorCode: 'B',
    title: 'Mặt SAU (Xanh dương)',
    hint: 'Nếu nhìn từ phía trước: B làm cạnh trên mặt sau chạy sang TRÁI.',
    moves: [
      { tok: 'B', note: 'Cạnh trên mặt sau chạy sang TRÁI' },
      { tok: "B'", note: 'Cạnh trên mặt sau chạy sang PHẢI' },
      { tok: 'B2', note: 'Xoay mặt sau nửa vòng' },
    ],
  },
];

export const WHOLE_AND_MAGIC_MOVES = [
  { tok: 'y', note: 'Cầm cả khối xoay sang trái như xoay bàn tròn' },
  { tok: "y'", note: 'Cầm cả khối xoay sang phải ngược lại' },
  { tok: 'z2', note: 'Lật úp cả khối (Vàng xuống, Trắng lên)' },
  { tok: 'P', note: 'Nhịp Tay Phải: Lên – Qua – Xuống – Về' },
  { tok: 'T', note: 'Nhịp Tay Trái: Trước trái – Nóc phải – Trước về – Nóc trái' },
  { tok: 'P6', seq: 'P P P P P P', label: 'Thử P × 6', note: 'Làm 6 nhịp Tay Phải liên tiếp — khối quay về nguyên vẹn!' },
];
