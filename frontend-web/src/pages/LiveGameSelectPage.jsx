import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import classicLiveArt from '../assets/live/classic-live-art.png';
import blastLiveArt from '../assets/live/blast-live-art.png';
import matchLiveArt from '../assets/live/match-live-art.png';
import classicGuide1 from '../assets/live/classic-guide-1.png';
import classicGuide2 from '../assets/live/classic-guide-2.png';
import classicGuide3 from '../assets/live/classic-guide-3.png';
import blastLiveGuide1 from '../assets/live/blast-live-guide-1.jpg';
import blastLiveGuide2 from '../assets/live/blast-live-guide-2.png';
import blastLiveGuide3 from '../assets/live/blast-live-guide-3.jpg';
import blastLiveGuide4 from '../assets/live/blast-live-guide-4.jpg';
import blastLiveGuide5 from '../assets/live/blast-live-guide-5.png';
import blastLiveGuide6 from '../assets/live/blast-live-guide-6.png';
import matchLiveGuide1 from '../assets/live/match-live-guide-1.png';
import matchLiveGuide2 from '../assets/live/match-live-guide-2.png';
import flashcardApi from '../api/flashcardApi';
import { useAuthStore } from '../store/useAuthStore';

/**
 * Quizlet-style 4-tile Games icon matching the top-left header emblem.
 */
