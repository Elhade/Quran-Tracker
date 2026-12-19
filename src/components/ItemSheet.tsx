'use client';
import { useEffect, useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { SURAHS } from '@/data/quran/quran-structure';
import { useRevisionStore } from '@/store/useRevisionStore';
import {
  LEVELS, LEVEL_LABEL, verseLabel, placementConflict, mergeTargetFor, pageRange, unionScope, LEVEL_STYLE, SPLITS, PART_COUNT, RANGE_SPLITS, rangeBounds,
  type Level, type Split, type RevisionItem,
} from '@/lib/revision/schedule';
import { GREEN } from './AppShell';

interface Props {
  open: boolean;
  item: RevisionItem | null; // null = add
  defaultLevel?: Level;
  onClose: () => void;
}

export default function ItemSheet({ open, item, defaultLevel = 'nouveau', onClose }: Props) {
  const { items, addItem, updateItem, removeItem, mergeInto } = useRevisionStore();
  const [surah, setSurah] = useState(1);
  const [level, setLevel] = useState<Level>('nouveau');
  const [split, setSplit] = useState<Split>('sourate');
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(1);
  const [part, setPart] = useState(1);

  useEffect(() => {
    if (!open) return;
    // a block cut into parts is edited as the single block the user chose
    const base = item ? (item.origin ? { ...item, ...item.origin } : item) : null;
    setSurah(base?.surahNumber ?? 1);
    setLevel(base?.level ?? defaultLevel);
    setSplit(base?.split ?? 'sourate');
    const [lo, hi] = rangeBounds(base?.split ?? 'sourate', base?.surahNumber ?? 1);
    setFrom(base?.from ?? lo);
    setTo(base?.to ?? hi);
    setPart(base?.part ?? 1);
  }, [open, item, defaultLevel]);

  if (!open) return null;

  const [min, max] = rangeBounds(split, surah);
  const isRange = RANGE_SPLITS.includes(split);
  const parts = PART_COUNT[split];
  const clamp = (n: number) => Math.min(max, Math.max(min, Number.isFinite(n) ? n : min));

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
  const preview = verseLabel({ surahNumber: surah, split, from: isRange ? f0 : undefined, to: isRange ? t0 : undefined, part: parts ? part : undefined });
  const draft = { surahNumber: surah, level, split, from: isRange ? f0 : undefined, to: isRange ? t0 : undefined, part: parts ? part : undefined };
  const conflict = placementConflict(items, draft, item?.id);
  const mergeTarget = conflict ? mergeTargetFor(items, draft, item?.id) : null;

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

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="absolute bottom-0 inset-x-0 max-h-[92vh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-7 shadow-2xl lg:bottom-auto lg:top-1/2 lg:left-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2 lg:w-[480px] lg:rounded-3xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[20px] font-bold">{item ? 'Configurer la révision' : 'Ajouter une sourate'}</h2>
          <button onClick={onClose} aria-label="Fermer"><X size={22} /></button>
        </div>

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

        <div className="text-[14px] font-semibold mb-1.5">Niveau de mémorisation</div>
        <div className="grid grid-cols-3 gap-2 mb-4">
          {LEVELS.map((l) => {
            const on = level === l;
            return (
              <button
                key={l}
                onClick={() => setLevel(l)}
                className={chip(on)}
                style={on ? { background: LEVEL_STYLE[l].badgeText, borderColor: LEVEL_STYLE[l].badgeText } : undefined}
              >
                {LEVEL_LABEL[l]}
              </button>
            );
          })}
        </div>

        <div className="text-[14px] font-semibold mb-1.5">Découpage</div>
        <div className="grid grid-cols-4 gap-2 mb-4">
          {SPLITS.map(({ key, label }) => (
            <button key={key} onClick={() => changeSplit(key)} className={chip(split === key)} style={split === key ? { background: GREEN, borderColor: GREEN } : undefined}>
              {label}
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
              <button key={p} onClick={() => setPart(p)} className={`flex-1 ${chip(part === p)}`} style={part === p ? { background: GREEN, borderColor: GREEN } : undefined}>
                Partie {p}
              </button>
            ))}
          </div>
        )}

        {preview && <p className="mb-3 text-[13px] text-[#6b7683]">Portion : <b>{preview}</b></p>}
        {conflict && <p className="mb-3 text-[13px] text-[#a31d1d]">{conflict}</p>}
        {mergeTarget && (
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
