'use client';
import { useEffect, useMemo, useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { SURAHS, unitSurahs, pageOfVerse, firstVerseOnPage, lastVerseOnPage } from '@/data/quran/quran-structure';
import NumberField from './NumberField';
import ReviewSettings from './ReviewSettings';
import ConfirmModal from './ConfirmModal';
import { useRevisionStore } from '@/store/useRevisionStore';
import {
  LEVELS, LEVEL_LABEL, verseLabel, placementConflict, mergeTargetFor, pageRange, unionScope, SPLITS, PART_COUNT, RANGE_SPLITS, rangeBounds,
  bundleMembers, bundleTitle, getSurah, compactUnits, cutVerses, verseRange, pagesCount,
  itemPages, toHizb, DEFAULT_SPLIT_HIZB,
  type VerseSpan, type Level, type Split, type RevisionItem,
} from '@/lib/revision/schedule';
import { LEVEL_STYLE } from '@/lib/revision/level-style';
import { BRAND, BRAND_INK, GOLD } from './AppShell';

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
  // verses chosen by the user for a moitié / tiers / quart (null = the proposed cut)
  // edit of a long block: what was memorised, or how it is revised
  const [tab, setTab] = useState<'memo' | 'revise'>('memo');
  const [deleting, setDeleting] = useState(false);
  const [custom, setCustom] = useState<VerseSpan | null>(null);
  const [juz, setJuz] = useState(1);
  const [juzMode, setJuzMode] = useState<JuzMode>('all');
  const [hizbSel, setHizbSel] = useState<1 | 2>(1);

  // a bundle (juz/hizb spanning surahs) can only change level or be deleted: its scope is fixed
  const bundleLocked = !!item?.bundleId;

  useEffect(() => {
    if (!open) return;
    setTab('memo');
    setDeleting(false);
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
    setCustom(base && PART_COUNT[base.split] && base.from != null && base.to != null ? [base.from, base.to] : null);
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

  // the block as saved (not as being edited): long ones can choose how they are revised
  const saved = item ? (item.origin ? { ...item, ...item.origin } : item) : null;
  const long = !!saved && !saved.bundleId && (!!saved.revise || toHizb(itemPages(saved)) > DEFAULT_SPLIT_HIZB);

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
    setFrom(lo); setTo(hi); setPart(1); setCustom(null);
  };
  const changeSurah = (n: number) => {
    setSurah(n); setCustom(null);
    const [lo, hi] = rangeBounds(split, n);
    setFrom(lo); setTo(hi);
  };

  const f0 = clamp(from);
  const t0 = Math.max(f0, clamp(to));

  // ---- moitié / tiers / quart: every part, with the verses of the one being edited ----
  const verseCount = getSurah(surah)?.verseCount ?? 1;
  const itemKey = item?.id.replace(/-p\d+$/, '');
  // parts of the same cut already saved: the new one starts / ends where they stop
  const siblings = new Map(
    items
      .map((i) => (i.origin ? { ...i, ...i.origin } : i))
      .filter((i) => i.surahNumber === surah && i.split === split && i.id.replace(/-p\d+$/, '') !== itemKey)
      .map((i) => [i.part ?? 1, verseRange(i)] as const)
  );
  let spans: VerseSpan[] = [];
  let span: VerseSpan = [1, verseCount];
  if (parts) {
    const proposed = cutVerses(surah, parts);
    const before = siblings.get(part - 1), after = siblings.get(part + 1);
    const lo = before ? Math.min(verseCount, before[1] + 1) : proposed[part - 1][0];
    const hi = after ? after[0] - 1 : proposed[part - 1][1];
    span = custom ?? [lo, Math.max(lo, hi)];
    spans = proposed.map((p, k) => {
      const n = k + 1;
      if (n === part) return span;
      const saved = siblings.get(n);
      if (saved) return saved;
      if (n === part - 1) return [p[0], Math.max(p[0], span[0] - 1)];
      if (n === part + 1) return [Math.min(p[1], span[1] + 1), p[1]];
      return p;
    });
  }
  const spanPages = ([f, t]: VerseSpan) => pageOfVerse(surah, t) - pageOfVerse(surah, f) + 1;
  const surahPages = pagesCount({ surahNumber: surah, split: 'sourate' });
  // a number of pages keeps the start of the part (its end for the last one)
  const setPages = (n: number) => {
    if (part === parts) setCustom([Math.min(span[1], firstVerseOnPage(surah, pageOfVerse(surah, span[1]) - n + 1)), span[1]]);
    else setCustom([span[0], Math.max(span[0], lastVerseOnPage(surah, pageOfVerse(surah, span[0]) + n - 1))]);
  };

  const bounds = isRange ? { from: f0, to: t0 } : parts && (custom || siblings.size) ? { from: span[0], to: span[1] } : { from: undefined, to: undefined };
  const draft = { surahNumber: surah, level, split, ...bounds, part: parts ? part : undefined };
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
      updateItem(mergeTarget.id, { ...unionScope(surah, verseRange(draft), verseRange(base)), part: undefined });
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
    const data = draft;
    if (item) updateItem(item.id, data); else addItem(data);
    onClose();
  };

  const field = 'mt-1 w-full min-w-0 px-3 py-2.5 rounded-xl border border-line text-[16px] text-ink';
  const chip = (on: boolean) =>
    `px-3 py-2.5 rounded-xl border text-[14px] font-medium transition-colors ${on ? 'text-on-brand' : 'bg-surface text-ink border-line'}`;
  const on = (v: boolean) => (v ? { background: BRAND, borderColor: BRAND } : undefined);
  const SEG_COLORS = [BRAND, GOLD, 'rgb(var(--qt-brand-ink))', 'rgb(var(--qt-gold))'];

  const juzLabel = (n: number) => {
    const s = juzSegments('juz', n);
    const names = s.length <= 3 ? s.map((x) => surahLabel(x.surahNumber)).join(' + ') : `${s.length} sourates`;
    return `Juz ${n} · ${names}`;
  };

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-scrim" onClick={onClose} />
      <div className="absolute bottom-0 inset-x-0 max-h-[92vh] overflow-y-auto rounded-t-3xl bg-surface p-5 pb-7 shadow-2xl lg:bottom-auto lg:top-1/2 lg:left-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2 lg:w-[480px] lg:rounded-3xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[20px] font-bold">{item ? 'Configurer la révision' : 'Ajouter à réviser'}</h2>
          <button onClick={onClose} aria-label="Fermer"><X size={22} /></button>
        </div>

        {long && (
          <div className="grid grid-cols-2 gap-1 p-1 mb-4 rounded-2xl bg-sunken" role="tablist">
            {([['memo', 'Mémorisation'], ['revise', 'Révision']] as const).map(([key, label]) => (
              <button
                key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
                className={`py-2.5 rounded-xl text-[15px] font-semibold transition-colors ${tab === key ? 'bg-surface shadow-card text-ink' : 'text-ink-3'}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {long && tab === 'revise' ? <ReviewSettings key={item!.id} item={saved!} onSaved={onClose} /> : (
          <>
        {/* 1. Sourate ou Juz */}
        {!item && (
          <div className="grid grid-cols-2 gap-1 p-1 mb-4 rounded-2xl bg-sunken">
            {(['sourate', 'juz'] as Kind[]).map((k) => (
              <button
                key={k}
                onClick={() => setKind(k)}
                className={`py-2.5 rounded-xl text-[15px] font-semibold transition-colors ${kind === k ? 'bg-surface shadow-card text-ink' : 'text-ink-3'}`}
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
              className="w-full mb-4 px-3 py-3 rounded-xl border border-line bg-surface text-[15px]"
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
                <label className="flex-1 text-[13px] text-ink-3">De
                  <NumberField min={min} max={max} value={f0} onCommit={(n) => { setFrom(n); if (n > t0) setTo(n); }} className={field} />
                </label>
                <label className="flex-1 text-[13px] text-ink-3">À
                  <NumberField min={f0} max={max} value={t0} onCommit={setTo} className={field} />
                </label>
              </div>
            )}

            {!!parts && (
              <div className="mb-4">
                <div className="space-y-2 mb-3">
                  {spans.map((sp, k) => {
                    const sel = part === k + 1;
                    return (
                      <button
                        key={k}
                        onClick={() => { setPart(k + 1); setCustom(null); }}
                        aria-pressed={sel}
                        className={`w-full flex items-center justify-between gap-3 text-left ${chip(sel)}`}
                        style={on(sel)}
                      >
                        <span>Partie {k + 1} · v. {sp[0]} – {sp[1]}</span>
                        <span className="text-[13px] shrink-0">{spanPages(sp)} p / {surahPages}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="text-[14px] font-semibold mb-1.5">Ajuster la partie {part}</div>
                <div className="flex items-end gap-3">
                  <label className="flex-1 text-[13px] text-ink-3">Du verset
                    <NumberField min={1} max={verseCount} value={span[0]} onCommit={(n) => setCustom([n, Math.max(n, span[1])])} className={field} />
                  </label>
                  <label className="flex-1 text-[13px] text-ink-3">Au verset
                    <NumberField min={span[0]} max={verseCount} value={span[1]} onCommit={(n) => setCustom([span[0], n])} className={field} />
                  </label>
                  <label className="flex-1 text-[13px] text-ink-3">Pages
                    <NumberField min={1} max={surahPages} value={spanPages(span)} onCommit={setPages} className={field} />
                  </label>
                </div>
                {custom && (
                  <button onClick={() => setCustom(null)} className="mt-2 text-[13px] font-semibold" style={{ color: BRAND_INK }}>
                    Revenir au découpage proposé
                  </button>
                )}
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
              className="w-full mb-3 px-3 py-3 rounded-xl border border-line bg-surface text-[15px] disabled:opacity-60"
            >
              {JUZ_NUMBERS.map((n) => <option key={n} value={n}>{juzLabel(n)}</option>)}
            </select>

            {/* ce que contient le juz */}
            <div className="mb-4 rounded-2xl border border-line bg-canvas p-3">
              <div className="text-[12px] font-semibold uppercase tracking-wide text-ink-3 mb-2">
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
                        <span className="text-ink-3">{u.surahs.length} sourate{u.surahs.length > 1 ? 's' : ''}</span>
                        <span className="ml-auto text-[12px] text-ink-3">{u.pages} p</span>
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
                          <span className="text-ink-3">{whole ? 'entière' : `v. ${s.fromAyah} – ${s.toAyah}`}</span>
                          <span className="ml-auto text-[12px] text-ink-3">{s.pages} p</span>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
              <div className="mt-2 pt-2 border-t border-line text-[12px] text-ink-3">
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
              <p className="mb-4 text-[12px] text-ink-3">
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
                className={`${chip(false)} ${sel ? 'font-semibold' : ''}`}
                aria-pressed={sel}
                style={sel ? { background: LEVEL_STYLE[l].badgeBg, color: LEVEL_STYLE[l].badgeText, borderColor: LEVEL_STYLE[l].dot } : undefined}
              >
                {LEVEL_LABEL[l]}
              </button>
            );
          })}
        </div>

        {kind === 'sourate' && preview && <p className="mb-3 text-[13px] text-ink-3">Portion : <b>{preview}</b></p>}
        {kind === 'juz' && (
          <p className="mb-3 text-[13px] text-ink-3">
            Portion : <b>{compact ? `${segments.length} sourates` : segments.map((s) => surahLabel(s.surahNumber)).join(' + ')}</b> · {segments.length > 1 ? 'révisés ensemble, même jour' : '1 bloc'}
          </p>
        )}
        {conflict && <p className="mb-3 text-[13px] text-danger">{conflict}</p>}
        {kind === 'sourate' && mergeTarget && (
          <button onClick={regroup} className="w-full mb-3 py-3 rounded-xl text-[15px] font-semibold border" style={{ borderColor: BRAND, color: BRAND_INK }}>
            Regrouper avec le bloc existant
          </button>
        )}
        <button onClick={save} disabled={!!conflict} className="w-full py-3.5 rounded-xl text-on-brand text-[16px] font-semibold disabled:opacity-40" style={{ background: BRAND }}>
          Enregistrer
        </button>
        {item && (
          <button
            onClick={() => setDeleting(true)}
            className="w-full mt-3 py-2.5 flex items-center justify-center gap-2 text-[14px] font-medium text-danger"
          >
            <Trash2 size={16} /> Supprimer
          </button>
        )}
        {item && deleting && (
          <ConfirmModal title="Supprimer ce bloc ?" onClose={() => setDeleting(false)} actions={[{ label: 'Supprimer', onConfirm: () => { removeItem(item.id); onClose(); } }]}>
            {item.bundleId ? bundleTitle(item) : surahLabel(item.surahNumber)} et son historique de révision seront retirés de tes tableaux.
          </ConfirmModal>
        )}
          </>
        )}
      </div>
    </div>
  );
}
