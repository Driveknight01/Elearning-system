const MODE_PROGRESSION_ORDER = ['FLASHCARD_KNOW', 'MULTIPLE_CHOICE', 'WRITTEN'];
const MODE_RANK = {
  FLASHCARD_KNOW: 0,
  MULTIPLE_CHOICE: 1,
  WRITTEN: 2,
};
const BATCH_SIZE = 10;
const REQUEUE_OFFSET = 5;

function shuffleCopy(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Ensure every question has 4 multiple-choice options when MULTIPLE_CHOICE is needed.
 */
function buildMcOptions(card, allCards) {
  if (Array.isArray(card.options) && card.options.length >= 2) {
    return card.options;
  }
  const expected = (card.expectedAnswer || '').trim();
  const seen = new Set([expected.toLowerCase()]);
  const candidates = [];

  for (const other of allCards) {
    const ans = (other.expectedAnswer || '').trim();
    if (!ans || seen.has(ans.toLowerCase())) continue;
    seen.add(ans.toLowerCase());
    candidates.push({
      ans,
      score: Math.abs(ans.length - expected.length) + Math.random() * 4,
    });
  }

  candidates.sort((a, b) => a.score - b.score);
  const distractors = candidates.slice(0, 3).map((c) => c.ans);

  return shuffleCopy([expected, ...distractors]);
}

/**
 * Enforce at most 2 of 3 modes active at a time;
 * if all 3 are selected, default to MULTIPLE_CHOICE + WRITTEN.
 */
export function normalizeActiveModes(enabledTypes) {
  const orderedTypes = MODE_PROGRESSION_ORDER.filter((t) => (enabledTypes || []).includes(t));
  if (orderedTypes.length === 0) return ['MULTIPLE_CHOICE'];
  if (orderedTypes.length >= 3) return ['MULTIPLE_CHOICE', 'WRITTEN'];
  return orderedTypes;
}

/**
 * Generate a Quizlet-style masked hint (e.g. "pear" -> "pe__")
 * revealing ~40-50% of each word's leading characters.
 */
export function buildWrittenHint(expectedAnswer, customHint = '') {
  if (customHint && customHint.trim()) return customHint.trim();
  const raw = (expectedAnswer || '').trim();
  if (!raw) return '';

  const words = raw.split(/\s+/);
  const maxWords = 5;
  const masked = words.slice(0, maxWords).map((word) => {
    const len = word.length;
    if (len <= 1) return '_';
    const revealCount =
      len <= 3 ? 1 : len <= 5 ? 2 : Math.min(4, Math.ceil(len * 0.4));
    return word.slice(0, revealCount) + '_'.repeat(len - revealCount);
  });

  return words.length > maxWords ? `${masked.join(' ')} ...` : masked.join(' ');
}

/**
 * Build an interleaved Adaptive Learn queue across 1..2 enabled modes:
 * - Progression order: FLASHCARD_KNOW -> MULTIPLE_CHOICE -> WRITTEN
 * - If 3 modes are selected, defaults to MULTIPLE_CHOICE -> WRITTEN
 * - Total target = cards.length * activeTypes.length
 * - Batched by 10 cards per chunk: 10 of Mode 1 -> 10 of Mode 2 -> next chunk
 * - When shuffle=false, weaker cards (lower DKT mastery) are prioritized first.
 */
export function buildAdaptiveLearnQueue(rawQuestions, enabledTypes, shuffle = false) {
  const activeTypes = normalizeActiveModes(enabledTypes);

  // Deduplicate by cardId so each card appears once per enabled mode
  const uniqueMap = new Map();
  for (const q of rawQuestions || []) {
    if (!uniqueMap.has(q.cardId)) {
      uniqueMap.set(q.cardId, q);
    }
  }
  const baseCards = Array.from(uniqueMap.values());
  if (baseCards.length === 0) {
    return { queue: [], totalTarget: 0 };
  }

  const orderedCards = shuffle
    ? shuffleCopy(baseCards)
    : [...baseCards].sort((a, b) => (a.dktMastery ?? 0.5) - (b.dktMastery ?? 0.5));

  const queue = [];
  for (let start = 0; start < orderedCards.length; start += BATCH_SIZE) {
    const chunk = orderedCards.slice(start, start + BATCH_SIZE);

    for (const mode of activeTypes) {
      const modeChunk = shuffle ? shuffleCopy(chunk) : chunk;
      for (const card of modeChunk) {
        queue.push({
          ...card,
          questionType: mode,
          options: mode === 'MULTIPLE_CHOICE' ? buildMcOptions(card, orderedCards) : card.options,
          _instanceKey: `${card.cardId}-${mode}`,
          _missCount: 0,
        });
      }
    }
  }

  return {
    queue,
    totalTarget: orderedCards.length * activeTypes.length,
  };
}

/**
 * Re-insert a missed question ~5 questions ahead (spaced retrieval inside session)
 * AND enforce Prerequisite Ordering: if a harder mode (e.g. WRITTEN) of the SAME card
 * currently sits before or right next to the re-inserted easier mode (e.g. MULTIPLE_CHOICE),
 * push that harder mode behind the easier retry so Easy always precedes Hard.
 */
export function requeueMissedQuestion(queue, currentIndex, missedQuestion) {
  const updatedQuestion = {
    ...missedQuestion,
    _missCount: (missedQuestion._missCount || 0) + 1,
    _previouslyMissed: true,
  };
  const missedRank = MODE_RANK[missedQuestion.questionType] ?? 1;
  const nextQueue = [...queue];
  const insertAt = Math.min(nextQueue.length, currentIndex + 1 + REQUEUE_OFFSET);
  nextQueue.splice(insertAt, 0, updatedQuestion);

  // Check if a harder mode of the same card sits before `insertAt + 2`
  const deferredHarder = [];
  const head = nextQueue.slice(0, currentIndex + 1);
  const tail = [];
  const retryPosInTail = insertAt - (currentIndex + 1);

  nextQueue.slice(currentIndex + 1).forEach((item, idx) => {
    const itemRank = MODE_RANK[item.questionType] ?? 1;
    if (
      idx !== retryPosInTail &&
      idx <= retryPosInTail + 1 &&
      item.cardId === missedQuestion.cardId &&
      itemRank > missedRank
    ) {
      deferredHarder.push(item);
    } else {
      tail.push(item);
    }
  });

  if (deferredHarder.length > 0) {
    const newRetryIdx = tail.findIndex((item) => item === updatedQuestion);
    const deferInsertPos = Math.min(tail.length, (newRetryIdx >= 0 ? newRetryIdx : 0) + 4);
    tail.splice(deferInsertPos, 0, ...deferredHarder);
  }

  return [...head, ...tail];
}

/**
 * At the start of a new progress segment (after Round Break), pull up to `maxPull`
 * questions belonging to cards missed in earlier segments to the front of the new segment.
 */
export function prioritizeMissedAtSegmentStart(queue, nextStartIndex, missedCardIds, maxPull = 2) {
  if (!missedCardIds || missedCardIds.size === 0 || nextStartIndex >= queue.length) {
    return queue;
  }

  const head = queue.slice(0, nextStartIndex);
  const tail = queue.slice(nextStartIndex);

  const prioritized = [];
  const remaining = [];
  const pulledCards = new Set();

  for (const item of tail) {
    if (
      prioritized.length < maxPull &&
      missedCardIds.has(item.cardId) &&
      !pulledCards.has(item.cardId)
    ) {
      prioritized.push({ ...item, _previouslyMissed: true });
      pulledCards.add(item.cardId);
    } else {
      remaining.push(item);
    }
  }

  if (prioritized.length === 0) return queue;
  return [...head, ...prioritized, ...remaining];
}

/**
 * Rebuild ONLY the remaining tail of the session when the user toggles modes or shuffle
 * mid-session, preserving already-completed progress (`knownCount`) without resetting to 0.
 */
export function rebuildRemainingQueue(
  baseCards,
  completedModeKeys,
  enabledTypes,
  shuffle = false,
  missedCardIds = new Set(),
  currentTailFallback = []
) {
  const activeTypes = normalizeActiveModes(enabledTypes);

  const uniqueMap = new Map();
  for (const q of baseCards || []) {
    if (!uniqueMap.has(q.cardId)) {
      uniqueMap.set(q.cardId, q);
    }
  }
  const allCards = Array.from(uniqueMap.values());
  if (allCards.length === 0) return [];

  const orderedCards = shuffle
    ? shuffleCopy(allCards)
    : [...allCards].sort((a, b) => (a.dktMastery ?? 0.5) - (b.dktMastery ?? 0.5));

  const remaining = [];
  for (let start = 0; start < orderedCards.length; start += BATCH_SIZE) {
    const chunk = orderedCards.slice(start, start + BATCH_SIZE);
    for (const mode of activeTypes) {
      const modeChunk = shuffle ? shuffleCopy(chunk) : chunk;
      for (const card of modeChunk) {
        const key = `${card.cardId}-${mode}`;
        if (completedModeKeys && completedModeKeys.has(key)) continue;
        remaining.push({
          ...card,
          questionType: mode,
          options: mode === 'MULTIPLE_CHOICE' ? buildMcOptions(card, orderedCards) : card.options,
          _instanceKey: key,
          _missCount: 0,
          _previouslyMissed: missedCardIds.has(card.cardId),
        });
      }
    }
  }

  // If all cards were already completed under the newly selected mode(s) while other modes had cards left,
  // convert the remaining tail cards to the primary newly selected mode so the session doesn't end abruptly.
  if (remaining.length === 0 && currentTailFallback.length > 0) {
    const seenIds = new Set();
    const fallbackMode = activeTypes[0];
    for (const item of currentTailFallback) {
      if (seenIds.has(item.cardId)) continue;
      seenIds.add(item.cardId);
      remaining.push({
        ...item,
        questionType: fallbackMode,
        options:
          fallbackMode === 'MULTIPLE_CHOICE' ? buildMcOptions(item, orderedCards) : item.options,
        _instanceKey: `${item.cardId}-${fallbackMode}`,
      });
    }
  }

  return remaining;
}

/**
 * Reassign questionType on the exact remaining items (`currentTail`) when switching modes
 * mid-session so `knownCount`, `totalUniqueCards`, and the progress bar stay 100% unchanged.
 */
export function retypeRemainingItems(currentTail, baseCards, enabledTypes, shuffle = false) {
  if (!Array.isArray(currentTail) || currentTail.length === 0) return [];
  const activeTypes = normalizeActiveModes(enabledTypes);

  const uniqueMap = new Map();
  for (const q of baseCards || currentTail) {
    if (!uniqueMap.has(q.cardId)) {
      uniqueMap.set(q.cardId, q);
    }
  }
  const allCards = Array.from(uniqueMap.values());
  const baseLookup = uniqueMap;

  const sourceItems = shuffle ? shuffleCopy(currentTail) : [...currentTail];
  const updated = [];

  if (activeTypes.length === 1) {
    const onlyMode = activeTypes[0];
    for (const item of sourceItems) {
      const fresh = baseLookup.get(item.cardId) || item;
      updated.push({
        ...item,
        prompt: fresh.prompt,
        expectedAnswer: fresh.expectedAnswer,
        imageUrl: fresh.imageUrl,
        hint: fresh.hint,
        questionType: onlyMode,
        options: onlyMode === 'MULTIPLE_CHOICE' ? buildMcOptions(fresh, allCards) : fresh.options,
        _instanceKey: `${item.cardId}-${onlyMode}`,
      });
    }
    return updated;
  }

  // 2 active modes: alternate 10 of Mode 1 -> 10 of Mode 2 across the remaining slots
  const blockLen = BATCH_SIZE * activeTypes.length;
  for (let i = 0; i < sourceItems.length; i += 1) {
    const item = sourceItems[i];
    const fresh = baseLookup.get(item.cardId) || item;
    const posInBlock = i % blockLen;
    const modeIdx = Math.min(activeTypes.length - 1, Math.floor(posInBlock / BATCH_SIZE));
    const targetMode = activeTypes[modeIdx];
    updated.push({
      ...item,
      prompt: fresh.prompt,
      expectedAnswer: fresh.expectedAnswer,
      imageUrl: fresh.imageUrl,
      hint: fresh.hint,
      questionType: targetMode,
      options: targetMode === 'MULTIPLE_CHOICE' ? buildMcOptions(fresh, allCards) : fresh.options,
      _instanceKey: `${item.cardId}-${targetMode}`,
    });
  }

  return updated;
}
