import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Plus, X } from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import { SidebarFlashcardsIcon } from '../components/layout/SidebarIcons';
import flashcardApi from '../api/flashcardApi';
import { useAuthStore } from '../store/useAuthStore';
import hubBlocksArt from '../assets/games/hub-blocks.png';
import hubBlastArt from '../assets/games/hub-blast.png';
import hubCharmsArt from '../assets/games/hub-charms.png';
import hubMatchArt from '../assets/games/hub-match.png';

function BlocksHeroIcon({ className = 'w-[84px] h-[84px]' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Row 1: blue, cyan, (empty) */}
      <rect x="7" y="7" width="14.5" height="14.5" rx="3.2" fill="#4255FF" />
      <rect x="24.75" y="7" width="14.5" height="14.5" rx="3.2" fill="#4AC9FF" />
      {/* Row 2: blue, cyan, cyan */}
      <rect x="7" y="24.75" width="14.5" height="14.5" rx="3.2" fill="#4255FF" />
      <rect x="24.75" y="24.75" width="14.5" height="14.5" rx="3.2" fill="#4AC9FF" />
      <rect x="42.5" y="24.75" width="14.5" height="14.5" rx="3.2" fill="#4AC9FF" />
      {/* Row 3: blue, blue, blue */}
      <rect x="7" y="42.5" width="14.5" height="14.5" rx="3.2" fill="#4255FF" />
      <rect x="24.75" y="42.5" width="14.5" height="14.5" rx="3.2" fill="#4255FF" />
      <rect x="42.5" y="42.5" width="14.5" height="14.5" rx="3.2" fill="#4255FF" />
    </svg>
  );
}

function BlastHeroIcon({ className = 'w-[84px] h-[84px]' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Top-left cyan wing */}
      <path
        d="M27.5 18.5L14.5 23.5C12.2 24.4 11.4 27.1 12.8 29.1L17.5 35.2L29.5 23.2L27.5 18.5Z"
        fill="#4AC9FF"
      />
      {/* Bottom-right cyan wing */}
      <path
        d="M45.5 36.5L40.5 49.5C39.6 51.8 36.9 52.6 34.9 51.2L28.8 46.5L40.8 34.5L45.5 36.5Z"
        fill="#4AC9FF"
      />
      {/* Cyan thruster flame bottom-left */}
      <path
        d="M19.5 41.5L13.5 47.5C12.3 48.7 12.3 50.6 13.5 51.8C14.7 53 16.6 53 17.8 51.8L23.8 45.8L19.5 41.5Z"
        fill="#4AC9FF"
      />
      {/* Main royal-blue rocket body */}
      <path
        d="M52.8 11.2C47.5 9.8 37.8 11.2 29.8 19.2L19.2 29.8C17.2 31.8 17.2 35.1 19.2 37.1L26.9 44.8C28.9 46.8 32.2 46.8 34.2 44.8L44.8 34.2C52.8 26.2 54.2 16.5 52.8 11.2Z"
        fill="#4255FF"
      />
      {/* Rocket nose cyan highlight */}
      <path
        d="M52.8 11.2C50.4 10.6 46.8 10.7 42.8 12.1L51.9 21.2C53.3 17.2 53.4 13.6 52.8 11.2Z"
        fill="#4AC9FF"
      />
      {/* White porthole window */}
      <circle cx="35.5" cy="28.5" r="5.5" fill="#FFFFFF" />
    </svg>
  );
}

function CharmsHeroIcon({ className = 'w-[84px] h-[84px]' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Base rounded square */}
      <rect x="8" y="8" width="48" height="48" rx="10" fill="#4255FF" />
      {/* Top bevel */}
      <path d="M18 8H46L41 16H23L18 8Z" fill="#8E9BFF" />
      {/* Bottom bevel */}
      <path d="M23 48H41L46 56H18L23 48Z" fill="#8E9BFF" />
      {/* Left cyan bevel */}
      <path d="M8 18L16 23V41L8 46V18Z" fill="#38BDF8" />
      {/* Right cyan bevel */}
      <path d="M56 18V46L48 41V23L56 18Z" fill="#38BDF8" />
      {/* Inner faceted gem face */}
      <path d="M23 16H41L48 23V41L41 48H23L16 41V23L23 16Z" fill="#CCF0FF" />
      {/* Diagonal highlight sheen */}
      <path d="M23 16H35L16 35V23L23 16Z" fill="#E6F8FF" />
    </svg>
  );
}

