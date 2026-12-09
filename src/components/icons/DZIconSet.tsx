import React from 'react';
import { WidgetCategoryId } from '../../widget-library/types';

export interface DZIconProps {
  className?: string;
}

/**
 * DZOverlay Kubai-Style Duotone Animated Icon System
 * - Unified 24x24 grid, 1.75px rounded strokes, translucent body + crimson/gold accent layer
 * - Object-specific natural hover motion with fill-box pivots and literal cubic-bezier easing
 */

export const DZAccountIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <path d="M5 19.5C5 16.5 8.1 14.5 12 14.5C15.9 14.5 19 16.5 19 19.5" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    <circle className="dz-k-lift" cx="12" cy="8.5" r="3.75" fill="#F5B700" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.75" />
  </svg>
);

export const DZLiveRoomIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <path className="dz-k-pulse" d="M5.5 17.5A9 9 0 0 1 5.5 6.5M18.5 6.5A9 9 0 0 1 18.5 17.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
    <path className="dz-k-pulse" d="M8.5 15A5 5 0 0 1 8.5 9M15.5 9A5 5 0 0 1 15.5 15" stroke="#FF1E2D" strokeWidth="1.75" strokeLinecap="round" />
    <circle cx="12" cy="12" r="2.2" fill="#FF1E2D" />
  </svg>
);

export const DZOverlaysIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <path d="M4 15.5L12 19.5L20 15.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" opacity="0.55" />
    <path d="M4 12L12 16L20 12" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" />
    <path className="dz-k-lift" d="M12 4.5L20 8.5L12 12.5L4 8.5L12 4.5Z" fill="#E50914" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
  </svg>
);

export const DZLibraryIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <path className="dz-k-tilt" d="M12 3.5L14.1 9.4L20 11.5L14.1 13.6L12 19.5L9.9 13.6L4 11.5L9.9 9.4L12 3.5Z" fill="#F5B700" fillOpacity="0.28" stroke="#F5B700" strokeWidth="1.7" strokeLinejoin="round" />
    <circle className="dz-k-pulse" cx="18.5" cy="5.5" r="1.4" fill="#FF1E2D" />
  </svg>
);

export const DZEventsIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="8" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.75" />
    <path className="dz-k-spin-tick" d="M12 7.5V12L15 14" stroke="#F5B700" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const DZStatsIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <rect x="4.5" y="13" width="3.5" height="6.5" rx="1" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.6" />
    <rect className="dz-k-lift" x="10.25" y="9" width="3.5" height="10.5" rx="1" fill="#E50914" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.6" />
    <rect className="dz-k-lift" x="16" y="5" width="3.5" height="14.5" rx="1" fill="#F5B700" fillOpacity="0.35" stroke="#F5B700" strokeWidth="1.6" />
  </svg>
);

export const DZTopIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <g className="dz-k-tilt">
      <path d="M4 17L5.5 8L9.5 11.5L12 5.5L14.5 11.5L18.5 8L20 17H4Z" fill="#F5B700" fillOpacity="0.28" stroke="#F5B700" strokeWidth="1.75" strokeLinejoin="round" />
      <rect x="4.5" y="18.5" width="15" height="1.8" rx="0.9" fill="currentColor" />
    </g>
  </svg>
);

export const DZGoalsIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="8" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.75" />
    <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="1.6" opacity="0.75" />
    <circle className="dz-k-pulse" cx="12" cy="12" r="2" fill="#FF1E2D" />
  </svg>
);

export const DZActionsIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <path className="dz-k-tilt" d="M13 3.5L5.5 13.5H11.5L10.5 20.5L18.5 10.5H12.5L13 3.5Z" fill="#F5B700" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
  </svg>
);

export const DZStreamlabsIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <rect x="4.5" y="10.5" width="15" height="9" rx="2" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.75" />
    <path d="M12 10.5V19.5" stroke="#F5B700" strokeWidth="1.8" />
    <g className="dz-k-lift">
      <rect x="3.5" y="7" width="17" height="3.5" rx="1.2" fill="#E50914" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.75" />
      <path d="M12 7C10.5 4.2 8 4.2 8 5.7C8 7 12 7 12 7ZM12 7C13.5 4.2 16 4.2 16 5.7C16 7 12 7 12 7Z" stroke="#F5B700" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </svg>
);

export const DZTTSIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <path d="M4.5 9.5H8L13 5.5V18.5L8 14.5H4.5V9.5Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
    <path className="dz-k-pulse" d="M16 9A4.2 4.2 0 0 1 16 15M18.6 6.8A7.2 7.2 0 0 1 18.6 17.2" stroke="#F5B700" strokeWidth="1.75" strokeLinecap="round" />
  </svg>
);

