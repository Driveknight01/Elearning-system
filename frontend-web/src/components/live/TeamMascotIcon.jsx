import React, { useId, useState } from 'react';
import unicornsImg from '../../assets/live/mascots/unicorns.jpg';
import rhinosImg from '../../assets/live/mascots/rhinos.jpg';
import giraffesImg from '../../assets/live/mascots/giraffes.jpg';
import tigersImg from '../../assets/live/mascots/tigers.jpg';
import eaglesImg from '../../assets/live/mascots/eagles.jpg';
import wolvesImg from '../../assets/live/mascots/wolves.jpg';
import dolphinsImg from '../../assets/live/mascots/dolphins.jpg';
import pandasImg from '../../assets/live/mascots/pandas.jpg';
import foxesImg from '../../assets/live/mascots/foxes.jpg';
import owlsImg from '../../assets/live/mascots/owls.jpg';

/**
 * Unified team accent colors shared across:
 * 1) Host lobby vertical team bar
 * 2) Gameplay progress race track bar
 * 3) Team avatar border rings (header & race track)
 */
export const TEAM_THEME_COLORS = [
  '#00A878', // Emerald Teal
  '#8B5CF6', // Vivid Purple
  '#EF4444', // Crimson Red
  '#0EA5E9', // Sky Blue
  '#F59E0B', // Amber Gold
  '#EC4899', // Hot Pink
];

export function getTeamThemeColor(index) {
  return TEAM_THEME_COLORS[Math.max(0, index) % TEAM_THEME_COLORS.length];
}

const REAL_PHOTO_MASCOTS = {
  Unicorns: unicornsImg,
  Rhinos: rhinosImg,
  Giraffes: giraffesImg,
  Tigers: tigersImg,
  Eagles: eaglesImg,
  Wolves: wolvesImg,
  Dolphins: dolphinsImg,
  Pandas: pandasImg,
  Foxes: foxesImg,
  Owls: owlsImg,
};

/**
 * Painterly oil/gouache-style circular Team Mascot Icon library for Classic Live.
 * Supports all 3 Options themes: ANIMALS (Động vật), SPACE (Không gian), NATURE (Thiên nhiên).
 * Uses layered canvas washes, expressive brushstrokes, rim highlights, and atmospheric lighting.
 */
