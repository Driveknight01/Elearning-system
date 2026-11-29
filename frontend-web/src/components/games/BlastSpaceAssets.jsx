import React from 'react';

export const SHIP_SKINS = [
  {
    id: 'x-interceptor',
    name: 'Chiến cơ X-Interceptor',
    primary: '#38BDF8',
    secondary: '#0284C7',
    hull: '#E2E8F0',
    hullDark: '#475569',
    glow: '#22D3EE',
    cockpit: '#0F172A',
  },
  {
    id: 'a-wing',
    name: 'Tàu đánh chặn A-Wing',
    primary: '#34D399',
    secondary: '#059669',
    hull: '#ECFDF5',
    hullDark: '#334155',
    glow: '#6EE7B7',
    cockpit: '#064E3B',
  },
  {
    id: 'nebula-vanguard',
    name: 'Phi thuyền Nebula Vanguard',
    primary: '#818CF8',
    secondary: '#4338CA',
    hull: '#EEF2FF',
    hullDark: '#312E81',
    glow: '#A5B4FC',
    cockpit: '#1E1B4B',
  },
  {
    id: 'crimson-fury',
    name: 'Chiến cơ Crimson Interceptor',
    primary: '#EF4444',
    secondary: '#B91C1C',
    hull: '#FEE2E2',
    hullDark: '#450A0A',
    glow: '#FB923C',
    cockpit: '#18181B',
  },
  {
    id: 'solar-gold',
    name: 'Phi thuyền Solar Gold',
    primary: '#FBBF24',
    secondary: '#D97706',
    hull: '#FEF3C7',
    hullDark: '#451A03',
    glow: '#FDE047',
    cockpit: '#1E293B',
  },
];

