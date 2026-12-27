import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, ChevronDown, Crown, LogOut, MoreHorizontal, QrCode, Share, Users, X } from 'lucide-react';
import groupBannerArt from '../../assets/study-friends/group-banner.png';
import groupJoinBannerArt from '../../assets/study-friends/group-join-banner.png';
import UserAvatar from '../common/UserAvatar';
import { FlashcardsModeIcon, LearnModeIcon, TestModeIcon } from '../sets/StudyModeSelector';
import { useAuthStore } from '../../store/useAuthStore';
import {
  buildFriendsInviteUrl,
  ensureAndJoinFriendsSession,
  fetchFriendsSessionFromServer,
  getFriendsSession,
  getParticipantIdentity,
  leaveFriendsSession,
  previewFriendsSessionForJoin,
  subscribeFriendsSession,
  syncJoinFriendsSessionToServer,
  updateFriendsParticipantProgress,
} from '../../utils/studyFriendsSession';
import { playMatchVictorySound, playTestResultSound } from '../../utils/soundEffects';

/**
 * Twin side-profile faces icon matching the Study with Friends header pill button.
 */
export function StudyFriendsIcon({ className = 'w-[20px] h-[20px]' }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      {/* Left face profile */}
      <path
        d="M6.8 6.5c3.5.3 5.5 2.4 5.7 5.7l1.3 2.4c.3.6-.1 1.3-.8 1.3h-1.2v1.6c0 1-.8 1.8-1.8 1.8H8.6v2.2"
        stroke="currentColor"
        strokeWidth="2.05"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9.6" cy="11.8" r="1.15" fill="currentColor" />
      <path
        d="M8.2 14.9c.7.6 1.7.7 2.5.3"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Right face profile */}
      <path
        d="M14.2 6.5c3.5.3 5.5 2.4 5.7 5.7l1.3 2.4c.3.6-.1 1.3-.8 1.3h-1.2v1.6c0 1-.8 1.8-1.8 1.8H16v2.2"
        stroke="currentColor"
        strokeWidth="2.05"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="17" cy="11.8" r="1.15" fill="currentColor" />
    </svg>
  );
}

/**
 * Exact pulsing broadcast radar icon reused from LiveLobbyPage.jsx.
 */
