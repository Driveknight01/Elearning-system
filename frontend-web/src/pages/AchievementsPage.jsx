import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import userApi from '../api/userApi';
import { useAuthStore } from '../store/useAuthStore';

function StreakMedalBadge({ days = 0 }) {
  return (
    <svg
      viewBox="0 0 140 140"
      className="w-[136px] h-[136px] mx-auto select-none"
      fill="none"
      aria-label={`Huy hiệu chuỗi ${days} ngày`}
    >
      {/* Mint green outer ring */}
      <circle cx="70" cy="67" r="56" fill="#4ADEA8" />
      {/* Dark navy inner circle */}
      <circle cx="70" cy="67" r="46" fill="#1E293B" />

      {/* Two 4-point white sparkles */}
      <path
        d="M42 84 44 89 49 91 44 93 42 98 40 93 35 91 40 89 42 84Z"
        fill="#FFFFFF"
      />
      <path
        d="M100 54 102 59 107 61 102 63 100 68 98 63 93 61 98 59 100 54Z"
        fill="#FFFFFF"
      />

      {/* Teal bottom stand */}
      <path d="M52 108 70 94 88 108H52Z" fill="#4ADEA8" />
      <rect x="44" y="110" width="52" height="12" rx="6" fill="#0D9488" />

      {/* Golden 10-point scalloped medal */}
      <path
        d="M70 25C74 25 76.5 29.5 80 30.8C83.5 32 88.2 29.8 91.2 32.3C94.2 34.8 93.4 39.8 95.6 42.9C97.8 46 102.8 46.8 103.8 50.5C104.8 54.2 101.2 58 101.2 61.8C101.2 65.6 104.8 69.4 103.8 73.1C102.8 76.8 97.8 77.6 95.6 80.7C93.4 83.8 94.2 88.8 91.2 91.3C88.2 93.8 83.5 91.6 80 92.8C76.5 94.1 74 98.6 70 98.6C66 98.6 63.5 94.1 60 92.8C56.5 91.6 51.8 93.8 48.8 91.3C45.8 88.8 46.6 83.8 44.4 80.7C42.2 77.6 37.2 76.8 36.2 73.1C35.2 69.4 38.8 65.6 38.8 61.8C38.8 58 35.2 54.2 36.2 50.5C37.2 46.8 42.2 46 44.4 42.9C46.6 39.8 45.8 34.8 48.8 32.3C51.8 29.8 56.5 32 60 30.8C63.5 29.5 66 25 70 25Z"
        fill="#FACC15"
      />
      {/* White inner ring */}
      <circle cx="70" cy="61.8" r="24.5" stroke="#FFFFFF" strokeWidth="3.5" fill="#FACC15" />

      {/* Centered Streak Number */}
      <text
        x="70"
        y="71"
        textAnchor="middle"
        fill="#1E293B"
        fontSize="27"
        fontWeight="800"
        fontFamily="inherit"
      >
        {days}
      </text>
    </svg>
  );
}

