/**
 * Chuẩn vị trí & kích thước cho các Popup kiểu Quizlet (Create Study Group, v.v.)
 * - Tọa độ cạnh trên (top edge): max(64px, calc(50vh - 226px))
 *   (tương đương modal cao ~282px căn giữa dọc rồi dịch lên trên 85px,
 *    giữ cố định tọa độ cạnh trên dù nội dung popup sau này cao hay thấp hơn).
 * - Chiều ngang chuẩn: max-w-[774px].
 */
export const QUIZLET_POPUP_TOP_OFFSET = 'max(64px, calc(50vh - 226px))';

export const QUIZLET_POPUP_BACKDROP_CLASS =
  'fixed inset-0 z-[70] bg-[#282E3E]/60 flex items-start justify-center px-4 pb-6 pt-[max(64px,calc(50vh-226px))] overflow-y-auto quizlet-popup-backdrop';

export const QUIZLET_POPUP_PANEL_CLASS =
  'w-full max-w-[774px] bg-white dark:bg-[#202140] rounded-2xl shadow-[0_20px_60px_rgba(15,23,42,0.22)] p-7 sm:p-9 relative quizlet-popup-drop-in';
