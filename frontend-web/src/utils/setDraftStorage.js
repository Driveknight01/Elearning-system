const DRAFTS_STORAGE_PREFIX = 'smartflash_set_drafts_v2_';
const LEGACY_DRAFT_PREFIX = 'smartflash_set_draft_';

function getDraftsKey(userId) {
  return `${DRAFTS_STORAGE_PREFIX}${userId || 'guest'}`;
}

function getLegacyDraftKey(userId) {
  return `${LEGACY_DRAFT_PREFIX}${userId || 'guest'}`;
}

export function countNonEmptyCards(cards) {
  if (!Array.isArray(cards)) return 0;
  return cards.filter(
    (c) => Boolean(c?.term?.trim() || c?.definition?.trim() || c?.imageUrl)
  ).length;
}

export function hasDraftContent(draft) {
  if (!draft) return false;
  return (
    Boolean(draft.title?.trim() || draft.description?.trim()) ||
    countNonEmptyCards(draft.cards) > 0
  );
}

function migrateLegacyDraftIfNeeded(userId, existingList) {
  try {
    const legacyKey = getLegacyDraftKey(userId);
    const raw = localStorage.getItem(legacyKey);
    if (!raw) return existingList;
    const parsed = JSON.parse(raw);
    localStorage.removeItem(legacyKey);
    if (!hasDraftContent(parsed)) return existingList;

    const migrated = {
      draftId: `create_legacy_${Date.now()}`,
      mode: 'create',
      setId: null,
      title: parsed.title || '',
      description: parsed.description || '',
      categoryId: parsed.categoryId || '',
      visibility: parsed.visibility || 'PUBLIC',
      termLang: parsed.termLang || '',
      defLang: parsed.defLang || '',
      tags: Array.isArray(parsed.tags) ? parsed.tags : [],
      sourceType: parsed.sourceType || 'MANUAL',
      cards: Array.isArray(parsed.cards) ? parsed.cards : [],
      termCount: countNonEmptyCards(parsed.cards),
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
    const merged = [migrated, ...existingList];
    localStorage.setItem(getDraftsKey(userId), JSON.stringify(merged));
    return merged;
  } catch {
    return existingList;
  }
}

export function loadSetDrafts(userId) {
  try {
    const raw = localStorage.getItem(getDraftsKey(userId));
    let list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) list = [];
    list = migrateLegacyDraftIfNeeded(userId, list);
    return list
      .filter((d) => d && d.draftId && hasDraftContent(d))
      .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function getSetDraftById(userId, draftId) {
  if (!draftId) return null;
  const list = loadSetDrafts(userId);
  return list.find((d) => d.draftId === draftId) || null;
}

export function upsertSetDraft(userId, draft) {
  if (!draft?.draftId) return;
  try {
    const list = loadSetDrafts(userId).filter((d) => d.draftId !== draft.draftId);
    const normalized = {
      ...draft,
      termCount: countNonEmptyCards(draft.cards),
      updatedAt: draft.updatedAt || new Date().toISOString(),
    };
    const next = [normalized, ...list].slice(0, 30);
    localStorage.setItem(getDraftsKey(userId), JSON.stringify(next));
  } catch {
    // Ignore localStorage quota errors
  }
}

export function removeSetDraft(userId, draftId) {
  if (!draftId) return;
  try {
    const list = loadSetDrafts(userId).filter((d) => d.draftId !== draftId);
    localStorage.setItem(getDraftsKey(userId), JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}