export const TEAM_MASCOT_META = {
  // ===== ANIMALS (Động vật) =====
  Unicorns: { theme: 'ANIMALS', art: 'unicorn', skyA: '#1E1B4B', skyB: '#6D28D9', wash: '#F472B6', subject: '#F8FAFC', shade: '#C4B5FD', rim: '#FDE047' },
  Rhinos: { theme: 'ANIMALS', art: 'rhino', skyA: '#7C2D12', skyB: '#EA580C', wash: '#FDBA74', subject: '#E7E5E4', shade: '#A8A29E', rim: '#FEF08A' },
  Giraffes: { theme: 'ANIMALS', art: 'giraffe', skyA: '#9A3412', skyB: '#F59E0B', wash: '#FDE68A', subject: '#FEF3C7', shade: '#D97706', rim: '#FFFFFF' },
  Tigers: { theme: 'ANIMALS', art: 'tiger', skyA: '#450A0A', skyB: '#DC2626', wash: '#FB923C', subject: '#FFEDD5', shade: '#EA580C', rim: '#FEF08A' },
  Eagles: { theme: 'ANIMALS', art: 'eagle', skyA: '#0C4A6E', skyB: '#2563EB', wash: '#7DD3FC', subject: '#F8FAFC', shade: '#94A3B8', rim: '#FDE047' },
  Wolves: { theme: 'ANIMALS', art: 'wolf', skyA: '#0F172A', skyB: '#334155', wash: '#38BDF8', subject: '#E2E8F0', shade: '#64748B', rim: '#BAE6FD' },
  Dolphins: { theme: 'ANIMALS', art: 'dolphin', skyA: '#164E63', skyB: '#0284C7', wash: '#67E8F9', subject: '#E0F2FE', shade: '#38BDF8', rim: '#FFFFFF' },
  Pandas: { theme: 'ANIMALS', art: 'panda', skyA: '#064E3B', skyB: '#10B981', wash: '#A7F3D0', subject: '#FFFFFF', shade: '#1E293B', rim: '#ECFDF5' },
  Foxes: { theme: 'ANIMALS', art: 'fox', skyA: '#431407', skyB: '#C2410C', wash: '#FDBA74', subject: '#FB923C', shade: '#9A3412', rim: '#FFF7ED' },
  Owls: { theme: 'ANIMALS', art: 'owl', skyA: '#2E1065', skyB: '#6D28D9', wash: '#C4B5FD', subject: '#EDE9FE', shade: '#7C3AED', rim: '#FDE047' },
  Lions: { theme: 'ANIMALS', art: 'lion', skyA: '#713F12', skyB: '#D97706', wash: '#FDE047', subject: '#FEF08A', shade: '#92400E', rim: '#FFFFFF' },
  Hawks: { theme: 'ANIMALS', art: 'hawk', skyA: '#134E4A', skyB: '#0D9488', wash: '#5EEAD4', subject: '#F0FDFA', shade: '#115E59', rim: '#FDE047' },

  // ===== SPACE (Không gian) =====
  Astronauts: { theme: 'SPACE', art: 'astronaut', skyA: '#020617', skyB: '#1D4ED8', wash: '#38BDF8', subject: '#F8FAFC', shade: '#94A3B8', rim: '#67E8F9' },
  Comets: { theme: 'SPACE', art: 'comet', skyA: '#1E1B4B', skyB: '#4338CA', wash: '#FB923C', subject: '#FEF9C3', shade: '#F97316', rim: '#FFFFFF' },
  Galaxies: { theme: 'SPACE', art: 'galaxy', skyA: '#09090B', skyB: '#581C87', wash: '#E879F9', subject: '#F5D0FE', shade: '#818CF8', rim: '#FFFFFF' },
  Nebulas: { theme: 'SPACE', art: 'nebula', skyA: '#1E1B4B', skyB: '#BE185D', wash: '#67E8F9', subject: '#FCE7F3', shade: '#A855F7', rim: '#FDE047' },
  Rockets: { theme: 'SPACE', art: 'rocket', skyA: '#0F172A', skyB: '#1E40AF', wash: '#F43F5E', subject: '#FFFFFF', shade: '#CBD5E1', rim: '#FDE047' },
  Planets: { theme: 'SPACE', art: 'planet', skyA: '#1E1B4B', skyB: '#7E22CE', wash: '#F59E0B', subject: '#FDE68A', shade: '#D97706', rim: '#67E8F9' },
  Meteors: { theme: 'SPACE', art: 'meteor', skyA: '#0F172A', skyB: '#0E7490', wash: '#F472B6', subject: '#FFFFFF', shade: '#38BDF8', rim: '#FDE047' },
  Satellites: { theme: 'SPACE', art: 'satellite', skyA: '#020617', skyB: '#0369A1', wash: '#38BDF8', subject: '#E0F2FE', shade: '#475569', rim: '#FACC15' },
  Supernovas: { theme: 'SPACE', art: 'supernova', skyA: '#3B0764', skyB: '#E11D48', wash: '#FDE047', subject: '#FFF1F2', shade: '#FB7185', rim: '#FFFFFF' },
  Quasars: { theme: 'SPACE', art: 'quasar', skyA: '#172554', skyB: '#4F46E5', wash: '#22D3EE', subject: '#FFFFFF', shade: '#818CF8', rim: '#A5F3FC' },
  Moons: { theme: 'SPACE', art: 'moon', skyA: '#020617', skyB: '#1E293B', wash: '#64748B', subject: '#FEF08A', shade: '#CA8A04', rim: '#FFFFFF' },
  Pulsars: { theme: 'SPACE', art: 'pulsar', skyA: '#1E1B4B', skyB: '#0F766E', wash: '#F472B6', subject: '#CCFBF1', shade: '#2DD4BF', rim: '#FFFFFF' },

  // ===== NATURE (Thiên nhiên) =====
  Mountains: { theme: 'NATURE', art: 'mountain', skyA: '#1E3A8A', skyB: '#0284C7', wash: '#FDBA74', subject: '#F8FAFC', shade: '#64748B', rim: '#BAE6FD' },
  Oceans: { theme: 'NATURE', art: 'ocean', skyA: '#0C4A6E', skyB: '#0891B2', wash: '#67E8F9', subject: '#ECFEFF', shade: '#0369A1', rim: '#FFFFFF' },
  Volcanoes: { theme: 'NATURE', art: 'volcano', skyA: '#450A0A', skyB: '#B91C1C', wash: '#FBBF24', subject: '#292524', shade: '#78350F', rim: '#FDE047' },
  Forests: { theme: 'NATURE', art: 'forest', skyA: '#052E16', skyB: '#15803D', wash: '#86EFAC', subject: '#DCFCE7', shade: '#166534', rim: '#FEF08A' },
  Glaciers: { theme: 'NATURE', art: 'glacier', skyA: '#0C4A6E', skyB: '#0284C7', wash: '#E0F2FE', subject: '#FFFFFF', shade: '#7DD3FC', rim: '#FFFFFF' },
  Canyons: { theme: 'NATURE', art: 'canyon', skyA: '#7C2D12', skyB: '#EA580C', wash: '#FDE68A', subject: '#FDBA74', shade: '#9A3412', rim: '#FFF7ED' },
  Waterfalls: { theme: 'NATURE', art: 'waterfall', skyA: '#115E59', skyB: '#0284C7', wash: '#99F6E4', subject: '#F0FDFA', shade: '#0EA5E9', rim: '#FFFFFF' },
  Auroras: { theme: 'NATURE', art: 'aurora', skyA: '#0F172A', skyB: '#312E81', wash: '#34D399', subject: '#A7F3D0', shade: '#818CF8', rim: '#F472B6' },
  Deserts: { theme: 'NATURE', art: 'desert', skyA: '#9A3412', skyB: '#F59E0B', wash: '#FEF08A', subject: '#FDE68A', shade: '#B45309', rim: '#FFFFFF' },
  Islands: { theme: 'NATURE', art: 'island', skyA: '#0369A1', skyB: '#14B8A6', wash: '#FDE68A', subject: '#4ADE80', shade: '#0F766E', rim: '#FEF08A' },
  Rivers: { theme: 'NATURE', art: 'river', skyA: '#1E3A8A', skyB: '#0D9488', wash: '#6EE7B7', subject: '#E0F2FE', shade: '#2563EB', rim: '#FFFFFF' },
  Meadows: { theme: 'NATURE', art: 'meadow', skyA: '#14532D', skyB: '#65A30D', wash: '#FEF08A', subject: '#FEF9C3', shade: '#4D7C0F', rim: '#FFFFFF' },
};

