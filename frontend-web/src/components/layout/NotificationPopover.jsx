import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Flame, MoreHorizontal } from 'lucide-react';

const INITIAL_NOTIFICATIONS = [
  {
    id: 'notif-1',
    type: 'flashcard',
    prefix: 'Cùng trở lại học "Thuật Ngữ Bóng Đá Tiếng Anh".',
    boldText: 'Tiếp tục nào!',
    time: '58 phút trước',
    unread: true,
    to: '/library?tab=sets',
  },
  {
    id: 'notif-2',
    type: 'streak',
    prefix: 'Tuyệt vời! Bạn đang có chuỗi 3 ngày học.',
    boldText: 'Hãy duy trì động lực và học tiếp.',
    time: '22 giờ trước',
    unread: true,
    to: '/home',
  },
  {
    id: 'notif-3',
    type: 'test',
    prefix: 'Bạn có thể thành thạo Nguyên hàm và Tích phân ở chế độ Kiểm tra?',
    boldText: 'Cùng tìm hiểu nào',
    time: '1 ngày trước',
    unread: true,
    to: '/explore?mode=test',
  },
  {
    id: 'notif-4',
    type: 'flashcard',
    prefix: 'Ôn lại "Phương Trình Hóa Học Axit Vô Cơ" để thêm phần tự tin.',
    boldText: 'Bạn sẽ làm được!',
    time: '2 ngày trước',
    unread: true,
    to: '/library?tab=sets',
  },
];

function NotificationTypeBadge({ type }) {
  if (type === 'streak') {
    return (
      <span className="w-[48px] h-[48px] rounded-full bg-white dark:bg-[#24264A] border border-[#F0F2F8] dark:border-[#3A466B] shadow-[0_2px_8px_rgba(30,38,60,0.06)] flex items-center justify-center shrink-0">
        <Flame className="w-[26px] h-[26px] text-[#FF9E2C] fill-[#FF9E2C]" />
      </span>
    );
  }

  if (type === 'test') {
    return (
      <span className="w-[48px] h-[48px] rounded-full bg-white dark:bg-[#24264A] border border-[#F0F2F8] dark:border-[#3A466B] shadow-[0_2px_8px_rgba(30,38,60,0.06)] flex items-center justify-center shrink-0">
        <svg viewBox="0 0 28 24" className="w-[26px] h-[24px]" fill="none" aria-hidden="true">
          <rect x="2" y="3" width="24" height="18" rx="3.5" fill="#4FD1F9" />
          <path
            d="M11.6 9.3c0-1.3 1-2.2 2.4-2.2 1.4 0 2.4.9 2.4 2.1 0 .9-.5 1.5-1.3 2-.7.4-1 .8-1 1.6v.4"
            stroke="#1A365D"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="14" cy="16.2" r="1.25" fill="#1A365D" />
        </svg>
      </span>
    );
  }

  return (
    <span className="w-[48px] h-[48px] rounded-full bg-white dark:bg-[#24264A] border border-[#F0F2F8] dark:border-[#3A466B] shadow-[0_2px_8px_rgba(30,38,60,0.06)] flex items-center justify-center shrink-0">
      <svg viewBox="0 0 28 26" className="w-[26px] h-[24px]" fill="none" aria-hidden="true">
        <rect x="6" y="6" width="19" height="15" rx="3" fill="#7080FF" />
        <rect x="3" y="3" width="19" height="15" rx="3" fill="#4255FF" />
      </svg>
    </span>
  );
}

