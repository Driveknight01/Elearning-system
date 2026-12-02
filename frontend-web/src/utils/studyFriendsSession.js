import axiosClient from '../api/axiosClient';

const STORAGE_PREFIX = 'smartflash_friends_session_';
const ACTIVE_PREFIX = 'smartflash_active_friends_';
const HISTORY_PREFIX = 'smartflash_friends_history_';
const TAB_PARTICIPANT_KEY = 'smartflash_friends_tab_pid';
const CHANNEL_NAME = 'smartflash_friends_sync';
export const ACTIVITY_TTL_MS = 24 * 60 * 60 * 1000;

function getTabParticipantId(user) {
  if (user?.id) {
    return `u_${user.id}`;
  }
  try {
    let guestId = sessionStorage.getItem(TAB_PARTICIPANT_KEY);
    if (!guestId) {
      guestId = `g_${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(TAB_PARTICIPANT_KEY, guestId);
    }
    return guestId;
  } catch {
    return 'g_anon';
  }
}

export function getParticipantIdentity(user) {
  const id = getTabParticipantId(user);
  const name = user?.username || user?.fullName || 'Khách';
  const avatarUrl = user?.avatarUrl || null;
  return { id, name, avatarUrl };
}

function activeKey(user, setKey, modeKey) {
  const uid = user?.id ? `u${user.id}` : 'guest';
  return `${ACTIVE_PREFIX}${uid}_${setKey}_${modeKey}`;
}

export function setActiveFriendsSession(user, setKey, modeKey, sessionId) {
  if (!setKey || !modeKey || !sessionId) return;
  try {
    localStorage.setItem(
      activeKey(user, setKey, modeKey),
      JSON.stringify({ sessionId, modeKey, updatedAt: Date.now() })
    );
  } catch {
    // Ignore storage errors
  }
}

export function getActiveFriendsSession(user, setKey, modeKey) {
  if (!setKey || !modeKey) return null;
  try {
    const raw = localStorage.getItem(activeKey(user, setKey, modeKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.sessionId || null;
  } catch {
    return null;
  }
}

export function clearActiveFriendsSession(user, setKey, modeKey) {
  if (!setKey || !modeKey) return;
  try {
    localStorage.removeItem(activeKey(user, setKey, modeKey));
  } catch {
    // Ignore
  }
}

function broadcastSessionUpdate(sessionId) {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ sessionId, ts: Date.now() });
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel errors
  }
}

export function getFriendsSession(sessionId) {
  if (!sessionId) return null;
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${sessionId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveFriendsSession(session) {
  if (!session?.sessionId) return;
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${session.sessionId}`, JSON.stringify(session));
    broadcastSessionUpdate(session.sessionId);
  } catch {
    // Ignore quota errors
  }
}

