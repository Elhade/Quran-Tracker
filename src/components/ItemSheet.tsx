'use client';
import { useEffect, useMemo, useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { SURAHS, unitSurahs } from '@/data/quran/quran-structure';
import { useRevisionStore } from '@/store/useRevisionStore';
import {
  LEVELS, LEVEL_LABEL, verseLabel, placementConflict, mergeTargetFor, pageRange, unionScope, LEVEL_STYLE, SPLITS, PART_COUNT, RANGE_SPLITS, rangeBounds,
  bundleMembers, bundleTitle, getSurah, compactUnits,
  type Level, type Split, type RevisionItem,
} from '@/lib/revision/schedule';
import { GREEN, GOLD } from './AppShell';

interface Props {
  open: boolean;
  item: RevisionItem | null; // null = add
  defaultLevel?: Level;
  onClose: () => void;
}

type Kind = 'sourate' | 'juz';
type JuzMode = 'all' | 'hizb';

// découpages proposés pour une sourate (juz / hizb / rub' passent par le mode « Juz »)
const SURAH_SPLITS: Split[] = ['sourate', 'page', 'verset', 'moitie', 'tiers', 'quart'];
const SPLIT_LABEL = (s: Split) => (s === 'sourate' ? 'Tout' : SPLITS.find((x) => x.key === s)?.label ?? s);

const surahLabel = (n: number) => getSurah(n)?.name ?? `Sourate ${n}`;
const JUZ_NUMBERS = Array.from({ length: 30 }, (_, i) => i + 1);

export default function ItemSheet({ open, item, defaultLevel = 'nouveau', onClose }: Props) {
  const { items, addItem, addBundle, updateItem, removeItem, setLevel: setItemLevel, mergeInto } = useRevisionStore();
  const [kind, setKind] = useState<Kind>('sourate');
  const [surah, setSurah] = useState(1);
  const [level, setLevel] = useState<Level>('nouveau');
  const [split, setSplit] = useState<Split>('sourate');
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(1);
  const [part, setPart] = useState(1);
  const [juz, setJuz] = useState(1);
  const [juzMode, setJuzMode] = useState<JuzMode>('all');
  const [hizbSel, setHizbSel] = useState<1 | 2>(1);

  // a bundle (juz/hizb spanning surahs) can only change level or be deleted: its scope is fixed
  const bundleLocked = !!item?.bundleId;

  useEffect(() => {
    if (!open) return;
    // a block cut into parts is edited as the single block the user chose
    const base = item ? (item.origin ? { ...item, ...item.origin } : item) : null;
    setLevel(base?.level ?? defaultLevel);
    if (base?.bundleId) {
      setKind('juz');
      const isHizb = base.split === 'hizb';
      const unit = base.from ?? 1;
      setJuzMode(isHizb ? 'hizb' : 'all');
      setJuz(isHizb ? Math.ceil(unit / 2) : unit);
      setHizbSel(isHizb && unit % 2 === 0 ? 2 : 1);
      return;
    }
    setKind('sourate');
    setJuzMode('all'); setJuz(1); setHizbSel(1);
    setSurah(base?.surahNumber ?? 1);
    setSplit(base?.split ?? 'sourate');
    const [lo, hi] = rangeBounds(base?.split ?? 'sourate', base?.surahNumber ?? 1);
    setFrom(base?.from ?? lo);
    setTo(base?.to ?? hi);
    setPart(base?.part ?? 1);
  }, [open, item, defaultLevel]);

  // ---- juz mode: the unit and the surahs it is made of ----
  const unit: 'juz' | 'hizb' = juzMode === 'hizb' ? 'hizb' : 'juz';
  const unitNumber = juzMode === 'hizb' ? (juz - 1) * 2 + hizbSel : juz;
  const segments = useMemo(
    () => unitSurahs(unit, unitNumber).map((u) => {
      const [p0, p1] = pageRange({ surahNumber: u.surahNumber, split: unit, from: unitNumber, to: unitNumber });
      return { ...u, p0, p1, pages: p1 - p0 + 1 };
    }),
    [unit, unitNumber]
  );
  const compact = useMemo(() => compactUnits({ split: unit, from: unitNumber, to: unitNumber }), [unit, unitNumber]);
  const juzSegments = (u: 'juz' | 'hizb', n: number) => unitSurahs(u, n);

  if (!open) return null;

  // ---- sourate mode ----
  const [min, max] = rangeBounds(split, surah);
  const isRange = RANGE_SPLITS.includes(split);
  const parts = PART_COUNT[split];
  const clamp = (n: number) => Math.min(max, Math.max(min, Number.isFinite(n) ? n : min));
  // an old block cut by juz / hizb / rub' stays editable
  const splitOptions: Split[] = SURAH_SPLITS.includes(split) ? SURAH_SPLITS : [...SURAH_SPLITS, split];

  const changeSplit = (s: Split) => {
    setSplit(s);
    const [lo, hi] = rangeBounds(s, surah);
    setFrom(lo); setTo(hi); setPart(1);
  };
  const changeSurah = (n: number) => {
    setSurah(n);
    const [lo, hi] = rangeBounds(split, n);
    setFrom(lo); setTo(hi);
  };

  const f0 = clamp(from);
  const t0 = Math.max(f0, clamp(to));
  const draft = { surahNumber: surah, level, split, from: isRange ? f0 : undefined, to: isRange ? t0 : undefined, part: parts ? part : undefined };
  const preview = verseLabel(draft);

  // ---- conflicts ----
  let conflict: string | null = null;
  let mergeTarget: RevisionItem | null = null;
  if (kind === 'sourate') {
    conflict = placementConflict(items, draft, item?.id);
    mergeTarget = conflict ? mergeTargetFor(items, draft, item?.id) : null;
  } else {
    const segs = bundleLocked ? bundleMembers(items, item!.id) : segments.map((s) => ({ id: undefined as string | undefined, surahNumber: s.surahNumber }));
    for (const s of segs) {
      const [sp, from_, to_] = bundleLocked ? [item!.split, item!.from, item!.to] : [unit, unitNumber, unitNumber];
      const why = placementConflict(items, { surahNumber: s.surahNumber, level, split: sp as Split, from: from_, to: to_, bundleId: item?.bundleId ?? 'new' }, s.id);
      if (why) { conflict = why; break; }
    }
  }

  // regroup the block being entered with the one of the same surah already in this board
  const regroup = () => {
    if (!mergeTarget) return;
    if (item) {
      updateItem(item.id, { ...draft });
      mergeInto(item.id.replace(/-p\d+$/, ''), mergeTarget.id);
    } else {
      const base = mergeTarget.origin ? { ...mergeTarget, ...mergeTarget.origin } : mergeTarget;
      updateItem(mergeTarget.id, { ...unionScope(surah, pageRange(draft), pageRange(base)), part: undefined });
    }
    onClose();
  };

  const save = () => {
    if (conflict) return;
    if (kind === 'juz') {
      if (item && bundleLocked) {
        if (level !== item.level) setItemLevel(item.id, level);
      } else {
        addBundle(segments.map((s) => ({ surahNumber: s.surahNumber, level, split: unit, from: unitNumber, to: unitNumber })));
      }
      onClose();
      return;
    }
    const f = clamp(from);
    const t = Math.max(f, clamp(to));
    const data = {
      surahNumber: surah, level, split,
      from: isRange ? f : undefined,
      to: isRange ? t : undefined,
      part: parts ? part : undefined,
    };
    if (item) updateItem(item.id, data); else addItem(data);
    onClose();
  };

  const chip = (on: boolean) =>
    `px-3 py-2.5 rounded-xl border text-[14px] font-medium transition-colors ${on ? 'text-white' : 'bg-white text-[#2b3643] border-[#e1ddd3]'}`;
  const on = (v: boolean) => (v ? { background: GREEN, borderColor: GREEN } : undefined);
  const SEG_COLORS = [GREEN, GOLD, '#5b8a72', '#c9a24a'];

  const juzLabel = (n: number) => {
    const s = juzSegments('juz', n);
    const names = s.length <= 3 ? s.map((x) => surahLabel(x.surahNumber)).join(' + ') : `${s.length} sourates`;
    return `Juz ${n} · ${names}`;
  };

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="absolute bottom-0 inset-x-0 max-h-[92vh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-7 shadow-2xl lg:bottom-auto lg:top-1/2 lg:left-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2 lg:w-[480px] lg:rounded-3xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[20px] font-bold">{item ? 'Configurer la révision' : 'Ajouter à réviser'}</h2>
          <button onClick={onClose} aria-label="Fermer"><X size={22} /></button>
        </div>

        {/* 1. Sourate ou Juz */}
        {!item && (
          <div className="grid grid-cols-2 gap-1 p-1 mb-4 rounded-2xl bg-[#f1eee6]">
            {(['sourate', 'juz'] as Kind[]).map((k) => (
              <button
                key={k}
                onClick={() => setKind(k)}
                className={`py-2.5 rounded-xl text-[15px] font-semibold transition-colors ${kind === k ? 'bg-white shadow-sm text-[#1b2430]' : 'text-[#6b7683]'}`}
              >
                {k === 'sourate' ? 'Sourate' : 'Juz'}
              </button>
            ))}
          </div>
        )}

        {kind === 'sourate' ? (
          <>
            <label className="block text-[14px] font-semibold mb-1.5">Sourate</label>
            <select
              value={surah}
              onChange={(e) => changeSurah(Number(e.target.value))}
              className="w-full mb-4 px-3 py-3 rounded-xl border border-[#e1ddd3] bg-white text-[15px]"
            >
              {SURAHS.map((s) => (
                <option key={s.number} value={s.number}>{s.number}. {s.name} · {s.pageEnd - s.pageStart + 1} p</option>
              ))}
            </select>

            {/* 2. Découpage */}
            <div className="text-[14px] font-semibold mb-1.5">Découpage</div>
            <div className="grid grid-cols-3 gap-2 mb-4">
              {splitOptions.map((key) => (
                <button key={key} onClick={() => changeSplit(key)} className={chip(split === key)} style={on(split === key)}>
                  {SPLIT_LABEL(key)}
                </button>
              ))}
            </div>

            {isRange && (
              <div className="flex items-center gap-3 mb-4">
                <label className="flex-1 text-[13px] text-[#6b7683]">De
                  <input type="number" min={min} max={max} value={from} onChange={(e) => setFrom(Number(e.target.value))} className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[#e1ddd3] text-[15px] text-[#1b2430]" />
                </label>
                <label className="flex-1 text-[13px] text-[#6b7683]">À
                  <input type="number" min={min} max={max} value={to} onChange={(e) => setTo(Number(e.target.value))} className="mt-1 w-full px-3 py-2.5 rounded-xl border border-[#e1ddd3] text-[15px] text-[#1b2430]" />
                </label>
              </div>
            )}

            {parts && (
              <div className="flex gap-2 mb-4">
                {Array.from({ length: parts }, (_, i) => i + 1).map((p) => (
                  <button key={p} onClick={() => setPart(p)} className={`flex-1 ${chip(part === p)}`} style={on(part === p)}>
                    Partie {p}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <label className="block text-[14px] font-semibold mb-1.5">Juz</label>
            <select
              value={juz}
              disabled={bundleLocked}
              onChange={(e) => { setJuz(Number(e.target.value)); }}
              className="w-full mb-3 px-3 py-3 rounded-xl border border-[#e1ddd3] bg-white text-[15px] disabled:opacity-60"
            >
              {JUZ_NUMBERS.map((n) => <option key={n} value={n}>{juzLabel(n)}</option>)}
            </select>

            {/* ce que contient le juz */}
            <div className="mb-4 rounded-2xl border border-[#e1ddd3] bg-[#faf8f3] p-3">
              <div className="text-[12px] font-semibold uppercase tracking-wide text-[#8a939e] mb-2">
                {juzMode === 'hizb' ? `Hizb ${unitNumber} · Juz ${juz}` : `Juz ${juz}`} contient
              </div>
              {compact ? (
                // many surahs: one gauge per hizb (or rub'), no surah names
                <div className="mb-1 space-y-2">
                  <div className="flex h-2.5 gap-0.5">
                    {compact.map((u, k) => <span key={u.label} className="flex-1 rounded-full" style={{ background: SEG_COLORS[k % 2] }} />)}
                  </div>
                  <ul className="space-y-1.5">
                    {compact.map((u, k) => (
                      <li key={u.label} className="flex items-center gap-2 text-[14px]">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: SEG_COLORS[k % 2] }} />
                        <span className="font-semibold">{u.label}</span>
                        <span className="text-[#6b7683]">{u.surahs.length} sourate{u.surahs.length > 1 ? 's' : ''}</span>
                        <span className="ml-auto text-[12px] text-[#8a939e]">{u.pages} p</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <>
                  <div className="flex h-2.5 gap-0.5 mb-3">
                    {segments.map((s, k) => (
                      <span key={s.surahNumber} className="rounded-full" style={{ flex: s.pages, minWidth: 6, background: SEG_COLORS[k % SEG_COLORS.length] }} />
                    ))}
                  </div>
                  <ul className="space-y-1.5">
                    {segments.map((s, k) => {
                      const total = getSurah(s.surahNumber)?.verseCount ?? s.toAyah;
                      const whole = s.fromAyah === 1 && s.toAyah === total;
                      return (
                        <li key={s.surahNumber} className="flex items-center gap-2 text-[14px]">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: SEG_COLORS[k % SEG_COLORS.length] }} />
                          <span className="font-semibold">{surahLabel(s.surahNumber)}</span>
                          <span className="text-[#6b7683]">{whole ? 'entière' : `v. ${s.fromAyah} – ${s.toAyah}`}</span>
                          <span className="ml-auto text-[12px] text-[#8a939e]">{s.pages} p</span>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
              <div className="mt-2 pt-2 border-t border-[#e8e4da] text-[12px] text-[#6b7683]">
                p. {segments[0]?.p0} → {segments[segments.length - 1]?.p1} · {segments.length} sourate{segments.length > 1 ? 's' : ''}
              </div>
            </div>

            {/* 2. Découpage */}
            <div className="text-[14px] font-semibold mb-1.5">Découpage</div>
            <div className="grid grid-cols-2 gap-2 mb-3">
              {(['all', 'hizb'] as JuzMode[]).map((m) => (
                <button key={m} disabled={bundleLocked} onClick={() => setJuzMode(m)} className={`${chip(juzMode === m)} disabled:opacity-60`} style={on(juzMode === m)}>
                  {m === 'all' ? 'Tout le juz' : 'Hizb'}
                </button>
              ))}
            </div>
            {juzMode === 'hizb' && (
              <div className="grid grid-cols-2 gap-2 mb-4">
                {([1, 2] as const).map((h) => (
                  <button key={h} disabled={bundleLocked} onClick={() => setHizbSel(h)} className={`${chip(hizbSel === h)} disabled:opacity-60`} style={on(hizbSel === h)}>
                    Hizb {(juz - 1) * 2 + h}
                  </button>
                ))}
              </div>
            )}
            {bundleLocked && (
              <p className="mb-4 text-[12px] text-[#6b7683]">
                {item ? bundleTitle(item) : ''} : seul le niveau peut être modifié. Pour changer le découpage, supprimez puis ré-ajoutez.
              </p>
            )}
          </>
        )}

        {/* 3. Niveau de mémorisation, en dernier */}
        <div className="text-[14px] font-semibold mb-1.5">Niveau de mémorisation</div>
        <div className="grid grid-cols-3 gap-2 mb-4">
          {LEVELS.map((l) => {
            const sel = level === l;
            return (
              <button
                key={l}
                onClick={() => setLevel(l)}
                className={chip(sel)}
                style={sel ? { background: LEVEL_STYLE[l].badgeText, borderColor: LEVEL_STYLE[l].badgeText } : undefined}
              >
                {LEVEL_LABEL[l]}
              </button>
            );
          })}
        </div>

        {kind === 'sourate' && preview && <p className="mb-3 text-[13px] text-[#6b7683]">Portion : <b>{preview}</b></p>}
        {kind === 'juz' && (
          <p className="mb-3 text-[13px] text-[#6b7683]">
            Portion : <b>{compact ? `${segments.length} sourates` : segments.map((s) => surahLabel(s.surahNumber)).join(' + ')}</b> · {segments.length > 1 ? 'révisés ensemble, même jour' : '1 bloc'}
          </p>
        )}
        {conflict && <p className="mb-3 text-[13px] text-[#a31d1d]">{conflict}</p>}
        {kind === 'sourate' && mergeTarget && (
          <button onClick={regroup} className="w-full mb-3 py-3 rounded-xl text-[15px] font-semibold border" style={{ borderColor: GREEN, color: GREEN }}>
            Regrouper avec le bloc existant
          </button>
        )}
        <button onClick={save} disabled={!!conflict} className="w-full py-3.5 rounded-xl text-white text-[16px] font-semibold disabled:opacity-40" style={{ background: GREEN }}>
          Enregistrer
        </button>
        {item && (
          <button
            onClick={() => { removeItem(item.id); onClose(); }}
            className="w-full mt-3 py-2.5 flex items-center justify-center gap-2 text-[14px] font-medium text-[#a31d1d]"
          >
            <Trash2 size={16} /> Supprimer
          </button>
        )}
      </div>
    </div>
  );
}