function LiveGamesBrandIcon({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {/* Outer rounded square */}
      <rect x="2" y="2" width="20" height="20" rx="4.5" fill="#4255FF" />
      {/* Top-left sky tile with tiny dot */}
      <rect x="3.5" y="3.5" width="8" height="8" rx="2" fill="#9AE8FF" />
      <circle cx="7.5" cy="7.5" r="1.4" fill="#4255FF" />
      {/* Top-right soft periwinkle tile */}
      <rect x="12.5" y="3.5" width="8" height="8" rx="2" fill="#B6C0FF" />
      {/* Bottom-left indigo tile with tiny ring */}
      <rect x="3.5" y="12.5" width="8" height="8" rx="2" fill="#5A6BFF" />
      <circle cx="7.5" cy="16.5" r="1.5" stroke="#FFFFFF" strokeWidth="1.4" />
      {/* Bottom-right royal blue tile with crisp white X */}
      <rect x="12.5" y="12.5" width="8" height="8" rx="2" fill="#4255FF" />
      <path
        d="M14.8 14.8l3.4 3.4M18.2 14.8l-3.4 3.4"
        stroke="#FFFFFF"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

const CLASSIC_LIVE_GUIDE_STEPS = [
  {
    image: classicGuide1,
    bg: 'bg-[#3F4DFF]',
    title: 'Học cùng nhau vui hơn nhiều',
    body: 'Chơi trò chơi nhiều người trực tiếp với bất kỳ ai, ở bất cứ đâu — chỉ cần chia sẻ mã để tham gia. Đội đầu tiên trả lời đúng cả 12 câu hỏi sẽ giành chiến thắng.',
  },
  {
    image: classicGuide2,
    bg: 'bg-[#C8F8E6]',
    title: 'Thi đấu thời gian thực theo đội hoặc cá nhân',
    body: 'Chơi theo đội tối đa 4 người hoặc thi đấu đối đầu cá nhân. Đội của bạn sẽ phối hợp cùng nhau để trả lời đúng cả 12 câu hỏi nhanh hơn các đội khác. Khi làm câu hỏi trắc nghiệm, luôn có một thành viên trong đội nắm giữ đáp án đúng nhưng có thể không phải là bạn, vì vậy hãy phối hợp thật ăn ý cùng đồng đội nhé!',
  },
  {
    image: classicGuide3,
    bg: 'bg-[#F4D9FF]',
    title: 'Mời bạn bè cùng tham gia',
    body: 'Bạn cần ít nhất 1 người bạn để bắt đầu trận đấu, hoặc 3 người nếu muốn chơi theo đội. Chia sẻ liên kết và theo dõi mọi người vào sảnh chờ theo thời gian thực. Khi trận đấu kết thúc, hãy xem kết quả của mọi người và chọn nội dung nhóm bạn nên ôn tập tiếp theo.',
  },
];

const BLAST_LIVE_GUIDE_ITEMS = [
  {
    image: blastLiveGuide1,
    framed: true,
    imgClass: 'w-full rounded-[14px] object-cover shadow-sm',
    text: 'Tàu vũ trụ của bạn sẽ được đánh dấu nổi bật ngay từ đầu để bạn dễ dàng nhận ra tàu của mình.',
  },
  {
    image: blastLiveGuide2,
    framed: false,
    imgClass: 'w-[205px] mx-auto object-contain',
    text: 'Hướng súng bắn của tàu vũ trụ sẽ tự động xoay theo con trỏ chuột khi bạn di chuyển.',
  },
  {
    image: blastLiveGuide3,
    framed: true,
    imgClass: 'w-full rounded-[14px] object-cover shadow-sm',
    text: 'Một thuật ngữ hoặc định nghĩa sẽ xuất hiện ở phía trên cùng của màn hình.',
  },
  {
    image: blastLiveGuide4,
    framed: true,
    imgClass: 'w-full rounded-[14px] object-cover shadow-sm',
    text: 'Hãy tìm thuật ngữ hoặc định nghĩa tương ứng trên các thiên thạch đang trôi và nhấp chuột để bắn hạ.',
  },
  {
    image: blastLiveGuide5,
    framed: false,
    imgClass: 'w-[200px] mx-auto object-contain',
    text: 'Người đầu tiên bắn trúng đáp án đúng sẽ ghi được 1 điểm; nếu bắn nhầm đáp án sai, bạn sẽ bị trừ 1 điểm.',
  },
  {
    image: blastLiveGuide6,
    framed: false,
    imgClass: 'w-[268px] mx-auto object-contain',
    text: 'Người chơi có số điểm cao nhất khi hết giờ sẽ giành chiến thắng trong nhóm. Đừng vội vàng! Trả lời sai quá nhiều sẽ khiến bạn bị điểm âm.',
  },
];

const MATCH_LIVE_GUIDE_ITEMS = [
  {
    image: matchLiveGuide1,
    framed: true,
    imgClass: 'w-full rounded-[8px] object-cover shadow-sm',
    text: 'Mỗi người chơi thi đua ghép hoàn thành bộ thẻ của riêng mình. Ai hoàn thành đầu tiên sẽ giành chiến thắng.',
  },
  {
    image: matchLiveGuide2,
    framed: true,
    imgClass: 'w-full rounded-[8px] object-cover shadow-sm',
    text: 'Hãy thử Chế độ Ghi nhớ! Bật tùy chọn "Ẩn thẻ" trong phần Tùy chọn để người chơi phải ghi nhớ các thẻ úp nhằm ghép đúng cặp.',
  },
];

const LIVE_GAME_MODES = [
  {
    key: 'classic',
    title: 'Classic Live',
    description: 'Trả lời đúng liên tiếp 12 câu hỏi trước các đối thủ của bạn.',
    artwork: classicLiveArt,
    howToPlayLabel: 'Cách chơi Live',
    available: true,
    guideLayout: 'stepped',
    guideSteps: CLASSIC_LIVE_GUIDE_STEPS,
  },
  {
    key: 'blast',
    title: 'Blast',
    description: 'Bắn hạ tất cả các thiên thạch mang đáp án đúng trước khi hết giờ.',
    artwork: blastLiveArt,
    howToPlayLabel: 'Cách chơi Blast',
    available: true,
    guideLayout: 'scroll',
    guideTitle: 'Cách chơi Blast',
    guideSubtitle:
      'Blast được chơi theo nhóm tối đa 4 người, trong đó mỗi người điều khiển tàu vũ trụ riêng của mình ở góc màn hình.',
    guideSteps: BLAST_LIVE_GUIDE_ITEMS,
  },
  {
    key: 'match',
    title: 'Multiplayer Match',
    description: 'Ghi nhớ và ghép nối tất cả các cặp thẻ đúng trước các đối thủ của bạn.',
    artwork: matchLiveArt,
    howToPlayLabel: 'Cách chơi Match',
    available: true,
    guideLayout: 'scroll',
    guideTitle: 'Match',
    guideSubtitle:
      'Match là trò chơi nhịp độ nhanh, nơi người chơi chạy đua với thời gian để ghép nối các cặp thẻ.',
    guideStepTextClass: 'text-[17.5px] sm:text-[18.5px] font-semibold text-[#282E3E] dark:text-white leading-[1.48]',
    guideGridColsClass: 'grid-cols-1 sm:grid-cols-[1fr_298px]',
    guideSteps: MATCH_LIVE_GUIDE_ITEMS,
  },
];

export default function LiveGameSelectPage() {
  const { id, shareToken } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuthStore();

  const queryToken = searchParams.get('token') || undefined;
  const [setDetail, setSetDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [guideMode, setGuideMode] = useState(null);
  const [howToPlayStep, setHowToPlayStep] = useState(0);
  const [toast, setToast] = useState(null);
  const howToScrollRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const req = shareToken
      ? flashcardApi.getSetByShareToken(shareToken)
      : flashcardApi.getSetById(id, queryToken);

    req
      .then((res) => {
        if (active && res?.data) {
          setSetDetail(res.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, shareToken, queryToken]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (howToScrollRef.current) {
      howToScrollRef.current.scrollTop = 0;
    }
  }, [howToPlayStep, guideMode]);

  const backUrl = useMemo(() => {
    const base = shareToken
      ? `/sets/share/${encodeURIComponent(shareToken)}`
      : `/sets/${setDetail?.id || id}`;
    return queryToken ? `${base}?token=${encodeURIComponent(queryToken)}` : base;
  }, [shareToken, setDetail?.id, id, queryToken]);

  const cardCount = setDetail?.cards?.length ?? setDetail?.cardCount ?? 0;

  const openGuideModal = (mode) => {
    setGuideMode(mode);
    setHowToPlayStep(0);
  };

  const closeGuideModal = () => {
    setGuideMode(null);
    setHowToPlayStep(0);
  };

  const handleSelectGameType = (mode) => {
    if (!mode.available) {
      setToast({
        type: 'info',
        message: `Chế độ ${mode.title} sẽ được triển khai ngay sau khi hoàn thiện Classic Live.`,
      });
      return;
    }

    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }

    const minCards = mode.key === 'blast' || mode.key === 'match' ? 6 : 4;
    if (!loading && cardCount < minCards) {
      setToast({
        type: 'warning',
        message: `Học phần cần tối thiểu ${minCards} thẻ để tổ chức trò chơi ${mode.title}.`,
      });
      return;
    }

    const modeSegment =
      mode.key === 'blast' ? 'blast' : mode.key === 'match' ? 'match' : 'classic';
    const base = shareToken
      ? `/sets/share/${encodeURIComponent(shareToken)}/live/${modeSegment}`
      : `/sets/${setDetail?.id || id}/live/${modeSegment}`;
    const url = queryToken ? `${base}?token=${encodeURIComponent(queryToken)}` : base;
    navigate(url, { state: { fromSelect: true } });
  };

  const guideSteps = guideMode?.guideSteps || [];
  const currentHowToStep = guideSteps[howToPlayStep] || guideSteps[0];
  const isLastHowToStep = howToPlayStep >= guideSteps.length - 1;

  return (
    <div className="min-h-screen bg-white dark:bg-[#0A082D] flex flex-col">
      {/* Top Bar — clean Quizlet "Games" header without set title */}
      <header className="h-[64px] px-5 sm:px-7 border-b border-[#EDEFF4] dark:border-[#2E3856] flex items-center justify-between shrink-0 bg-white dark:bg-[#0A082D]">
        <div className="flex items-center gap-2.5">
          <LiveGamesBrandIcon className="w-6 h-6 shrink-0" />
          <span className="text-[18px] font-bold text-[#282E3E] dark:text-white tracking-tight">
            Trò chơi
          </span>
        </div>

        <button
          type="button"
          onClick={() => navigate(backUrl)}
          aria-label="Đóng"
          className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#586380] dark:text-[#D9DDE8] transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-5 sm:px-8 py-10 sm:py-14">
        <div className="w-full max-w-[1080px] mx-auto flex flex-col items-center">
          <h1 className="text-[28px] sm:text-[34px] font-extrabold text-[#282E3E] dark:text-white tracking-tight text-center">
            Chọn loại trò chơi
          </h1>
          <p className="mt-2.5 text-[15px] font-normal text-[#586380] dark:text-[#A8B1D1] text-center max-w-xl">
            Chơi cùng bạn bè và tìm xem nhóm của bạn hay sai những thuật ngữ nào nhất.
          </p>

          {/* 3 Game Type Cards — clean static border, no hover border/image-zoom effects */}
          <div className="mt-10 sm:mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-7 w-full">
            {LIVE_GAME_MODES.map((mode) => (
              <div key={mode.key} className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => handleSelectGameType(mode)}
                  className="w-full text-left rounded-[20px] bg-white dark:bg-[#171936] border-2 border-[#EDEFF4] dark:border-[#2E3856] p-6 flex flex-col justify-between cursor-pointer"
                >
                  <div>
                    <h2 className="text-[19px] font-bold text-[#282E3E] dark:text-white tracking-[-0.01em]">
                      {mode.title}
                    </h2>
                    <p className="mt-2 text-[14px] font-semibold leading-[1.45] text-[#646F90] dark:text-[#9AA3BE] min-h-[42px]">
                      {mode.description}
                    </p>
                  </div>

                  <div className="mt-5 w-full aspect-[2/1] rounded-[14px] overflow-hidden bg-[#F6F7FB] dark:bg-[#202140]">
                    <img
                      src={mode.artwork}
                      alt={mode.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => openGuideModal(mode)}
                  className="mt-4 text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:text-[#2E3856] dark:hover:text-white transition cursor-pointer"
                >
                  {mode.howToPlayLabel}
                </button>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* How-to-Play Guide Modal — matches BlocksGamePage / BlastGamePage / GemsGamePage frame */}
      {guideMode && currentHowToStep && (
        <div
          className="fixed inset-0 z-50 bg-[#0A082D]/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={closeGuideModal}
        >
          <div
            className="relative max-w-[740px] w-full max-h-[470px] h-[470px] rounded-2xl bg-white dark:bg-[#202140] shadow-[0_24px_60px_rgba(10,8,45,0.28)] overflow-hidden flex flex-col animate-modal-drop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeGuideModal}
              aria-label="Đóng hướng dẫn"
              className={`absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition ${
                guideMode.guideLayout === 'scroll'
                  ? 'bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#D9DDE8]'
                  : 'bg-white hover:bg-[#F6F7FB] text-[#586380] shadow-md'
              }`}
            >
              <X className="w-5 h-5" />
            </button>

            {guideMode.guideLayout === 'scroll' ? (
              <>
                <div
                  ref={howToScrollRef}
                  className="flex-1 overflow-y-auto modal-soft-scrollbar px-8 sm:px-9 pt-[42px] pb-10"
                >
                  <div className="pr-8">
                    <h2 className="text-[26px] sm:text-[28px] font-extrabold text-[#282E3E] dark:text-white tracking-tight leading-tight">
                      {guideMode.guideTitle}
                    </h2>
                    <p className="mt-3 text-[17px] sm:text-[18.5px] font-normal text-[#282E3E] dark:text-[#D9DDE8] leading-[1.5] max-w-[635px]">
                      {guideMode.guideSubtitle}
                    </p>
                  </div>

                  <div className="mt-8 space-y-11">
                    {guideSteps.map((item, idx) => (
                      <div
                        key={idx}
                        className={`grid ${
                          guideMode.guideGridColsClass || 'grid-cols-1 sm:grid-cols-[1fr_286px]'
                        } items-center gap-6 sm:gap-8`}
                      >
                        <p
                          className={
                            guideMode.guideStepTextClass ||
                            'text-[18px] sm:text-[19px] font-bold text-[#282E3E] dark:text-white leading-[1.45]'
                          }
                        >
                          {item.text}
                        </p>
                        <div
                          className={`flex items-center justify-center ${
                            item.framed
                              ? ''
                              : 'dark:bg-white dark:rounded-[14px] dark:p-2.5'
                          }`}
                        >
                          <img
                            src={item.image}
                            alt={`Bước ${idx + 1}`}
                            className={item.imgClass}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="px-7 py-3.5 border-t border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] flex items-center justify-end">
                  <button
                    type="button"
                    onClick={closeGuideModal}
                    className="h-10 px-6 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-sm font-bold inline-flex items-center justify-center transition cursor-pointer"
                  >
                    Đã hiểu
                  </button>
                </div>
              </>
            ) : (
              <>
                <div ref={howToScrollRef} className="flex-1 overflow-y-auto modal-soft-scrollbar">
                  <div className={`w-full h-[296px] sm:h-[316px] ${currentHowToStep.bg} overflow-hidden`}>
                    <img
                      src={currentHowToStep.image}
                      alt={currentHowToStep.title}
                      className="w-full h-full object-contain mx-auto"
                    />
                  </div>

                  <div className="px-7 pt-5 pb-12">
                    <h2 className="text-[24px] sm:text-[26px] font-extrabold text-[#282E3E] dark:text-white tracking-tight">
                      {currentHowToStep.title}
                    </h2>
                    <p className="mt-[22px] text-[15px] text-[#586380] dark:text-[#C4CBE0] leading-relaxed">
                      {currentHowToStep.body}
                    </p>
                  </div>
                </div>

                <div className="px-7 py-3.5 border-t border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] flex items-center justify-between gap-3">
                  <div>
                    {howToPlayStep > 0 && (
                      <button
                        type="button"
                        onClick={() => setHowToPlayStep((prev) => Math.max(0, prev - 1))}
                        className="h-10 px-5 rounded-full bg-[#EEF1FF] hover:bg-[#E0E5FF] dark:bg-[#2E3856] text-[#4255FF] dark:text-white text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Quay lại</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (isLastHowToStep) {
                        closeGuideModal();
                      } else {
                        setHowToPlayStep((prev) => prev + 1);
                      }
                    }}
                    className="h-10 px-6 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer"
                  >
                    <span>{isLastHowToStep ? 'Đã hiểu!' : 'Tiếp theo'}</span>
                    {!isLastHowToStep && <ArrowRight className="w-4 h-4" />}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-[#282E3E] text-white text-sm font-semibold shadow-lg">
          {toast.message}
        </div>
      )}
    </div>
  );
}
