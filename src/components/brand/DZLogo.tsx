import React from 'react';

interface DZLogoProps {
  variant?: 'icon' | 'watermark';
  className?: string;
}

export const DZLogo: React.FC<DZLogoProps> = ({ variant = 'icon', className = '' }) => {
  const gradientId = variant === 'icon' ? 'dz-crimson-icon' : 'dz-crimson-watermark';

  if (variant === 'watermark') {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none select-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden ${className}`}
      >
        <svg
          viewBox="0 0 320 220"
          className="w-[540px] max-w-[85vw] opacity-[0.06]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FF2A3B" />
              <stop offset="50%" stopColor="#E50914" />
              <stop offset="100%" stopColor="#8F040C" />
            </linearGradient>
          </defs>
          <path d="M22 44 L178 24 L152 48 L48 58 Z" fill={`url(#${gradientId})`} />
          <path
            d="M46 62 H122 C156 62 174 84 166 122 C158 160 130 182 92 182 H22 L46 62 Z M72 88 L58 156 H94 C116 156 132 143 136 122 C140 101 130 88 108 88 H72 Z"
            fill={`url(#${gradientId})`}
          />
          <path
            d="M168 62 H298 L290 90 L206 154 H276 L268 182 H138 L146 154 L230 90 H160 L168 62 Z"
            fill={`url(#${gradientId})`}
          />
          <path d="M132 194 L276 194 L256 208 L118 208 Z" fill={`url(#${gradientId})`} />
        </svg>
      </div>
    );
  }

  return (
    <svg
      viewBox="0 0 120 84"
      className={`dz-logo-motion overflow-visible drop-shadow-[0_0_12px_rgba(229,9,20,0.6)] ${className}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="DZOverlay Logo"
    >
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FF2A3B" />
          <stop offset="52%" stopColor="#E50914" />
          <stop offset="100%" stopColor="#8F040C" />
        </linearGradient>
      </defs>
      {/* Semantic Logo Parts (Pixel2Motion staggered hover choreography) */}
      <path id="dz-wing" className="dz-p2m-wing" d="M8 14 L68 6 L57 16 L18 20 Z" fill={`url(#${gradientId})`} />
      <path
        id="dz-letter-d"
        className="dz-p2m-d"
        d="M16 22 H46 C59 22 66 31 63 46 C60 61 49 70 34 70 H7 L16 22 Z M26 32 L21 60 H35 C44 60 50 55 52 46 C54 37 49 32 41 32 H26 Z"
        fill={`url(#${gradientId})`}
      />
      <path
        id="dz-letter-z"
        className="dz-p2m-z"
        d="M64 22 H114 L111 33 L78 59 H106 L103 70 H52 L55 59 L88 33 H61 L64 22 Z"
        fill={`url(#${gradientId})`}
      />
      <path id="dz-slash" className="dz-p2m-slash" d="M50 74 L105 74 L97 80 L44 80 Z" fill={`url(#${gradientId})`} />
    </svg>
  );
};
