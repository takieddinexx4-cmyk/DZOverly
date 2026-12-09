import React, { useEffect, useState } from 'react';
import type { NormalizedUser } from './types';
import { avatarResolver, initialsFor } from './avatar';

export type AvatarShape = 'circle' | 'square' | 'rounded';

/** Real profile picture with initials fallback only when unavailable/broken. */
export const Avatar: React.FC<{
  user: NormalizedUser;
  size?: number;
  shape?: AvatarShape;
  ringColor?: string;
  className?: string;
}> = ({ user, size = 48, shape = 'circle', ringColor, className }) => {
  const resolved = avatarResolver.resolve(user);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [resolved.kind === 'image' ? resolved.url : '']);
  const radius = shape === 'circle' ? '50%' : shape === 'rounded' ? '28%' : '8%';
  const style: React.CSSProperties = {
    width: size, height: size, borderRadius: radius, flexShrink: 0,
    border: ringColor ? `2px solid ${ringColor}` : undefined,
    objectFit: 'cover',
  };
  if (resolved.kind === 'image' && !failed) {
    return (
      <img
        src={resolved.url}
        alt={user.displayName}
        style={style}
        className={className}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => { avatarResolver.invalidate(user); setFailed(true); }}
      />
    );
  }
  return (
    <div
      aria-label={user.displayName}
      style={{
        ...style, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'linear-gradient(135deg,#3f3f46,#18181b)', color: '#fff',
        fontWeight: 800, fontSize: size * 0.36, // proportional to avatar/frame, no fixed floor
      }}
      className={className}
    >
      {resolved.kind === 'initials' ? resolved.initials : initialsFor(user)}
    </div>
  );
};
