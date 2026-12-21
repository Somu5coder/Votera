import { useState } from 'react';

interface AvatarProps {
  src: string | null | undefined;
  name: string;
  accentColor: string;
  size?: 'sm' | 'md' | 'lg';
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Avatar({
  src,
  name,
  accentColor,
  size = 'md',
}: AvatarProps) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'h-9 w-9 text-xs'
      : size === 'lg'
        ? 'h-16 w-16 text-lg'
        : 'h-12 w-12 text-sm';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dims} shrink-0 rounded-full bg-slate-100 object-cover object-top ring-1 ring-slate-200/80 dark:bg-slate-800 dark:ring-slate-700`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      style={{
        backgroundColor: `${accentColor}22`,
        color: accentColor,
      }}
      className={`${dims} flex shrink-0 items-center justify-center rounded-full font-display font-bold tracking-tight ring-1 ring-slate-200/60 dark:ring-slate-700`}
    >
      {getInitials(name)}
    </div>
  );
}