export const DZCommentsIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <path d="M4.5 6.5C4.5 5.4 5.4 4.5 6.5 4.5H17.5C18.6 4.5 19.5 5.4 19.5 6.5V14.5C19.5 15.6 18.6 16.5 17.5 16.5H10L6 19.5V16.5H6.5C5.4 16.5 4.5 15.6 4.5 14.5V6.5Z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
    <g className="dz-k-lift">
      <circle cx="9" cy="10.5" r="1" fill="#F5B700" />
      <circle cx="12" cy="10.5" r="1" fill="#F5B700" />
      <circle cx="15" cy="10.5" r="1" fill="#F5B700" />
    </g>
  </svg>
);

export const DZBotChatIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <path className="dz-k-lift" d="M12 4.5V7.5" stroke="#F5B700" strokeWidth="1.75" strokeLinecap="round" />
    <circle className="dz-k-lift" cx="12" cy="4" r="1.2" fill="#F5B700" />
    <rect x="4.5" y="7.5" width="15" height="11.5" rx="3" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.75" />
    <circle cx="9.2" cy="13" r="1.2" fill="#38BDF8" />
    <circle cx="14.8" cy="13" r="1.2" fill="#38BDF8" />
  </svg>
);

export const DZMusicIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <g className="dz-k-tilt">
      <path d="M9.5 17V6.5L18.5 5V15.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="7.5" cy="17.2" r="2.2" fill="#F5B700" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="16.5" cy="15.7" r="2.2" fill="#E50914" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.7" />
    </g>
  </svg>
);

export const DZSupportersIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <g className="dz-k-lift">
      <path d="M7.5 5H16.5V10.5C16.5 13 14.5 15 12 15C9.5 15 7.5 13 7.5 10.5V5Z" fill="#F5B700" fillOpacity="0.26" stroke="currentColor" strokeWidth="1.75" />
      <path d="M7.5 7H5C5 9.8 5.8 11.2 7.5 11.2M16.5 7H19C19 9.8 18.2 11.2 16.5 11.2" stroke="#F5B700" strokeWidth="1.6" strokeLinecap="round" />
    </g>
    <path d="M12 15V19M8.5 19.2H15.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
  </svg>
);

export const DZSocialIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <path d="M8.5 11L15.5 7.5M8.5 13L15.5 16.5" stroke="currentColor" strokeWidth="1.6" />
    <circle cx="6.5" cy="12" r="2.3" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.75" />
    <circle className="dz-k-lift" cx="17.5" cy="6.5" r="2.3" fill="#F5B700" fillOpacity="0.35" stroke="#F5B700" strokeWidth="1.75" />
    <circle className="dz-k-lift" cx="17.5" cy="17.5" r="2.3" fill="#E50914" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.75" />
  </svg>
);

export const DZChallengesIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <rect className="dz-k-tilt" x="3.5" y="7.5" width="17" height="10" rx="4.5" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.75" />
    <path d="M8 10.8V14.2M6.3 12.5H9.7" stroke="#F5B700" strokeWidth="1.7" strokeLinecap="round" />
    <circle cx="15.5" cy="11.5" r="1" fill="#FF1E2D" />
    <circle cx="17.2" cy="13.5" r="1" fill="#38BDF8" />
  </svg>
);

export const DZLinkScenesIcon: React.FC<DZIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
    <rect className="dz-k-lift" x="4" y="4" width="7" height="7" rx="1.6" fill="#E50914" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.7" />
    <rect x="13" y="4" width="7" height="7" rx="1.6" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.7" />
    <rect x="4" y="13" width="7" height="7" rx="1.6" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.7" />
    <rect className="dz-k-lift" x="13" y="13" width="7" height="7" rx="1.6" fill="#F5B700" fillOpacity="0.3" stroke="#F5B700" strokeWidth="1.7" />
  </svg>
);

/**
 * Consistent Vector Category Icons (replaces raw OS emojis in Widget Library)
 */
export const DZCategoryIcon: React.FC<{ category: WidgetCategoryId; className?: string }> = ({
  category,
  className = 'w-3.5 h-3.5',
}) => {
  switch (category) {
    case 'alerts':
      return <DZStreamlabsIcon className={className} />;
    case 'leaderboards':
      return <DZTopIcon className={className} />;
    case 'gaming':
      return <DZChallengesIcon className={className} />;
    case 'battles':
      return <DZActionsIcon className={className} />;
    case 'goals':
      return <DZGoalsIcon className={className} />;
    case 'social':
      return <DZSocialIcon className={className} />;
    case 'chat':
      return <DZCommentsIcon className={className} />;
    case 'premium3d':
      return <DZLibraryIcon className={className} />;
    case 'streamInfo':
      return <DZLiveRoomIcon className={className} />;
    case 'interactive':
    default:
      return <DZLinkScenesIcon className={className} />;
  }
};