function recordSessionToHistory(user, session) {
  if (!session?.sessionId) return;
  const uid = user?.id ? `u${user.id}` : 'guest';
  const key = `${HISTORY_PREFIX}${uid}`;
  try {
    const raw = localStorage.getItem(key);
    const list = raw ? JSON.parse(raw) : [];
    const createdAt = session.createdAt || Date.now();
    const expiresAt = session.expiresAt || createdAt + ACTIVITY_TTL_MS;
    const entry = {
      sessionId: session.sessionId,
      setId: session.setId || null,
      shareToken: session.shareToken || null,
      setTitle: session.setTitle || 'Học phần',
      cardCount: session.cardCount || 0,
      modeKey: session.modeKey || 'flashcards',
      modeTitle: session.modeTitle || '',
      createdAt,
      expiresAt,
      participants: session.participants || [],
    };
    const next = [entry, ...(Array.isArray(list) ? list : []).filter((x) => x.sessionId !== entry.sessionId)].slice(0, 40);
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
}

export async function getMyFriendsActivities(user) {
  const identity = getParticipantIdentity(user);
  const uid = user?.id ? `u${user.id}` : 'guest';
  let localList = [];
  try {
    const raw = localStorage.getItem(`${HISTORY_PREFIX}${uid}`);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) localList = parsed;
  } catch {
    localList = [];
  }

  let serverList = [];
  try {
    const res = await axiosClient.get('/friends-activities/my', {
      params: { participantId: identity.id },
    });
    if (Array.isArray(res?.data)) {
      serverList = res.data;
    }
  } catch {
    // Fallback gracefully to local history
  }

  const mergedMap = new Map();
  localList.forEach((item) => {
    if (item?.sessionId) mergedMap.set(item.sessionId, item);
  });
  serverList.forEach((item) => {
    if (item?.sessionId) mergedMap.set(item.sessionId, item);
  });

  const now = Date.now();
  return Array.from(mergedMap.values())
    .map((item) => {
      const createdAt = item.createdAt || now;
      const expiresAt = item.expiresAt || createdAt + ACTIVITY_TTL_MS;
      const expired = typeof item.expired === 'boolean' ? item.expired : now > expiresAt;
      return {
        ...item,
        createdAt,
        expiresAt,
        expired,
      };
    })
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function syncCreateFriendsSessionToServer(session, user) {
  if (!session?.sessionId) return null;
  const identity = getParticipantIdentity(user);
  try {
    const res = await axiosClient.post('/friends-activities', {
      sessionId: session.sessionId,
      setId: session.setId,
      shareToken: session.shareToken,
      setTitle: session.setTitle,
      cardCount: session.cardCount,
      modeKey: session.modeKey,
      modeTitle: session.modeTitle,
      participant: {
        ...identity,
        isHost: true,
        status: 'studying',
        progressPct: 0,
      },
    });
    if (res?.data) {
      saveFriendsSession(res.data);
      return res.data;
    }
  } catch {
    // Graceful fallback to localStorage if backend is temporarily unreachable
  }
  return null;
}

export async function syncJoinFriendsSessionToServer(
  sessionId,
  { setId, shareToken, setTitle, cardCount, modeKey, modeTitle, user, hostHint = null }
) {
  if (!sessionId) return null;
  const identity = getParticipantIdentity(user);
  try {
    const res = await axiosClient.post(`/friends-activities/${encodeURIComponent(sessionId)}/join`, {
      setId: setId || null,
      shareToken: shareToken || null,
      setTitle: setTitle || '',
      cardCount: cardCount || 0,
      modeKey,
      modeTitle,
      hostHint: hostHint
        ? {
            id: hostHint.id || `host_${sessionId}`,
            name: hostHint.name,
            avatarUrl: hostHint.avatarUrl || null,
            isHost: true,
            status: 'studying',
            progressPct: 0,
          }
        : null,
      participant: {
        ...identity,
        status: 'studying',
        progressPct: 0,
      },
    });
    if (res?.data) {
      saveFriendsSession(res.data);
      return res.data;
    }
  } catch {
    // Fallback
  }
  return null;
}

export async function fetchFriendsSessionFromServer(sessionId) {
  if (!sessionId) return null;
  try {
    const res = await axiosClient.get(`/friends-activities/${encodeURIComponent(sessionId)}`);
    if (res?.data) {
      saveFriendsSession(res.data);
      return res.data;
    }
  } catch {
    // Fallback
  }
  return null;
}

export async function fetchCurrentUserFriendsCheckpoint(sessionId, user) {
  if (!sessionId) return null;
  const session = (await fetchFriendsSessionFromServer(sessionId)) || getFriendsSession(sessionId);
  if (!session || !Array.isArray(session.participants)) return null;
  const identity = getParticipantIdentity(user);
  const self = session.participants.find((p) => p.id === identity.id);
  return self?.checkpointState || null;
}

export async function syncProgressToServer(sessionId, user, patch) {
  if (!sessionId) return null;
  const identity = getParticipantIdentity(user);
  try {
    const res = await axiosClient.put(
      `/friends-activities/${encodeURIComponent(sessionId)}/progress`,
      {
        participantId: identity.id,
        status: patch.status,
        progressPct: patch.progressPct,
        accuracyPct: patch.accuracyPct,
        score: patch.score,
        timeMs: patch.timeMs,
        missedCardIds: patch.missedCardIds,
        knownCardIds: patch.knownCardIds,
        ...(patch.checkpointState !== undefined ? { checkpointState: patch.checkpointState } : {}),
        ...(patch.clearCheckpoint ? { clearCheckpoint: true } : {}),
      }
    );
    if (res?.data) {
      saveFriendsSession(res.data);
      return res.data;
    }
  } catch {
    // Fallback
  }
  return null;
}

export async function syncLeaveToServer(sessionId, user) {
  if (!sessionId) return null;
  const identity = getParticipantIdentity(user);
  try {
    const res = await axiosClient.post(
      `/friends-activities/${encodeURIComponent(sessionId)}/leave`,
      { participantId: identity.id }
    );
    if (res?.data) {
      saveFriendsSession(res.data);
      return res.data;
    }
  } catch {
    // Fallback
  }
  return null;
}

export function createFriendsSession({
  setId,
  shareToken,
  setTitle,
  cardCount,
  modeKey,
  modeTitle,
  user,
}) {
  const sessionId = `sf_${Math.random().toString(36).slice(2, 10)}`;
  const identity = getParticipantIdentity(user);
  const session = {
    sessionId,
    setId: setId || null,
    shareToken: shareToken || null,
    setTitle: setTitle || '',
    cardCount: cardCount || 0,
    modeKey,
    modeTitle,
    createdAt: Date.now(),
    participants: [
      {
        ...identity,
        isHost: true,
        status: 'studying',
        progressPct: 0,
        joinedAt: Date.now(),
      },
    ],
  };
  saveFriendsSession(session);
  recordSessionToHistory(user, session);
  const setKey = setId || shareToken;
  if (setKey && modeKey) {
    setActiveFriendsSession(user, setKey, modeKey, sessionId);
  }
  // Fire-and-forget registration on Spring Boot RAM store
  syncCreateFriendsSessionToServer(session, user);
  return session;
}

export function ensureAndJoinFriendsSession(
  sessionId,
  { setId, shareToken, setTitle, cardCount, modeKey, modeTitle, user, hostHint = null }
) {
  if (!sessionId) return null;
  const identity = getParticipantIdentity(user);
  let session = getFriendsSession(sessionId);

  if (!session) {
    const initialParticipants = [];
    if (hostHint?.name && hostHint.name !== identity.name) {
      initialParticipants.push({
        id: hostHint.id || `host_${sessionId}`,
        name: hostHint.name,
        avatarUrl: hostHint.avatarUrl || null,
        isHost: true,
        status: 'studying',
        progressPct: 0,
        joinedAt: Date.now() - 1000,
      });
    }
    session = {
      sessionId,
      setId: setId || null,
      shareToken: shareToken || null,
      setTitle: setTitle || '',
      cardCount: cardCount || 0,
      modeKey,
      modeTitle,
      createdAt: Date.now(),
      participants: initialParticipants,
    };
  }

  if (!session.setTitle && setTitle) session.setTitle = setTitle;
  if (!session.cardCount && cardCount) session.cardCount = cardCount;
  if (!session.setId && setId) session.setId = setId;
  if (!session.shareToken && shareToken) session.shareToken = shareToken;

  const existingIdx = (session.participants || []).findIndex((p) => p.id === identity.id);
  if (existingIdx >= 0) {
    session.participants[existingIdx] = {
      ...session.participants[existingIdx],
      name: identity.name,
      avatarUrl: identity.avatarUrl || session.participants[existingIdx].avatarUrl,
    };
  } else {
    session.participants = [
      ...(session.participants || []),
      {
        ...identity,
        isHost: session.participants?.length === 0,
        status: 'studying',
        progressPct: 0,
        joinedAt: Date.now(),
      },
    ];
  }

  saveFriendsSession(session);
  recordSessionToHistory(user, session);
  const setKey = setId || session.setId || shareToken || session.shareToken;
  if (setKey && modeKey) {
    setActiveFriendsSession(user, setKey, modeKey, sessionId);
  }
  return session;
}

export function leaveFriendsSession(sessionId, user, setKey, modeKey) {
  if (setKey && modeKey) {
    clearActiveFriendsSession(user, setKey, modeKey);
  }
  if (!sessionId) return;
  const session = getFriendsSession(sessionId);
  if (session) {
    const identity = getParticipantIdentity(user);
    session.participants = (session.participants || []).filter((p) => p.id !== identity.id);
    saveFriendsSession(session);
  }
  syncLeaveToServer(sessionId, user);
}

export function previewFriendsSessionForJoin(sessionId, { hostHint = null, user = null } = {}) {
  const existing = getFriendsSession(sessionId);
  if (existing && existing.participants?.length > 0) {
    return existing;
  }
  const list = [];
  if (hostHint?.name) {
    list.push({
      id: hostHint.id || `host_${sessionId}`,
      name: hostHint.name,
      avatarUrl: hostHint.avatarUrl || null,
      isHost: true,
      status: 'studying',
      progressPct: 0,
    });
  }
  const identity = getParticipantIdentity(user);
  if (!list.some((p) => p.id === identity.id || p.name === identity.name)) {
    list.push({
      ...identity,
      isHost: list.length === 0,
      status: 'studying',
      progressPct: 0,
    });
  }
  return {
    sessionId,
    participants: list,
  };
}

export function updateFriendsParticipantProgress(sessionId, user, patch) {
  if (!sessionId) return null;
  const session = getFriendsSession(sessionId);
  if (!session) return null;
  const identity = getParticipantIdentity(user);
  const idx = (session.participants || []).findIndex((p) => p.id === identity.id);
  if (idx >= 0) {
    const prev = session.participants[idx];
    const nextStatus = patch.status ?? prev.status;
    const nextPct = patch.progressPct ?? prev.progressPct;
    const nextAcc = patch.accuracyPct !== undefined ? patch.accuracyPct : prev.accuracyPct;
    const nextScore = patch.score !== undefined ? patch.score : prev.score;
    const nextTimeMs = patch.timeMs !== undefined ? patch.timeMs : prev.timeMs;
    const nextMissed = patch.missedCardIds !== undefined ? patch.missedCardIds : prev.missedCardIds;
    const nextKnown = patch.knownCardIds !== undefined ? patch.knownCardIds : prev.knownCardIds;

    const unchanged =
      prev.status === nextStatus &&
      prev.progressPct === nextPct &&
      prev.accuracyPct === nextAcc &&
      prev.score === nextScore &&
      prev.timeMs === nextTimeMs &&
      JSON.stringify(prev.missedCardIds || []) === JSON.stringify(nextMissed || []) &&
      JSON.stringify(prev.knownCardIds || []) === JSON.stringify(nextKnown || []);

    if (unchanged) {
      return session;
    }

    session.participants[idx] = {
      ...prev,
      ...patch,
      status: nextStatus,
      progressPct: nextPct,
      accuracyPct: nextAcc,
      score: nextScore,
      timeMs: nextTimeMs,
      missedCardIds: nextMissed,
      knownCardIds: nextKnown,
    };
    saveFriendsSession(session);
    recordSessionToHistory(user, session);
    syncProgressToServer(sessionId, user, {
      status: nextStatus,
      progressPct: nextPct,
      accuracyPct: nextAcc,
      score: nextScore,
      timeMs: nextTimeMs,
      missedCardIds: nextMissed,
      knownCardIds: nextKnown,
    });
  }
  return session;
}

export function subscribeFriendsSession(sessionId, callback) {
  if (!sessionId) return () => {};

  const handleStorage = (e) => {
    if (e.key === `${STORAGE_PREFIX}${sessionId}`) {
      callback(getFriendsSession(sessionId));
    }
  };
  window.addEventListener('storage', handleStorage);

  let ch = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(CHANNEL_NAME);
      ch.onmessage = (e) => {
        if (e.data?.sessionId === sessionId) {
          callback(getFriendsSession(sessionId));
        }
      };
    }
  } catch {
    // Ignore
  }

  return () => {
    window.removeEventListener('storage', handleStorage);
    if (ch) ch.close();
  };
}

