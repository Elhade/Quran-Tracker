'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Copy, UserPlus } from 'lucide-react';
import AppShell, { PageTitle, BRAND } from '@/components/AppShell';
import AuthGate from '@/components/AuthGate';
import ConfirmModal from '@/components/ConfirmModal';
import { createInvite, myStudents, revokeLink, type StudentLink } from '@/lib/cloud/teaching';
import { daysLeft, peerNames, showCode } from '@/lib/teaching';
import FirstNameField from '@/components/FirstNameField';
import { useLiveTick } from '@/lib/cloud/live';

const card = 'bg-surface rounded-2xl border border-line-soft p-4 shadow-card';

function Students() {
  const [list, setList] = useState<StudentLink[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<StudentLink | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const load = useCallback(() => myStudents().then(setList).catch((e) => setErr(e.message)), []);
  const tick = useLiveTick();
  useEffect(() => { load(); }, [load, tick]);

  const invite = async () => { setBusy(true); setErr(''); try { await createInvite(); await load(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const now = new Date();
  const active = (list ?? []).filter((l) => l.status === 'active');
  const names = peerNames(active.map((l) => l.student_name), 'Élève');
  const nameOf = (l: StudentLink) => names[active.indexOf(l)];

  return (
    <div className="max-w-[640px] space-y-3">
      <p className="text-[14px] text-ink-3">Génère un code, transmets-le à ton élève : il le saisit dans « Mes profs » et accepte. Tu vois son prénom ; ses tracés seulement s’il active « Partager mes tracés ».</p>
      <FirstNameField seenBy="tes élèves" />
      <button onClick={invite} disabled={busy} className="min-h-[48px] px-5 rounded-xl text-on-brand font-bold flex items-center gap-2 disabled:opacity-60" style={{ background: BRAND }}>
        <UserPlus size={18} aria-hidden /> Inviter un élève
      </button>
      {err && <p className="text-[13px] text-danger" role="alert">{err}</p>}
      {list?.length === 0 && <p className="text-[14px] text-ink-3">Aucun élève pour l’instant.</p>}
      <ul className="space-y-2">
        {list?.map((l) => (
          <li key={l.link_id} className={`${card} flex items-center gap-3`}>
            <div className="min-w-0 flex-1">
              {l.status === 'invitee' && !l.student_id && l.code ? (
                <>
                  <p className="text-[22px] font-bold tracking-widest tabular-nums">{showCode(l.code)}</p>
                  <p className="text-[12px] text-ink-3">Invitation · valable encore {l.code_expires_at ? daysLeft(l.code_expires_at, now) : 0} j · usage unique</p>
                </>
              ) : (
                <>
                  <p className="text-[15px] font-bold">{l.status === 'active' ? `${nameOf(l)} · actif` : 'Élève en attente de l’accord du parent'}</p>
                  <p className="text-[12px] text-ink-3">{l.share_strokes ? 'Partage ses tracés' : 'Ne partage pas ses tracés'}</p>
                </>
              )}
            </div>
            {l.status === 'active' && <Link href={`/mes-eleves/eleve/?l=${encodeURIComponent(l.link_id)}`} className="min-h-[44px] px-3 rounded-lg border border-line text-[13px] font-semibold flex items-center">Fiche</Link>}
            {l.code && (
              <button aria-label="Copier le code" onClick={() => { navigator.clipboard?.writeText(l.code!); setCopied(l.link_id); }} className="w-11 h-11 rounded-lg border border-line-soft flex items-center justify-center">
                <Copy size={17} />{copied === l.link_id && <span className="sr-only">Copié</span>}
              </button>
            )}
            <button onClick={() => setDel(l)} className="min-h-[44px] px-3 rounded-lg text-danger text-[13px] font-semibold">{l.student_id ? 'Révoquer' : 'Annuler'}</button>
          </li>
        ))}
      </ul>
      {del && (
        <ConfirmModal title={del.student_id ? 'Révoquer cet élève ?' : 'Annuler cette invitation ?'} onClose={() => setDel(null)} actions={[{ label: del.student_id ? 'Révoquer' : 'Annuler l’invitation', onConfirm: () => revokeLink(del.link_id).then(load).catch((e) => setErr(e.message)) }]}>
          {del.student_id ? 'Tu perds immédiatement tout accès à cet élève. Tes annotations déjà posées restent chez lui.' : 'Le code ne fonctionnera plus.'}
        </ConfirmModal>
      )}
    </div>
  );
}

export default function MesElevesPage() {
  return (
    <AppShell>
      <PageTitle sub="Suivre les pages difficiles de tes élèves">Mes élèves</PageTitle>
      <AuthGate why="Le suivi d’élèves passe par ton compte : crée-le pour inviter tes élèves."><Students /></AuthGate>
    </AppShell>
  );
}