/**
 * Vector Emoji Badges (crisp SVG replacements for raw OS emojis in Overlays & Badges)
 */
export type VectorEmojiKind = 'coin' | 'crown' | 'heart' | 'rocket' | 'fire' | 'gem' | 'rose' | 'galaxy';

export const DZVectorEmoji: React.FC<{ kind: VectorEmojiKind; className?: string }> = ({
  kind,
  className = 'w-4 h-4 inline-block align-middle',
}) => {
  switch (kind) {
    case 'coin':
      return (
        <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="#F5B700" fillOpacity="0.28" stroke="#F5B700" strokeWidth="1.9" />
          <circle cx="12" cy="12" r="5.5" stroke="#FEF08A" strokeWidth="1.2" strokeDasharray="3 2" />
          <path d="M12 8.5V15.5M10 10.5H13.5M10.5 13.5H14" stroke="#FEF08A" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'crown':
      return <DZTopIcon className={className} />;
    case 'heart':
      return (
        <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
          <path className="dz-k-pulse" d="M12 20C12 20 4 14.5 4 9.2C4 6.5 6.1 4.5 8.6 4.5C10.2 4.5 11.4 5.3 12 6.4C12.6 5.3 13.8 4.5 15.4 4.5C17.9 4.5 20 6.5 20 9.2C20 14.5 12 20 12 20Z" fill="#FF1E2D" fillOpacity="0.35" stroke="#FF1E2D" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="8.6" cy="8.5" r="1.1" fill="#FDA4AF" />
        </svg>
      );
    case 'rocket':
      return (
        <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
          <path className="dz-k-lift" d="M14.5 4.5C17.5 4.5 19.5 6.5 19.5 9.5C19.5 12.5 14 17 11 17L7 13C7 10 11.5 4.5 14.5 4.5Z" fill="#38BDF8" fillOpacity="0.3" stroke="#38BDF8" strokeWidth="1.75" strokeLinejoin="round" />
          <circle cx="14.5" cy="9.5" r="1.4" fill="#E0F2FE" />
          <path d="M7 15.5L4.5 19.5L8.5 17" stroke="#F5B700" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'fire':
      return (
        <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
          <path className="dz-k-lift" d="M12.5 3C12.5 3 18 7.2 18 13C18 16.8 15.3 20 12 20C8.7 20 6 16.8 6 13C6 10.6 7.4 8.5 8.5 7.4C8.5 7.4 8.8 10 10.2 10.5C10.2 7.2 12.5 3 12.5 3Z" fill="#F97316" fillOpacity="0.3" stroke="#F97316" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M12 17.5C13.3 17.5 14.2 16.4 14.2 15C14.2 13.6 12.5 12.1 12.5 12.1C12.5 12.1 9.8 13.6 9.8 15C9.8 16.4 10.7 17.5 12 17.5Z" fill="#FACC15" />
        </svg>
      );
    case 'rose':
      return (
        <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
          <path d="M12 13V20.5M12 17.5C9.5 17.5 8 16 8 14.5" stroke="#22C55E" strokeWidth="1.75" strokeLinecap="round" />
          <path className="dz-k-pulse" d="M12 13C8.5 13 6.5 10.5 6.5 7.8C6.5 5.6 8.3 4.5 10 5.5C10.8 4 13.2 4 14 5.5C15.7 4.5 17.5 5.6 17.5 7.8C17.5 10.5 15.5 13 12 13Z" fill="#FB7185" fillOpacity="0.35" stroke="#F43F5E" strokeWidth="1.75" />
        </svg>
      );
    case 'galaxy':
      return (
        <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="5" fill="#A855F7" fillOpacity="0.35" stroke="#C084FC" strokeWidth="1.7" />
          <ellipse className="dz-k-tilt" cx="12" cy="12" rx="10" ry="3.8" transform="rotate(-24 12 12)" stroke="#38BDF8" strokeWidth="1.5" />
          <circle cx="18" cy="6" r="1.2" fill="#FDE047" />
        </svg>
      );
    case 'gem':
    default:
      return (
        <svg viewBox="0 0 24 24" className={`dz-k-icon ${className}`} fill="none" aria-hidden="true">
          <path className="dz-k-lift" d="M6.5 5H17.5L20.5 10L12 19.5L3.5 10L6.5 5Z" fill="#38BDF8" fillOpacity="0.28" stroke="#38BDF8" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M3.5 10H20.5M9 10L12 19.5L15 10" stroke="#BAE6FD" strokeWidth="1.3" />
        </svg>
      );
  }
};
