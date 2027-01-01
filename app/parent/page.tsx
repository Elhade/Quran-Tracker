'use client';
import { useEffect, useState } from 'react';
import AppShell, { PageTitle, BRAND } from '@/components/AppShell';
import { parentConfirm, parentStatus, parentWithdraw } from '@/lib/cloud/teaching';

/** Page opened from the link given to a parent: confirm, or later withdraw, the consent for a minor student. No account needed. */
export default function ParentPage() {
  const [token, setToken] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  // undefined while loading, null for an unknown link
  const [status, setStatus] = useState<Awaited<ReturnType<typeof parentStatus>> | undefined>(undefined);
  useEffect(() => { setToken(new URLSearchParams(window.location.search).get('t')); }, []);
  useEffect(() => { if (token) parentStatus(token).then(setStatus).catch((e) => setMsg(e.message)); }, [token]);

  const run = async (fn: (t: string) => Promise<boolean>, done: string) => {
    if (!token) return;
    setBusy(true);
    try { setMsg((await fn(token)) ? done : 'Ce lien n’est plus valable.'); setStatus(await parentStatus(token)); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <AppShell>
      <PageTitle>Accord du parent</PageTitle>
      <div className="max-w-[560px] bg-surface rounded-2xl border border-line-soft p-5 shadow-card space-y-3">
        {!token ? <p>Lien incomplet.</p> : status === undefined ? <p>Vérification du lien…</p> : status === null ? <p>Ce lien n’est pas valable. Demandez à votre enfant de vous envoyer celui affiché dans « Mes profs ».</p> : (
          <>
            <p className="text-[15px]">Un enfant de moins de 15 ans souhaite être suivi par un prof dans Quran Tracker : prénom visible par le prof, annotations de pages et audios de 1 minute au plus. Les audios sont privés. Vous pouvez retirer votre accord à tout moment avec ce même lien : le suivi est alors révoqué.</p>
            {status === 'revoquee' && <p className="text-[14px] font-semibold">Le suivi est révoqué.</p>}
            <div className="flex flex-wrap gap-2">
              {status === 'invitee' && <button disabled={busy} onClick={() => run(parentConfirm, 'Merci, votre accord est enregistré.')} className="min-h-[48px] px-5 rounded-xl text-on-brand font-bold" style={{ background: BRAND }}>Je donne mon accord</button>}
              <button disabled={busy} onClick={() => run(parentWithdraw, status === 'revoquee' ? 'Les audios de votre enfant sont effacés.' : 'Votre accord est retiré : le suivi est révoqué.')} className="min-h-[48px] px-5 rounded-xl border border-line font-semibold text-danger">
                {status === 'invitee' ? 'Refuser' : status === 'active' ? 'Retirer mon accord' : 'Effacer les audios restants'}
              </button>
            </div>
          </>
        )}
        {msg && <p role="status" className="text-[14px] font-semibold">{msg}</p>}
      </div>
    </AppShell>
  );
}
