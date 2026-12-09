import React from 'react';
import { LibraryWidgetDef, LibraryWidgetSettings, SimEventState } from '../types';
import { IceDragonFollowAlert } from '../flagship/IceDragonFollowAlert';
import { RoyalGoldGiftAlert } from '../flagship/RoyalGoldGiftAlert';
import { FantasyCastleWelcomeAlert } from '../flagship/FantasyCastleWelcomeAlert';
import { RoyalThroneVipAlert } from '../flagship/RoyalThroneVipAlert';
import { DiamondPodiumTopSupporters } from '../flagship/DiamondPodiumTopSupporters';
import { LiveRankingBars } from '../flagship/LiveRankingBars';
import { GiftGoal } from '../flagship/GiftGoal';
import { HeartMeGoal } from '../flagship/HeartMeGoal';
import { TotalFollowersCounter } from '../flagship/TotalFollowersCounter';
import { SocialAccountsCard } from '../flagship/SocialAccountsCard';
import { LiveTimer } from '../flagship/LiveTimer';
import { CommentHighlight } from '../flagship/CommentHighlight';
import { GamingHud } from '../flagship/GamingHud';
import { PhoenixJoinAlert } from '../flagship/PhoenixJoinAlert';
import { RoyalGoldMemberAlert } from '../flagship/RoyalGoldMemberAlert';
import { PinkLoveFollowerAlert } from '../flagship/PinkLoveFollowerAlert';
import { LikeAlert } from '../flagship/LikeAlert';

interface WidgetRendererProps {
  widget: LibraryWidgetDef;
  settings: LibraryWidgetSettings;
  sim?: SimEventState;
  compact?: boolean;
}

const DEFAULT_SIM: SimEventState = {
  pulseKey: 0,
  lastUser: '',
  lastMessage: '',
  valueDelta: 0,
  teamADelta: 0,
  teamBDelta: 0,
  paused: false,
};

/**
 * Flagship dispatch only. The old generic category renderer (flat code-drawn
 * templates) was deleted in the 2026-12-09 purge; every widget here is a
 * hand-designed artwork component added one-by-one (DZ-01, DZ-02, ...).
 */
export const WidgetRenderer: React.FC<WidgetRendererProps> = ({
  widget,
  settings,
  sim = DEFAULT_SIM,
  compact = false,
}) => {
  switch (widget.id) {
    case 'dz01-ice-dragon-follow':
      return (
        <IceDragonFollowAlert
          key={`${widget.id}-${sim.pulseKey}`}
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz02-royal-gold-gift':
      return (
        <RoyalGoldGiftAlert
          key={`${widget.id}-${sim.pulseKey}`}
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz03-fantasy-castle-welcome':
      return (
        <FantasyCastleWelcomeAlert
          key={`${widget.id}-${sim.pulseKey}`}
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz04-royal-throne-vip':
      return (
        <RoyalThroneVipAlert
          key={`${widget.id}-${sim.pulseKey}`}
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz05-diamond-podium-top-supporters':
      // No pulseKey remount: leaderboard slots transition smoothly
      // (entrant rise / champion change) instead of flickering.
      return (
        <DiamondPodiumTopSupporters
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz06-live-ranking-bars':
      // No pulseKey remount: rows FLIP-swap ranks smoothly, no flicker.
      return (
        <LiveRankingBars
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz07-gift-goal':
      // No pulseKey remount: fill/count/percent transition to the new
      // real total smoothly instead of flickering.
      return (
        <GiftGoal
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz08-heart-me-goal':
      // No pulseKey remount: fill/count/percent and contributor slots
      // transition to the new real totals smoothly instead of flickering.
      return (
        <HeartMeGoal
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz09-total-followers':
      // No pulseKey remount: the total counts up to the new real value
      // and wings/star react in place instead of flickering.
      return (
        <TotalFollowersCounter
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz10-social-accounts-card':
      // No pulseKey remount: accounts rotate/flip in place on the 4s beat.
      return (
        <SocialAccountsCard
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz11-live-timer':
      // No pulseKey remount: the elapsed timer must never reset on events.
      return (
        <LiveTimer
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz12-comment-highlight':
      // No pulseKey remount: the bubble floats continuously and the
      // typing reveal restarts only for a genuinely new comment.
      return (
        <CommentHighlight
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz13-gaming-hud':
      // No pulseKey remount: the HUD beat/identity stay continuous,
      // real events pulse the headphones in place.
      return (
        <GamingHud
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz14-phoenix-join':
      return (
        <PhoenixJoinAlert
          key={`${widget.id}-${sim.pulseKey}`}
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz15-royal-gold-member':
      return (
        <RoyalGoldMemberAlert
          key={`${widget.id}-${sim.pulseKey}`}
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz16-pink-love-follower':
      return (
        <PinkLoveFollowerAlert
          key={`${widget.id}-${sim.pulseKey}`}
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    case 'dz17-like-alert':
      return (
        <LikeAlert
          key={`${widget.id}-${sim.pulseKey}`}
          settings={settings}
          sim={sim}
          compact={compact}
        />
      );
    default:
      // Graceful fallback for stale saved ids / old OBS links: never crash,
      // never pretend an old design still exists.
      return (
        <div className="relative w-full max-w-[380px] rounded-2xl border border-white/15 bg-black/70 px-4 py-3 text-center">
          <div className="text-xs font-bold text-zinc-200">قيد إعادة البناء في سلسلة DZ الجديدة</div>
          <div className="mt-0.5 text-[11px] text-zinc-400">
            Being rebuilt in the new DZ series — this old design was removed.
          </div>
        </div>
      );
  }
};