function MatchHeroIcon({ className = 'w-[84px] h-[84px]' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Top-left royal-blue card */}
      <rect x="7" y="10" width="38" height="26" rx="6.5" fill="#4255FF" />
      <rect x="16" y="20.5" width="20" height="4.8" rx="2.4" fill="#FFFFFF" />
      {/* Bottom-right overlapping cyan card */}
      <rect x="27" y="31" width="30" height="23" rx="6" fill="#4AC9FF" />
      <rect x="35.5" y="40.2" width="13" height="4.4" rx="2.2" fill="#FFFFFF" />
    </svg>
  );
}

const GAME_ACTIVITIES = [
  {
    key: 'blocks',
    routeKey: 'blocks',
    title: 'Blocks',
    description: 'Đặt các khối, trả lời câu hỏi và xóa bảng để đạt điểm cao.',
    artwork: hubBlocksArt,
    icon: BlocksHeroIcon,
  },
  {
    key: 'blast',
    routeKey: 'blast',
    title: 'Blast',
    description: 'Thi đấu bắn nổ đúng thiên thạch trước khi hết thời gian.',
    artwork: hubBlastArt,
    icon: BlastHeroIcon,
  },
  {
    key: 'gems',
    routeKey: 'gems',
    title: 'Charms',
    description: 'Trả lời câu hỏi để nhận lượt đi, ghép đá quý nhiều màu và săn điểm cao.',
    artwork: hubCharmsArt,
    icon: CharmsHeroIcon,
  },
  {
    key: 'match',
    routeKey: 'match',
    title: 'Match',
    description: 'Ghép tất cả thuật ngữ với định nghĩa tương ứng nhanh nhất có thể.',
    artwork: hubMatchArt,
    icon: MatchHeroIcon,
  },
];

