import { useEffect, useState } from 'react';
import { initials, withAlpha } from '../lib/utils';

interface AvatarProps {
  name: string;
  color: string;
  avatarUrl?: string | null;
  size?: number;
  muted?: boolean;
}

/** Round avatar with a ring in the account colour. Falls back to initials if the image is missing. */
export function Avatar({ name, color, avatarUrl, size = 44, muted = false }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [avatarUrl]);
  const showImage = !!avatarUrl && !failed;
  const ring = Math.max(2, Math.round(size / 24));

  return (
    <span
      className="relative inline-flex flex-shrink-0 items-center justify-center overflow-hidden rounded-full"
      style={{
        width: size,
        height: size,
        boxShadow: `0 0 0 ${ring}px ${withAlpha(color, muted ? 0.45 : 0.9)}`,
        margin: ring,
        background: withAlpha(color, 0.12),
        color,
        fontSize: Math.round(size * 0.34),
        fontWeight: 600,
        letterSpacing: '0.02em',
      }}
    >
      {showImage ? (
        <img src={avatarUrl!} alt={name} className="h-full w-full object-cover" onError={() => setFailed(true)} draggable={false} />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
    </span>
  );
}
