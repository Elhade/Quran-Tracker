import { LEVEL_LABEL, type Level } from '@/lib/revision/schedule';
import { LEVEL_STYLE } from '@/lib/revision/level-style';

export default function LevelBadge({ level }: { level: Level }) {
  const s = LEVEL_STYLE[level];
  return (
    <span className="px-2.5 py-0.5 rounded-full text-[12px] font-semibold" style={{ background: s.badgeBg, color: s.badgeText }}>
      {LEVEL_LABEL[level]}
    </span>
  );
}