const FALLBACK_MASCOT = TEAM_MASCOT_META.Unicorns;

export function getTeamMascotMeta(teamName) {
  if (!teamName) return FALLBACK_MASCOT;
  return TEAM_MASCOT_META[teamName] || FALLBACK_MASCOT;
}

function renderPaintedSubject(art, m) {
  switch (art) {
    // ===== ANIMALS =====
    case 'unicorn':
      return (
        <g>
          {/* Painterly mane brushstroke arcs */}
          <path d="M13 13C8 17 7.5 24 11.5 31C14 27 16 23 18 21Z" fill={m.wash} opacity="0.92" />
          <path d="M15 11.5C11 15 11.5 21 14 25.5" stroke={m.rim} strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
          {/* Luminous horn */}
          <path d="M21.5 4.8L25.2 14.2L19 13.4Z" fill={m.rim} />
          <path d="M21.5 4.8L23 13.8" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" opacity="0.8" />
          {/* Sculpted neck shadow + illuminated face */}
          <path d="M13.5 34L15.5 22.5C13.8 19.5 13.8 15.5 16 13.2C18.8 11 24 11.5 27 14.5L32.2 19.2C33.2 20.1 32.5 22.5 30.8 23.2L25.5 24.8L24.5 34Z" fill={m.shade} />
          <path d="M15 34L16.5 22C15 19.2 15.2 15.8 17.2 14C19.6 12 24.2 12.5 26.8 15L31.4 19.2C32 19.8 31.6 21.6 30.2 22.1L24.8 23.5L23.5 34Z" fill={m.subject} />
          {/* Ear */}
          <path d="M16.5 13L15 8L20 11.8Z" fill={m.subject} />
          {/* Expressive eye & rim highlight */}
          <circle cx="24" cy="17.8" r="1.4" fill="#1E1B4B" />
          <circle cx="24.5" cy="17.3" r="0.45" fill="#FFFFFF" />
          <path d="M26 14.5L30.5 18.8" stroke={m.rim} strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
        </g>
      );

    case 'rhino':
      return (
        <g>
          <path d="M8 25C8 17 13.5 12.5 21 12.5C27 12.5 31 16.5 31 23V32H11Z" fill={m.shade} />
          <path d="M10.5 24.5C10.5 17.8 15 14 21.5 14C26.5 14 29.8 17.2 29.8 22.5V31H13Z" fill={m.subject} />
          <path d="M29 19.5L35 11.5L32.2 23.5Z" fill={m.rim} />
          <path d="M25.8 16L28 11.5L28.8 17.5Z" fill={m.wash} />
          <circle cx="24" cy="20.2" r="1.4" fill="#292524" />
          <path d="M14 25.5C18 24 22 24 26 25.5" stroke={m.shade} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );

    case 'giraffe':
      return (
        <g>
          <path d="M13 35L16 16.5C16.8 13 19.5 11.2 23 11.8L29 14.2C30.5 14.8 30.6 17.2 29 18.2L23.5 20L22 35Z" fill={m.subject} />
          <path d="M13 35L16 17.5L18.5 35Z" fill={m.shade} opacity="0.35" />
          <path d="M19 12V7.5M22.8 12.2V7.8" stroke={m.shade} strokeWidth="2" strokeLinecap="round" />
          <circle cx="19" cy="7.2" r="1.6" fill={m.shade} />
          <circle cx="22.8" cy="7.5" r="1.6" fill={m.shade} />
          <circle cx="18.2" cy="23.5" r="2.2" fill={m.shade} opacity="0.75" />
          <circle cx="17" cy="29.5" r="2" fill={m.shade} opacity="0.7" />
          <circle cx="23.5" cy="15.8" r="1.3" fill="#451A03" />
        </g>
      );

    case 'fox':
    case 'wolf':
      return (
        <g>
          <path d="M10 18.5L13 7.5L19.5 14.2Z" fill={m.shade} />
          <path d="M30 18.5L27 7.5L20.5 14.2Z" fill={m.shade} />
          <path d="M11.5 17.5L13.6 9.8L18.2 14.5Z" fill={m.rim} opacity="0.7" />
          <path d="M28.5 17.5L26.4 9.8L21.8 14.5Z" fill={m.rim} opacity="0.7" />
          <path d="M9.5 19L20 32.5L30.5 19L25.2 13.5H14.8Z" fill={m.subject} />
          {/* Painterly cheek planes */}
          <path d="M9.5 19L20 32.5L15 22Z" fill={m.rim} opacity="0.82" />
          <path d="M30.5 19L20 32.5L25 22Z" fill={m.rim} opacity="0.82" />
          <circle cx="16" cy="19.5" r="1.45" fill="#0F172A" />
          <circle cx="24" cy="19.5" r="1.45" fill="#0F172A" />
          <ellipse cx="20" cy="27.2" rx="2" ry="1.5" fill="#0F172A" />
        </g>
      );

    case 'tiger':
    case 'lion':
      return (
        <g>
          {art === 'lion' && (
            <>
              <circle cx="20" cy="21.5" r="13.5" fill={m.shade} opacity="0.92" />
              <circle cx="20" cy="21.5" r="11.5" fill={m.wash} opacity="0.45" />
            </>
          )}
          <circle cx="12" cy="13.2" r="3.8" fill={m.subject} />
          <circle cx="28" cy="13.2" r="3.8" fill={m.subject} />
          <circle cx="20" cy="21.5" r="9.6" fill={m.subject} />
          <path d="M12.5 23.5C15 27.5 25 27.5 27.5 23.5" fill={m.rim} opacity="0.65" />
          {art === 'tiger' && (
            <>
              <path d="M17 12.8L20 16L23 12.8" stroke="#1F2937" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M11 20.5H14.5M25.5 20.5H29" stroke="#1F2937" strokeWidth="1.8" strokeLinecap="round" />
            </>
          )}
          <circle cx="16.4" cy="19.8" r="1.45" fill="#1F2937" />
          <circle cx="23.6" cy="19.8" r="1.45" fill="#1F2937" />
          <path d="M17.8 23.2L20 25.4L22.2 23.2Z" fill={m.shade} />
        </g>
      );

    case 'panda':
      return (
        <g>
          <circle cx="12" cy="12.5" r="4" fill={m.shade} />
          <circle cx="28" cy="12.5" r="4" fill={m.shade} />
          <circle cx="20" cy="22" r="10.2" fill={m.subject} />
          <ellipse cx="15.8" cy="20.4" rx="2.9" ry="3.5" transform="rotate(-16 15.8 20.4)" fill={m.shade} />
          <ellipse cx="24.2" cy="20.4" rx="2.9" ry="3.5" transform="rotate(16 24.2 20.4)" fill={m.shade} />
          <circle cx="16.2" cy="19.8" r="1.05" fill="#FFFFFF" />
          <circle cx="23.8" cy="19.8" r="1.05" fill="#FFFFFF" />
          <ellipse cx="20" cy="25" rx="2.2" ry="1.5" fill={m.shade} />
        </g>
      );

    case 'owl':
      return (
        <g>
          <path d="M11 14L14 9.5L18 12.8H22L26 9.5L29 14C30.8 18.5 30 26 26 31H14C10 26 9.2 18.5 11 14Z" fill={m.subject} />
          <path d="M13 24.5C15.5 29 24.5 29 27 24.5" fill={m.shade} opacity="0.35" />
          <circle cx="15.8" cy="19.5" r="3.8" fill={m.rim} />
          <circle cx="24.2" cy="19.5" r="3.8" fill={m.rim} />
          <circle cx="15.8" cy="19.5" r="1.6" fill="#1E1B4B" />
          <circle cx="24.2" cy="19.5" r="1.6" fill="#1E1B4B" />
          <path d="M18.2 23.2L20 26.8L21.8 23.2Z" fill="#F97316" />
        </g>
      );

    case 'eagle':
    case 'hawk':
      return (
        <g>
          <path d="M6.5 16.5C11 12 16 13.5 20 18.5C24 13.5 29 12 33.5 16.5C29.5 21.8 25 23 20 28C15 23 10.5 21.8 6.5 16.5Z" fill={m.subject} />
          <path d="M8.5 17.5C12.5 15 16.5 16.5 20 20.5C23.5 16.5 27.5 15 31.5 17.5" stroke={m.shade} strokeWidth="1.6" strokeLinecap="round" opacity="0.45" />
          <path d="M17.2 18.5L20 12.5L22.8 18.5Z" fill={m.rim} />
          <circle cx="20" cy="17" r="1.15" fill="#0F172A" />
        </g>
      );

    case 'dolphin':
      return (
        <g>
          <path d="M8.5 26C10.5 17 17 11.5 24.8 13.2C29 14 31.8 17 32.5 20C28.5 19.6 26.2 20.5 24.5 22.8C21.8 26.2 16.5 26.2 13.5 29.8Z" fill={m.subject} />
          <path d="M17.5 13.5L16 8.8L21.8 12.8Z" fill={m.shade} />
          <path d="M12 24.5C16 21.5 21.5 20 27.5 19.5" stroke={m.rim} strokeWidth="1.4" strokeLinecap="round" opacity="0.75" />
          <circle cx="26.8" cy="16.8" r="1.2" fill="#0F172A" />
        </g>
      );

    // ===== SPACE =====
    case 'rocket':
      return (
        <g>
          <path d="M16.5 25.5L20 34L23.5 25.5Z" fill={m.rim} />
          <path d="M13.8 20L9.5 26.5L15 25.2Z" fill={m.wash} />
          <path d="M26.2 20L30.5 26.5L25 25.2Z" fill={m.wash} />
          <path d="M20 6.5C24.5 10.5 26.5 16.5 26 24.5H14C13.5 16.5 15.5 10.5 20 6.5Z" fill={m.subject} />
          <path d="M20 6.5C23 10.5 24.5 16.5 24 24.5H26C26.5 16.5 24.5 10.5 20 6.5Z" fill={m.shade} opacity="0.5" />
          <circle cx="20" cy="16.2" r="2.9" fill="#38BDF8" />
          <circle cx="19" cy="15.2" r="1" fill="#FFFFFF" opacity="0.8" />
        </g>
      );

    case 'planet':
      return (
        <g>
          <circle cx="20" cy="20" r="8.2" fill={m.subject} />
          <path d="M14 14.5C17 17 22 17 26.5 15.5" stroke={m.shade} strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
          <path d="M12.5 21.5C16.5 24 23 23.5 27.5 21" stroke={m.shade} strokeWidth="2" strokeLinecap="round" opacity="0.45" />
          <ellipse cx="20" cy="20.5" rx="14.5" ry="4.2" transform="rotate(-22 20 20.5)" fill="none" stroke={m.rim} strokeWidth="2.6" />
        </g>
      );

    case 'astronaut':
      return (
        <g>
          <path d="M11.5 33C12.5 27.5 15.8 25 20 25C24.2 25 27.5 27.5 28.5 33Z" fill={m.subject} />
          <circle cx="20" cy="18" r="8.8" fill={m.subject} />
          <rect x="13.5" y="14" width="13" height="8" rx="4" fill="#0F172A" />
          <path d="M15.8 16.2H21.2" stroke={m.rim} strokeWidth="1.9" strokeLinecap="round" />
        </g>
      );

    case 'moon':
      return (
        <g>
          <path d="M25.5 9.5C18.8 9.5 13 14.8 13 21.2C13 27.6 18.8 32 25.5 31C21 29.8 18.5 25.8 18.5 21.2C18.5 16.6 21 11.6 25.5 9.5Z" fill={m.subject} />
          <circle cx="27.2" cy="16" r="1.7" fill={m.rim} />
          <circle cx="29.5" cy="22.8" r="1.2" fill={m.rim} opacity="0.8" />
        </g>
      );

    case 'comet':
    case 'meteor':
      return (
        <g>
          <path d="M8.5 30.5L24.5 14.5" stroke={m.wash} strokeWidth="4.2" strokeLinecap="round" opacity="0.85" />
          <path d="M11.5 23.5L21 14" stroke={m.rim} strokeWidth="2" strokeLinecap="round" opacity="0.85" />
          <circle cx="26" cy="13.5" r="5" fill={m.subject} />
          <circle cx="27" cy="12.5" r="2" fill={m.rim} />
        </g>
      );

    case 'galaxy':
    case 'nebula':
    case 'supernova':
    case 'quasar':
    case 'pulsar':
    case 'satellite':
      return (
        <g>
          <circle cx="20" cy="20" r="10.5" fill={m.wash} opacity="0.32" />
          <path d="M20 7L22.8 16.5L32.5 19.5L22.8 22.5L20 32L17.2 22.5L7.5 19.5L17.2 16.5Z" fill={m.subject} />
          <circle cx="20" cy="19.5" r="3.4" fill={m.rim} />
          <circle cx="29" cy="11" r="1.6" fill={m.rim} />
          <circle cx="11" cy="28.5" r="1.3" fill={m.subject} opacity="0.85" />
        </g>
      );

    // ===== NATURE =====
    case 'mountain':
    case 'glacier':
    case 'canyon':
      return (
        <g>
          <circle cx="28" cy="11.5" r="3.6" fill={m.wash} opacity="0.9" />
          <path d="M5.5 31.5L17 12L28.5 31.5Z" fill={m.shade} />
          <path d="M5.5 31.5L17 12L21.5 31.5Z" fill={m.subject} opacity="0.92" />
          <path d="M19 31.5L26.5 18L34.5 31.5Z" fill={m.rim} opacity="0.85" />
          <path d="M13.5 17.8L17 12L20.5 17.8L18.5 16.6L17 18.2L15.5 16.6Z" fill="#FFFFFF" />
        </g>
      );

    case 'volcano':
      return (
        <g>
          <path d="M7.5 32L16 15.5H24L32.5 32Z" fill={m.subject} />
          <path d="M17 15.5C16.2 10.5 19.2 8.5 20 6.5C22 9.5 23.8 11.5 23 15.5Z" fill={m.rim} />
          <path d="M18.2 15.5L20 24.5L21.8 15.5Z" fill="#EF4444" />
        </g>
      );

    case 'forest':
    case 'meadow':
      return (
        <g>
          <circle cx="28" cy="11.5" r="3.4" fill={m.rim} opacity="0.85" />
          <path d="M20 8L11.5 20.5H16L10 29H30L24 20.5H28.5Z" fill={m.subject} />
          <path d="M20 8L24 20.5H28.5L24 20.5L30 29H20Z" fill={m.shade} opacity="0.32" />
          <rect x="18" y="29" width="4" height="4.5" rx="1" fill={m.shade} />
        </g>
      );

    case 'ocean':
    case 'waterfall':
    case 'river':
      return (
        <g>
          <circle cx="27.5" cy="12" r="3.6" fill={m.rim} opacity="0.9" />
          <path d="M6.5 21.5C10.5 16.5 15.5 16.5 19.5 21.5C23.5 26.5 28 25.5 33.5 19.5" fill="none" stroke={m.subject} strokeWidth="3.6" strokeLinecap="round" />
          <path d="M8 28C12 23.5 16.5 23.5 20.5 28C24.5 32 28.5 31 32.5 26.5" fill="none" stroke={m.wash} strokeWidth="3" strokeLinecap="round" />
        </g>
      );

    case 'aurora':
    case 'island':
    case 'desert':
    default:
      return (
        <g>
          <circle cx="20" cy="16.5" r="6.2" fill={m.wash} />
          <path d="M7.5 28.5C13 23 27 23 32.5 28.5" fill="none" stroke={m.subject} strokeWidth="3.8" strokeLinecap="round" />
          <path d="M10.5 32.5C15 28.5 25 28.5 29.5 32.5" fill="none" stroke={m.rim} strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
        </g>
      );
  }
}

