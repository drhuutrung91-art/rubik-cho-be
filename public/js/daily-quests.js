/**
 * Nhiệm vụ nhỏ mỗi ngày, chuỗi ngày chăm chỉ (streak) và bộ áo màu (skin) cho khối Rubik.
 */
const STORAGE_KEY = 'rubik-kids-daily';

export const CUBE_SKINS = {
  classic: {
    id: 'classic',
    name: '🎲 Cổ điển',
    unlockStars: 0,
    unlockQuests: 0,
    bodyHex: 0x171b26,
    stageClass: 'skin-classic',
    palette: null,
  },
  candy: {
    id: 'candy',
    name: '🍬 Kẹo Ngọt Pastel',
    unlockStars: 2,
    unlockQuests: 1,
    bodyHex: 0xfff3f8,
    stageClass: 'skin-candy',
    palette: {
      Y: '#ffe066',
      W: '#ffffff',
      G: '#51cf96',
      B: '#5aa9ff',
      O: '#ffa25b',
      R: '#ff6b8b',
    },
  },
  space: {
    id: 'space',
    name: '🚀 Vũ Trụ Phát Sáng',
    unlockStars: 5,
    unlockQuests: 2,
    bodyHex: 0x0b1026,
    stageClass: 'skin-space',
    palette: {
      Y: '#fff04d',
      W: '#e8f4ff',
      G: '#00e68a',
      B: '#3b82ff',
      O: '#ff8533',
      R: '#ff3864',
    },
  },
  wood: {
    id: 'wood',
    name: '🪵 Khối Gỗ Đồ Chơi',
    unlockStars: 8,
    unlockQuests: 3,
    bodyHex: 0x7a4f2b,
    stageClass: 'skin-wood',
    palette: {
      Y: '#f2c14e',
      W: '#faf3e3',
      G: '#3c9d63',
      B: '#2f6ea5',
      O: '#e37735',
      R: '#c93b44',
    },
  },
};

const QUEST_POOLS = {
  case: [
    { emoji: '🧩', title: 'Bé xem xong 1 tình huống hướng dẫn', target: 1 },
    { emoji: '📖', title: 'Con luyện xong 2 tình huống nhỏ hôm nay', target: 2 },
    { emoji: '⭐', title: 'Hoàn thành 1 bài luyện tập thú vị', target: 1 },
    { emoji: '🎯', title: 'Bé tập lại 2 bước giải Rubik cùng nhau', target: 2 },
  ],
  swipe: [
    { emoji: '👆', title: 'Bé tự vuốt xoay khối 5 lần nhé', target: 5 },
    { emoji: '✨', title: 'Con vuốt tay luyện 6 nước thật dẻo', target: 6 },
    { emoji: '🎮', title: 'Thử vuốt xoay khéo léo 8 lượt nha', target: 8 },
    { emoji: '🖐️', title: 'Bé luyện tay 10 lần vuốt khối 3D', target: 10 },
  ],
  quiz: [
    { emoji: '🧠', title: 'Bé trả lời đúng 1 câu đố vui ký hiệu', target: 1 },
    { emoji: '💡', title: 'Chơi đố vui đúng 2 câu để nhận thưởng', target: 2 },
    { emoji: '🏅', title: 'Đoán đúng 3 nước xoay trong góc trò chơi', target: 3 },
  ],
};

