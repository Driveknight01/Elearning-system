import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { X, Pencil, ChevronDown, Check, Loader2 } from 'lucide-react';
import flashcardsArt from '../assets/study-friends/flashcards.png';
import learnArt from '../assets/study-friends/learn.png';
import testArt from '../assets/study-friends/test.png';
import matchArt from '../assets/study-friends/match.png';
import blocksArt from '../assets/study-friends/blocks.png';
import gemsArt from '../assets/study-friends/gems.png';
import blastArt from '../assets/study-friends/blast.png';
import { SidebarFlashcardsIcon } from '../components/layout/SidebarIcons';
import { QUIZLET_POPUP_BACKDROP_CLASS } from '../components/common/modalStyles';
import flashcardApi from '../api/flashcardApi';
import studyGroupApi from '../api/studyGroupApi';
import { useAuthStore } from '../store/useAuthStore';
import {
  createFriendsSession,
  getActiveFriendsSession,
} from '../utils/studyFriendsSession';

const STUDY_WITH_FRIENDS_MODES = [
  {
    key: 'flashcards',
    title: 'Thẻ ghi nhớ',
    description: 'Ôn tập và ghi nhớ các thuật ngữ và định nghĩa',
    image: flashcardsArt,
  },
  {
    key: 'learn',
    title: 'Học',
    description: 'Học với câu hỏi trắc nghiệm và tự luận',
    image: learnArt,
  },
  {
    key: 'test',
    title: 'Kiểm tra',
    description: 'Kiểm tra kiến thức của bạn với bài thi nhanh',
    image: testArt,
  },
  {
    key: 'match',
    title: 'Ghép thẻ',
    description: 'Ghép thuật ngữ với định nghĩa trước khi hết giờ',
    image: matchArt,
  },
  {
    key: 'blocks',
    title: 'Khối hộp',
    description: 'Trả lời câu hỏi để nhận các mảnh ghép',
    image: blocksArt,
  },
  {
    key: 'gems',
    title: 'Đá quý',
    description: 'Trả lời câu hỏi để nhận lượt di chuyển',
    image: gemsArt,
  },
  {
    key: 'blast',
    title: 'Blast',
    description: 'Phá hủy thiên thạch trước khi hết giờ',
    image: blastArt,
  },
];

function EmptyContentPickerIcon({ className = 'w-14 h-12' }) {
  return (
    <svg
      viewBox="0 0 64 52"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Back deep-blue card */}
      <rect x="6" y="12" width="42" height="32" rx="4" fill="#0B19B8" />
      {/* Front bright-sky card */}
      <rect x="13" y="6" width="42" height="32" rx="4" fill="#54C8FA" />
      {/* Inner image preview box */}
      <rect x="17.5" y="11" width="18" height="22" rx="2" fill="#FFFFFF" />
      {/* Sun dot */}
      <circle cx="22.2" cy="15.8" r="2.1" fill="#0B19B8" />
      {/* Mountain peaks */}
      <path
        d="M18.5 31L23.5 23.5L27 28L30.2 21.5L34.5 31H18.5Z"
        fill="#4255FF"
      />
      {/* Three white text bars on the right */}
      <rect x="39" y="13.5" width="12" height="3" rx="1.5" fill="#FFFFFF" />
      <rect x="39" y="20" width="12" height="3" rx="1.5" fill="#FFFFFF" />
      <rect x="39" y="26.5" width="8.5" height="3" rx="1.5" fill="#FFFFFF" />
    </svg>
  );
}

const CONTENT_FILTER_OPTIONS = [
  { id: 'mine', label: 'Học phần của bạn' },
  { id: 'recent', label: 'Học phần gần đây' },
  { id: 'class', label: 'Học phần trong lớp' },
];