function PulsingRadarIcon({ className = 'w-[18px] h-[15px]' }) {
  return (
    <svg viewBox="0 0 28 24" fill="none" className={className} aria-hidden="true">
      <circle cx="14" cy="12" r="2.6" fill="currentColor" />
      <g className="live-radar-inner" style={{ transformOrigin: '14px 12px' }}>
        <path
          d="M9.7 8.4a5.3 5.3 0 0 0 0 7.2M18.3 8.4a5.3 5.3 0 0 1 0 7.2"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </g>
      <g className="live-radar-outer" style={{ transformOrigin: '14px 12px' }}>
        <path
          d="M6.2 5.4a9.6 9.6 0 0 0 0 13.2M21.8 5.4a9.6 9.6 0 0 1 0 13.2"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/**
 * Circular progress arc matching Image 1 (sky blue arc while studying, green check when 100%).
 */
function ParticipantProgressRing({ progressPct = 0, status = 'studying' }) {
  const clamped = Math.max(0, Math.min(100, Number(progressPct) || 0));
  if (status === 'completed' || clamped >= 100) {
    return (
      <span
        title="Đã hoàn thành (100%)"
        className="w-[18px] h-[18px] rounded-full bg-[#18AE79] text-white inline-flex items-center justify-center shrink-0"
      >
        <Check className="w-3 h-3" strokeWidth={3} />
      </span>
    );
  }

  const r = 7;
  const circumference = 2 * Math.PI * r;
  // Show a small visible cyan starter tick even at 0% (matches Image 1 top row)
  const displayPct = clamped > 0 ? Math.max(clamped, 6) : 3;
  const dashOffset = circumference * (1 - displayPct / 100);

  return (
    <svg
      viewBox="0 0 18 18"
      className="w-[18px] h-[18px] -rotate-90 shrink-0"
      aria-label={`Tiến độ ${Math.round(clamped)}%`}
      title={`Tiến độ ${Math.round(clamped)}%`}
    >
      <circle
        cx="9"
        cy="9"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        className="text-transparent"
      />
      <circle
        cx="9"
        cy="9"
        r={r}
        fill="none"
        stroke="#18AE79"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        className="transition-all duration-300"
      />
    </svg>
  );
}

export function useStudyFriends({
  setId,
  shareToken,
  queryToken,
  setTitle,
  cardCount,
  modeKey,
  modeLabel,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const sessionId = searchParams.get('friendsSession') || '';
  const isFriendsMode = Boolean(sessionId);
  const initialReady = searchParams.get('friendsReady') === '1';
  const initialJoin = searchParams.get('friendsJoin') === '1';

  const hostHint = useMemo(() => {
    const name = searchParams.get('hostName');
    if (!name) return null;
    return {
      id: searchParams.get('hostId') || undefined,
      name,
      avatarUrl: searchParams.get('hostAvatar') || null,
    };
  }, [searchParams]);

  const [session, setSession] = useState(() =>
    initialJoin
      ? previewFriendsSessionForJoin(sessionId, { hostHint, user })
      : getFriendsSession(sessionId)
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [readyModalOpen, setReadyModalOpen] = useState(initialReady);
  const [joinModalOpen, setJoinModalOpen] = useState(initialJoin);
  const [copied, setCopied] = useState(false);

  const identity = useMemo(() => getParticipantIdentity(user), [user]);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;

    if (!initialJoin) {
      const updated = ensureAndJoinFriendsSession(sessionId, {
        setId,
        shareToken,
        setTitle,
        cardCount,
        modeKey,
        modeTitle: modeLabel,
        user,
        hostHint,
      });
      setSession(updated);
      syncJoinFriendsSessionToServer(sessionId, {
        setId,
        shareToken,
        setTitle,
        cardCount,
        modeKey,
        modeTitle: modeLabel,
        user,
        hostHint,
      }).then((serverSession) => {
        if (!cancelled && serverSession) setSession(serverSession);
      });
    } else {
      const preview = previewFriendsSessionForJoin(sessionId, { hostHint, user });
      setSession(preview);
      fetchFriendsSessionFromServer(sessionId).then((serverSession) => {
        if (!cancelled && serverSession) setSession(serverSession);
      });
    }

    const unsubscribe = subscribeFriendsSession(sessionId, (next) => {
      if (!cancelled && next) setSession(next);
    });
    const pollTimer = setInterval(async () => {
      const serverLatest = await fetchFriendsSessionFromServer(sessionId);
      const latest = serverLatest || getFriendsSession(sessionId);
      if (!cancelled && latest) {
        setSession((prev) =>
          JSON.stringify(prev?.participants || []) !== JSON.stringify(latest.participants || [])
            ? latest
            : prev
        );
      }
    }, 2000);
    return () => {
      cancelled = true;
      unsubscribe();
      clearInterval(pollTimer);
    };
  }, [sessionId, initialJoin, setId, shareToken, setTitle, cardCount, modeKey, modeLabel, user, hostHint]);

  const hostParticipant = useMemo(() => {
    const list = session?.participants || [];
    return list.find((p) => p.isHost) || list[0] || identity;
  }, [session?.participants, identity]);

  const inviteUrl = useMemo(() => {
    if (!sessionId) return '';
    return buildFriendsInviteUrl({
      setId: setId || session?.setId,
      shareToken: shareToken || session?.shareToken,
      queryToken,
      subPath: modeKey,
      sessionId,
      hostParticipant,
      setTitle: setTitle || session?.setTitle || '',
      cardCount: cardCount || session?.cardCount || 0,
    });
  }, [
    sessionId,
    setId,
    session?.setId,
    shareToken,
    session?.shareToken,
    queryToken,
    modeKey,
    hostParticipant,
    setTitle,
    session?.setTitle,
    cardCount,
    session?.cardCount,
  ]);

  const copyInviteLink = useCallback(async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = inviteUrl;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }, [inviteUrl]);

  const clearParamFlags = useCallback(
    (flagNames) => {
      const next = new URLSearchParams(searchParams);
      let changed = false;
      flagNames.forEach((f) => {
        if (next.has(f)) {
          next.delete(f);
          changed = true;
        }
      });
      if (changed) {
        setSearchParams(next, { replace: true });
      }
    },
    [searchParams, setSearchParams]
  );

  const closeReadyModal = useCallback(() => {
    setReadyModalOpen(false);
    clearParamFlags(['friendsReady']);
  }, [clearParamFlags]);

  const acceptJoinActivity = useCallback(() => {
    const updated = ensureAndJoinFriendsSession(sessionId, {
      setId,
      shareToken,
      setTitle,
      cardCount,
      modeKey,
      modeTitle: modeLabel,
      user,
      hostHint,
    });
    setSession(updated);
    syncJoinFriendsSessionToServer(sessionId, {
      setId,
      shareToken,
      setTitle,
      cardCount,
      modeKey,
      modeTitle: modeLabel,
      user,
      hostHint,
    }).then((serverSession) => {
      if (serverSession) setSession(serverSession);
    });
    setJoinModalOpen(false);
    clearParamFlags(['friendsJoin']);
  }, [sessionId, setId, shareToken, setTitle, cardCount, modeKey, modeLabel, user, hostHint, clearParamFlags]);

  const leaveActivity = useCallback(() => {
    const setKey = setId || session?.setId || shareToken || session?.shareToken;
    leaveFriendsSession(sessionId, user, setKey, modeKey);
    setSidebarOpen(false);
    const backBase = shareToken
      ? `/sets/share/${encodeURIComponent(shareToken)}`
      : `/sets/${setId || session?.setId}`;
    const backUrl = queryToken ? `${backBase}?token=${encodeURIComponent(queryToken)}` : backBase;
    navigate(backUrl, { replace: true });
  }, [sessionId, user, setId, session?.setId, shareToken, session?.shareToken, modeKey, queryToken, navigate]);

  const reportProgress = useCallback(
    (patch) => {
      if (!sessionId) return;
      const updated = updateFriendsParticipantProgress(sessionId, user, patch);
      if (updated) {
        setSession(updated);
      }
    },
    [sessionId, user]
  );

  const urlSetTitle = searchParams.get('setTitle') || '';
  const urlCardCount = Number(searchParams.get('cardCount')) || 0;

  return {
    isFriendsMode,
    sessionId,
    session,
    identity,
    participants: session?.participants || [],
    fallbackSetTitle: urlSetTitle || session?.setTitle || '',
    fallbackCardCount: urlCardCount || session?.cardCount || 0,
    sidebarOpen,
    setSidebarOpen,
    readyModalOpen,
    closeReadyModal,
    joinModalOpen,
    acceptJoinActivity,
    leaveActivity,
    inviteUrl,
    copied,
    copyInviteLink,
    reportProgress,
  };
}

/**
 * Compact header pill showing ONLY the current user's avatar + twin-faces icon,
 * reduced width by 3px & height by 2px, with a thin ring border on press/active.
 */
export function StudyFriendsHeaderButton({
  identity,
  active = false,
  onClick,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Học cùng bạn bè"
      aria-label="Học cùng bạn bè"
      className={`h-[32px] pl-1.5 pr-2.5 rounded-full bg-[#ECEFFF] hover:bg-[#E1E6FF] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#4255FF] dark:text-[#8E9BFF] inline-flex items-center gap-1.5 transition-all duration-150 cursor-pointer shrink-0 focus:outline-none active:ring-[1.5px] active:ring-[#9AA5FF] focus-visible:ring-[1.5px] focus-visible:ring-[#9AA5FF] ${
        active ? 'ring-[1.5px] ring-[#9AA5FF]' : 'ring-0'
      }`}
    >
      {identity && (
        <UserAvatar
          key={`${identity.id}-${identity.avatarUrl || 'noimg'}`}
          src={identity.avatarUrl}
          fullName={identity.name}
          username={identity.name}
          size="xs"
          className="!w-[18px] !h-[18px] !text-[8.5px] !leading-none !border-0 shrink-0"
        />
      )}
      <StudyFriendsIcon className="w-[19px] h-[19px] shrink-0" />
    </button>
  );
}

export function StudyFriendsOverlay({
  friends,
  modeLabel,
  cardCount,
  setTitle,
  cards = [],
}) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [qrOpen, setQrOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [quickSummaryOpen, setQuickSummaryOpen] = useState(false);
  const [dismissedResultsView, setDismissedResultsView] = useState(false);
  const moreMenuRef = useRef(null);

  const requestedResultsView = searchParams.get('friendsView') === 'results';
  const selfParticipant = useMemo(
    () => (friends?.participants || []).find((p) => p.id === friends?.identity?.id) || null,
    [friends?.participants, friends?.identity?.id]
  );
  const currentUserCompleted = Boolean(
    selfParticipant &&
      (selfParticipant.status === 'completed' || Number(selfParticipant.progressPct) >= 100)
  );

  useEffect(() => {
    if (!friends?.isFriendsMode || !requestedResultsView || dismissedResultsView) return;
    if (currentUserCompleted) {
      setQuickSummaryOpen(true);
    }
  }, [friends?.isFriendsMode, requestedResultsView, dismissedResultsView, currentUserCompleted]);

  useEffect(() => {
    if (!friends?.isFriendsMode) return undefined;
    const handleQuickKey = (e) => {
      if (
        e.key === '1' &&
        !friends.readyModalOpen &&
        !friends.joinModalOpen &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        e.stopPropagation();
        friends.setSidebarOpen(false);
        const mKey = friends.session?.modeKey || '';
        const isGame = ['match', 'blocks', 'gems', 'blast'].includes(mKey);
        const selfExisting = (friends.participants || []).find((p) => p.id === friends.identity?.id);
        friends.reportProgress({
          progressPct: 100,
          status: 'completed',
          accuracyPct: typeof selfExisting?.accuracyPct === 'number' ? selfExisting.accuracyPct : isGame ? 100 : 75,
          ...(isGame && mKey === 'match'
            ? { timeMs: selfExisting?.timeMs || 14200 }
            : isGame
            ? { score: selfExisting?.score || 740 }
            : {}),
        });
        setQuickSummaryOpen(true);
      }
    };
    window.addEventListener('keydown', handleQuickKey, true);
    return () => window.removeEventListener('keydown', handleQuickKey, true);
  }, [friends]);

  useEffect(() => {
    if (!moreMenuOpen) return undefined;
    const handleOutside = (e) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [moreMenuOpen]);

  if (!friends?.isFriendsMode) return null;

  if (quickSummaryOpen) {
    const selfP = (friends.participants || []).find((p) => p.id === friends.identity?.id);
    return (
      <StudyFriendsSummary
        friends={friends}
        modeKey={friends.session?.modeKey || 'learn'}
        setTitle={setTitle || friends.fallbackSetTitle || ''}
        cards={cards}
        yourAccuracy={typeof selfP?.accuracyPct === 'number' ? selfP.accuracyPct : 75}
        yourScore={selfP?.score}
        yourTimeMs={selfP?.timeMs}
        yourMissedCardIds={selfP?.missedCardIds || []}
        onStudyAgain={() => {
          setDismissedResultsView(true);
          setQuickSummaryOpen(false);
          if (searchParams.has('friendsView')) {
            const next = new URLSearchParams(searchParams);
            next.delete('friendsView');
            setSearchParams(next, { replace: true });
          }
        }}
        onClose={() => {
          setQuickSummaryOpen(false);
          const sid = friends.session?.setId;
          const st = friends.session?.shareToken;
          if (st) {
            navigate(`/sets/share/${encodeURIComponent(st)}`);
          } else if (sid) {
            navigate(`/sets/${sid}`);
          } else {
            navigate(-1);
          }
        }}
      />
    );
  }

  const {
    participants,
    identity,
    sidebarOpen,
    setSidebarOpen,
    readyModalOpen,
    closeReadyModal,
    joinModalOpen,
    acceptJoinActivity,
    leaveActivity,
    inviteUrl,
    copied,
    copyInviteLink,
  } = friends;

  const showParticipantRows = participants.length > 1;

  return (
    <>
      {/* 1. Host Ready Modal (+11px each side -> 620px, +12px title-to-asset gap, -22px asset height) */}
      {readyModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0A082D]/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={closeReadyModal}
        >
          <div
            className="relative w-full max-w-[620px] h-[495px] max-h-[90vh] rounded-[20px] bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_24px_60px_rgba(10,8,45,0.28)] flex flex-col overflow-hidden text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeReadyModal}
              aria-label="Đóng"
              className="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex-1 overflow-y-auto modal-soft-scrollbar px-8 sm:px-10 pt-[31px] pb-3">
              <h2 className="text-[24px] sm:text-[27px] font-extrabold tracking-[-0.02em] text-[#282E3E] dark:text-white pr-4">
                Hoạt động nhóm đã sẵn sàng
              </h2>

              <div className="mt-[28px] w-full h-[218px] sm:h-[236px] overflow-hidden rounded-[14px] bg-[#9B51FA] flex items-center justify-center">
                <img
                  src={groupBannerArt}
                  alt="Học cùng bạn bè"
                  className="h-full w-auto max-w-full object-contain block"
                />
              </div>

              <p className="mt-4 text-[18px] leading-[1.42] text-[#282E3E] dark:text-[#E2E6F3] max-w-[400px] mx-auto">
                <span className="font-extrabold">Chia sẻ liên kết</span> để cùng nhau học tập và so sánh kết quả với cả nhóm
              </p>
            </div>

            <div className="px-8 sm:px-10 py-3.5 flex justify-center shrink-0">
              <button
                type="button"
                onClick={copyInviteLink}
                className="h-11 px-8 rounded-full bg-[#4255FF] hover:bg-[#3245E5] text-white font-bold text-[15px] inline-flex items-center justify-center gap-2 shadow-md shadow-[#4255FF]/25 transition cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Share className="w-4 h-4" />}
                <span>{copied ? 'Đã sao chép liên kết!' : 'Mời bạn bè'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Friend Join Modal (extends flush to bottom of screen, no scrollbar, matches screenshot) */}
      {joinModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0A082D]/45 backdrop-blur-[1px] flex items-end justify-center px-4 pt-[72px] pb-0">
          <div className="relative w-full max-w-[598px] h-full rounded-t-[20px] rounded-b-none bg-white dark:bg-[#202140] border-x border-t border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_24px_60px_rgba(10,8,45,0.28)] flex flex-col overflow-hidden">
            <div className="flex-1 overflow-hidden px-8 sm:px-10 pt-[31px] pb-4 flex flex-col">
              <h2 className="text-[25px] sm:text-[28px] font-extrabold tracking-[-0.02em] text-[#282E3E] dark:text-white">
                Hãy cùng nhau học nhé
              </h2>

              <p className="mt-4 text-[13.5px] font-bold text-[#282E3E] dark:text-white">
                {modeLabel} • {cardCount || friends.fallbackCardCount || 0} thuật ngữ
              </p>
              <p className="text-[12.5px] font-medium text-[#586380] dark:text-[#A8B1D1] truncate mt-0.5 min-h-[18px]">
                {setTitle || friends.fallbackSetTitle || 'Đang tải học phần...'}
              </p>

              <div className="mt-3.5 flex items-center gap-2.5">
                <div className="flex items-center -space-x-2">
                  {(participants.length > 0 ? participants : [identity])
                    .slice(0, 3)
                    .map((p, idx) => (
                      <UserAvatar
                        key={`${p?.id || idx}-${p?.avatarUrl || 'noimg'}`}
                        src={p?.avatarUrl}
                        fullName={p?.name}
                        username={p?.name}
                        size="xs"
                        className="!w-7 !h-7 !text-[11px] !border-0 ring-2 ring-white dark:ring-[#202140]"
                      />
                    ))}
                </div>
                <span className="text-[12.5px] font-semibold text-[#282E3E] dark:text-[#E2E6F3]">
                  {Math.max(participants.length, 1)} người đã tham gia
                </span>
              </div>

              <div className="mt-5 w-full h-[198px] sm:h-[216px] overflow-hidden rounded-[14px] bg-[#9B51FA] flex items-center justify-center shrink-0">
                <img
                  src={groupJoinBannerArt}
                  alt="Học cùng bạn bè"
                  className="h-full w-auto max-w-full object-contain block"
                />
              </div>

              <p className="mt-5 text-[18px] font-bold leading-[1.4] text-[#282E3E] dark:text-[#E2E6F3] text-center max-w-[390px] mx-auto">
                Trong khi học, hãy so sánh kết quả giữa bạn và cả nhóm
              </p>
            </div>

            <div className="px-8 sm:px-10 py-4 border-t border-[#EDEFF4] dark:border-[#2E3856] flex justify-center shrink-0">
              <button
                type="button"
                onClick={acceptJoinActivity}
                className="h-11 px-12 rounded-full bg-[#4255FF] hover:bg-[#3245E5] text-white font-bold text-[15px] inline-flex items-center justify-center shadow-md shadow-[#4255FF]/25 transition cursor-pointer"
              >
                Bắt đầu hoạt động
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Right Sidebar Drawer */}
      <div
        aria-hidden={!sidebarOpen}
        className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-500 ease-out ${
          sidebarOpen
            ? 'opacity-100 pointer-events-auto bg-[#0A082D]/30'
            : 'opacity-0 pointer-events-none bg-transparent'
        }`}
        onClick={() => {
          setMoreMenuOpen(false);
          setSidebarOpen(false);
        }}
      >
        <aside
          className={`w-full max-w-[366px] h-full bg-white dark:bg-[#151736] shadow-[-10px_0_36px_rgba(10,8,45,0.14)] flex flex-col transform transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            sidebarOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Top action icons + Leave Activity Dropdown (Image 2) */}
          <div className="px-5 pt-4 flex items-center justify-end gap-2">
            <div className="relative" ref={moreMenuRef}>
              <button
                type="button"
                onClick={() => setMoreMenuOpen((prev) => !prev)}
                title="Tùy chọn khác"
                aria-haspopup="menu"
                aria-expanded={moreMenuOpen}
                className="w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer"
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>

              {moreMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-[210px] py-2 bg-white dark:bg-[#0A082D] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_30px_rgba(40,46,62,0.12)] overflow-hidden z-50"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      leaveActivity();
                    }}
                    className="w-full flex items-center gap-3.5 px-5 h-[42px] text-[14px] font-semibold tracking-[-0.01em] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:hover:bg-[#202140] dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <LogOut className="w-[18px] h-[18px] shrink-0" strokeWidth={1.9} />
                    <span>Rời hoạt động</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                setSidebarOpen(false);
              }}
              aria-label="Đóng thanh bên"
              className="w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Header info */}
          <div className="px-6 pt-1">
            <h2 className="text-[22px] font-extrabold tracking-[-0.02em] text-[#282E3E] dark:text-white">
              Học cùng bạn bè
            </h2>
            <p className="mt-1.5 text-[13.5px] font-bold text-[#282E3E] dark:text-white">
              {modeLabel} • {cardCount} thuật ngữ
            </p>
            <p className="text-[12.5px] font-medium text-[#586380] dark:text-[#A8B1D1] truncate mt-0.5">
              {setTitle}
            </p>
          </div>

          {/* Group Progress */}
          <div className="flex-1 overflow-y-auto pt-[31px]">
            <div className="px-6">
              <h3 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#282E3E] dark:text-white">
                Tiến độ nhóm
              </h3>
              <div className="mt-3.5 pb-2.5 flex items-center justify-between text-[12px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                <span>Tên</span>
                <span>Trạng thái</span>
              </div>
            </div>

            {!showParticipantRows ? (
              <div className="px-6 pt-9 text-center">
                <div className="w-full overflow-hidden rounded-[14px]">
                  <img src={groupBannerArt} alt="Chia sẻ liên kết" className="w-full h-auto block" />
                </div>
                <p className="mt-4 text-[13.5px] leading-[1.45] text-[#282E3E] dark:text-[#E2E6F3] max-w-[260px] mx-auto">
                  <span className="font-extrabold">Chia sẻ liên kết</span> để cùng nhau học tập và so sánh kết quả với cả nhóm
                </p>
              </div>
            ) : (
              /* First user row spaced +4px further below Name/Status (mt-2.5 = 10px), username 1 size smaller (text-[12.5px]) */
              <div className="mt-2.5">
                {participants.map((p) => {
                  const isSelf = p.id === identity?.id;
                  return (
                    <div
                      key={p.id}
                      className={`px-6 py-3.5 flex items-center justify-between gap-3 ${
                        isSelf
                          ? 'bg-[#ECFBFF] dark:bg-[#19284C]'
                          : 'bg-[#FAFBFE] dark:bg-[#1A1D3D]/60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar
                          key={`${p.id}-${p.avatarUrl || 'noimg'}`}
                          src={p.avatarUrl}
                          fullName={p.name}
                          username={p.name}
                          size="xs"
                          className="!w-7 !h-7 !text-[11px] !border-0 shrink-0"
                        />
                        <span className="text-[12.5px] font-semibold text-[#282E3E] dark:text-white truncate">
                          {p.name}
                          {isSelf ? ' (bạn)' : ''}
                        </span>
                      </div>
                      <div className="shrink-0 flex items-center gap-3.5">
                        {isSelf && (
                          <PulsingRadarIcon className="w-[18px] h-[15px] text-[#586380] dark:text-[#A8B1D1]" />
                        )}
                        <ParticipantProgressRing
                          progressPct={p.progressPct}
                          status={p.status}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {qrOpen && (
              <div className="mx-6 mt-5 p-4 rounded-2xl bg-[#F6F7FB] dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] text-center">
                <p className="text-xs font-bold text-[#282E3E] dark:text-white mb-2">
                  Quét mã hoặc gửi đường dẫn mời bạn bè
                </p>
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                    inviteUrl
                  )}`}
                  alt="QR Code mời bạn bè"
                  className="w-36 h-36 mx-auto rounded-xl bg-white p-1.5"
                />
              </div>
            )}
          </div>

          {/* Bottom Invite Bar */}
          <div className="px-6 py-4 border-t border-[#F6F7FB] dark:border-[#202140] flex items-center gap-3">
            <button
              type="button"
              onClick={() => setQrOpen((v) => !v)}
              title="Hiện mã QR"
              aria-label="Hiện mã QR"
              className="w-11 h-11 rounded-full bg-[#ECEFFF] hover:bg-[#DFE4FF] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#4255FF] dark:text-[#8E9BFF] flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <QrCode className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={copyInviteLink}
              className="flex-1 h-11 rounded-full bg-[#ECEFFF] hover:bg-[#DFE4FF] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#4255FF] dark:text-[#8E9BFF] font-bold text-[14.5px] inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Share className="w-4 h-4" />}
              <span>{copied ? 'Đã sao chép!' : 'Mời bạn bè'}</span>
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}

const FRIENDS_CONFETTI_PIECES = [
  { left: 6, color: '#4255FF', w: 9, h: 9, drift: 22, rot: 460, delay: 40, dur: 2900, round: false },
  { left: 11, color: '#FFD166', w: 11, h: 6, drift: -18, rot: 540, delay: 140, dur: 3200, round: false },
  { left: 16, color: '#3CCFAF', w: 8, h: 8, drift: 28, rot: 390, delay: 90, dur: 2700, round: true },
  { left: 21, color: '#FF7828', w: 10, h: 7, drift: -24, rot: 610, delay: 220, dur: 3400, round: false },
  { left: 26, color: '#A855F7', w: 9, h: 9, drift: 16, rot: 480, delay: 60, dur: 3000, round: false },
  { left: 31, color: '#38BDF8', w: 11, h: 6, drift: -20, rot: 520, delay: 320, dur: 3100, round: false },
  { left: 36, color: '#F472B6', w: 8, h: 8, drift: 25, rot: 440, delay: 180, dur: 2800, round: true },
  { left: 41, color: '#FFD166', w: 10, h: 10, drift: -15, rot: 580, delay: 50, dur: 3300, round: false },
  { left: 46, color: '#4255FF', w: 12, h: 6, drift: 20, rot: 490, delay: 280, dur: 2950, round: false },
  { left: 51, color: '#3CCFAF', w: 9, h: 9, drift: -26, rot: 510, delay: 110, dur: 3150, round: false },
  { left: 56, color: '#FF7828', w: 8, h: 8, drift: 18, rot: 430, delay: 380, dur: 2850, round: true },
  { left: 61, color: '#A855F7', w: 11, h: 7, drift: -22, rot: 600, delay: 160, dur: 3450, round: false },
  { left: 66, color: '#38BDF8', w: 9, h: 9, drift: 26, rot: 470, delay: 70, dur: 3050, round: false },
  { left: 71, color: '#FFD166', w: 10, h: 6, drift: -16, rot: 530, delay: 260, dur: 2900, round: false },
  { left: 76, color: '#F472B6', w: 9, h: 9, drift: 22, rot: 450, delay: 130, dur: 3250, round: false },
  { left: 81, color: '#4255FF', w: 10, h: 7, drift: -28, rot: 590, delay: 340, dur: 3100, round: false },
  { left: 86, color: '#3CCFAF', w: 8, h: 8, drift: 18, rot: 420, delay: 190, dur: 2750, round: true },
  { left: 91, color: '#FF7828', w: 11, h: 6, drift: -20, rot: 550, delay: 80, dur: 3350, round: false },
  { left: 14, color: '#4255FF', w: 10, h: 6, drift: 30, rot: 500, delay: 480, dur: 3200, round: false },
  { left: 28, color: '#3CCFAF', w: 9, h: 9, drift: -25, rot: 460, delay: 540, dur: 3000, round: false },
  { left: 43, color: '#FF7828', w: 11, h: 7, drift: 22, rot: 620, delay: 440, dur: 3300, round: false },
  { left: 58, color: '#FFD166', w: 8, h: 8, drift: -18, rot: 480, delay: 600, dur: 2950, round: true },
  { left: 73, color: '#A855F7', w: 10, h: 6, drift: 24, rot: 560, delay: 510, dur: 3150, round: false },
  { left: 88, color: '#38BDF8', w: 9, h: 9, drift: -22, rot: 490, delay: 650, dur: 3400, round: false },
];

function FriendsConfettiCelebration() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 4300);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden z-50"
      aria-hidden="true"
    >
      {FRIENDS_CONFETTI_PIECES.map((piece, idx) => (
        <span
          key={idx}
          className="animate-confetti-piece absolute top-0 block"
          style={{
            left: `${piece.left}%`,
            width: `${piece.w}px`,
            height: `${piece.h}px`,
            backgroundColor: piece.color,
            borderRadius: piece.round ? '9999px' : '2px',
            '--confetti-drift': `${piece.drift}px`,
            '--confetti-rot': `${piece.rot}deg`,
            '--confetti-delay': `${piece.delay}ms`,
            '--confetti-duration': `${piece.dur}ms`,
          }}
        />
      ))}
    </div>
  );
}

function SummaryModeHeaderIcon({ modeKey }) {
  if (modeKey === 'flashcards') return <FlashcardsModeIcon className="w-7 h-7 shrink-0" />;
  if (modeKey === 'test') return <TestModeIcon className="w-7 h-7 shrink-0" />;
  if (modeKey === 'blocks' || modeKey === 'gems' || modeKey === 'blast' || modeKey === 'match') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className="w-7 h-7 shrink-0" aria-hidden="true">
        <rect x="3" y="3" width="6.5" height="6.5" rx="1.5" fill="#4255FF" />
        <rect x="10.75" y="3" width="6.5" height="6.5" rx="1.5" fill="#73E5FF" />
        <rect x="3" y="10.75" width="6.5" height="6.5" rx="1.5" fill="#73E5FF" />
        <rect x="10.75" y="10.75" width="6.5" height="6.5" rx="1.5" fill="#4255FF" />
        <rect x="18.5" y="10.75" width="6.5" height="6.5" rx="1.5" fill="#73E5FF" />
        <rect x="3" y="18.5" width="6.5" height="6.5" rx="1.5" fill="#4255FF" />
        <rect x="10.75" y="18.5" width="6.5" height="6.5" rx="1.5" fill="#4255FF" />
        <rect x="18.5" y="18.5" width="6.5" height="6.5" rx="1.5" fill="#4255FF" />
      </svg>
    );
  }
  return <LearnModeIcon className="w-7 h-7 shrink-0" />;
}

