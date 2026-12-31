'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark as RibbonIcon, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import AppShell, { BRAND_INK } from '@/components/AppShell';
import ConfirmModal from '@/components/ConfirmModal';
import { useBookmarksStore } from '@/store/useBookmarksStore';
import { useRiwaya } from '@/lib/coran/riwaya-pref';
import { loadWarshIndex, type WarshIndex } from '@/lib/quran/warsh';
import { RIBBONS, stoppedLabel, type Ribbon } from '@/lib/coran/bookmarks';
import { SURAHS } from '@/data/quran/quran-structure';

const ribbonColor = (r: Ribbon) => `rgb(var(--qt-rb-${r}))`;
const RIBBON_LABEL: Record<Ribbon, string> = { sarcelle: 'Sarcelle', rouge: 'Rouge', ardoise: 'Ardoise', vert: 'Vert', or: 'Or', prune: 'Prune' };
const nameOf = (n: number) => SURAHS.find((s) => s.number === n)?.name ?? `Sourate ${n}`;
const card = 'bg-surface rounded-2xl border border-line-soft p-4 shadow-card';

interface Row { id: string; surah: number; page: number; label?: string; ribbon: Ribbon; sub: string; kind: 'bookmark' | 'favorite' }

/** « Mes pages »: automatic bookmarks (last stop per surah) and favourite surahs (spec V4 § 5). */
export default function PagesPage() {
  const { bookmarks, favorites, rename, setRibbon, remove, relabelFavorite, removeFavorite } = useBookmarksStore();
  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState<'marque-pages' | 'favoris'>('marque-pages');
  const [menu, setMenu] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ row: Row; text: string } | null>(null);
  const [del, setDel] = useState<Row | null>(null);
  const riwaya = useRiwaya();
  const [widx, setWidx] = useState<WarshIndex | null>(null);
  useEffect(() => { if (riwaya === 'warsh') loadWarshIndex().then(setWidx).catch(() => {}); }, [riwaya]);
  useEffect(() => setMounted(true), []);

  const marks: Row[] = bookmarks.filter((b) => b.riwaya === riwaya).map((b) => ({ id: b.id, surah: b.surah, page: b.page, label: b.label, ribbon: b.ribbon, sub: stoppedLabel(b.updatedAt, new Date()), kind: 'bookmark' }));
  const favs: Row[] = favorites.filter((f) => f.riwaya === riwaya).map((f) => ({
    id: f.id, surah: f.surah, page: (riwaya === 'warsh' ? widx?.starts[f.surah] : undefined) ?? SURAHS.find((s) => s.number === f.surah)?.pageStart ?? 1, label: f.label,
    ribbon: RIBBONS[f.surah % RIBBONS.length], sub: 'Sourate favorite', kind: 'favorite',
  }));
  const rows = tab === 'marque-pages' ? marks : favs;
  const last = marks[0];

  const seg = (t: typeof tab, label: string) => (
    <button
      key={t} onClick={() => setTab(t)} aria-pressed={tab === t}
      className="flex-1 h-11 rounded-lg border text-[14px] font-semibold"
      style={tab === t ? { background: 'rgb(var(--qt-brand-tint))', borderColor: 'rgb(var(--qt-brand))', color: BRAND_INK } : { borderColor: 'rgb(var(--qt-line-soft))' }}
    >{label}</button>
  );

  return (
    <AppShell>
      {mounted && (
        <div className="max-w-[640px] space-y-4">
          <div className="flex gap-2" role="group" aria-label="Mes pages">{seg('marque-pages', 'Marque-pages')}{seg('favoris', 'Favoris')}</div>

          {tab === 'marque-pages' && last && (
            <Link href={`/coran?page=${last.page}`} className={`${card} block`}>
              <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-3">Dernière lecture</p>
              <p className="text-[20px] font-bold">{nameOf(last.surah)}</p>
              <p className="text-[13px] text-ink-3">Page {last.page} · {last.sub}</p>
            </Link>
          )}

          {rows.length === 0 ? (
            <p className="text-[14px] text-ink-3">
              {tab === 'marque-pages'
                ? 'Le dernier arrêt de chaque sourate est enregistré automatiquement quand tu lis dans le Coran.'
                : 'Touche le ruban dans l’en-tête du Coran pour ajouter la sourate en cours à tes favoris.'}
            </p>
          ) : (
            <ul className="space-y-2">
              {rows.map((r) => (
                <li key={r.id} className={`${card} !p-0 relative flex items-stretch`}>
                  <Link href={`/coran?page=${r.page}`} className="flex-1 min-w-0 flex items-center gap-3 p-4">
                    <RibbonIcon size={28} aria-hidden fill={ribbonColor(r.ribbon)} style={{ color: ribbonColor(r.ribbon) }} className="shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-[16px] font-bold truncate">{r.label ?? nameOf(r.surah)}</span>
                      <span className="block text-[13px] text-ink-3 truncate">{r.label ? `${nameOf(r.surah)} · ` : ''}Page {r.page} · {r.sub}</span>
                    </span>
                  </Link>
                  <button onClick={() => setMenu(menu === r.id ? null : r.id)} aria-label={`Options : ${nameOf(r.surah)}`} aria-expanded={menu === r.id} className="w-12 shrink-0 flex items-center justify-center text-ink-3">
                    <MoreHorizontal size={20} />
                  </button>
                  {menu === r.id && (
                    <div className="absolute right-2 top-12 z-10 w-56 rounded-xl border border-line bg-surface p-2 shadow-card-lg space-y-1">
                      <button onClick={() => { setEdit({ row: r, text: r.label ?? '' }); setMenu(null); }} className="w-full min-h-[44px] px-2 flex items-center gap-2 text-[14px] font-semibold rounded-lg hover:bg-sunken"><Pencil size={16} />Renommer</button>
                      {r.kind === 'bookmark' && (
                        <div className="px-2 py-1" role="radiogroup" aria-label="Couleur du ruban">
                          <div className="flex gap-1.5 flex-wrap">
                            {RIBBONS.map((c) => (
                              <button key={c} role="radio" aria-checked={r.ribbon === c} aria-label={RIBBON_LABEL[c]} onClick={() => setRibbon(r.id, c)}
                                className="w-8 h-8 rounded-full border-2" style={{ background: ribbonColor(c), borderColor: r.ribbon === c ? 'rgb(var(--qt-ink))' : 'transparent' }} />
                            ))}
                          </div>
                        </div>
                      )}
                      <button onClick={() => { setDel(r); setMenu(null); }} className="w-full min-h-[44px] px-2 flex items-center gap-2 text-[14px] font-semibold rounded-lg text-danger hover:bg-danger-tint"><Trash2 size={16} />Supprimer</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {edit && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center p-3 sm:items-center" role="dialog" aria-label="Renommer">
          <div className="absolute inset-0 bg-scrim/40" onClick={() => setEdit(null)} />
          <form
            className="relative w-full max-w-[420px] rounded-2xl bg-surface p-5 shadow-card-lg space-y-3"
            onSubmit={(e) => { e.preventDefault(); (edit.row.kind === 'bookmark' ? rename : relabelFavorite)(edit.row.id, edit.text); setEdit(null); }}
          >
            <h2 className="text-[17px] font-bold">Étiquette</h2>
            <input autoFocus maxLength={30} value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} placeholder="Chaque vendredi" className="w-full min-h-[48px] px-3 rounded-xl border border-line bg-surface text-[15px]" />
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setEdit(null)} className="min-h-[44px] px-4 rounded-xl border border-line font-semibold">Annuler</button>
              <button type="submit" className="min-h-[44px] px-4 rounded-xl bg-brand text-on-brand font-semibold">Enregistrer</button>
            </div>
          </form>
        </div>
      )}
      {del && (
        <ConfirmModal
          title={del.kind === 'bookmark' ? 'Supprimer ce marque-page ?' : 'Retirer ce favori ?'}
          onClose={() => setDel(null)}
          actions={[{ label: del.kind === 'bookmark' ? 'Supprimer' : 'Retirer', onConfirm: () => (del.kind === 'bookmark' ? remove : removeFavorite)(del.id) }]}
        >
          {nameOf(del.surah)}{del.kind === 'bookmark' ? ` · page ${del.page}` : ''}.
        </ConfirmModal>
      )}
    </AppShell>
  );
}