export default function StudyWithFriendsPage() {
  const { id, shareToken } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const queryToken = searchParams.get('token');

  const isStandalone = !id && !shareToken;

  // Standalone set-picker states (Images 1, 2, 3)
  const [selectedSet, setSelectedSet] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draftSetId, setDraftSetId] = useState(null);
  const [contentSource, setContentSource] = useState('recent'); // 'mine' | 'recent' | 'class'
  const [sourceMenuOpen, setSourceMenuOpen] = useState(false);
  const [loadingSets, setLoadingSets] = useState(false);
  const [mySets, setMySets] = useState([]);
  const [recentSets, setRecentSets] = useState([]);
  const [classSets, setClassSets] = useState([]);
  const [toastMsg, setToastMsg] = useState('');

  const sourceMenuRef = useRef(null);

  useEffect(() => {
    if (!toastMsg) return undefined;
    const t = setTimeout(() => setToastMsg(''), 3000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    if (!pickerOpen) return undefined;
    const handleClickOutside = (e) => {
      if (sourceMenuRef.current && !sourceMenuRef.current.contains(e.target)) {
        setSourceMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (sourceMenuOpen) {
          setSourceMenuOpen(false);
        } else {
          setPickerOpen(false);
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [pickerOpen, sourceMenuOpen]);

  // Load candidate sets when opening picker in standalone mode
  useEffect(() => {
    if (!isStandalone || !pickerOpen) return;
    let active = true;

    const loadSets = async () => {
      setLoadingSets(true);
      try {
        const [recentRes, myRes, savedRes, groupsRes] = await Promise.all([
          flashcardApi.getRecentSets({ page: 0, size: 30 }).catch(() => null),
          flashcardApi.getMySets({ page: 0, size: 50 }).catch(() => null),
          flashcardApi.getSavedSets({ page: 0, size: 30 }).catch(() => null),
          studyGroupApi.getMyGroups().catch(() => null),
        ]);
        if (!active) return;

        const loadedMy = myRes?.data?.content || [];
        const loadedRecent = (recentRes?.data?.content || [])
          .map((item) => item.set)
          .filter(Boolean);
        const loadedSaved = (savedRes?.data?.content || [])
          .map((item) => item.set)
          .filter(Boolean);

        // Fetch sets shared in user's groups for "Class sets"
        const groups = Array.isArray(groupsRes?.data) ? groupsRes.data.slice(0, 8) : [];
        let groupSharedSets = [];
        if (groups.length > 0) {
          const details = await Promise.all(
            groups.map((g) => studyGroupApi.getGroupDetail(g.id).catch(() => null))
          );
          if (!active) return;
          const seenGroup = new Set();
          details.forEach((d) => {
            (d?.data?.sharedSets || []).forEach((s) => {
              if (s?.set && !seenGroup.has(s.set.id)) {
                seenGroup.add(s.set.id);
                groupSharedSets.push(s.set);
              }
            });
          });
        }

        // Fallback for recent sets: include mySets if recents empty
        const dedup = (arr) => {
          const seen = new Set();
          return arr.filter((s) => {
            if (!s?.id || seen.has(s.id)) return false;
            seen.add(s.id);
            return true;
          });
        };

        setMySets(dedup(loadedMy));
        setRecentSets(dedup(loadedRecent.length > 0 ? loadedRecent : loadedMy));
        setClassSets(dedup([...groupSharedSets, ...loadedSaved]));
      } finally {
        if (active) setLoadingSets(false);
      }
    };

    loadSets();
    return () => {
      active = false;
    };
  }, [isStandalone, pickerOpen]);

  const activeList = useMemo(() => {
    if (contentSource === 'mine') return mySets;
    if (contentSource === 'class') return classSets;
    return recentSets;
  }, [contentSource, mySets, recentSets, classSets]);

  const allLoadedSets = useMemo(() => {
    const map = new Map();
    [...recentSets, ...mySets, ...classSets].forEach((s) => {
      if (s?.id) map.set(s.id, s);
    });
    return map;
  }, [recentSets, mySets, classSets]);

  const handleOpenPicker = () => {
    setDraftSetId(selectedSet?.id || null);
    setSourceMenuOpen(false);
    setPickerOpen(true);
  };

  const handleConfirmSet = () => {
    if (!draftSetId) return;
    const found = allLoadedSets.get(draftSetId);
    if (found) {
      setSelectedSet(found);
    }
    setPickerOpen(false);
  };

  const handleClose = () => {
    if (isStandalone) {
      navigate('/library?tab=activity');
      return;
    }
    const base = shareToken
      ? `/sets/share/${encodeURIComponent(shareToken)}`
      : `/sets/${id}`;
    const url = queryToken ? `${base}?token=${encodeURIComponent(queryToken)}` : base;
    navigate(url);
  };

  const handleSelectMode = (mode) => {
    if (isStandalone && !selectedSet) {
      setToastMsg('Vui lòng chọn một học phần trước khi bắt đầu.');
      handleOpenPicker();
      return;
    }

    const targetSetId = id ? Number(id) : selectedSet?.id || null;
    const targetShareToken = shareToken || null;
    const setKey = targetSetId || targetShareToken;
    const existingSid = getActiveFriendsSession(user, setKey, mode.key);

    const base = targetShareToken
      ? `/sets/share/${encodeURIComponent(targetShareToken)}/${mode.key}`
      : `/sets/${targetSetId}/${mode.key}`;
    const params = new URLSearchParams();
    if (queryToken) params.set('token', queryToken);
    if (mode.key === 'flashcards') params.set('mode', 'basic');

    if (existingSid) {
      params.set('friendsSession', existingSid);
      navigate(`${base}?${params.toString()}`);
      return;
    }

    const session = createFriendsSession({
      setId: targetSetId,
      shareToken: targetShareToken,
      setTitle: selectedSet?.title || '',
      cardCount: selectedSet?.cardCount || 0,
      modeKey: mode.key,
      modeTitle: mode.title,
      user,
    });

    params.set('friendsSession', session.sessionId);
    params.set('friendsReady', '1');
    navigate(`${base}?${params.toString()}`);
  };

  const activeSourceLabel =
    CONTENT_FILTER_OPTIONS.find((opt) => opt.id === contentSource)?.label ||
    'Học phần gần đây';

  return (
    <div className="min-h-screen bg-white dark:bg-[#0A082D] text-[#282E3E] dark:text-[#F6F7FB] relative">
      {/* Top-right circular Close button */}
      <div className="sticky top-0 z-20 flex justify-end px-6 pt-5 pointer-events-none">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Đóng"
          title={isStandalone ? 'Quay lại thư viện' : 'Quay lại học phần'}
          className="pointer-events-auto w-10 h-10 rounded-full bg-[#EDEFF4] hover:bg-[#E1E5EF] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" strokeWidth={2.2} />
        </button>
      </div>

      {/* Main scrollable centered container (+7px each side -> 706px) */}
      <div className="max-w-[706px] mx-auto px-5 pt-1 pb-20">
        {/* Header block */}
        <header className="text-center">
          <h1 className="text-[28px] sm:text-[32px] font-extrabold tracking-[-0.02em] leading-[1.2] text-[#282E3E] dark:text-white">
            Học cùng bạn bè
          </h1>
          <p className="mt-3 max-w-[460px] mx-auto text-[14.5px] sm:text-[15px] leading-[1.5] font-medium text-[#586380] dark:text-[#A8B1D1]">
            {isStandalone
              ? 'Học cùng bạn bè và xem kết quả những thuật ngữ cả nhóm thường bỏ lỡ. Chọn nội dung và cách bạn muốn cùng nhau học.'
              : 'Học cùng bạn bè và xem kết quả những thuật ngữ cả nhóm thường bỏ lỡ. Chọn cách bạn muốn cùng nhau học.'}
          </p>
        </header>

        {/* Choose a set bar (only when opened without a pre-selected set — Image 1) */}
        {isStandalone && (
          <button
            type="button"
            onClick={handleOpenPicker}
            className="mt-7 w-full px-3.5 py-3 rounded-[14px] bg-white hover:bg-[#F6F7FB] dark:bg-[#0A082D] dark:hover:bg-[#202140] flex items-center justify-between gap-3.5 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-lg bg-[#E6F4FE] dark:bg-[#1E3A5F] text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                <SidebarFlashcardsIcon className="w-7 h-7" />
              </div>
              <span className="text-[14.5px] font-bold text-[#282E3E] dark:text-white truncate">
                {selectedSet ? selectedSet.title : 'Chọn học phần'}
              </span>
            </div>
            <Pencil className="w-[18px] h-[18px] text-[#586380] dark:text-[#A8B1D1] shrink-0 mr-1" />
          </button>
        )}

        {/* 2-Column Mode Cards Grid */}
        <div className={`${isStandalone ? 'mt-5' : 'mt-9'} grid grid-cols-1 sm:grid-cols-2 gap-5`}>
          {STUDY_WITH_FRIENDS_MODES.map((mode) => (
            <button
              key={mode.key}
              type="button"
              onClick={() => handleSelectMode(mode)}
              className="group text-left rounded-[18px] bg-white dark:bg-[#151736] border border-[#EDEFF4] dark:border-[#2E3856] p-[22px] shadow-[0_4px_20px_rgba(40,46,62,0.06)] hover:shadow-[0_10px_28px_rgba(40,46,62,0.12)] hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between focus:outline-none focus:ring-2 focus:ring-[#4255FF]/40 cursor-pointer"
            >
              <div>
                <h2 className="text-[17px] font-extrabold tracking-[-0.01em] text-[#282E3E] dark:text-white">
                  {mode.title}
                </h2>
                <p className="mt-1 text-[13px] leading-[1.4] font-medium text-black dark:text-[#F6F7FB]">
                  {mode.description}
                </p>
              </div>

              <div className="mt-4 w-full overflow-hidden rounded-[14px]">
                <img
                  src={mode.image}
                  alt={mode.title}
                  className="w-full h-auto block object-cover group-hover:scale-[1.015] transition-transform duration-200"
                />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Choose your content Modal (Images 2 & 3 — anchored at saved top coordinate) */}
      {pickerOpen && (
        <div
          className={QUIZLET_POPUP_BACKDROP_CLASS}
          onClick={() => setPickerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="choose-content-modal-title"
        >
          <div
            className="w-full max-w-[774px] bg-white dark:bg-[#202140] rounded-2xl shadow-[0_20px_60px_rgba(15,23,42,0.22)] relative quizlet-popup-drop-in h-[454px] max-h-[calc(100vh-120px)] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top-right close button */}
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              aria-label="Đóng"
              className="absolute top-5 right-6 z-20 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4 stroke-[2.2]" />
            </button>

            <div className="relative flex-1 min-h-0 flex flex-col">
              <div className="flex-1 overflow-y-auto quizlet-modal-scroll px-7 sm:px-10 pt-[34px] sm:pt-[42px] pb-12">
                <h3
                  id="choose-content-modal-title"
                  className="text-[26px] sm:text-[30px] font-extrabold text-[#282E3E] dark:text-white tracking-tight leading-tight pr-10"
                >
                  Chọn nội dung của bạn
                </h3>

                {/* Source filter dropdown pill (Image 3) */}
                <div className="mt-[23px] relative w-fit" ref={sourceMenuRef}>
                  <button
                    type="button"
                    onClick={() => setSourceMenuOpen((prev) => !prev)}
                    aria-expanded={sourceMenuOpen}
                    aria-haspopup="listbox"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F3F4F8] hover:bg-[#E8EBF2] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[13.5px] font-bold text-[#586380] dark:text-[#A8B1D1] transition-colors"
                  >
                    <span>{activeSourceLabel}</span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-150 ${
                        sourceMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {sourceMenuOpen && (
                    <div
                      role="listbox"
                      className="absolute left-0 mt-2 w-[225px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_10px_32px_rgba(40,46,62,0.14)] py-2.5 z-40"
                    >
                      {CONTENT_FILTER_OPTIONS.map((opt) => {
                        const isSelected = contentSource === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              setContentSource(opt.id);
                              setSourceMenuOpen(false);
                            }}
                            className="w-full flex items-center justify-between px-5 py-2.5 text-[14.5px] font-bold text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors"
                          >
                            <span>{opt.label}</span>
                            {isSelected && (
                              <Check className="w-[18px] h-[18px] text-[#586380] dark:text-white shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Single-select radio list of sets (Image 2) */}
                <div className="mt-6 space-y-1">
                  {loadingSets ? (
                    <div className="py-12 flex items-center justify-center gap-2 text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                      <Loader2 className="w-5 h-5 animate-spin text-[#4255FF]" />
                      Đang tải danh sách học phần...
                    </div>
                  ) : activeList.length === 0 ? (
                    <div className="py-8 flex flex-col items-center text-center">
                      <EmptyContentPickerIcon className="w-[58px] h-[48px] mb-5 select-none" />
                      <p className="text-[13.5px] font-medium text-[#586380] dark:text-[#A8B1D1] max-w-[460px] leading-relaxed">
                        Thêm học phần đầu tiên của bạn hoặc khám phá hàng nghìn học phần trên ELearner.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setPickerOpen(false);
                          navigate('/');
                        }}
                        className="mt-5 px-5 py-2.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[13.5px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition-colors"
                      >
                        Duyệt học phần
                      </button>
                    </div>
                  ) : (
                    activeList.map((s) => {
                      const isChecked = draftSetId === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setDraftSetId(s.id)}
                          className="w-full -mx-3 px-3 py-[15px] rounded-xl flex items-center justify-between gap-4 hover:bg-[#F6F7FB] dark:hover:bg-[#171836] transition-colors text-left"
                        >
                          <span className="pl-[3px] text-[14.5px] font-normal text-[#282E3E] dark:text-white truncate">
                            {s.title}
                          </span>
                          {isChecked ? (
                            <span className="w-[22px] h-[22px] rounded-full bg-[#282E3E] dark:bg-white text-white dark:text-[#0A082D] flex items-center justify-center shrink-0">
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </span>
                          ) : (
                            <span className="w-[22px] h-[22px] rounded-full border-2 border-[#586380] dark:border-[#939BB4] shrink-0" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Soft bottom fade-out mist above divider */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-11 bg-gradient-to-t from-white via-white/85 to-transparent dark:from-[#202140] dark:via-[#202140]/85" />
            </div>

            {/* Footer bar with divider */}
            <div className="shrink-0 border-t border-[#EDEFF4] dark:border-[#2E3856] pl-7 sm:pl-10 pr-4 sm:pr-6 py-3.5 bg-white dark:bg-[#202140] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="px-5 py-2.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[14px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={!draftSetId}
                onClick={handleConfirmSet}
                className={`px-6 py-2.5 rounded-full text-[14px] font-bold transition ${
                  draftSetId
                    ? 'bg-[#4255FF] hover:bg-[#3545E0] text-white shadow-xs cursor-pointer'
                    : 'bg-[#F6F7FB] text-[#B8C0D4] dark:bg-[#2E3856]/60 dark:text-[#64708D] cursor-not-allowed'
                }`}
              >
                Thêm vào hoạt động
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dark Bottom-Right Toast */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-[#282E3E] dark:bg-[#2E3856] text-white text-sm font-semibold shadow-lg">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