function hashDateKey(dateKey) {
  const s = String(dateKey || '');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Lấy mã ngày theo giờ địa phương dạng 'YYYY-MM-DD'.
 */
export function getTodayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getPrevDateKey(dateKey) {
  const parts = String(dateKey || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '';
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  dt.setDate(dt.getDate() - 1);
  return getTodayKey(dt);
}

/**
 * Sinh 3 nhiệm vụ nhỏ ổn định theo từng ngày: case, swipe, quiz.
 */
export function getDailyQuestsForDate(dateKey) {
  const key = String(dateKey || getTodayKey());
  const seed = hashDateKey(key);
  const caseItem = QUEST_POOLS.case[seed % QUEST_POOLS.case.length];
  const swipeItem = QUEST_POOLS.swipe[(seed >>> 3) % QUEST_POOLS.swipe.length];
  const quizItem = QUEST_POOLS.quiz[(seed >>> 6) % QUEST_POOLS.quiz.length];

  return [
    { id: `${key}-case`, type: 'case', ...caseItem },
    { id: `${key}-swipe`, type: 'swipe', ...swipeItem },
    { id: `${key}-quiz`, type: 'quiz', ...quizItem },
  ];
}

function defaultDailyState(dateKey) {
  return {
    dateKey,
    progress: { case: 0, swipe: 0, quiz: 0 },
    completedQuestIds: [],
    streak: 0,
    lastCompletedDate: null,
    completedQuestsTotal: 0,
    selectedSkin: 'classic',
    parentUnlockAll: false,
  };
}

/**
 * Đọc trạng thái nhiệm vụ hàng ngày an toàn từ storage.
 */
export function loadDailyState(storage, dateKey = getTodayKey()) {
  const base = defaultDailyState(dateKey);
  if (!storage || typeof storage.getItem !== 'function') return base;

  let raw = null;
  try {
    const text = storage.getItem(STORAGE_KEY);
    if (text) raw = JSON.parse(text);
  } catch {
    return base;
  }

  if (!raw || typeof raw !== 'object') return base;

  const sameDay = raw.dateKey === dateKey;
  const lastCompletedDate = typeof raw.lastCompletedDate === 'string' ? raw.lastCompletedDate : null;
  const prevKey = getPrevDateKey(dateKey);
  const rawStreak = Number.isFinite(raw.streak) && raw.streak > 0 ? Math.floor(raw.streak) : 0;
  const streak =
    lastCompletedDate === dateKey || lastCompletedDate === prevKey ? rawStreak : 0;

  const rawProgress = sameDay && raw.progress && typeof raw.progress === 'object' ? raw.progress : {};
  const progress = {
    case: Number.isFinite(rawProgress.case) && rawProgress.case > 0 ? Math.floor(rawProgress.case) : 0,
    swipe: Number.isFinite(rawProgress.swipe) && rawProgress.swipe > 0 ? Math.floor(rawProgress.swipe) : 0,
    quiz: Number.isFinite(rawProgress.quiz) && rawProgress.quiz > 0 ? Math.floor(rawProgress.quiz) : 0,
  };

  const completedQuestIds =
    sameDay && Array.isArray(raw.completedQuestIds)
      ? raw.completedQuestIds.filter((id) => typeof id === 'string')
      : [];

  const completedQuestsTotal =
    Number.isFinite(raw.completedQuestsTotal) && raw.completedQuestsTotal > 0
      ? Math.floor(raw.completedQuestsTotal)
      : 0;

  const selectedSkin =
    typeof raw.selectedSkin === 'string' && CUBE_SKINS[raw.selectedSkin]
      ? raw.selectedSkin
      : 'classic';

  return {
    dateKey,
    progress,
    completedQuestIds,
    streak,
    lastCompletedDate,
    completedQuestsTotal,
    selectedSkin,
    parentUnlockAll: Boolean(raw.parentUnlockAll),
  };
}

/**
 * Lưu trạng thái nhiệm vụ hàng ngày an toàn vào storage.
 */
export function saveDailyState(storage, state) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/**
 * Ghi nhận tiến độ nhiệm vụ hàng ngày và cập nhật streak khi bé hoàn thành đủ 3 nhiệm vụ.
 */
export function recordQuestEvent(state, eventType, amount = 1, dateKey = getTodayKey()) {
  const sameDay = state && state.dateKey === dateKey;
  const baseProgress = sameDay && state.progress && typeof state.progress === 'object'
    ? {
        case: Number(state.progress.case) || 0,
        swipe: Number(state.progress.swipe) || 0,
        quiz: Number(state.progress.quiz) || 0,
      }
    : { case: 0, swipe: 0, quiz: 0 };

  const completedSet = new Set(
    sameDay && Array.isArray(state.completedQuestIds) ? state.completedQuestIds : []
  );

  let streak = Number.isFinite(state?.streak) && state.streak > 0 ? Math.floor(state.streak) : 0;
  let lastCompletedDate =
    typeof state?.lastCompletedDate === 'string' ? state.lastCompletedDate : null;
  const prevKey = getPrevDateKey(dateKey);
  if (lastCompletedDate !== dateKey && lastCompletedDate !== prevKey) {
    streak = 0;
  }

  let completedQuestsTotal =
    Number.isFinite(state?.completedQuestsTotal) && state.completedQuestsTotal > 0
      ? Math.floor(state.completedQuestsTotal)
      : 0;

  const quests = getDailyQuestsForDate(dateKey);
  const delta = Number.isFinite(amount) && amount > 0 ? amount : 0;

  const matchingQuest = quests.find((q) => q.type === eventType);
  if (matchingQuest && delta > 0) {
    const nextVal = Math.min(matchingQuest.target, (baseProgress[eventType] || 0) + delta);
    baseProgress[eventType] = nextVal;
    if (nextVal >= matchingQuest.target && !completedSet.has(matchingQuest.id)) {
      completedSet.add(matchingQuest.id);
      completedQuestsTotal += 1;
    }
  }

  // Khi hoàn thành đủ cả 3 nhiệm vụ lần đầu trong ngày, tăng chuỗi ngày chăm chỉ.
  const allDone = quests.every((q) => completedSet.has(q.id));
  if (allDone && lastCompletedDate !== dateKey) {
    streak = lastCompletedDate === prevKey ? streak + 1 : 1;
    lastCompletedDate = dateKey;
  }

  return {
    dateKey,
    progress: baseProgress,
    completedQuestIds: Array.from(completedSet),
    streak,
    lastCompletedDate,
    completedQuestsTotal,
    selectedSkin:
      typeof state?.selectedSkin === 'string' && CUBE_SKINS[state.selectedSkin]
        ? state.selectedSkin
        : 'classic',
    parentUnlockAll: Boolean(state?.parentUnlockAll),
  };
}

/**
 * Kiểm tra xem bé đã mở khoá bộ áo màu khối Rubik chưa.
 */
export function isSkinUnlocked(
  skinId,
  totalStars = 0,
  completedQuestsTotal = 0,
  parentUnlockAll = false
) {
  if (parentUnlockAll) return true;
  if (skinId === 'classic') return true;
  const skin = CUBE_SKINS[skinId];
  if (!skin) return false;
  return totalStars >= skin.unlockStars || completedQuestsTotal >= skin.unlockQuests;
}