export function buildFriendsInviteUrl({
  setId,
  shareToken,
  queryToken,
  subPath,
  sessionId,
  hostParticipant,
  setTitle,
  cardCount,
}) {
  const basePath = shareToken
    ? `/sets/share/${encodeURIComponent(shareToken)}/${subPath}`
    : `/sets/${setId}/${subPath}`;
  const params = new URLSearchParams();
  if (queryToken) params.set('token', queryToken);
  if (subPath === 'flashcards') params.set('mode', 'basic');
  params.set('friendsSession', sessionId);
  params.set('friendsJoin', '1');
  if (hostParticipant?.name) params.set('hostName', hostParticipant.name);
  if (hostParticipant?.id) params.set('hostId', hostParticipant.id);
  if (hostParticipant?.avatarUrl) params.set('hostAvatar', hostParticipant.avatarUrl);
  if (setTitle) params.set('setTitle', setTitle);
  if (cardCount) params.set('cardCount', String(cardCount));
  return `${window.location.origin}${basePath}?${params.toString()}`;
}

const MODE_SUBPATH_MAP = {
  flashcards: 'flashcards',
  learn: 'learn',
  write: 'write',
  spell: 'spell',
  test: 'test',
  match: 'match',
  blast: 'blast',
  blocks: 'blocks',
  gems: 'gems',
};