function extractSetTargetFromLink(raw) {
  const text = (raw || '').trim();
  if (!text) return null;
  const shareMatch = text.match(/\/sets\/share\/([^/?#]+)/i);
  if (shareMatch) {
    return { type: 'share', value: decodeURIComponent(shareMatch[1]) };
  }
  const idMatch = text.match(/\/sets\/(\d+)/i);
  if (idMatch) {
    return { type: 'id', value: Number(idMatch[1]) };
  }
  return null;
}

export default function GamesHubPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();

  const [selectedGame, setSelectedGame] = useState(null);
  const [pickedSet, setPickedSet] = useState(null);
  const [linkOrQuery, setLinkOrQuery] = useState('');
  const [loadingSets, setLoadingSets] = useState(false);
  const [availableSets, setAvailableSets] = useState([]);

  const loadAvailableSets = async () => {
    setLoadingSets(true);
    try {
      const dedupe = (arr) => {
        const seen = new Set();
        return arr.filter((s) => {
          if (!s?.id || seen.has(s.id)) return false;
          seen.add(s.id);
          return true;
        });
      };

      if (isAuthenticated) {
        const [recentRes, myRes, savedRes] = await Promise.allSettled([
          flashcardApi.getRecentSets({ page: 0, size: 30 }),
          flashcardApi.getMySets({ page: 0, size: 50 }),
          flashcardApi.getSavedSets({ page: 0, size: 50 }),
        ]);

        const recents =
          recentRes.status === 'fulfilled'
            ? (recentRes.value?.data?.content || []).map((i) => i?.set || i).filter(Boolean)
            : [];
        const mine = myRes.status === 'fulfilled' ? myRes.value?.data?.content || [] : [];
        const saved =
          savedRes.status === 'fulfilled'
            ? (savedRes.value?.data?.content || []).map((i) => i?.set || i).filter(Boolean)
            : [];

        setAvailableSets(dedupe([...recents, ...mine, ...saved]));
      } else {
        const pubRes = await flashcardApi.explorePublicSets({ page: 0, size: 24 });
        setAvailableSets(dedupe(pubRes?.data?.content || []));
      }
    } catch {
      // ignore load errors
    } finally {
      setLoadingSets(false);
    }
  };

  const handleSelectGame = (game) => {
    setSelectedGame(game);
    setPickedSet(null);
    setLinkOrQuery('');
    loadAvailableSets();
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const parsedLinkTarget = useMemo(
    () => extractSetTargetFromLink(linkOrQuery),
    [linkOrQuery]
  );

  const filteredSets = useMemo(() => {
    const q = linkOrQuery.trim().toLowerCase();
    if (!q || parsedLinkTarget) return availableSets;
    return availableSets.filter((s) => (s.title || '').toLowerCase().includes(q));
  }, [availableSets, linkOrQuery, parsedLinkTarget]);

  const canContinue = Boolean(pickedSet || parsedLinkTarget);

  const handleContinue = () => {
    if (!selectedGame) return;
    if (pickedSet?.id) {
      navigate(`/sets/${pickedSet.id}/${selectedGame.routeKey}`);
      return;
    }
    if (parsedLinkTarget) {
      if (parsedLinkTarget.type === 'share') {
        navigate(`/sets/share/${encodeURIComponent(parsedLinkTarget.value)}/${selectedGame.routeKey}`);
      } else {
        navigate(`/sets/${parsedLinkTarget.value}/${selectedGame.routeKey}`);
      }
    }
  };

  const SelectedGameIcon = selectedGame?.icon || null;

  return (
    <MainLayout hideSidebar={true}>
      {!selectedGame ? (
        /* STEP 1: Choose a Game (4-Card Grid on Pure White Background) */
        <div className="min-h-[calc(100vh-4rem)] w-full bg-white dark:bg-[#0A082D] flex flex-col items-center justify-center px-5 sm:px-8 py-14">
          <div className="w-full max-w-[1200px] mx-auto -mt-8 sm:-mt-10">
            <h1 className="text-[28px] sm:text-[32px] font-extrabold tracking-[-0.02em] text-[#282E3E] dark:text-white text-center">
              Chọn một hoạt động mới
            </h1>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {GAME_ACTIVITIES.map((game) => (
                <button
                  key={game.key}
                  type="button"
                  onClick={() => handleSelectGame(game)}
                  className="group bg-white dark:bg-[#202140] rounded-[20px] px-6 pt-[22px] pb-[23px] shadow-[0_6px_28px_rgba(40,46,62,0.08)] dark:shadow-none border border-[#EDEFF4]/90 dark:border-[#2E3856] hover:-translate-y-1 hover:shadow-[0_14px_38px_rgba(40,46,62,0.12)] transition-all duration-200 flex flex-col justify-between text-left cursor-pointer focus:outline-none"
                >
                  <div>
                    <h2 className="text-[20px] font-extrabold text-[#282E3E] dark:text-white tracking-[-0.015em] leading-snug">
                      {game.title}
                    </h2>
                    <p className="mt-2.5 text-[14px] font-medium text-[#586380] dark:text-[#A8B1D1] leading-[1.48] min-h-[60px]">
                      {game.description}
                    </p>
                  </div>

                  <div className="mt-5 w-full overflow-hidden rounded-[14px] bg-[#F6F7FB] dark:bg-[#171836]">
                    <img
                      src={game.artwork}
                      alt={game.title}
                      className="w-full aspect-[16/9.4] object-cover block group-hover:scale-[1.03] transition-transform duration-300 select-none"
                    />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* STEP 2: Choose a Set for Selected Game (Images 1–6, Pure White Background) */
        <div className="min-h-[calc(100vh-4rem)] w-full bg-white dark:bg-[#0A082D] px-5 sm:px-8 pt-6 pb-28">
          <div className="w-full max-w-[580px] mx-auto">
            {/* Back Link: "← Select a different game" */}
            <button
              type="button"
              onClick={() => {
                setSelectedGame(null);
                setPickedSet(null);
                setLinkOrQuery('');
              }}
              className="inline-flex items-center gap-2 text-[14px] font-bold text-[#4255FF] hover:text-[#3545E0] dark:text-[#8E9BFF] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={2.4} />
              <span>Chọn trò chơi khác</span>
            </button>

            {/* Centered Game Icon + Title + Description */}
            <div className="mt-6 flex flex-col items-center text-center">
              {SelectedGameIcon && <SelectedGameIcon className="w-[84px] h-[84px] select-none" />}
              <h1 className="mt-4 text-[30px] sm:text-[34px] font-extrabold tracking-[-0.02em] text-[#282E3E] dark:text-white leading-tight">
                {selectedGame.title}
              </h1>
              <p className="mt-2.5 text-[14.5px] font-bold text-[#282E3E] dark:text-[#D5DBEC] max-w-[490px] leading-relaxed">
                {selectedGame.description}
              </p>
            </div>

            {/* Choose a set section */}
            <div className="mt-9">
              <h2 className="text-[18px] font-extrabold text-[#282E3E] dark:text-white tracking-[-0.01em]">
                Chọn học phần
              </h2>

              {pickedSet ? (
                /* Selected Set Card (Image 3) */
                <div className="mt-4 px-5 py-4 rounded-xl bg-white dark:bg-[#202140] border-2 border-[#E4E7F0] dark:border-[#2E3856] flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-lg bg-[#E6F4FE] dark:bg-[#1E3A5F] text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                      <SidebarFlashcardsIcon className="w-7 h-7" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#282E3E] dark:text-white truncate leading-[1.35]">
                        {pickedSet.title}
                      </p>
                      <p className="mt-0.5 text-[13.5px] font-bold text-[#757D96] dark:text-[#939BB4] flex items-center truncate">
                        <span className="shrink-0">Học phần</span>
                        <span
                          className="mx-2 w-[3.5px] h-[3.5px] rounded-full bg-[#757D96] dark:bg-[#939BB4] shrink-0"
                          aria-hidden="true"
                        />
                        <span className="shrink-0">{pickedSet.cardCount ?? 0} thuật ngữ</span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPickedSet(null)}
                    aria-label="Bỏ chọn học phần"
                    className="w-9 h-9 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                  >
                    <X className="w-5 h-5" strokeWidth={2.1} />
                  </button>
                </div>
              ) : (
                /* Paste link input + vertical list of set cards (Images 1, 2, 4, 5, 6) */
                <>
                  <div className="mt-4">
                    <input
                      type="text"
                      value={linkOrQuery}
                      onChange={(e) => setLinkOrQuery(e.target.value)}
                      placeholder="Dán liên kết"
                      className="w-full h-[52px] px-4 rounded-xl bg-[#F6F7FB] dark:bg-[#202140] border-2 border-transparent focus:bg-white dark:focus:bg-[#0A082D] focus:border-[#8C9EFF] text-[14.5px] font-medium text-[#282E3E] dark:text-white placeholder:text-[#757D96] dark:placeholder:text-[#7E89AC] outline-none transition-all"
                    />
                  </div>

                  {loadingSets ? (
                    <div className="py-14 flex items-center justify-center gap-2 text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
                      <Loader2 className="w-5 h-5 animate-spin text-[#4255FF]" />
                      Đang tải danh sách học phần...
                    </div>
                  ) : filteredSets.length === 0 ? (
                    <div className="mt-6 py-10 px-4 rounded-2xl bg-[#F6F7FB] dark:bg-[#202140] text-center">
                      <p className="text-[14.5px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                        Không tìm thấy học phần phù hợp.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {filteredSets.map((set) => (
                        <button
                          key={set.id}
                          type="button"
                          onClick={() => setPickedSet(set)}
                          className="w-full px-5 py-4 rounded-xl bg-white dark:bg-[#202140] border-2 border-[#E4E7F0] dark:border-[#2E3856] hover:bg-[#F6F7FB] dark:hover:bg-[#171836] flex items-center justify-between gap-4 text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-4 min-w-0 flex-1">
                            <div className="w-10 h-10 rounded-lg bg-[#E6F4FE] dark:bg-[#1E3A5F] text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                              <SidebarFlashcardsIcon className="w-7 h-7" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#282E3E] dark:text-white truncate leading-[1.35]">
                                {set.title}
                              </p>
                              <p className="mt-0.5 text-[13.5px] font-bold text-[#757D96] dark:text-[#939BB4] flex items-center truncate">
                                <span className="shrink-0">Học phần</span>
                                <span
                                  className="mx-2 w-[3.5px] h-[3.5px] rounded-full bg-[#757D96] dark:bg-[#939BB4] shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="shrink-0">{set.cardCount ?? 0} thuật ngữ</span>
                              </p>
                            </div>
                          </div>

                          <span className="w-9 h-9 rounded-full flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] shrink-0">
                            <Plus className="w-5 h-5" strokeWidth={2.1} />
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Sticky Bottom Continue Bar (Images 1–6) */}
          <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#0A082D]/95 backdrop-blur-xs border-t border-[#EDEFF4] dark:border-[#2E3856] py-3.5 px-4 flex justify-center">
            <button
              type="button"
              disabled={!canContinue}
              onClick={handleContinue}
              className={`h-[46px] min-w-[190px] px-8 rounded-full text-[15px] font-bold transition-colors ${
                canContinue
                  ? 'bg-[#4255FF] hover:bg-[#3545E0] text-white cursor-pointer shadow-xs'
                  : 'bg-[#F6F7FB] dark:bg-[#2E3856]/60 text-[#C4CADB] dark:text-[#64708D] cursor-not-allowed'
              }`}
            >
              Tiếp tục
            </button>
          </div>
        </div>
      )}
    </MainLayout>
  );
}