function getSummaryHeroTitle(modeKey) {
  switch (modeKey) {
    case 'blocks':
      return 'Bạn đã hết nước đi. Trận đấu rất hay!';
    case 'gems':
      return 'Bạn đã hết lượt đi. Trận đấu rất hay!';
    case 'blast':
      return 'Hết giờ rồi. Trận đấu rất hay!';
    case 'match':
      return 'Làm tốt lắm! Bạn đã ghép xong tất cả thẻ.';
    default:
      return 'Làm tốt lắm! Bạn đã học hết các thuật ngữ.';
  }
}

function formatGameMetric(modeKey, score, timeMs) {
  if (modeKey === 'match') {
    const ms = typeof timeMs === 'number' && timeMs > 0 ? timeMs : 14200;
    return `${(ms / 1000).toFixed(1)} giây`;
  }
  return String(typeof score === 'number' ? score : 740);
}

/**
 * Full-page Study with Friends Group Summary Screen:
 * - Supports both Study modes (Flashcards/Learn/Test -> "Nhóm của bạn" tab)
 *   and 4 Game modes (Blocks/Gems/Blast/Match -> "Điểm của bạn" + "Điểm cao nhất" leaderboard)
 */
export function StudyFriendsSummary({
  friends,
  modeKey: modeKeyProp,
  setTitle,
  cards = [],
  yourAccuracy = 0,
  yourScore,
  yourTimeMs,
  yourMissedCardIds = [],
  onStudyAgain,
  onClose,
}) {
  const modeKey = modeKeyProp || friends?.session?.modeKey || 'learn';
  const isGameMode = ['match', 'blocks', 'gems', 'blast'].includes(modeKey);
  const [activeTab, setActiveTab] = useState('primary'); // 'primary' | 'mastery'
  const [expandedBucket, setExpandedBucket] = useState(null); // 'known' | 'groupMissed' | 'yourMissed' | null

  const participants = friends?.participants || [];
  const identity = friends?.identity;
  const copied = friends?.copied;
  const copyInviteLink = friends?.copyInviteLink;

  const safeYourAcc = Math.max(0, Math.min(100, Math.round(Number(yourAccuracy) || 0)));

  // Celebration sound when entering Study with Friends results screen
  const soundPlayedRef = useRef(false);
  useEffect(() => {
    if (soundPlayedRef.current) return;
    soundPlayedRef.current = true;
    try {
      if (isGameMode) {
        playMatchVictorySound();
      } else {
        playTestResultSound(safeYourAcc);
      }
    } catch {
      // ignore autoplay block
    }
  }, [isGameMode, safeYourAcc]);

  // Smooth count-up & progress bar sweep animation (0 -> 1 over 950ms)
  const [animRatio, setAnimRatio] = useState(0);
  useEffect(() => {
    let rafId = null;
    const durationMs = 950;
    const startTs = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - startTs) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setAnimRatio(eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [safeYourAcc]);

  const sortedGameScores = useMemo(() => {
    if (!isGameMode) return [];
    const baseList =
      participants.length > 0
        ? participants
        : identity
        ? [{ ...identity, score: yourScore, timeMs: yourTimeMs }]
        : [];
    return [...baseList]
      .map((p) => {
        const isSelf = p.id === identity?.id;
        return {
          ...p,
          isSelf,
          effectiveScore: isSelf
            ? typeof yourScore === 'number'
              ? yourScore
              : p.score ?? 740
            : p.score ?? 0,
          effectiveTimeMs: isSelf
            ? typeof yourTimeMs === 'number'
              ? yourTimeMs
              : p.timeMs ?? 14200
            : p.timeMs ?? 999999,
        };
      })
      .sort((a, b) =>
        modeKey === 'match'
          ? a.effectiveTimeMs - b.effectiveTimeMs
          : b.effectiveScore - a.effectiveScore
      );
  }, [isGameMode, participants, identity, yourScore, yourTimeMs, modeKey]);

  // Group average (TBC) of all participants who have recorded accuracy (or progress)
  const groupAvgAccuracy = useMemo(() => {
    const scores = [];
    participants.forEach((p) => {
      if (p.id === identity?.id) {
        scores.push(safeYourAcc);
      } else if (typeof p.accuracyPct === 'number') {
        scores.push(Math.max(0, Math.min(100, Math.round(p.accuracyPct))));
      } else if (typeof p.progressPct === 'number' && p.progressPct > 0) {
        scores.push(Math.max(0, Math.min(100, Math.round(p.progressPct))));
      }
    });
    if (scores.length === 0) return safeYourAcc;
    const sum = scores.reduce((acc, v) => acc + v, 0);
    return Math.round(sum / scores.length);
  }, [participants, identity?.id, safeYourAcc]);

  const { knownByGroup, missedByGroup, yourMissedTerms } = useMemo(() => {
    const yourMissedSet = new Set(yourMissedCardIds);
    const groupMissedSet = new Set(yourMissedCardIds);
    participants.forEach((p) => {
      (p.missedCardIds || []).forEach((cid) => groupMissedSet.add(cid));
    });

    const known = [];
    const groupMissed = [];
    const yours = [];
    cards.forEach((c) => {
      if (yourMissedSet.has(c.id)) yours.push(c);
      if (groupMissedSet.has(c.id)) {
        groupMissed.push(c);
      } else {
        known.push(c);
      }
    });
    return {
      knownByGroup: known,
      missedByGroup: groupMissed,
      yourMissedTerms: yours,
    };
  }, [cards, participants, yourMissedCardIds]);

  const groupFeedbackLine =
    groupAvgAccuracy >= 70
      ? 'Bạn và cả nhóm đều nắm rất vững'
      : groupAvgAccuracy >= 45
      ? 'Bạn và cả nhóm đang tiến bộ rất tốt'
      : 'Hãy cùng nhóm ôn lại các thuật ngữ hay sai nhé';

  const animatedYourAcc = Math.round(safeYourAcc * animRatio);
  const animatedBarWidth = safeYourAcc * animRatio;
  const animatedGroupAvg = Math.round(groupAvgAccuracy * animRatio);
  const markerLeftPct = Math.max(6, Math.min(94, groupAvgAccuracy * animRatio));

  const masteryBuckets = [
    {
      key: 'known',
      label: 'Cả nhóm đã thuộc',
      items: knownByGroup,
      badgeClass: 'bg-[#DDF7EB] text-[#0D7A4E] dark:bg-[#103B2C] dark:text-[#4ADE80]',
    },
    {
      key: 'groupMissed',
      label: 'Cả nhóm hay sai',
      items: missedByGroup,
      badgeClass: 'bg-[#FFE6D9] text-[#C2410C] dark:bg-[#432318] dark:text-[#FB923C]',
    },
    {
      key: 'yourMissed',
      label: 'Thuật ngữ bạn làm sai',
      items: yourMissedTerms,
      badgeClass: 'bg-[#EDEFF4] text-[#586380] dark:bg-[#2E3856] dark:text-[#C4CBE0]',
    },
  ];

  return (
    <div className="fixed inset-0 z-40 bg-white dark:bg-[#0A082D] text-[#282E3E] dark:text-[#F6F7FB] overflow-y-auto flex flex-col">
      {/* Confetti celebration overlay */}
      <FriendsConfettiCelebration />

      {/* Minimal Header (Mode Icon + Title left, Close X right) */}
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-[#0A082D]/95 backdrop-blur-sm px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <SummaryModeHeaderIcon modeKey={modeKey} />
          <span className="text-[15px] font-bold text-[#282E3E] dark:text-white truncate">
            {setTitle}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Centered Body (+14px each side -> 688px) */}
      <div className="flex-1 w-full max-w-[688px] mx-auto px-5 pt-4 pb-28">
        <header className="text-center">
          <h1 className="text-[26px] sm:text-[31px] font-extrabold tracking-[-0.02em] text-[#282E3E] dark:text-white">
            {getSummaryHeroTitle(modeKey)}
          </h1>
          <p className="mt-1.5 text-[14px] font-medium text-[#586380] dark:text-[#A8B1D1]">
            Xem kết quả của bạn cùng với nhóm
          </p>
        </header>

        {/* Accuracy Comparison Card (+6px gap below subtitle -> mt-[34px]) */}
        <div className="mt-[34px] rounded-[20px] bg-[#F6F7FB] dark:bg-[#171A3A] border border-[#EDEFF4] dark:border-[#2E3856] px-6 sm:px-10 py-7 text-center">
          <div className="text-[36px] font-extrabold leading-none text-[#282E3E] dark:text-white tabular-nums">
            {animatedYourAcc}%
          </div>
          <p className="mt-1.5 text-[13px] font-medium text-[#586380] dark:text-[#A8B1D1]">
            Độ chính xác của bạn
          </p>

          {/* Horizontal Progress Bar with Avatar + Group TBC Marker */}
          <div className="mt-11 mb-5 relative">
            {/* Group TBC Tooltip Bubble */}
            <div
              className="absolute -top-9 -translate-x-1/2 z-10 flex flex-col items-center pointer-events-none"
              style={{ left: `${markerLeftPct}%` }}
            >
              <div className="px-3 py-1 rounded-lg bg-[#282E3E] dark:bg-[#0A082D] text-white text-[12px] font-bold shadow-md inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums">
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>Nhóm: {animatedGroupAvg}%</span>
              </div>
              <div className="w-[2px] h-5 bg-[#282E3E] dark:bg-white mt-0.5" />
            </div>

            {/* Track & Green Fill */}
            <div className="relative h-3 rounded-full bg-[#D9DDE8] dark:bg-[#2E3856] overflow-visible">
              <div
                className="h-full rounded-full bg-[#18AE79]"
                style={{ width: `${animatedBarWidth}%` }}
              />
              {/* User avatar pinned cleanly at left start of track */}
              {identity && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1">
                  <UserAvatar
                    key={`${identity.id}-${identity.avatarUrl || 'noimg'}`}
                    src={identity.avatarUrl}
                    fullName={identity.name}
                    username={identity.name}
                    size="xs"
                    className="!w-7 !h-7 !text-[10px] !border-2 !border-[#18AE79]"
                  />
                </div>
              )}
            </div>
          </div>

          <p className="text-[13.5px] font-semibold text-[#282E3E] dark:text-[#E2E6F3]">
            {groupFeedbackLine}
          </p>
        </div>

        {/* 2 Tabs: Your group (or Your score for 4 games) | Term mastery */}
        <div className="mt-7 border-b border-[#EDEFF4] dark:border-[#2E3856] flex items-center gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('primary')}
            className={`pb-2.5 text-[14px] font-bold transition-colors border-b-2 -mb-[1px] cursor-pointer ${
              activeTab === 'primary'
                ? 'border-[#4255FF] text-[#282E3E] dark:text-white'
                : 'border-transparent text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white'
            }`}
          >
            {isGameMode ? 'Điểm của bạn' : 'Nhóm của bạn'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mastery')}
            className={`pb-2.5 text-[14px] font-bold transition-colors border-b-2 -mb-[1px] cursor-pointer ${
              activeTab === 'mastery'
                ? 'border-[#4255FF] text-[#282E3E] dark:text-white'
                : 'border-transparent text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white'
            }`}
          >
            Mức độ thành thạo thuật ngữ
          </button>
        </div>

        {/* Tab 1 for 4 Game Modes: Your score + High scores (Images 1 & 2) */}
        {activeTab === 'primary' && isGameMode && (
          <div className="mt-[27px] space-y-6">
            <div>
              <h3 className="text-[13.5px] font-bold text-[#282E3E] dark:text-white">
                Điểm của bạn
              </h3>
              <div className="mt-3 px-6 py-4 rounded-xl bg-[#F6F7FB] dark:bg-[#171A3A] flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0 pl-8">
                  {identity && (
                    <UserAvatar
                      key={`${identity.id}-${identity.avatarUrl || 'noimg'}`}
                      src={identity.avatarUrl}
                      fullName={identity.name}
                      username={identity.name}
                      size="xs"
                      className="!w-7 !h-7 !text-[11px] !border-0 shrink-0"
                    />
                  )}
                  <span className="text-[13.5px] font-bold text-[#282E3E] dark:text-white truncate">
                    {identity?.name || 'Khách'} (bạn)
                  </span>
                </div>
                <span className="text-[14px] font-extrabold text-[#282E3E] dark:text-white shrink-0">
                  {formatGameMetric(modeKey, yourScore, yourTimeMs)}
                </span>
              </div>
            </div>

            <div>
              <h3 className="text-[13.5px] font-bold text-[#282E3E] dark:text-white">
                Điểm cao nhất
              </h3>
              <div className="mt-3 px-5 pb-2 grid grid-cols-[36px_1fr_auto] items-center text-[12px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                <span className="text-center">#</span>
                <span className="pl-2">Tên</span>
                <span>{modeKey === 'match' ? 'Thời gian' : 'Điểm'}</span>
              </div>
              <div className="space-y-2">
                {sortedGameScores.map((p, idx) => (
                  <div
                    key={p.id || idx}
                    className={`px-5 py-4 rounded-xl grid grid-cols-[36px_1fr_auto] items-center gap-2 ${
                      p.isSelf
                        ? 'bg-[#F6F7FB] dark:bg-[#171A3A]'
                        : 'bg-[#FAFBFE] dark:bg-[#151736]'
                    }`}
                  >
                    <div className="flex items-center justify-center">
                      {idx === 0 ? (
                        <Crown className="w-5 h-5 text-[#FFCD1F] fill-[#FFCD1F]" />
                      ) : (
                        <span className="text-[13px] font-extrabold text-[#586380] dark:text-[#A8B1D1]">
                          {idx + 1}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 min-w-0 pl-2">
                      <UserAvatar
                        key={`${p.id}-${p.avatarUrl || 'noimg'}`}
                        src={p.avatarUrl}
                        fullName={p.name}
                        username={p.name}
                        size="xs"
                        className="!w-7 !h-7 !text-[11px] !border-0 shrink-0"
                      />
                      <span className="text-[13.5px] font-bold text-[#282E3E] dark:text-white truncate">
                        {p.name}
                        {p.isSelf ? ' (bạn)' : ''}
                      </span>
                    </div>
                    <span className="text-[14px] font-extrabold text-[#282E3E] dark:text-white shrink-0">
                      {formatGameMetric(modeKey, p.effectiveScore, p.effectiveTimeMs)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 1 for Study modes (Flashcards / Learn / Test): Your group */}
        {activeTab === 'primary' && !isGameMode && (
          <div className="mt-[27px]">
            <div className="px-4 pb-2.5 flex items-center justify-between text-[12px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
              <span>Tên</span>
              <span>Trạng thái</span>
            </div>
            <div className="mt-1 space-y-1.5">
              {participants.map((p) => {
                const isSelf = p.id === identity?.id;
                return (
                  <div
                    key={p.id}
                    className={`px-4 py-3.5 rounded-xl flex items-center justify-between gap-3 ${
                      isSelf
                        ? 'bg-[#ECFBFF] dark:bg-[#19284C]'
                        : 'bg-[#FAFBFE] dark:bg-[#151736]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        key={`${p.id}-${p.avatarUrl || 'noimg'}`}
                        src={p.avatarUrl}
                        fullName={p.name}
                        username={p.name}
                        size="xs"
                        className="!w-7 !h-7 !text-[11px] !border-0 shrink-0"
                      />
                      <span className="text-[13px] font-semibold text-[#282E3E] dark:text-white truncate">
                        {p.name}
                        {isSelf ? ' (bạn)' : ''}
                      </span>
                    </div>
                    <div className="shrink-0 flex items-center gap-3.5">
                      {isSelf && (
                        <PulsingRadarIcon className="w-[18px] h-[15px] text-[#586380] dark:text-[#A8B1D1]" />
                      )}
                      <ParticipantProgressRing
                        progressPct={isSelf ? 100 : p.progressPct}
                        status={isSelf ? 'completed' : p.status}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Term mastery */}
        {activeTab === 'mastery' && (
          <div className="mt-4 divide-y divide-[#EDEFF4] dark:divide-[#2E3856]">
            {masteryBuckets.map((bucket) => {
              const isOpen = expandedBucket === bucket.key;
              return (
                <div key={bucket.key} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setExpandedBucket(isOpen ? null : bucket.key)}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer group"
                  >
                    <div className="flex items-center gap-4">
                      <span
                        className={`w-10 h-10 rounded-lg text-[14px] font-extrabold inline-flex items-center justify-center shrink-0 ${bucket.badgeClass}`}
                      >
                        {bucket.items.length}
                      </span>
                      <span className="text-[16px] font-bold text-[#282E3E] dark:text-white">
                        {bucket.label}
                      </span>
                    </div>
                    <span className="w-8 h-8 rounded-full bg-[#F6F7FB] group-hover:bg-[#EDEFF4] dark:bg-[#202140] dark:group-hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition">
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </span>
                  </button>

                  {isOpen && (
                    <div className="mt-3 pl-14 space-y-2">
                      {bucket.items.length === 0 ? (
                        <p className="text-[13px] text-[#586380] dark:text-[#A8B1D1]">
                          Không có thuật ngữ nào trong mục này.
                        </p>
                      ) : (
                        bucket.items.map((card) => (
                          <div
                            key={card.id}
                            className="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#171A3A] border border-[#EDEFF4] dark:border-[#2E3856] grid grid-cols-1 sm:grid-cols-2 gap-2 text-[13.5px]"
                          >
                            <span className="font-bold text-[#282E3E] dark:text-white">
                              {card.term}
                            </span>
                            <span className="text-[#586380] dark:text-[#C4CBE0]">
                              {card.definition}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Sticky Action Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#0A082D]/95 backdrop-blur-sm py-4 px-5 flex items-center justify-center gap-3.5">
        <button
          type="button"
          onClick={copyInviteLink}
          className="h-11 px-7 rounded-full bg-[#ECEFFF] hover:bg-[#DFE4FF] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#4255FF] dark:text-[#8E9BFF] font-bold text-[14.5px] inline-flex items-center justify-center gap-2 transition cursor-pointer"
        >
          {copied ? <Check className="w-4 h-4" /> : <Share className="w-4 h-4" />}
          <span>{copied ? 'Đã sao chép!' : 'Mời bạn bè'}</span>
        </button>
        <button
          type="button"
          onClick={onStudyAgain}
          className="h-11 px-9 rounded-full bg-[#4255FF] hover:bg-[#3245E5] text-white font-bold text-[14.5px] inline-flex items-center justify-center shadow-md shadow-[#4255FF]/25 transition cursor-pointer"
        >
          Học lại
        </button>
      </div>
    </div>
  );
}
