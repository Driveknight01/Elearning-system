import React from 'react';

export function MatchLiveIcon({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="4" width="16" height="12" rx="3" fill="#4255FF" />
      <rect x="6" y="8.5" width="8" height="2.4" rx="1.2" fill="#FFFFFF" opacity="0.9" />
      <rect x="10" y="12" width="16" height="12" rx="3" fill="#5CCBFF" stroke="#FFFFFF" strokeWidth="1.5" />
      <rect x="14" y="16.8" width="8" height="2.4" rx="1.2" fill="#FFFFFF" opacity="0.95" />
    </svg>
  );
}

/**
 * Quizlet Live 3-slanted-bars emblem (used in Live Lobby & Join Live headers and PIN banner).
 */
export default function LiveBarsIcon({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <g transform="rotate(-16 16 16)">
        <rect x="4" y="6" width="24" height="5" rx="2.5" fill="#4255FF" />
        <rect x="4" y="13.5" width="24" height="5" rx="2.5" fill="#4255FF" />
        <rect x="14" y="13.5" width="14" height="5" rx="2.5" fill="#59D2FF" />
        <rect x="4" y="21" width="24" height="5" rx="2.5" fill="#59D2FF" />
        <rect x="4" y="21" width="11" height="5" rx="2.5" fill="#4255FF" />
      </g>
    </svg>
  );
}
