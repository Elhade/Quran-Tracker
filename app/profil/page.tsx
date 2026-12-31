'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bookmark, ChevronRight, GraduationCap, Info, Mail, Palette, PenLine, Settings, Users, type LucideIcon } from 'lucide-react';
import AppShell, { PageTitle, BRAND_INK } from '@/components/AppShell';
import { useAuthStore } from '@/store/useAuthStore';
import { setWaqfEdition, useWaqfEdition } from '@/lib/coran/waqf-edition';
import { setRiwaya, useRiwaya } from '@/lib/coran/riwaya-pref';
import { supabase } from '@/lib/supabase';
import { myStudents } from '@/lib/cloud/teaching';

const card = 'bg-surface rounded-2xl border border-line-soft shadow-card';
const row = 'flex items-center gap-3 min-h-[56px] px-4 py-2';

function Entry({ href, icon: Icon, label, hint }: { href: string; icon: LucideIcon; label: string; hint?: string }) {
  return (
    <Link href={href} className={`${row} hover:bg-sunken`}>
      <span className="w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0" style={{ color: BRAND_INK }}><Icon size={20} aria-hidden /></span>
      <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold text-ink">{label}</span>{hint && <span className="block text-[13px] text-ink-3">{hint}</span>}</span>
      <ChevronRight size={18} className="text-ink-3 shrink-0" aria-hidden />
    </Link>
  );
}

/** Profile: a table of contents of the places that already exist (spec V4 § 2 bis). */
export default function ProfilPage() {
  const user = useAuthStore((s) => s.user);
  const openAuth = useAuthStore((s) => s.openAuth);
  const waqf = useWaqfEdition();
  const riwaya = useRiwaya();
  const [mounted, setMounted] = useState(false);
  const [teacher, setTeacher] = useState(false);
  useEffect(() => setMounted(true), []);
  // « Mes élèves » shows only for an account that already has pupils; otherwise a « become a teacher » entry leads to the same page
  useEffect(() => { if (user && supabase) myStudents().then((l) => setTeacher(l.length > 0)).catch(() => setTeacher(false)); else setTeacher(false); }, [user]);

  const seg = (active: boolean, label: string, on: () => void, disabled = false) => (
    <button key={label} onClick={on} disabled={disabled} aria-pressed={active} className="flex-1 min-h-[44px] rounded-lg border text-[14px] font-semibold disabled:opacity-40"
      style={active ? { background: 'rgb(var(--qt-brand-tint))', borderColor: 'rgb(var(--qt-brand))', color: BRAND_INK } : { borderColor: 'rgb(var(--qt-line-soft))' }}>{label}</button>
  );

  if (!mounted) return <AppShell>{null}</AppShell>;
  return (
    <AppShell>
      <PageTitle sub="Mon compte, mes pages, mes profs et mes réglages">Profil</PageTitle>
      <div className="max-w-[640px] space-y-4">
        <section className={`${card} divide-y divide-line-soft`}>
          {user ? (
            <div className={row}><span className="min-w-0"><span className="block text-[13px] text-ink-3">Connecté</span><span className="block text-[15px] font-semibold truncate">{user.email}</span></span></div>
          ) : (
            <button onClick={() => openAuth('connexion')} className={`${row} w-full text-left hover:bg-sunken`}><span className="text-[15px] font-semibold">Me connecter ou créer un compte</span></button>
          )}
          <Entry href="/pages" icon={Bookmark} label="Mes pages" hint="Marque-pages et sourates favorites" />
          <Entry href="/mes-profs" icon={GraduationCap} label="Mes profs" hint="Code d’invitation, partage de mes tracés" />
          {teacher
            ? <Entry href="/mes-eleves" icon={Users} label="Mes élèves" hint="Pages difficiles et invitations" />
            : <Entry href="/mes-eleves" icon={Users} label="Devenir prof" hint="Créer un code pour inviter un élève" />}
          <Entry href="/parametres" icon={PenLine} label="Annotations" hint="Couleurs libres ou d’usage, traits du stylet" />
          <Entry href="/parametres" icon={Settings} label="Paramètres" hint="Cycles, thème, données" />
          <Entry href="/contact" icon={Mail} label="Nous écrire" hint="Question, bug, suggestion" />
        </section>

        <section className={`${card} p-4 space-y-3`}>
          <h2 className="text-[17px] font-bold flex items-center gap-2"><Palette size={18} aria-hidden />Affichage du Coran</h2>
          <div>
            <p className="text-[13px] text-ink-3 mb-1">Riwaya</p>
            <div className="flex gap-2">{seg(riwaya === 'hafs', 'Hafs', () => setRiwaya('hafs'))}{seg(riwaya === 'warsh', 'Warch', () => setRiwaya('warsh'))}</div>
            <p className="text-[12px] text-ink-3 mt-1">Warch : lecture libre en flux justifié, sans tajwid coloré. Vérification du texte par une personne qualifiée et confirmation des droits des polices en cours.</p>
          </div>
          <div>
            <p className="text-[13px] text-ink-3 mb-1">Signes d’arrêt</p>
            <div className="flex gap-2">{seg(waqf === '1405', '1405 H (défaut)', () => setWaqfEdition('1405'))}{seg(waqf === '1441', '1441 H', () => setWaqfEdition('1441'))}</div>
          </div>
          <p className="text-[12px] text-ink-3">Zoom, mode Nuit / Papier et masquage des versets : panneau « Aa » du Coran.</p>
        </section>

        <section className={`${card} p-4 space-y-2`}>
          <h2 className="text-[17px] font-bold flex items-center gap-2"><Info size={18} aria-hidden />À propos</h2>
          <p className="text-[13px] text-ink-2">Texte et polices de page : King Fahd Glorious Quran Printing Complex (polices QPC v4, mushaf de Médine), servies par Quran Foundation ; versets et données : API quran.com ; cartouches de sourate : police « Surah Header » du Complexe. Application gratuite et non commerciale.</p>
          <p className="text-[12px] text-ink-3">Les droits d’utilisation des polices du Complexe sont en cours de confirmation.</p>
        </section>
      </div>
    </AppShell>
  );
}
