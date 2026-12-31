'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { GraduationCap, Users } from 'lucide-react';
import BottomSheet from '@/components/BottomSheet';
import AuthGate from '@/components/AuthGate';
import TeachersPanel from '@/components/TeachersPanel';
import { BRAND } from '@/components/AppShell';
import { useAuthStore } from '@/store/useAuthStore';
import { supabase } from '@/lib/supabase';
import { myStudents } from '@/lib/cloud/teaching';

/** Settings › « Profs et élèves »: « Mes profs » opens a pop-up, « Devenir prof » (« Mes élèves » once teaching) opens the teacher's page. */
export default function TeachersCard({ className }: { className: string }) {
  const user = useAuthStore((s) => s.user);
  const [teacher, setTeacher] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (user && supabase) myStudents().then((l) => setTeacher(l.length > 0)).catch(() => setTeacher(false));
    else setTeacher(false);
  }, [user]);
  const btn = 'flex-1 min-h-[44px] rounded-xl font-bold text-[14px] flex items-center justify-center gap-2';
  return (
    <section className={className} aria-labelledby="profs-titre">
      <h2 id="profs-titre" className="text-[17px] font-bold">Profs et élèves</h2>
      <p className="text-[13px] text-ink-3 mt-1 mb-3">
        Saisir un code d’invitation, partager mes tracés, révoquer. Une fois prof, « Devenir prof » devient « Mes élèves ».
      </p>
      <div className="flex gap-2.5">
        <button onClick={() => setOpen(true)} className={`${btn} text-on-brand`} style={{ background: BRAND }}><GraduationCap size={18} aria-hidden />Mes profs</button>
        <Link href="/mes-eleves" className={`${btn} border`} style={{ borderColor: BRAND, color: 'rgb(var(--qt-brand-ink))' }}><Users size={18} aria-hidden />{teacher ? 'Mes élèves' : 'Devenir prof'}</Link>
      </div>
      <BottomSheet open={open} title="Mes profs" onClose={() => setOpen(false)}>
        <div className="flex-1 overflow-y-auto px-5 pb-6">
          <AuthGate why="Le partage avec un prof exige un compte : crée-le, puis saisis le code d’invitation."><TeachersPanel /></AuthGate>
        </div>
      </BottomSheet>
    </section>
  );
}