/**
 * Real photographic animal mascot avatar (with painterly SVG fallback for Space / Nature themes).
 * Clean circular edge-to-edge crop, zero white border ring.
 */
export default function TeamMascotIcon({
  teamName,
  size = 28,
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const [imgFailed, setImgFailed] = useState(false);
  const photoSrc = teamName ? REAL_PHOTO_MASCOTS[teamName] : null;

  if (photoSrc && !imgFailed) {
    return (
      <img
        src={photoSrc}
        alt={teamName}
        width={size}
        height={size}
        onError={() => setImgFailed(true)}
        className={`rounded-full object-cover shrink-0 select-none ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  const m = getTeamMascotMeta(teamName);
  const bgId = `paint-bg-${uid}`;
  const washId = `paint-wash-${uid}`;
  const clipId = `paint-clip-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 select-none ${className}`}
    >
      <defs>
        <linearGradient id={bgId} x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={m.skyA} />
          <stop offset="100%" stopColor={m.skyB} />
        </linearGradient>
        <radialGradient id={washId} cx="28%" cy="22%" r="72%">
          <stop offset="0%" stopColor={m.wash} stopOpacity="0.65" />
          <stop offset="100%" stopColor={m.wash} stopOpacity="0" />
        </radialGradient>
        <clipPath id={clipId}>
          <circle cx="20" cy="20" r="20" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {/* Deep oil-canvas sky base */}
        <circle cx="20" cy="20" r="20" fill={`url(#${bgId})`} />
        {/* Luminous painterly gouache wash */}
        <circle cx="20" cy="20" r="20" fill={`url(#${washId})`} />
        {/* Broad impressionist brushstroke dabs in background */}
        <path
          d="M-2 14C8 8 18 11 29 5"
          stroke={m.wash}
          strokeWidth="6.5"
          strokeLinecap="round"
          opacity="0.24"
        />
        <path
          d="M12 35C22 29 31 32 42 25"
          stroke={m.rim}
          strokeWidth="5.5"
          strokeLinecap="round"
          opacity="0.18"
        />
        {/* Subtle luminous canvas specks */}
        <circle cx="9.5" cy="10.5" r="1" fill="#FFFFFF" opacity="0.6" />
        <circle cx="31.5" cy="9.5" r="0.85" fill={m.rim} opacity="0.7" />
        {/* Main painted subject */}
        {renderPaintedSubject(m.art, m)}
      </g>
    </svg>
  );
}
