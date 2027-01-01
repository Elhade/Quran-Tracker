'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpenText, Mic } from 'lucide-react';
import AppShell, { PageTitle } from '@/components/AppShell';
import AuthGate from '@/components/AuthGate';
import { listStudentAll } from '@/lib/cloud/shared';
import { listLinkAudios } from '@/lib/cloud/audio';
import { useLiveTick } from '@/lib/cloud/live';
import { audioByPage, compareStudentPages, rankStudentPages, type AudioMsg } from '@/lib/coran/audio-rules';
import { myStudents, type StudentLink } from '@/lib/cloud/teaching';
import { useAuthStore } from '@/store/useAuthStore';
import { masteryOfPage, wordsOnPage, MASTERY_LABEL } from '@/lib/revision/mastery';
import { SURAHS } from '@/data/quran/quran-structure';

const LEVEL_COLOR = { 'tres-bien': 'rb-vert', bien: 'rb-vert', renforcer: 'mk-orange', difficile: 'mk-rouge' } as const;

function Fiche() {
  const [link, setLink] = useState<string | null>(null);
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listStudentAll>> | null>(null);
  const [err, setErr] = useState('');
  const [audios, setAudios] = useState<AudioMsg[] | null>(null);
  const user = useAuthStore((s) => s.user);
  const tick = useLiveTick();
  // undefined while loading, null when this relation is no longer mine
  const [student, setStudent] = useState<StudentLink | null | undefined>(undefined);
  useEffect(() => { if (link) myStudents().then((l) => setStudent(l.find((x) => x.link_id === link && x.status === 'active') ?? null)).catch((e) => setErr(e.message)); }, [link, tick]);
  useEffect(() => { setLink(new URLSearchParams(window.location.search).get('l')); }, []);
  useEffect(() => { if (link) listStudentAll(link).then(setRows).catch((e) => setErr(e.message)); }, [link, tick]);

  useEffect(() => { if (link) listLinkAudios(link).then(setAudios).catch((e) => setErr(e.message)); }, [link, tick]);

  const pages = useMemo(() => {
    const by = new Map<number, Set<string>>();
    (rows ?? []).forEach((r) => (r.data.words ?? []).forEach((w) => by.set(r.page, (by.get(r.page) ?? new Set()).add(w))));
    const mastery = new Map(Array.from(by.entries()).map(([page, words]) => [page, masteryOfPage(words.size, wordsOnPage(page))]));
    const of = (riwaya: string) => audioByPage((audios ?? []).filter((a) => a.riwaya === riwaya), user?.id ?? '');
    // Warsh pages have their own numbering and no shared strokes: listed apart, ordered with the others
    return [
      ...rankStudentPages(mastery, of('hafs')).map((p) => ({ ...p, warsh: false })),
      ...rankStudentPages(new Map<number, ReturnType<typeof masteryOfPage>>(), of('warsh')).map((p) => ({ ...p, warsh: true })),
    ].sort(compareStudentPages);
  }, [rows, audios, user]);
  const surahOf = (page: number) => SURAHS.filter((s) => s.pageStart <= page).slice(-1)[0]?.name;

  if (err) return <p className="text-[14px] text-danger" role="alert">{err}</p>;
  if (!link) return <p className="text-[14px] text-ink-3">Fiche introuvable.</p>;
  if (student === null) return <p className="text-[14px] text-ink-3">Cet élève n’est plus lié à toi. <Link href="/mes-eleves" className="font-semibold underline">Mes élèves</Link></p>;
  return (
    <div className="max-w-[640px] space-y-3">
      {student?.student_name && <h2 className="text-[18px] font-bold">{student.student_name}</h2>}
      <p className="text-[14px] text-ink-3">Les audios non écoutés d’abord, puis les pages de la plus fragile à la plus solide. Tu ne vois que les tracés que l’élève choisit de partager.</p>
      {rows && audios && pages.length === 0 && <p className="text-[14px] text-ink-3">Aucun tracé partagé ni audio pour l’instant. Pour les tracés, l’élève doit activer « Partager mes tracés » dans Mes profs.</p>}
      <ul className="space-y-2">
        {pages.map(({ page, mastery: m, audios: au, warsh }) => (
          <li key={`${warsh ? 'w' : 'h'}${page}`} className="bg-surface rounded-2xl border border-line-soft p-3 flex items-center gap-3 shadow-card">
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-bold">Page {page} <span className="font-normal text-ink-3">· {warsh ? 'Warch' : surahOf(page)}</span></p>
              {m && (
                <div className="mt-1 h-2 rounded-full bg-sunken overflow-hidden" role="img" aria-label={`Maîtrise ${m.percent} % (${MASTERY_LABEL[m.level]})`}>
                  <div className="h-full rounded-full" style={{ width: `${m.percent}%`, background: `rgb(var(--qt-${LEVEL_COLOR[m.level]}))` }} />
                </div>
              )}
              {au && (
                <p className={`mt-1 flex items-center gap-1 text-[12px] ${au.unheard ? 'font-bold text-brand-ink' : 'text-ink-3'}`}>
                  <Mic size={13} aria-hidden />{au.total} audio{au.total > 1 ? 's' : ''}{au.unheard ? ` · ${au.unheard} non écouté${au.unheard > 1 ? 's' : ''}` : ''}
                </p>
              )}
            </div>
            <span className="text-[16px] font-bold tabular-nums w-14 text-right">{m ? `${m.percent} %` : '—'}</span>
            <Link href={`/coran?eleve=${encodeURIComponent(link)}&page=${page}${warsh ? '&riwaya=warsh' : ''}`} aria-label={`Ouvrir la page ${page}${warsh ? ' (Warch)' : ''}`} className="w-11 h-11 rounded-lg border border-line flex items-center justify-center"><BookOpenText size={18} /></Link>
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