const MODE_DISPLAY_MAP = {
  flashcards: 'Thẻ ghi nhớ',
  learn: 'Học',
  write: 'Viết',
  spell: 'Chính tả',
  test: 'Kiểm tra',
  match: 'Ghép thẻ',
  blast: 'Blast',
  blocks: 'Khối hộp',
  gems: 'Đá quý',
};

export function getFriendsModeSubPath(modeKey) {
  const key = String(modeKey || '').toLowerCase();
  return MODE_SUBPATH_MAP[key] || 'flashcards';
}

export function getFriendsModeLabel(modeKey, fallbackTitle) {
  const key = String(modeKey || '').toLowerCase();
  if (MODE_DISPLAY_MAP[key]) return MODE_DISPLAY_MAP[key];
  return fallbackTitle || 'Thẻ ghi nhớ';
}

export function isCurrentUserCompletedInActivity(activity, user) {
  if (!activity) return false;
  const identity = getParticipantIdentity(user);
  const me = (activity.participants || []).find((p) => p?.id === identity.id);
  if (!me) return false;
  return me.status === 'completed' || (Number(me.progressPct) || 0) >= 100;
}

export function buildFriendsActivityPath(activity, { viewResults = false } = {}) {
  const subPath = getFriendsModeSubPath(activity?.modeKey);
  const basePath = activity?.shareToken
    ? `/sets/share/${encodeURIComponent(activity.shareToken)}/${subPath}`
    : `/sets/${activity?.setId}/${subPath}`;
  const params = new URLSearchParams();
  if (subPath === 'flashcards') params.set('mode', 'basic');
  if (activity?.sessionId) params.set('friendsSession', activity.sessionId);
  if (viewResults) params.set('friendsView', 'results');
  return `${basePath}?${params.toString()}`;
}