function FlameIcon({ className = 'w-8 h-9', color = '#FF9138' }) {
  return (
    <svg viewBox="0 0 32 36" fill="none" className={className} aria-hidden="true">
      <path
        d="M16.4 2.2C16.8 6.4 14.3 9.2 12.1 11.4C10.9 12.6 10.1 13.8 9.9 15.2C8.9 14.4 8.3 13 8.4 11.3C5.2 13.8 3.5 17.6 3.5 21.3C3.5 28.4 9.1 33.8 16 33.8C22.9 33.8 28.5 28.4 28.5 21.3C28.5 15.2 24.4 10.6 21.3 7.9C20.9 10.1 19.8 11.6 18.6 12.5C18.9 9.2 18.1 5.4 16.4 2.2Z"
        fill={color}
      />
    </svg>
  );
}

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function AchievementsPage() {
  const { user } = useAuthStore();
  const [profile, setProfile] = useState(null);

  const today = useMemo(() => new Date(), []);
  const [viewMonth, setViewMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );

  useEffect(() => {
    let active = true;
    userApi
      .getMyProfile()
      .then((res) => {
        if (!active) return;
        const data = res?.data?.data || res?.data || res;
        if (data) setProfile(data);
      })
      .catch(() => {
        // Fallback silently to store user
      });
    return () => {
      active = false;
    };
  }, []);

  const streakDays = Math.max(
    0,
    Number(profile?.streakDays ?? user?.streakDays ?? 0)
  );

  // Build set of active streak date keys ending today
  const activeDateKeys = useMemo(() => {
    const set = new Set();
    for (let i = 0; i < streakDays; i += 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      set.add(toDateKey(d));
    }
    return set;
  }, [streakDays, today]);

  const todayKey = toDateKey(today);

  // Build 6x7 (or 5x7) calendar weeks starting Sunday (S M T W T F S)
  const calendarWeeks = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const startOffset = firstDayOfMonth.getDay(); // 0 = Sun
    const gridStart = new Date(year, month, 1 - startOffset);

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;

    const weeks = [];
    for (let w = 0; w < totalCells / 7; w += 1) {
      const row = [];
      for (let d = 0; d < 7; d += 1) {
        const cellDate = new Date(gridStart);
        cellDate.setDate(gridStart.getDate() + w * 7 + d);
        row.push({
          date: cellDate,
          key: toDateKey(cellDate),
          dayNum: cellDate.getDate(),
          inCurrentMonth: cellDate.getMonth() === month,
        });
      }
      weeks.push(row);
    }
    return weeks;
  }, [viewMonth]);

  const handlePrevMonth = () => {
    setViewMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
    );
  };

  const handleNextMonth = () => {
    setViewMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
    );
  };

  const weekdayLabels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  return (
    <MainLayout>
      <div className="max-w-[963px] mx-auto px-[20px] sm:px-[32px] pt-[32px] pb-[64px]">
        <h2 className="font-hurme text-[32px] font-bold leading-[40px] text-[#282E3E] dark:text-white pb-[40px] m-0">
          Thành tựu
        </h2>

        <div>
          <h4 className="font-hurme text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mb-[18px] m-0">
            Hoạt động gần đây
          </h4>

          <div className="rounded-[16px] border border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] pt-[64px] pb-[64px] px-[24px] flex flex-wrap items-start justify-evenly gap-y-12 gap-x-6">
            {/* Left: Mới đạt được */}
            <div className="w-[180px] text-center flex flex-col items-center">
              <p className="font-hurme text-[16px] font-bold leading-[24px] text-[#282E3E] dark:text-white m-0">
                Mới đạt được
              </p>
              <p className="font-hurme text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] mt-1 mb-6">
                Chuỗi {streakDays} ngày
              </p>
              <StreakMedalBadge days={streakDays} />
            </div>

            {/* Center: Monthly Calendar */}
            <div className="w-full max-w-[332px]">
              <div className="flex items-center justify-between mb-6 px-2">
                <span className="font-hurme text-[16px] font-bold leading-[24px] text-[#282E3E] dark:text-white">
                  tháng {viewMonth.getMonth() + 1} năm {viewMonth.getFullYear()}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    aria-label="Tháng trước"
                    className="w-[34px] h-[34px] rounded-[8px] border border-[#EDEFF4] dark:border-[#2E3856] flex items-center justify-center text-[#586380] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    aria-label="Tháng sau"
                    className="w-[34px] h-[34px] rounded-[8px] border border-[#EDEFF4] dark:border-[#2E3856] flex items-center justify-center text-[#586380] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Weekday Headers */}
              <div className="grid grid-cols-7 text-center mb-3">
                {weekdayLabels.map((lbl, idx) => (
                  <span
                    key={idx}
                    className="text-[12px] font-bold text-[#939BB4] py-1"
                  >
                    {lbl}
                  </span>
                ))}
              </div>

              {/* Calendar Weeks */}
              <div className="space-y-2">
                {calendarWeeks.map((week, wIdx) => {
                  const hasStreakInWeek = week.some((c) => activeDateKeys.has(c.key));
                  return (
                    <div
                      key={wIdx}
                      className={`grid grid-cols-7 items-center h-[40px] rounded-full ${
                        hasStreakInWeek ? 'bg-[#FFF2E5] dark:bg-[#3B2618]/50' : ''
                      }`}
                    >
                      {week.map((cell) => {
                        const isStreakDay = activeDateKeys.has(cell.key);
                        const isToday = cell.key === todayKey;

                        return (
                          <div
                            key={cell.key}
                            className="relative flex items-center justify-center h-[40px]"
                          >
                            {isStreakDay && (
                              <FlameIcon
                                className="absolute inset-0 m-auto w-[34px] h-[38px] -translate-y-[2px] pointer-events-none"
                                color="#FF9138"
                              />
                            )}
                            <span
                              className={`relative z-10 text-[13.5px] font-bold leading-none ${
                                isStreakDay
                                  ? 'text-[#282E3E] translate-y-[2px]'
                                  : cell.inCurrentMonth
                                  ? 'text-[#282E3E] dark:text-white'
                                  : 'text-[#939BB4] dark:text-[#64748B]'
                              }`}
                            >
                              {cell.dayNum}
                            </span>
                            {isToday && (
                              <span
                                aria-hidden="true"
                                className="absolute bottom-[4px] left-1/2 -translate-x-1/2 w-[4px] h-[4px] rounded-full bg-[#282E3E] dark:bg-white z-20"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Chuỗi hiện tại */}
            <div className="w-[150px] text-center flex flex-col items-center">
              <p className="font-hurme text-[16px] font-bold leading-[24px] text-[#282E3E] dark:text-white m-0">
                Chuỗi hiện tại
              </p>
              <p className="font-hurme text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] mt-1 mb-5">
                {streakDays} ngày
              </p>

              {/* Vertical Streak Flames */}
              <div className="flex flex-col items-center gap-2.5">
                <span className="w-[10px] h-[10px] rounded-full bg-[#FFE8D6] dark:bg-[#3B2618]" />
                <span className="w-[10px] h-[18px] rounded-full bg-[#FFE8D6] dark:bg-[#3B2618]" />
                <FlameIcon className="w-[30px] h-[34px]" color="#FF9138" />
                <FlameIcon className="w-[30px] h-[34px]" color="#FF9138" />
                <FlameIcon className="w-[30px] h-[34px]" color="#FF9138" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
