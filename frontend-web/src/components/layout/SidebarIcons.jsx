import React from 'react';

export function SidebarHomeIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4.75 10.65a1.5 1.5 0 0 1 .56-1.17l5.75-4.6a1.5 1.5 0 0 1 1.88 0l5.75 4.6a1.5 1.5 0 0 1 .56 1.17v7.6a1.5 1.5 0 0 1-1.5 1.5H6.25a1.5 1.5 0 0 1-1.5-1.5v-7.6Z" />
      <path d="M9.5 19.75v-4.75a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5v4.75" />
    </svg>
  );
}

export function SidebarLibraryIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Back folder body */}
      <path d="M3.75 17.75V7.25a1.75 1.75 0 0 1 1.75-1.75h3.9a1.5 1.5 0 0 1 1.12.5l1.06 1.2a1.5 1.5 0 0 0 1.12.5h5.05a1.5 1.5 0 0 1 1.5 1.5v1.3" />
      {/* Angled open front flap */}
      <path d="M3.75 18.25l1.85-6.4a1.5 1.5 0 0 1 1.44-1.1h12.2a1.25 1.25 0 0 1 1.2 1.6l-1.75 5.65a1.75 1.75 0 0 1-1.67 1.25H5.2a1.45 1.45 0 0 1-1.45-1Z" />
    </svg>
  );
}

export function SidebarFolderIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3.75 7.5a1.75 1.75 0 0 1 1.75-1.75h4.15a1.5 1.5 0 0 1 1.14.52l1.07 1.26a1.5 1.5 0 0 0 1.14.52h5.5a1.75 1.75 0 0 1 1.75 1.75v7.45a1.75 1.75 0 0 1-1.75 1.75H5.5a1.75 1.75 0 0 1-1.75-1.75V7.5Z" />
    </svg>
  );
}

export function SidebarStudyGroupsIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      {/* Center person */}
      <circle cx="12" cy="8.4" r="2.45" />
      <path d="M7.6 17.6c0-2.2 1.97-3.75 4.4-3.75s4.4 1.55 4.4 3.75v.65a.75.75 0 0 1-.75.75H8.35a.75.75 0 0 1-.75-.75v-.65Z" />
      {/* Left person */}
      <circle cx="5.7" cy="10.4" r="1.8" />
      <path d="M2.5 17.25c0-1.65 1.38-2.85 3.25-2.85.56 0 1.09.11 1.55.31-.58.78-.9 1.73-.9 2.79v.75c0 .18.03.35.07.5H3.2a.7.7 0 0 1-.7-.7v-.8Z" />
      {/* Right person */}
      <circle cx="18.3" cy="10.4" r="1.8" />
      <path d="M21.5 17.25c0-1.65-1.38-2.85-3.25-2.85-.56 0-1.09.11-1.55.31.58.78.9 1.73.9 2.79v.75c0 .18-.03.35-.07.5h3.27a.7.7 0 0 0 .7-.7v-.8Z" />
    </svg>
  );
}

export function SidebarBellIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3.5v1.3" />
      <path d="M17.5 10.3a5.5 5.5 0 0 0-11 0c0 4.6-1.95 6.35-1.95 6.35a.6.6 0 0 0 .45 1h14a.6.6 0 0 0 .45-1s-1.95-1.75-1.95-6.35Z" />
      <path d="M10.1 19.65a2 2 0 0 0 3.8 0" />
    </svg>
  );
}

export function SidebarExamsIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 5.25 3 9.75l9 4.5 9-4.5-9-4.5Z" />
      <path d="M6.5 11.6v4.3c0 1.35 2.46 2.65 5.5 2.65s5.5-1.3 5.5-2.65v-4.3" />
      <path d="M19.75 10.45v5.3" />
    </svg>
  );
}

export function SidebarFlashcardsIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Front tilted card */}
      <rect x="4.5" y="6.2" width="9.2" height="12.2" rx="1.7" transform="rotate(-16 9.1 12.3)" />
      {/* 2nd fanned card edge */}
      <path d="M14.4 5.7l1.85.5a1.2 1.2 0 0 1 .85 1.46l-1.2 4.95" />
      {/* 3rd fanned card edge */}
      <path d="M17.6 8.3l1.35.72a1.2 1.2 0 0 1 .5 1.62l-1.25 2.4" />
    </svg>
  );
}

export function SidebarGamesIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="7.4" cy="7.4" r="2.7" />
      <rect x="13.6" y="4.6" width="5.8" height="5.8" rx="1.25" fill="currentColor" stroke="none" />
      <rect x="4.6" y="13.6" width="5.8" height="5.8" rx="1.25" fill="currentColor" stroke="none" />
      <path d="M14.2 14.2l4.6 4.6M18.8 14.2l-4.6 4.6" />
    </svg>
  );
}

export function SidebarLiveIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* 3 sóng phát tín hiệu live song song nghiêng đặc trưng của Quizlet Live */}
      <path d="M4 8l5-3" strokeWidth="2.4" />
      <path d="M4 14l8-4.8" strokeWidth="2.4" />
      <path d="M4 20l11-6.6" strokeWidth="2.4" />
      <circle cx="19.5" cy="8.5" r="2.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SidebarAssignActivityIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.05"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="8.75" />
      <path d="M12 7.5V12l3.1 3.1" />
    </svg>
  );
}

export function TeacherCreateContentIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.05"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Rounded document outline open at top-right */}
      <path d="M11.75 4.25H6.5a2.25 2.25 0 0 0-2.25 2.25v11A2.25 2.25 0 0 0 6.5 19.75h11a2.25 2.25 0 0 0 2.25-2.25v-5.25" />
      {/* Two content lines inside */}
      <path d="M8.25 10.75h3.25" />
      <path d="M8.25 14.75h7.25" />
      {/* 4-point sparkle / plus star at top-right */}
      <path
        d="M17.25 2.75l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

export function SidebarClassUsersIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.95"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Front person */}
      <circle cx="9.25" cy="8.25" r="3.25" />
      <path d="M3.5 18.5c0-2.6 2.5-4.25 5.75-4.25s5.75 1.65 5.75 4.25a.75.75 0 0 1-.75.75H4.25a.75.75 0 0 1-.75-.75Z" />
      {/* Back person silhouette on right */}
      <path d="M15.2 5.4a3.1 3.1 0 0 1 0 5.7" />
      <path d="M17.1 14.35c2.1.35 3.65 1.75 3.65 4.15a.75.75 0 0 1-.75.75h-1.85" />
    </svg>
  );
}