export function ShipAvatarSvg({ skin, className = 'w-28 h-28 sm:w-36 sm:h-36' }) {
  if (skin.id === 'a-wing') {
    return (
      <svg viewBox="0 0 150 150" fill="none" className={`${className} select-none`} aria-hidden="true">
        <ellipse cx="52" cy="126" rx="7" ry="12" fill={skin.glow} opacity="0.7" />
        <ellipse cx="98" cy="126" rx="7" ry="12" fill={skin.glow} opacity="0.7" />
        <path d="M75 14 126 112 98 106 75 56 52 106 24 112 75 14Z" fill={skin.secondary} />
        <path d="M75 14 116 104 94 98 75 48 56 98 34 104 75 14Z" fill={skin.primary} />
        <rect x="26" y="72" width="5" height="36" rx="2.5" fill={skin.hullDark} />
        <rect x="119" y="72" width="5" height="36" rx="2.5" fill={skin.hullDark} />
        <circle cx="28.5" cy="70" r="3" fill={skin.glow} />
        <circle cx="121.5" cy="70" r="3" fill={skin.glow} />
        <path d="M75 12 91 96 75 112 59 96 75 12Z" fill={skin.hull} />
        <path d="M75 12 83 96 75 112 75 12Z" fill="#CBD5E1" />
        <rect x="46" y="104" width="12" height="16" rx="3" fill={skin.hullDark} />
        <rect x="92" y="104" width="12" height="16" rx="3" fill={skin.hullDark} />
        <path d="M75 44c5.5 0 9 7 9 18s-3.5 16-9 16-9-5-9-16 3.5-18 9-18Z" fill={skin.cockpit} />
        <path d="M72 49c2-2 4-2 5 0" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      </svg>
    );
  }

  if (skin.id === 'nebula-vanguard') {
    return (
      <svg viewBox="0 0 150 150" fill="none" className={`${className} select-none`} aria-hidden="true">
        <ellipse cx="75" cy="128" rx="14" ry="11" fill={skin.glow} opacity="0.75" />
        <path d="M40 30 58 26 52 108 30 118 40 30Z" fill={skin.secondary} />
        <path d="M110 30 92 26 98 108 120 118 110 30Z" fill={skin.secondary} />
        <path d="M22 68 50 56 50 102 18 108 22 68Z" fill={skin.primary} />
        <path d="M128 68 100 56 100 102 132 108 128 68Z" fill={skin.primary} />
        <rect x="43" y="16" width="5" height="20" rx="2.5" fill={skin.glow} />
        <rect x="102" y="16" width="5" height="20" rx="2.5" fill={skin.glow} />
        <path d="M75 18 98 62 92 118 58 118 52 62 75 18Z" fill={skin.hull} />
        <path d="M75 18 98 62 92 118 75 118 75 18Z" fill="#CBD5E1" opacity="0.45" />
        <circle cx="75" cy="68" r="14" fill={skin.cockpit} stroke={skin.primary} strokeWidth="3" />
        <circle cx="75" cy="68" r="6" fill={skin.glow} />
        <rect x="65" y="114" width="20" height="10" rx="3" fill={skin.hullDark} />
      </svg>
    );
  }

  if (skin.id === 'crimson-fury') {
    return (
      <svg viewBox="0 0 150 150" fill="none" className={`${className} select-none`} aria-hidden="true">
        <ellipse cx="56" cy="126" rx="6" ry="12" fill={skin.glow} opacity="0.82" />
        <ellipse cx="94" cy="126" rx="6" ry="12" fill={skin.glow} opacity="0.82" />
        <path d="M36 22 50 38 50 112 36 128 20 100 20 50 36 22Z" fill={skin.secondary} />
        <path d="M114 22 100 38 100 112 114 128 130 100 130 50 114 22Z" fill={skin.secondary} />
        <path d="M36 36 45 48 45 102 36 114 27 94 27 56 36 36Z" fill={skin.hullDark} />
        <path d="M114 36 105 48 105 102 114 114 123 94 123 56 114 36Z" fill={skin.hullDark} />
        <rect x="48" y="68" width="54" height="14" rx="4" fill={skin.primary} />
        <circle cx="36" cy="20" r="3" fill={skin.glow} />
        <circle cx="114" cy="20" r="3" fill={skin.glow} />
        <path d="M75 16 90 52 86 114 64 114 60 52 75 16Z" fill={skin.primary} />
        <path d="M75 16 90 52 86 114 75 114 75 16Z" fill={skin.secondary} opacity="0.55" />
        <circle cx="75" cy="70" r="16" fill={skin.cockpit} stroke={skin.hull} strokeWidth="2.5" />
        <path d="M64 70h22M75 59v22" stroke={skin.primary} strokeWidth="1.8" opacity="0.8" />
        <circle cx="75" cy="70" r="5" fill={skin.glow} opacity="0.85" />
      </svg>
    );
  }

  if (skin.id === 'solar-gold') {
    return (
      <svg viewBox="0 0 150 150" fill="none" className={`${className} select-none`} aria-hidden="true">
        <ellipse cx="75" cy="128" rx="9" ry="13" fill={skin.glow} opacity="0.85" />
        <path d="M75 48 16 92 26 110 75 84 124 110 134 92 75 48Z" fill={skin.secondary} />
        <path d="M75 40 24 82 32 96 75 72 118 96 126 82 75 40Z" fill={skin.primary} />
        <rect x="20" y="64" width="5" height="32" rx="2.5" fill={skin.hullDark} />
        <rect x="125" y="64" width="5" height="32" rx="2.5" fill={skin.hullDark} />
        <circle cx="22.5" cy="62" r="3" fill={skin.glow} />
        <circle cx="127.5" cy="62" r="3" fill={skin.glow} />
        <path d="M75 10 89 56 84 116 66 116 61 56 75 10Z" fill={skin.hull} />
        <path d="M75 10 89 56 84 116 75 116 75 10Z" fill={skin.primary} opacity="0.65" />
        <path d="M75 46c5.5 0 9 7 9 18s-3.5 15-9 15-9-4-9-15 3.5-18 9-18Z" fill={skin.cockpit} />
        <path d="M72 52c2-2 4.5-2 6 0" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.75" />
        <rect x="67" y="112" width="16" height="9" rx="3" fill={skin.hullDark} />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 150 150" fill="none" className={`${className} select-none`} aria-hidden="true">
      <ellipse cx="62" cy="126" rx="6" ry="12" fill={skin.glow} opacity="0.8" />
      <ellipse cx="88" cy="126" rx="6" ry="12" fill={skin.glow} opacity="0.8" />
      <path d="M75 56 20 88 26 106 75 88 124 106 130 88 75 56Z" fill={skin.secondary} />
      <path d="M75 46 24 72 28 84 75 72 122 84 126 72 75 46Z" fill={skin.primary} />
      <rect x="19" y="54" width="4.5" height="40" rx="2.2" fill={skin.hullDark} />
      <rect x="126.5" y="54" width="4.5" height="40" rx="2.2" fill={skin.hullDark} />
      <circle cx="21.2" cy="52" r="2.8" fill={skin.glow} />
      <circle cx="128.8" cy="52" r="2.8" fill={skin.glow} />
      <path d="M75 10 88 54 85 114 65 114 62 54 75 10Z" fill={skin.hull} />
      <path d="M75 10 88 54 85 114 75 114 75 10Z" fill="#CBD5E1" opacity="0.5" />
      <path d="M75 16 80 42 70 42 75 16Z" fill={skin.primary} />
      <path d="M75 50c5.5 0 9 7 9 18 0 9-3.5 14-9 14s-9-5-9-14c0-11 3.5-18 9-18Z" fill={skin.cockpit} />
      <path d="M71.5 56c2-2 4.5-2 6 0" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.75" />
      <rect x="57" y="110" width="10" height="10" rx="2.5" fill={skin.hullDark} />
      <rect x="83" y="110" width="10" height="10" rx="2.5" fill={skin.hullDark} />
    </svg>
  );
}

export function AsteroidSvg({ status, uid, isFrozen }) {
  const isWrong = status === 'wrong';
  const isCorrect = status === 'correct';

  const gradId = `ast-grad-${uid}`;
  const rimId = `ast-rim-${uid}`;

  const rimColor = isCorrect ? '#2EE59D' : isWrong ? '#FF725B' : isFrozen ? '#7DD3FC' : '#94A3B8';
  const coreColor = isCorrect ? '#12344D' : isWrong ? '#4B242B' : isFrozen ? '#233B6E' : '#2D3446';
  const midColor = isCorrect ? '#16455E' : isWrong ? '#5E2B2E' : isFrozen ? '#314F8F' : '#454F66';
  const edgeColor = isCorrect ? '#1D5E70' : isWrong ? '#743634' : isFrozen ? '#466AB3' : '#64708C';
  const craterColor = isCorrect ? '#0E283D' : isWrong ? '#3A1A20' : isFrozen ? '#1C2E59' : '#222838';
  const craterHighlight = isCorrect ? '#287B8C' : isWrong ? '#FF9A8B' : isFrozen ? '#BAE6FD' : '#8592AD';

  return (
    <svg
      viewBox="0 0 180 180"
      fill="none"
      className="absolute inset-0 w-full h-full pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="42%" cy="38%" r="58%">
          <stop offset="0%" stopColor={edgeColor} />
          <stop offset="55%" stopColor={midColor} />
          <stop offset="100%" stopColor={coreColor} />
        </radialGradient>
        <filter id={rimId} x="-22%" y="-22%" width="144%" height="144%">
          <feDropShadow
            dx="0"
            dy="0"
            stdDeviation={isCorrect || isWrong || isFrozen ? '6.5' : '2.8'}
            floodColor={rimColor}
            floodOpacity={isCorrect || isWrong || isFrozen ? '0.96' : '0.45'}
          />
        </filter>
      </defs>

      <path
        filter={`url(#${rimId})`}
        d="M92 12 L110 15 L126 23 L143 34 L156 50 L165 69 L169 88 L164 108 L158 127 L144 144 L126 157 L106 166 L85 168 L64 163 L45 153 L30 137 L18 119 L12 98 L13 77 L21 57 L33 39 L49 25 L69 15 Z"
        fill={`url(#${gradId})`}
        stroke={rimColor}
        strokeWidth={isCorrect || isWrong || isFrozen ? '3.6' : '2.2'}
        strokeLinejoin="round"
      />
      <ellipse cx="62" cy="34" rx="9" ry="5.5" transform="rotate(-14 62 34)" fill={craterColor} opacity="0.72" />
      <ellipse cx="62" cy="35.5" rx="6.5" ry="3" transform="rotate(-14 62 35.5)" stroke={craterHighlight} strokeWidth="0.9" opacity="0.4" />
      <ellipse cx="118" cy="36" rx="9.5" ry="6" transform="rotate(16 118 36)" fill={craterColor} opacity="0.72" />
      <ellipse cx="118" cy="37.5" rx="6.8" ry="3.2" transform="rotate(16 118 37.5)" stroke={craterHighlight} strokeWidth="0.9" opacity="0.4" />
      <circle cx="90" cy="24" r="4.5" fill={craterColor} opacity="0.62" />
      <ellipse cx="36" cy="68" rx="6.5" ry="9" transform="rotate(15 36 68)" fill={craterColor} opacity="0.68" />
      <ellipse cx="144" cy="72" rx="6.5" ry="9.5" transform="rotate(-15 144 72)" fill={craterColor} opacity="0.68" />
      <circle cx="30" cy="105" r="5" fill={craterColor} opacity="0.62" />
      <circle cx="149" cy="106" r="5.5" fill={craterColor} opacity="0.62" />
      <ellipse cx="49" cy="134" rx="9" ry="6" transform="rotate(24 49 134)" fill={craterColor} opacity="0.74" />
      <ellipse cx="49" cy="135.5" rx="6.5" ry="3.2" transform="rotate(24 49 135.5)" stroke={craterHighlight} strokeWidth="0.9" opacity="0.38" />
      <ellipse cx="127" cy="135" rx="9.5" ry="6" transform="rotate(-22 127 135)" fill={craterColor} opacity="0.74" />
      <ellipse cx="127" cy="136.5" rx="6.8" ry="3.2" transform="rotate(-22 127 136.5)" stroke={craterHighlight} strokeWidth="0.9" opacity="0.38" />
      <ellipse cx="89" cy="150" rx="10" ry="5.5" fill={craterColor} opacity="0.72" />

      {isFrozen && (
        <g stroke="#E0F2FE" strokeWidth="1.6" strokeLinecap="round" opacity="0.95">
          <path d="M98 11 V21 M93 16 H103 M94.5 12.5 L101.5 19.5 M101.5 12.5 L94.5 19.5" />
          <path d="M18 112 V122 M13 117 H23 M14.5 113.5 L21.5 120.5 M21.5 113.5 L14.5 120.5" />
          <path d="M148 134 V144 M143 139 H153 M144.5 135.5 L151.5 142.5 M151.5 135.5 L144.5 142.5" />
        </g>
      )}
    </svg>
  );
}

export function SquigglyShockwaveSvg({ className = 'w-40 h-40 sm:w-44 sm:h-44' }) {
  return (
    <svg viewBox="0 0 180 180" fill="none" className={className} aria-hidden="true">
      <path
        d="M90 14 Q106 10 116 24 Q134 24 140 40 Q158 48 156 66 Q168 82 158 98 Q166 116 150 128 Q152 146 134 150 Q122 166 104 158 Q88 170 72 158 Q54 166 44 150 Q26 146 30 128 Q14 116 22 98 Q12 82 24 66 Q22 48 40 40 Q46 24 64 24 Q74 10 90 14 Z"
        stroke="#38BDF8"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M90 32 Q102 28 110 39 Q124 40 128 52 Q142 58 140 72 Q149 84 141 96 Q146 110 135 119 Q136 133 122 136 Q113 148 99 142 Q88 151 77 142 Q63 148 56 136 Q42 133 45 119 Q34 110 39 96 Q31 84 40 72 Q38 58 52 52 Q56 40 70 39 Q78 28 90 32 Z"
        stroke="#60A5FA"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
}

export function BlastRocketIcon({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M8.8 23.2c-1.8.4-3.3 1.7-3.8 3.6 1.9-.5 3.2-2 3.6-3.8l.2.2z" fill="#38BDF8" />
      <path d="M10.4 21.6c-1.1.3-2 1.1-2.4 2.3 1.2-.4 2-1.3 2.3-2.4l.1.1z" fill="#7CE8FF" />
      <path d="M11.6 11.4 6.2 12.6c-.8.2-1.2 1.1-.7 1.8l3.3 4.1 2.8-7.1z" fill="#6D7EFF" />
      <path d="M20.6 20.4 19.4 25.8c-.2.8-1.1 1.2-1.8.7l-4.1-3.3 7.1-2.8z" fill="#6D7EFF" />
      <path
        d="M27.6 4.4c-5.4-.3-11.2 2.1-15.6 6.5l-3.4 3.4c-.5.5-.5 1.3 0 1.8l7.3 7.3c.5.5 1.3.5 1.8 0l3.4-3.4c4.4-4.4 6.8-10.2 6.5-15.6z"
        fill="#4255FF"
      />
      <path d="M27.6 4.4c-2.6-.1-5.4.5-8 1.9l6.1 6.1c1.4-2.6 2-5.4 1.9-8z" fill="#2F3FE0" />
      <circle cx="19.2" cy="12.8" r="3.4" fill="#9AE8FF" />
      <circle cx="19.2" cy="12.8" r="2.1" fill="#E0F7FF" />
      <path
        d="M8.8 17.5 14.5 23.2c-.8.8-2.1.8-2.9 0l-2.8-2.8c-.8-.8-.8-2.1 0-2.9z"
        fill="#2D3AE0"
      />
    </svg>
  );
}
