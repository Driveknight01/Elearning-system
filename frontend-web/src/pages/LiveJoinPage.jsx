import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { X } from 'lucide-react';
import LiveBarsIcon from '../components/live/LiveBarsIcon';
import liveGameApi, { loadLiveSession, saveLiveSession } from '../api/liveGameApi';
import { useAuthStore } from '../store/useAuthStore';
import smartflashLogo from '../assets/smartflash-logo.png';

export default function LiveJoinPage() {
  const { pinCode: urlPinCode } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuthStore();

  const [step, setStep] = useState('code'); // 'code' | 'nickname' | 'connecting'
  const [pinInput, setPinInput] = useState('');
  const [roomInfo, setRoomInfo] = useState(null);
  const [nickname, setNickname] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const savedSession = useMemo(() => loadLiveSession(), []);
  const joiningRef = useRef(false);
  const autoVerifiedPinRef = useRef(null);

  const performJoin = useCallback(
    async (cleanPin, displayName, existingParticipantId = null) => {
      if (joiningRef.current) return;
      joiningRef.current = true;
      setErrorMsg('');
      setStep('connecting');

      try {
        const reuseId =
          existingParticipantId ||
          (savedSession?.pinCode === cleanPin ? savedSession.participantId : null);
        const [res] = await Promise.all([
          liveGameApi.joinRoom(cleanPin, {
            nickname: displayName,
            participantId: reuseId || undefined,
          }),
          new Promise((resolve) => setTimeout(resolve, 2000)),
        ]);

        const joined = res?.data;
        if (!joined?.participantId) {
          throw new Error('Không thể tham gia phòng chơi.');
        }

        saveLiveSession({
          pinCode: cleanPin,
          participantId: joined.participantId,
          nickname: joined.nickname,
          teamName: joined.teamName || null,
          isHost: false,
        });

        navigate(`/live/room/${encodeURIComponent(cleanPin)}`, {
          replace: true,
          state: {
            participantId: joined.participantId,
            nickname: joined.nickname,
            initialRoom: joined.room,
          },
        });
      } catch (err) {
        joiningRef.current = false;
        const serverMsg = err?.response?.data?.message;
        setErrorMsg(serverMsg || 'Không thể kết nối vào phòng chơi. Vui lòng thử lại.');
        setStep(isAuthenticated ? 'code' : 'nickname');
      }
    },
    [isAuthenticated, navigate, savedSession]
  );

  const verifyPinCode = useCallback(
    async (rawCode) => {
      const clean = String(rawCode || '').replace(/[^0-9]/g, '').slice(0, 6);
      if (clean.length !== 6) {
        setErrorMsg('Vui lòng nhập đủ 6 chữ số mã tham gia.');
        return;
      }

      setLoading(true);
      setErrorMsg('');
      try {
        const res = await liveGameApi.getRoomState(clean);
        const data = res?.data;
        if (!data) {
          throw new Error('Không tìm thấy phòng chơi.');
        }
        if (data.status === 'FINISHED') {
          setErrorMsg('Phòng chơi này đã kết thúc.');
          return;
        }
        setPinInput(clean);
        setRoomInfo(data);

        // Authenticated user joins directly with their account name; Guest enters nickname (Screenshot 3)
        if (isAuthenticated && user) {
          const accountName = user.username || user.fullName || 'Người chơi';
          await performJoin(clean, accountName);
        } else {
          setStep('nickname');
        }
      } catch (err) {
        const serverMsg = err?.response?.data?.message;
        setErrorMsg(
          serverMsg && !serverMsg.includes('Không tìm thấy phòng chơi với mã PIN')
            ? serverMsg
            : 'Không tìm thấy trò chơi nào với mã này.'
        );
      } finally {
        setLoading(false);
      }
    },
    [isAuthenticated, user, performJoin]
  );

  // If user opened an invite link /live/join/:pinCode directly, auto-verify the PIN exactly once
  useEffect(() => {
    if (!urlPinCode) return;
    const cleaned = String(urlPinCode).replace(/[^0-9]/g, '').slice(0, 6);
    if (cleaned.length === 6 && autoVerifiedPinRef.current !== cleaned) {
      autoVerifiedPinRef.current = cleaned;
      setPinInput(cleaned);
      verifyPinCode(cleaned);
    }
  }, [urlPinCode, verifyPinCode]);

  const handleCodeSubmit = (e) => {
    e.preventDefault();
    verifyPinCode(pinInput);
  };

  const handleJoinSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = nickname.trim();
    if (!trimmedName) {
      setErrorMsg('Vui lòng nhập biệt danh của bạn.');
      return;
    }
    await performJoin(pinInput, trimmedName);
  };

  const handleRejoinPrevious = async () => {
    if (!savedSession?.pinCode || !savedSession?.participantId) return;
    await performJoin(savedSession.pinCode, savedSession.nickname, savedSession.participantId);
  };

  const handlePinChange = (e) => {
    const digitsOnly = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
    setPinInput(digitsOnly);
    if (errorMsg) setErrorMsg('');
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#0A082D] flex flex-col">
      {/* Top Header */}
      <header className="h-[68px] px-5 sm:px-7 border-b border-[#EDEFF4] dark:border-[#2E3856] grid grid-cols-3 items-center shrink-0 bg-white dark:bg-[#0A082D]">
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="Elearn Live"
            className="inline-flex items-center gap-2 cursor-pointer"
          >
            <LiveBarsIcon className="w-6 h-6 shrink-0" />
          </button>
        </div>

        <div className="text-center truncate px-2">
          {step === 'nickname' && roomInfo?.setTitle && (
            <h1 className="text-[17px] sm:text-[18px] font-bold text-[#282E3E] dark:text-white truncate">
              {roomInfo.setTitle}
            </h1>
          )}
        </div>

        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Đóng"
            className="w-11 h-11 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#454F6B] dark:text-[#D9DDE8] transition cursor-pointer"
          >
            <X className="w-[22px] h-[22px]" strokeWidth={2.35} />
          </button>
        </div>
      </header>

      {/* Main Content — shifted up 5px */}
      <main
        className={`flex-1 flex flex-col items-center px-5 ${
          step === 'connecting' ? 'justify-center py-12' : 'justify-start pt-[35px] sm:pt-[43px] pb-12'
        }`}
      >
        {/* STEP 1: Enter join code */}
        {step === 'code' && (
          <form
            onSubmit={handleCodeSubmit}
            className="w-full max-w-[442px] flex flex-col items-center"
          >
            <h2 className="text-[20px] font-extrabold text-[#282E3E] dark:text-white text-center tracking-tight">
              Nhập mã tham gia
            </h2>

            <div
              className={`mt-5 w-full relative rounded-xl overflow-hidden group ${
                errorMsg
                  ? 'border-2 border-[#D93025] live-input-shake'
                  : 'border-2 border-transparent'
              }`}
            >
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                maxLength={6}
                value={pinInput}
                onChange={handlePinChange}
                placeholder="000-000"
                aria-label="Mã tham gia 6 số"
                className="w-full h-[72px] bg-[#ECEFF4] dark:bg-[#171936] text-center text-[28px] font-normal tracking-[0.94em] pl-[0.94em] text-[#282E3E] dark:text-white placeholder:text-[#8C94A8] placeholder:tracking-[0.82em] focus:outline-none"
              />
              {/* Flat straight bottom bar on focus — hidden when red error border is active */}
              {!errorMsg && (
                <span className="pointer-events-none absolute bottom-0 inset-x-0 h-[2.5px] bg-[#282E3E] dark:bg-[#8E9BFF] opacity-0 group-focus-within:opacity-100 transition-opacity" />
              )}
            </div>

            {errorMsg && (
              <p className="mt-4 text-[14px] font-bold text-[#D93025] text-center">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || pinInput.length !== 6 || Boolean(errorMsg)}
              className="mt-[36px] min-w-[258px] h-[51px] px-8 rounded-full bg-[#4255FF] hover:bg-[#3142E6] disabled:bg-[#F6F7FB] dark:disabled:bg-[#202140] disabled:text-[#C4CBE0] text-white font-bold text-[15px] transition cursor-pointer disabled:cursor-not-allowed"
            >
              {loading ? 'Đang kiểm tra...' : 'Tiếp tục'}
            </button>

            {savedSession?.pinCode && savedSession?.participantId && (
              <button
                type="button"
                onClick={handleRejoinPrevious}
                className="mt-8 text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:text-[#282E3E] dark:hover:text-white transition cursor-pointer"
              >
                Tham gia lại trò chơi trước đó
              </button>
            )}
          </form>
        )}

        {/* STEP 2: Guest Nickname Entry — preserves exact code box dimensions from Step 1 */}
        {step === 'nickname' && (
          <form
            onSubmit={handleJoinSubmit}
            className="w-full max-w-[442px] flex flex-col items-center"
          >
            <h2 className="text-[20px] font-extrabold text-[#282E3E] dark:text-white text-center tracking-tight">
              Mã tham gia
            </h2>

            <button
              type="button"
              onClick={() => {
                setStep('code');
                setErrorMsg('');
              }}
              title="Bấm để đổi mã tham gia"
              className="mt-5 w-full h-[72px] rounded-xl bg-[#F1F3F8] dark:bg-[#171936] flex items-center justify-center text-[28px] font-normal tracking-[0.94em] pl-[0.94em] text-[#B8C0D4] dark:text-[#7882A4] cursor-pointer"
            >
              {pinInput}
            </button>

            <h3 className="mt-[35px] text-[18px] font-extrabold text-[#282E3E] dark:text-white text-center tracking-tight">
              Nhập biệt danh của bạn
            </h3>

            <input
              type="text"
              autoFocus
              maxLength={40}
              value={nickname}
              onChange={(e) => {
                setNickname(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Tên của bạn"
              aria-label="Biệt danh của bạn"
              className="mt-4 w-full h-[55px] rounded-xl bg-white dark:bg-[#171936] border-2 border-[#DCE2FF] focus:border-[#9CA8FF] dark:border-[#3D4870] dark:focus:border-[#8E9BFF] px-4 text-[15px] font-medium text-[#282E3E] dark:text-white placeholder:text-[#939BB4] focus:outline-none transition"
            />

            {errorMsg && (
              <p className="mt-3 text-[13.5px] font-semibold text-[#D93025] text-center">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={!nickname.trim()}
              className="mt-[39px] min-w-[258px] h-[51px] px-8 rounded-full bg-[#4255FF] hover:bg-[#3142E6] disabled:bg-[#F6F7FB] dark:disabled:bg-[#202140] disabled:text-[#C4CBE0] text-white font-bold text-[15px] transition cursor-pointer disabled:cursor-not-allowed"
            >
              Tham gia trò chơi
            </button>

            <p className="mt-7 text-[13px] font-medium text-[#939BB4] text-center">
              Không nhập bất kỳ thông tin cá nhân nào
            </p>
          </form>
        )}

        {/* STEP 3: Horizontal Android-boot-style 2s reveal — optically centered vertically */}
        {step === 'connecting' && (
          <div className="flex flex-col items-center justify-center text-center -mt-[68px]">
            <div className="flex items-center justify-center gap-3.5">
              <img
                src={smartflashLogo}
                alt="ELearnX"
                className="live-boot-logo w-12 h-12 sm:w-14 sm:h-14 object-contain shrink-0"
              />
              <div className="flex items-center">
                {'ELearnX'.split('').map((ch, idx) => (
                  <span
                    key={idx}
                    style={{ animationDelay: `${0.25 + idx * 0.1}s` }}
                    className="live-boot-char text-[32px] sm:text-[38px] font-extrabold tracking-tight text-[#282E3E] dark:text-white"
                  >
                    {ch}
                  </span>
                ))}
                <span
                  style={{ animationDelay: '1.12s' }}
                  className="live-boot-char ml-2.5 inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.11em] px-2.5 py-[3px] rounded-full bg-[#B91C1C] text-[#FFF5F5] ring-1 ring-[#991B1B]/25 shadow-[0_2px_6px_rgba(153,27,27,0.18)]"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FCA5A5] animate-pulse" />
                  <span>LIVE</span>
                </span>
              </div>
            </div>

            <p
              style={{ animationDelay: '1.25s' }}
              className="live-boot-sub mt-4 text-[15.5px] font-semibold text-[#586380] dark:text-[#A8B1D1]"
            >
              Đang tải và kết nối vào phòng chơi...
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