export default function NotificationPopover({ open, anchorRect, onClose, onUnreadCountChange }) {
  const navigate = useNavigate();
  const panelRef = useRef(null);
  const scrollListRef = useRef(null);
  const [items, setItems] = useState(() => INITIAL_NOTIFICATIONS.map((n) => ({ ...n, seen: false })));
  const [openItemMenuId, setOpenItemMenuId] = useState(null);
  const [menuPos, setMenuPos] = useState(null);

  // Red dot on bell = notifications not yet seen (opening the popover marks them as seen)
  useEffect(() => {
    const unseenCount = items.filter((i) => !i.seen).length;
    onUnreadCountChange?.(unseenCount);
  }, [items, onUnreadCountChange]);

  useEffect(() => {
    if (open) {
      setItems((prev) => (prev.some((i) => !i.seen) ? prev.map((i) => ({ ...i, seen: true })) : prev));
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      setOpenItemMenuId(null);
      return undefined;
    }

    const handlePointerDown = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        if (e.target.closest?.('[data-notif-toggle="true"]')) return;
        onClose?.();
      }
    };

    const handleScroll = (e) => {
      // Scrolling inside the list (> 4 items) only closes the item menu;
      // scrolling the sidebar or main page hides the whole popover.
      if (scrollListRef.current && scrollListRef.current.contains(e.target)) {
        setOpenItemMenuId(null);
        return;
      }
      onClose?.();
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('scroll', handleScroll, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('scroll', handleScroll, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const topPos = anchorRect ? Math.max(72, Math.min(anchorRect.top - 12, window.innerHeight - 360)) : 210;
  const leftPos = anchorRect ? anchorRect.right + 10 : 230;

  const handleDelete = (id) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    setOpenItemMenuId(null);
  };

  const handleToggleItemMenu = (e, id) => {
    if (openItemMenuId === id) {
      setOpenItemMenuId(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const panelRect = panelRef.current?.getBoundingClientRect();
    if (panelRect) {
      setMenuPos({
        top: rect.bottom - panelRect.top + 8,
        right: panelRect.right - rect.right,
      });
    }
    setOpenItemMenuId(id);
  };

  const handleItemClick = (item) => {
    setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, unread: false } : it)));
    onClose?.();
    if (item.to) navigate(item.to);
  };

  return createPortal(
    <div
      ref={panelRef}
      style={{ top: `${topPos}px`, left: `${leftPos}px` }}
      className="fixed w-[476px] max-w-[calc(100vw-24px)] rounded-[16px] bg-white dark:bg-[#1A1C3D] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_36px_rgba(30,38,60,0.16)] z-[95]"
    >
      {items.length === 0 ? (
        <div className="relative h-[272px] flex flex-col items-center justify-center px-6 text-center overflow-hidden rounded-[16px]">
          <svg
            aria-hidden="true"
            viewBox="0 0 476 272"
            className="pointer-events-none absolute inset-0 w-full h-full text-[#F4F5F9] dark:text-[#23254A]"
            preserveAspectRatio="none"
          >
            <path
              d="M150 0 L345 0 L225 145 L395 145 L285 272 L135 272 L255 125 L85 125 Z"
              fill="currentColor"
            />
          </svg>
          <svg
            aria-hidden="true"
            viewBox="0 0 36 30"
            className="relative w-[34px] h-[28px] mb-2.5 text-[#939BB4] dark:text-[#A8B1D1]"
            fill="none"
          >
            <path
              d="M4 15.5 L13.5 24 L32 6"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <p className="relative font-hurme text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
            Bạn đã xem hết tất cả thông báo!
          </p>
        </div>
      ) : (
        <div
          ref={scrollListRef}
          className="h-[272px] py-[8px] overflow-y-auto rounded-[16px] [scrollbar-width:thin]"
        >
          {items.map((item) => {
            const isMenuOpen = openItemMenuId === item.id;
            return (
              <div
                key={item.id}
                onClick={() => handleItemClick(item)}
                className="relative py-[8px] pl-[24px] pr-[8px] hover:bg-[#F6F7FB] dark:hover:bg-[#24264A] transition-colors cursor-pointer"
              >
                <div className="min-h-[48px] flex items-center gap-[16px]">
                {/* Unread dot at top-left (left: 8px, top: 16px) */}
                {item.unread && (
                  <span
                    aria-label="Chưa đọc"
                    className="absolute left-[8px] top-[16px] w-[8px] h-[8px] rounded-full bg-[#A8B1FF]"
                  />
                )}

                <NotificationTypeBadge type={item.type} />

                <div className="flex-1 min-w-0 font-hurme text-[12px] leading-[16px] text-[#282E3E] dark:text-[#F1F5F9]">
                  <span>{item.prefix}</span>{' '}
                  <span className="font-bold text-[#282E3E] dark:text-white">
                    {item.boldText}
                  </span>{' '}
                  <span className="ml-1 text-[#939BB4] dark:text-[#8E96B8] whitespace-nowrap">
                    {item.time}
                  </span>
                </div>

                {/* More options "..." button with ring-[#A8B1FF] on hover / active */}
                <div
                  className="relative shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    aria-label="Tùy chọn thông báo"
                    onClick={(e) => handleToggleItemMenu(e, item.id)}
                    className={`w-[40px] h-[40px] rounded-full flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] hover:ring-2 hover:ring-[#A8B1FF] dark:hover:bg-[#2E3856] transition-all cursor-pointer ${
                      isMenuOpen ? 'ring-2 ring-[#A8B1FF] bg-[#F6F7FB] dark:bg-[#2E3856] text-[#282E3E] dark:text-white' : ''
                    }`}
                  >
                    <MoreHorizontal className="w-[20px] h-[20px]" strokeWidth={2.6} />
                  </button>

                </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Item menu rendered outside the scroll list so it is never clipped */}
      {openItemMenuId && menuPos && (
        <div
          style={{ top: `${menuPos.top}px`, right: `${menuPos.right}px` }}
          className="absolute w-[232px] rounded-[12px] bg-white dark:bg-[#171836] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_10px_28px_rgba(30,38,60,0.16)] py-2 z-50"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => handleDelete(openItemMenuId)}
            className="w-full px-5 py-2.5 text-left font-hurme text-[14px] font-semibold text-[#586380] hover:bg-[#EDEFF4] hover:text-[#282E3E] dark:text-[#CBD5E1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors cursor-pointer"
          >
            Xóa thông báo này
          </button>
        </div>
      )}
    </div>,
    document.body
  );
}
