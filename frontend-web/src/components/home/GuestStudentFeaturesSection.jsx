import React from 'react';
import { Link } from 'react-router-dom';

function FlashcardsGridIcon({ className = 'w-9 h-9' }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect x="9" y="10" width="17" height="14" rx="3.2" fill="#54D6FF" />
      <rect x="6" y="7" width="17" height="14" rx="3.2" fill="#4255FF" />
    </svg>
  );
}

function LearnGridIcon({ className = 'w-9 h-9' }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 6.5a9.5 9.5 0 0 1 9.5 9.5"
        stroke="#63D2FF"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeDasharray="2.5 3.6"
      />
      <path
        d="M25.5 16a9.5 9.5 0 1 1-9.5-9.5"
        stroke="#4255FF"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="16" cy="6.5" r="2.7" fill="#4255FF" />
      <circle cx="24" cy="21" r="2.3" fill="#4255FF" />
      <circle cx="8.5" cy="22.5" r="2" fill="#63D2FF" />
    </svg>
  );
}

function GamesGridIcon({ className = 'w-9 h-9' }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect x="5" y="5" width="10.5" height="10.5" rx="2" fill="#4255FF" />
      <circle cx="10.25" cy="10.25" r="2" fill="#FFFFFF" />
      <rect x="16.5" y="5" width="10.5" height="10.5" rx="2" fill="#8CE6FF" />
      <rect x="5" y="16.5" width="10.5" height="10.5" rx="2" fill="#8CE6FF" />
      <rect x="16.5" y="16.5" width="10.5" height="10.5" rx="2" fill="#4255FF" />
      <path
        d="M19.8 19.8L23.7 23.7M23.7 19.8L19.8 23.7"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function AskAiSparkleIcon({ className = 'w-9 h-9' }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M13 5 15.2 10.8 21 13 15.2 15.2 13 21 10.8 15.2 5 13 10.8 10.8 13 5Z"
        fill="#4CC3FF"
      />
      <path
        d="M23 17.5 24.3 20.7 27.5 22 24.3 23.3 23 26.5 21.7 23.3 18.5 22 21.7 20.7 23 17.5Z"
        fill="#4255FF"
      />
    </svg>
  );
}

function TestGridIcon({ className = 'w-9 h-9' }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect x="7" y="5" width="17" height="21" rx="3.2" fill="#FF8A3D" />
      <path
        d="M10.5 11L12 12.5L14.5 9.8M16.5 11.5H20.5M10.5 16L12 17.5L14.5 14.8M16.5 16.5H20.5"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 19.5 24.6 22.4 27.5 23.5 24.6 24.6 23.5 27.5 22.4 24.6 19.5 23.5 22.4 22.4 23.5 19.5Z"
        fill="#4255FF"
      />
    </svg>
  );
}

function StudyGuideNoteIcon({ className = 'w-9 h-9' }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect x="7" y="5" width="18" height="22" rx="3.2" fill="#D946EF" />
      <path
        d="M11 12H21M11 16.5H19M11 21H16"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M21 6.5 22.1 9.1 24.7 10.2 22.1 11.3 21 13.9 19.9 11.3 17.3 10.2 19.9 9.1 21 6.5Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

const STUDENT_FEATURES = [
  {
    id: 'flashcards',
    title: 'Thẻ ghi nhớ',
    description:
      'Biết chính xác thuật ngữ nào đã thành thạo và thuật ngữ nào cần xem lại',
    badgeBg: 'bg-[#E8F9FF]',
    icon: FlashcardsGridIcon,
    to: '/explore',
  },
  {
    id: 'learn',
    title: 'chế độ Học',
    description: 'Hãy dành thời gian học cho những điều vẫn chưa biết',
    badgeBg: 'bg-[#EEF0FF]',
    icon: LearnGridIcon,
    to: '/explore',
  },
  {
    id: 'games',
    title: 'Trò chơi',
    description:
      'Chơi Ghép thẻ, Bắn nổ, Đá quý và Khối hộp để ghi nhớ chắc những gì đã học',
    badgeBg: 'bg-[#E6FAF4]',
    icon: GamesGridIcon,
    to: '/games',
  },
  {
    id: 'ask-ai',
    title: 'Hỏi ELearnX',
    description:
      'Nhận hỗ trợ cho mọi câu hỏi học tập, bất cứ khi nào gặp khó khăn',
    badgeBg: 'bg-[#F5EEFF]',
    icon: AskAiSparkleIcon,
    to: '/explore',
  },
  {
    id: 'test',
    title: 'Kiểm tra',
    description:
      'Bước vào ngày kiểm tra với tâm thế đã biết trước những gì sẽ diễn ra',
    badgeBg: 'bg-[#FFF3E6]',
    icon: TestGridIcon,
    to: '/explore',
  },
  {
    id: 'study-guides',
    title: 'Hướng dẫn học',
    description:
      'Biến những ghi chú lộn xộn thành kế hoạch rõ ràng về nội dung cần ôn tập',
    badgeBg: 'bg-[#E8FAF3]',
    icon: StudyGuideNoteIcon,
    to: '/explore',
  },
];

export default function GuestStudentFeaturesSection() {
  return (
    <section className="w-full bg-white text-[#282E3E] py-[64px] px-4 sm:px-[32px]">
      <div className="max-w-[1073px] mx-auto">
        <h2 className="max-w-[480px] mx-auto mb-[28px] text-center font-hurme text-[30px] sm:text-[32px] font-bold leading-[40px] text-[#282E3E]">
          Học tập thông minh hơn với các tính năng thân thiện với học sinh
        </h2>

        {/* 4 cards on row 1, 2 cards on row 2 on desktop */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[16px]">
          {STUDENT_FEATURES.map((item) => {
            const IconComp = item.icon;
            return (
              <Link
                key={item.id}
                to={item.to}
                className="block rounded-[16px] border border-[#EDEFF4] bg-white p-[21px]"
              >
                <div
                  className={`w-[48px] h-[48px] rounded-[12px] ${item.badgeBg} flex items-center justify-center`}
                >
                  <IconComp className="w-[36px] h-[36px]" />
                </div>

                <h3 className="mt-[14px] font-hurme text-[18px] font-bold leading-[24px] text-[#282E3E]">
                  {item.title}
                </h3>

                <p className="mt-[6px] font-hurme text-[14.5px] leading-[21px] text-[#586380]">
                  {item.description}
                </p>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
