'use client';
import { useCallback, useEffect, useState } from 'react';
import AppShell, { PageTitle, BRAND } from '@/components/AppShell';
import AuthGate from '@/components/AuthGate';
import ConfirmModal from '@/components/ConfirmModal';
import { acceptInvite, myTeachers, revokeLink, setShare, type TeacherLink } from '@/lib/cloud/teaching';
import { MINOR_AGE, isMinor, normalizeCode, parentLink, sharingAllowed, statusLabel } from '@/lib/teaching';
import { isEmail } from '@/lib/contact';

const card = 'bg-surface rounded-2xl border border-line-soft p-4 shadow-card';
const input = 'w-full px-3 min-h-[48px] rounded-xl border border-line bg-surface text-[15px] text-ink';

function Teachers() {
  const [list, setList] = useState<TeacherLink[] | null>(null);
  const [err, setErr] = useState('');
  const [step, setStep] = useState<'code' | 'consent'>('code');
  const [code, setCode] = useState('');
  const [age, setAge] = useState('');
  const [parent, setParent] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [del, setDel] = useState<TeacherLink | null>(null);
  const load = useCallback(() => myTeachers().then(setList).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const clean = normalizeCode(code);
  const n = Number(age);
  const minor = age !== '' && isMinor(n);
  const canAccept = !!clean && age !== '' && n > 0 && n < 120 && (!minor || isEmail(parent));

  const accept = async () => {
    setErr('');
    try {
      const r = await acceptInvite(clean!, minor, minor ? parent : undefined);
      setToken(r.parent_token); setCode(''); setStep('code'); await load();
    } catch (e) { setErr((e as Error).message); }
  };

  return (
    <div className="max-w-[640px] space-y-4">
      <section className={`${card} space-y-3`}>
        <h2 className="text-[17px] font-bold">Rejoindre un prof</h2>
        {step === 'code' ? (
          <>
            <label className="block"><span className="block text-[13px] text-ink-3 mb-1">Code d’invitation (8 caractères)</span>
              <input value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" placeholder="ABCD-EFGH" className={`${input} tracking-widest`} /></label>
            <button disabled={!clean} onClick={() => setStep('consent')} className="min-h-[48px] px-5 rounded-xl text-on-brand font-bold disabled:opacity-40" style={{ background: BRAND }}>Continuer</button>
          </>
        ) : (
          <>
            <div className="rounded-xl bg-sunken p-3 text-[14px] space-y-1">
              <p className="font-bold">Ce que ton prof pourra faire</p>
              <ul className="list-disc pl-5 text-ink-2">
                <li>annoter tes pages et t’envoyer des audios (1 min au plus) ;</li>
                <li>voir tes tracés <b>seulement si tu actives « Partager mes tracés »</b> (désactivé par défaut) ;</li>
                <li>jamais ton e-mail, ton âge ni ton planning de révision.</li>
              </ul>
              <p className="text-ink-3">Tu peux révoquer à tout moment ; ses annotations restent chez toi, étiquetées « ancien prof ».</p>
            </div>
            <label className="block"><span className="block text-[13px] text-ink-3 mb-1">Ton âge</span>
              <input type="number" inputMode="numeric" min={1} max={119} value={age} onChange={(e) => setAge(e.target.value)} className={input} /></label>
            {minor && (
              <label className="block"><span className="block text-[13px] text-ink-3 mb-1">E-mail d’un parent ou tuteur (moins de {MINOR_AGE} ans : son accord est nécessaire)</span>
                <input type="email" value={parent} onChange={(e) => setParent(e.target.value)} className={input} /></label>
            )}
            <div className="flex gap-2">
              <button onClick={() => setStep('code')} className="min-h-[48px] px-4 rounded-xl border border-line font-semibold">Refuser</button>
              <button disabled={!canAccept} onClick={accept} className="min-h-[48px] px-5 rounded-xl text-on-brand font-bold disabled:opacity-40" style={{ background: BRAND }}>Accepter</button>
            </div>
          </>
        )}
        {err && <p className="text-[13px] text-danger" role="alert">{err}</p>}
        {token && (
          <div className="rounded-xl bg-brand-tint p-3 text-[14px] space-y-2" role="status">
            <p className="font-bold">Accord du parent à confirmer</p>
            <p>Transmets ce lien à ton parent ou tuteur : tant qu’il n’a pas confirmé, le partage et les audios restent bloqués.</p>
            <input readOnly value={parentLink(window.location.origin, token)} onFocus={(e) => e.currentTarget.select()} className={`${input} text-[12px]`} />
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-[17px] font-bold">Mes profs</h2>
        {list?.length === 0 && <p className="text-[14px] text-ink-3">Aucun prof pour l’instant.</p>}
        {list?.map((l) => {
          const side = { status: l.status, studentMinor: l.student_minor, parentConfirmed: l.parent_confirmed };
          return (
            <div key={l.link_id} className={`${card} space-y-2`}>
              <p className="text-[15px] font-bold">Prof · {statusLabel(side)}</p>
              <label className="flex items-center gap-3 min-h-[44px] text-[14px]">
                <input type="checkbox" className="w-5 h-5" checked={l.share_strokes} disabled={!sharingAllowed(side)} onChange={(e) => setShare(l.link_id, e.target.checked).then(load).catch((x) => setErr(x.message))} />
                Partager mes tracés avec ce prof
              </label>
              <button onClick={() => setDel(l)} className="min-h-[44px] px-3 rounded-lg text-danger text-[13px] font-semibold">Révoquer</button>
            </div>
          );
        })}
      </section>
      {del && (
        <ConfirmModal title="Révoquer ce prof ?" onClose={() => setDel(null)} actions={[{ label: 'Révoquer', onConfirm: () => revokeLink(del.link_id).then(load).catch((e) => setErr(e.message)) }]}>
          Il perd immédiatement tout accès. Ses annotations restent chez toi.
        </ConfirmModal>
      )}
    </div>
  );
}

export default function MesProfsPage() {
  return (
    <AppShell>
      <PageTitle sub="Les profs qui t’aident à corriger tes pages">Mes profs</PageTitle>
      <AuthGate why="Le partage avec un prof exige un compte : crée-le, puis saisis le code d’invitation."><Teachers /></AuthGate>
    </AppShell>
  );
}
