import React, { useId } from 'react';

/**
 * Custom 3D glass-outlined 4-point star cluster matching the EMind liquid-glass pill design.
 */
function EmindGlassSparkleIcon({ className = 'w-[21px] h-[21px]' }) {
  const gradId = useId();

  return (
    <svg
      viewBox="0 0 26 26"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={`${gradId}-stroke`}
          x1="3"
          y1="3"
          x2="23"
          y2="23"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="48%" stopColor="#B8CEE6" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#F5F9FF" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient
          id={`${gradId}-fill`}
          x1="5"
          y1="4"
          x2="19"
          y2="20"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="55%" stopColor="#94B8E0" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.14" />
        </linearGradient>
      </defs>

      {/* Main 4-point glass star */}
      <path
        d="M12.2 3.2C12.5 2.4 13.6 2.4 13.9 3.2L15.1 6.7C15.7 8.4 17.0 9.7 18.7 10.3L22.2 11.5C23.0 11.8 23.0 12.9 22.2 13.2L18.7 14.4C17.0 15.0 15.7 16.3 15.1 18.0L13.9 21.5C13.6 22.3 12.5 22.3 12.2 21.5L11.0 18.0C10.4 16.3 9.1 15.0 7.4 14.4L3.9 13.2C3.1 12.9 3.1 11.8 3.9 11.5L7.4 10.3C9.1 9.7 10.4 8.4 11.0 6.7L12.2 3.2Z"
        fill={`url(#${gradId}-fill)`}
        stroke={`url(#${gradId}-stroke)`}
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      {/* Subtle inner glass highlight on main star */}
      <path
        d="M13.05 5.4L13.9 7.9C14.3 9.0 15.1 9.8 16.2 10.2L18.7 11.05"
        stroke="#FFFFFF"
        strokeOpacity="0.45"
        strokeWidth="0.7"
        strokeLinecap="round"
      />

      {/* Top-right small 4-point star */}
      <path
        d="M20.6 2.1L21.15 3.65L22.7 4.2L21.15 4.75L20.6 6.3L20.05 4.75L18.5 4.2L20.05 3.65L20.6 2.1Z"
        fill="rgba(255,255,255,0.14)"
        stroke={`url(#${gradId}-stroke)`}
        strokeWidth="0.95"
        strokeLinejoin="round"
      />

      {/* Bottom-left tiny 4-point star */}
      <path
        d="M5.1 17.7L5.55 19.0L6.85 19.45L5.55 19.9L5.1 21.2L4.65 19.9L3.35 19.45L4.65 19.0L5.1 17.7Z"
        fill="rgba(255,255,255,0.12)"
        stroke={`url(#${gradId}-stroke)`}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Liquid-glass 3D dark-navy "Hỏi EMind" floating action button.
 */
export default function EmindFloatingButton({
  onClick,
  className = '',
  label = 'Hỏi EMind',
  ariaLabel = 'Mở trợ lý AI EMind',
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={`emind-glass-btn ${className}`}
    >
      <span className="emind-glass-btn__rim" aria-hidden="true" />
      <span className="emind-glass-btn__gloss" aria-hidden="true" />
      <span className="relative z-10 flex items-center justify-center gap-2.5">
        <span className="emind-glass-btn__label">{label}</span>
        <EmindGlassSparkleIcon className="w-[21px] h-[21px] shrink-0" />
      </span>
    </button>
  );
}
