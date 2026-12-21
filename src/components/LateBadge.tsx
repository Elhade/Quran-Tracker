import { Clock } from 'lucide-react';

/** Late for N days: `late` tones at first, `danger` once a week or more has passed (never the colours of a level badge). */
export default function LateBadge({ days, planned, className = '' }: { days: number; /** where the block is planned: « prévue le 22/12 » */ planned?: string; className?: string }) {
  const severe = days >= 7;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] font-semibold whitespace-nowrap ${severe ? 'bg-danger-tint text-danger' : 'bg-late-tint text-late'} ${className}`}
    >
      <Clock size={12} aria-hidden /> En retard de {days} j{planned && ` · ${planned}`}
    </span>
  );
}
