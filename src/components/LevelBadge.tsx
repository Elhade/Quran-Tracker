import { LEVEL_LABEL, LEVEL_STYLE, type Level } from '@/lib/revision/schedule';

export default function LevelBadge({ level }: { level: Level }) {
  const s = LEVEL_STYLE[level];
  return (
    <span className="px-2.5 py-0.5 rounded-full text-[12px] font-semibold" style={{ background: s.badgeBg, color: s.badgeText }}>
      {LEVEL_LABEL[level]}
    </span>
  );
}
