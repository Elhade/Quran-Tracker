'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Pencil, GripVertical, Plus, ArrowRight } from 'lucide-react';
import LateBadge from '@/components/LateBadge';
import { useRevisionStore } from '@/store/useRevisionStore';
import {
  LEVELS, LEVEL_LABEL, verseLabel, placementConflict, mergeCandidate, fmtQty, levelLoads, frequencyLabel, formatFull, getSurah, lastRevision, scopeLabel, pagesLabel, bundleTitle, bundleMembers, itemPages, compactUnits,
  todayISO, diffDays, relativeDays, type Level, type RevisionItem,
} from '@/lib/revision/schedule';
import { LEVEL_STYLE } from '@/lib/revision/level-style';

interface Props {
  items: RevisionItem[];
  onEdit: (item: RevisionItem) => void;
  onAdd: (level: Level) => void;
  /** max cards shown per level; the rest is behind a link to /sourates */
  limit?: number;
}

export default function LevelsBoard({ items, onEdit, onAdd, limit }: Props) {
  const { levelDays, setLevel, mergeInto } = useRevisionStore();
  const [filter, setFilter] = useState<Level>('nouveau');
  const [over, setOver] = useState<Level | null>(null);
  const loads = levelLoads(items, levelDays);

  const today = todayISO();
  const LATE_DOT = 'rgb(var(--qt-late))';
  const lateBy = (due: string) => Math.max(0, diffDays(due, today));

  // parts of a cut-up block are shown as one card with a gauge
  const entries = (list: RevisionItem[]) => {
    const seen = new Set<string>();
    return list.flatMap((i) => {
      if (i.bundleId) {
        if (seen.has(i.bundleId)) return [];
        seen.add(i.bundleId);
        return [{ item: i, parts: list.filter((p) => p.bundleId === i.bundleId) }];
      }
      if (!i.groupId) return [{ item: i, parts: [i] }];
      if (seen.has(i.groupId)) return [];
      seen.add(i.groupId);
      return [{ item: i, parts: list.filter((p) => p.groupId === i.groupId) }];
    });
  };

  // a juz / hizb spanning several surahs: one card, expandable to its surahs
  const bundleCard = ({ item, parts }: { item: RevisionItem; parts: RevisionItem[] }) => {
    const sorted = [...parts].sort((x, y) => x.surahNumber - y.surahNumber);
    const last = parts.map(lastRevision).filter((d): d is string => !!d).sort().slice(-1)[0] ?? null;
    const doneToday = (p: RevisionItem) => p.history.includes(today);
    const color = (p: RevisionItem) => (doneToday(p) ? 'rgb(var(--qt-brand))' : p.due < today ? LATE_DOT : p.due === today ? 'rgb(var(--qt-gold-ink))' : 'rgb(var(--qt-line))');
    const due = [...sorted].filter((p) => !doneToday(p)).map((p) => p.due).sort()[0];
    const nextTxt = due ? (due < today ? <LateBadge days={lateBy(due)} /> : due === today ? 'Aujourd’hui' : relativeDays(diffDays(today, due))) : 'Terminé pour aujourd’hui';
    const compact = compactUnits(item);
    const names = sorted.length <= 3 ? sorted.map((p) => getSurah(p.surahNumber)?.name).join(' · ') : `${sorted.length} sourates`;
    // big bundle: one gauge per hizb (or rub'), no surah names
    const subs = compact?.map((u) => {
      const ms = sorted.filter((p) => u.surahs.includes(p.surahNumber));
      const done = ms.length > 0 && ms.every(doneToday);
      const dueNow = !done && ms.some((p) => !doneToday(p) && p.due <= today);
      const isLate = !done && ms.some((p) => !doneToday(p) && p.due < today);
      return { label: u.label, count: u.surahs.length, color: done ? 'rgb(var(--qt-brand))' : isLate ? LATE_DOT : dueNow ? 'rgb(var(--qt-gold-ink))' : 'rgb(var(--qt-line))', done };
    });
    return (
      <div
        key={item.bundleId}
        draggable
        onDragStart={(e) => e.dataTransfer.setData('text/plain', item.id)}
        className="flex items-center gap-2 bg-surface rounded-2xl border border-line-soft px-3 py-3 shadow-card cursor-grab"
      >
        <GripVertical size={16} className="text-ink-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-[15px] truncate">{bundleTitle(item)}</div>
          <div className="text-[13px] text-ink-3 truncate">{names}</div>
          <details className="mt-2 group">
            <summary className="list-none cursor-pointer">
              <div className="flex gap-0.5">
                {subs
                  ? subs.map((u) => <span key={u.label} className="h-1.5 flex-1 rounded-full" style={{ background: u.color }} />)
                  : sorted.map((p) => <span key={p.id} className="h-1.5 rounded-full" style={{ flex: itemPages(p), background: color(p) }} />)}
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[12px]">
                <span className="font-medium text-ink">{nextTxt}</span>
                <span className="text-ink-4 group-open:rotate-180 transition-transform">▾</span>
              </div>
            </summary>
            <ul className="mt-1 space-y-1 text-[12px]">
              {subs ? subs.map((u) => (
                <li key={u.label} className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ background: u.color }} />
                  <span className="font-medium text-ink">{u.label}</span>
                  <span className="text-ink-3">{u.count} sourate{u.count > 1 ? 's' : ''}</span>
                  <span className="ml-auto text-ink-3">{u.done ? 'lue' : ''}</span>
                </li>
              )) : sorted.map((p) => (
                <li key={p.id} className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ background: color(p) }} />
                  <span className="font-medium text-ink">{getSurah(p.surahNumber)?.name}</span>
                  <span className="text-ink-3">{verseLabel(p)}</span>
                  <span className="ml-auto text-ink-3">{doneToday(p) ? 'lue' : ''}</span>
                </li>
              ))}
            </ul>
          </details>
          {last && <div className="text-[12px] text-ink-3 mt-1.5">Dernière lecture : {formatFull(last)}</div>}
        </div>
        <button onClick={() => onEdit(item)} aria-label="Modifier" className="shrink-0 w-9 h-9 rounded-xl border border-line bg-surface flex items-center justify-center">
          <Pencil size={15} />
        </button>
      </div>
    );
  };

  const card = ({ item, parts }: { item: RevisionItem; parts: RevisionItem[] }) => {
    if (item.bundleId) return bundleCard({ item, parts });
    const surah = getSurah(item.surahNumber);
    const last = parts.map(lastRevision).filter((d): d is string => !!d).sort().slice(-1)[0] ?? null;
    const grouped = parts.length > 1 || !!item.groupId;
    const scope = grouped && item.origin ? { ...item, ...item.origin, groupId: undefined } : item;
    // a whole surah shows its page count only; partial blocks show their portion (verses · pages)
    const label = scope.split === 'sourate' ? pagesLabel(scope) : scopeLabel(scope);
    return (
      <div
        key={item.groupId ?? item.id}
        draggable
        onDragStart={(e) => e.dataTransfer.setData('text/plain', item.id)}
        className="flex items-center gap-2 bg-surface rounded-2xl border border-line-soft px-3 py-3 shadow-card cursor-grab"
      >
        <GripVertical size={16} className="text-ink-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-[15px] truncate">{surah?.name ?? `Sourate ${item.surahNumber}`}</div>
          {label && <div className="text-[13px] text-ink-3">{label}</div>}
          {!grouped && !item.history.includes(today) && item.due < today && <div className="mt-1"><LateBadge days={lateBy(item.due)} /></div>}
          {grouped && (() => {
            const sorted = [...parts].sort((x, y) => (x.partIndex ?? 0) - (y.partIndex ?? 0));
            const doneToday = (p: RevisionItem) => p.history.includes(today);
            const color = (p: RevisionItem) => (doneToday(p) ? 'rgb(var(--qt-brand))' : p.due < today ? LATE_DOT : p.due === today ? 'rgb(var(--qt-gold-ink))' : 'rgb(var(--qt-line))');
            const when = (p: RevisionItem) => (doneToday(p) ? 'lue' : p.due < today ? `en retard de ${lateBy(p.due)} j` : p.due === today ? 'aujourd’hui' : relativeDays(diffDays(today, p.due)));
            const next = sorted.find((p) => !doneToday(p) && p.due <= today) ?? [...sorted].filter((p) => !doneToday(p)).sort((x, y) => x.due.localeCompare(y.due))[0];
            const nextTxt = next
              ? <>{next.due < today ? <LateBadge days={lateBy(next.due)} /> : when(next)} · partie {next.partIndex}/{parts.length}</>
              : 'Terminé pour aujourd’hui';
            return (
              <details className="mt-2 group">
                <summary className="list-none cursor-pointer">
                  <div className="flex gap-0.5">
                    {sorted.map((p) => <span key={p.id} className="h-1.5 flex-1 rounded-full" style={{ background: color(p) }} />)}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[12px]">
                    <span className="font-medium text-ink first-letter:uppercase">{nextTxt}</span>
                    <span className="text-ink-4 group-open:rotate-180 transition-transform">▾</span>
                  </div>
                </summary>
                <ul className="mt-1 space-y-1 text-[12px]">
                  {sorted.map((p) => (
                    <li key={p.id} className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: color(p) }} />
                      <span className="text-ink">{verseLabel(p)}</span>
                      <span className="ml-auto text-ink-3">{when(p)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            );
          })()}
          {last && <div className="text-[12px] text-ink-3 mt-1.5">Dernière lecture : {formatFull(last)}</div>}
        </div>
        <button onClick={() => onEdit(item)} aria-label="Modifier" className="shrink-0 w-9 h-9 rounded-xl border border-line bg-surface flex items-center justify-center">
          <Pencil size={15} />
        </button>
      </div>
    );
  };

  const column = (level: Level, hiddenOnMobile: boolean) => {
    const s = LEVEL_STYLE[level];
    const list = items.filter((i) => i.level === level);
    const all = entries(list);
    const shown = limit ? all.slice(0, limit) : all;
    const hidden = all.length - shown.length;
    return (
      <div
        key={level}
        onDragOver={(e) => { e.preventDefault(); setOver(level); }}
        onDragLeave={() => setOver(null)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(null);
          const id = e.dataTransfer.getData('text/plain');
          if (!id) return;
          const moved = items.find((i) => i.id === id);
          const scope = moved && (moved.origin ? { ...moved, ...moved.origin } : moved);
          const members = bundleMembers(items, id);
          const why = moved && moved.level !== level
            ? (moved.bundleId
              ? members.map((m) => placementConflict(items, { ...m, level }, m.id)).find(Boolean) ?? null
              : scope ? placementConflict(items, { ...scope, level }, id) : null)
            : null;
          if (!why) { setLevel(id, level); return; }
          const target = moved?.bundleId ? null : mergeCandidate(items, id, level);
          if (target && moved) {
            const name = getSurah(moved.surahNumber)?.name ?? '';
            if (window.confirm(`${name} est déjà dans « ${LEVEL_LABEL[level]} ». Regrouper les deux blocs en un seul dans ce tableau ?`)) mergeInto(id, target.id);
          } else window.alert(why);
        }}
        className={`rounded-2xl border p-3 ${hiddenOnMobile ? 'hidden lg:block' : ''}`}
        style={{ background: s.colBg, borderColor: over === level ? s.dot : s.colBorder }}
      >
        <div className="flex items-center gap-2 mb-3 px-1">
          <span className="w-3 h-3 rounded-full" style={{ background: s.dot }} />
          <span className="font-bold text-[16px]">{LEVEL_LABEL[level]}</span>
          <span className="px-2.5 py-0.5 rounded-full text-[12px] font-medium" style={{ background: s.badgeBg, color: s.badgeText }}>
            {frequencyLabel(levelDays[level])}
          </span>
          <span className="ml-auto text-[12px] font-semibold rounded-full bg-sunken px-2 py-0.5">{all.length}</span>
        </div>
        <p className="text-[12px] text-ink-3 px-1 -mt-1.5 mb-3">
          {fmtQty(loads.find((l) => l.level === level)!.hizb)} hizb · cycle {levelDays[level]} j · <b>{fmtQty(loads.find((l) => l.level === level)!.perDay)} hizb/jour</b>
        </p>
        <div className="space-y-2.5">
          {shown.map(card)}
          {hidden > 0 && (
            <Link href="/sourates" className="flex items-center justify-center gap-1.5 py-2 text-[13px] font-semibold rounded-xl bg-surface/70 border border-line-soft hover:bg-surface" style={{ color: s.badgeText }}>
              Voir les {hidden} autre{hidden > 1 ? 's' : ''} <ArrowRight size={14} />
            </Link>
          )}
          {list.length === 0 && <p className="text-[13px] text-ink-3 text-center py-5">Aucune sourate</p>}
          <button onClick={() => onAdd(level)} className="w-full flex items-center justify-center gap-1.5 py-2 text-[13px] font-medium text-ink-3 rounded-xl border border-dashed border-line">
            <Plus size={14} /> Ajouter
          </button>
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* mobile: chip filter, one column at a time */}
      <div className="lg:hidden flex gap-2 mb-3">
        {LEVELS.map((l) => {
          const s = LEVEL_STYLE[l];
          const on = filter === l;
          return (
            <button
              key={l}
              onClick={() => setFilter(l)}
              className="flex-1 px-2 py-2 rounded-xl border text-[13px] font-semibold"
              style={{ background: on ? s.badgeBg : 'rgb(var(--qt-surface))', color: on ? s.badgeText : 'rgb(var(--qt-ink-2))', borderColor: on ? s.dot : 'rgb(var(--qt-line))' }}
            >
              {LEVEL_LABEL[l]} <span className="opacity-70">{items.filter((i) => i.level === l).length}</span>
            </button>
          );
        })}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {LEVELS.map((l) => column(l, l !== filter))}
      </div>
    </div>
  );
}
