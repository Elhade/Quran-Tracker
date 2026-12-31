'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpenText } from 'lucide-react';
import AppShell, { PageTitle } from '@/components/AppShell';
import AuthGate from '@/components/AuthGate';
import { listStudentAll } from '@/lib/cloud/shared';
import { masteryOfPage, wordsOnPage, MASTERY_LABEL } from '@/lib/revision/mastery';
import { SURAHS } from '@/data/quran/quran-structure';

const LEVEL_COLOR = { 'tres-bien': 'rb-vert', bien: 'rb-vert', renforcer: 'mk-orange', difficile: 'mk-rouge' } as const;

function Fiche() {
  const [link, setLink] = useState<string | null>(null);
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listStudentAll>> | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { setLink(new URLSearchParams(window.location.search).get('l')); }, []);
  useEffect(() => { if (link) listStudentAll(link).then(setRows).catch((e) => setErr(e.message)); }, [link]);

  const pages = useMemo(() => {
    const by = new Map<number, Set<string>>();
    (rows ?? []).forEach((r) => (r.data.words ?? []).forEach((w) => by.set(r.page, (by.get(r.page) ?? new Set()).add(w))));
    return Array.from(by.entries()).map(([page, words]) => ({ page, m: masteryOfPage(words.size, wordsOnPage(page)) })).sort((a, b) => a.m.percent - b.m.percent || a.page - b.page);
  }, [rows]);
  const surahOf = (page: number) => SURAHS.filter((s) => s.pageStart <= page).slice(-1)[0]?.name;

  if (err) return <p className="text-[14px] text-danger" role="alert">{err}</p>;
  if (!link) return <p className="text-[14px] text-ink-3">Fiche introuvable.</p>;
  return (
    <div className="max-w-[640px] space-y-3">
      <p className="text-[14px] text-ink-3">Pages classées par maîtrise, de la plus fragile à la plus solide. Tu ne vois que ce que l’élève choisit de partager.</p>
      {rows && pages.length === 0 && <p className="text-[14px] text-ink-3">Aucun tracé partagé pour l’instant : l’élève doit activer « Partager mes tracés » dans Mes profs.</p>}
      <ul className="space-y-2">
        {pages.map(({ page, m }) => (
          <li key={page} className="bg-surface rounded-2xl border border-line-soft p-3 flex items-center gap-3 shadow-card">
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-bold">Page {page} <span className="font-normal text-ink-3">· {surahOf(page)}</span></p>
              <div className="mt-1 h-2 rounded-full bg-sunken overflow-hidden" role="img" aria-label={`Maîtrise ${m.percent} % (${MASTERY_LABEL[m.level]})`}>
                <div className="h-full rounded-full" style={{ width: `${m.percent}%`, background: `rgb(var(--qt-${LEVEL_COLOR[m.level]}))` }} />
              </div>
            </div>
            <span className="text-[16px] font-bold tabular-nums w-14 text-right">{m.percent} %</span>
            <Link href={`/coran?eleve=${encodeURIComponent(link)}&page=${page}`} aria-label={`Ouvrir la page ${page}`} className="w-11 h-11 rounded-lg border border-line flex items-center justify-center"><BookOpenText size={18} /></Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function EleveFichePage() {
  return (
    <AppShell>
      <PageTitle sub="Pages à reprendre">Fiche élève</PageTitle>
      <AuthGate why="Connecte-toi pour suivre tes élèves."><Fiche /></AuthGate>
    </AppShell>
  );
}
