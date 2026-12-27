const STATS_KEY_PREFIX = 'smartflash_card_stats_v1_';

function buildKey(userId, setId) {
  if (!setId) return null;
  const userScope = userId ? `u${userId}` : 'guest';
  return `${STATS_KEY_PREFIX}${userScope}_s${setId}`;
}

export function readCardStudyStats(userId, setId) {
  const key = buildKey(userId, setId);
  if (!key || typeof window === 'undefined') {
    return { resetAt: null, cards: {} };
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { resetAt: null, cards: {} };
    const parsed = JSON.parse(raw);
    return {
      resetAt: typeof parsed?.resetAt === 'number' ? parsed.resetAt : null,
      cards: parsed?.cards && typeof parsed.cards === 'object' ? parsed.cards : {},
    };
  } catch {
    return { resetAt: null, cards: {} };
  }
}

export function recordCardStudyExposure(userId, setId, cardId, isCorrect) {
  const key = buildKey(userId, setId);
  if (!key || cardId == null || typeof window === 'undefined') return;
  try {
    const current = readCardStudyStats(userId, setId);
    const cid = String(cardId);
    const prev = current.cards[cid] || {
      exposures: 0,
      correctStreak: 0,
      correctCount: 0,
      wrongCount: 0,
      lastStudiedAt: 0,
    };

    const nextEntry = {
      exposures: (prev.exposures || 0) + 1,
      correctStreak: isCorrect ? (prev.correctStreak || 0) + 1 : 0,
      correctCount: (prev.correctCount || 0) + (isCorrect ? 1 : 0),
      wrongCount: (prev.wrongCount || 0) + (isCorrect ? 0 : 1),
      lastStudiedAt: Date.now(),
    };

    const updated = {
      ...current,
      cards: {
        ...current.cards,
        [cid]: nextEntry,
      },
    };
    window.localStorage.setItem(key, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetCardStudyStats(userId, setId) {
  const key = buildKey(userId, setId);
  if (!key || typeof window === 'undefined') return null;
  const resetPayload = {
    resetAt: Date.now(),
    cards: {},
  };
  try {
    window.localStorage.setItem(key, JSON.stringify(resetPayload));
  } catch {
    // Ignore storage quota errors
  }
  return resetPayload;
}
