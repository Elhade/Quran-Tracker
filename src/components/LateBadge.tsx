import { Clock } from 'lucide-react';

/** Late for N days: amber at first, red once a week or more has passed (sober, never a full red screen). */
export default function LateBadge({ days, className = '' }: { days: number; className?: string }) {
  const severe = days >= 7;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] font-semibold whitespace-nowrap ${className}`}
      style={severe ? { background: '#fde1df', color: '#a31d1d' } : { background: '#fdeecb', color: '#8a5a00' }}
    >
      <Clock size={12} aria-hidden /> En retard de {days} j
    </span>
  );
}
