'use client';
import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import AppShell, { PageTitle, BRAND } from '@/components/AppShell';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/useAuthStore';
import { CONTACT_EMAIL, EMPTY_DRAFT, MAX_MESSAGE, SUBJECTS, mailtoUrl, problems, toRow, type ContactDraft, type Subject, type TechInfo } from '@/lib/contact';
import { parseRiwaya, RIWAYA_KEY } from '@/lib/quran/riwaya';

const DRAFT_KEY = 'qt:contact-draft';
const field = 'w-full px-3 rounded-xl border border-line bg-surface text-[15px] text-ink';

/** « Nous écrire »: sends the message to Supabase (`contact_messages`); the draft is kept if sending fails. */
export default function ContactPage() {
  const user = useAuthStore((s) => s.user);
  const [d, setD] = useState<ContactDraft>(EMPTY_DRAFT);
  const [mounted, setMounted] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [tried, setTried] = useState(false);

  useEffect(() => {
    try { const raw = localStorage.getItem(DRAFT_KEY); if (raw) setD({ ...EMPTY_DRAFT, ...JSON.parse(raw), trap: '' }); } catch { /* ignore */ }
    setMounted(true);
  }, []);
  // reply address pre-filled from the account, still editable
  useEffect(() => { if (user?.email) setD((x) => (x.reply ? x : { ...x, reply: user.email! })); }, [user]);
  useEffect(() => { if (mounted && state !== 'sent') localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); }, [d, mounted, state]);

  const bad = problems(d);
  const tech = (): TechInfo => ({
    app: process.env.NEXT_PUBLIC_APP_VERSION ?? '0.1.0', browser: navigator.userAgent, page: document.referrer ? new URL(document.referrer).pathname : '/contact',
    riwaya: parseRiwaya(localStorage.getItem(RIWAYA_KEY)),
  });

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (bad.includes('trap')) { setState('sent'); return; } // a bot: pretend, send nothing
    if (bad.length || !supabase) return;
    setState('sending');
    const { error } = await supabase.from('contact_messages').insert(toRow(d, user?.id ?? null, tech()));
    if (error) { setState('error'); return; }
    localStorage.removeItem(DRAFT_KEY);
    setD(EMPTY_DRAFT);
    setState('sent');
  };

  if (!mounted) return <AppShell>{null}</AppShell>;

  if (state === 'sent') {
    return (
      <AppShell>
        <PageTitle>Nous écrire</PageTitle>
        <div className="max-w-[560px] bg-surface rounded-2xl border border-line-soft p-6 text-center shadow-card">
          <CheckCircle2 size={36} className="mx-auto mb-2 text-brand-ink" aria-hidden />
          <p className="text-[18px] font-bold">Message envoyé</p>
          <p className="text-[14px] text-ink-3 mt-1">Merci, nous répondrons à l’adresse indiquée.</p>
          <button onClick={() => { setState('idle'); setTried(false); }} className="mt-4 min-h-[44px] px-4 rounded-xl border border-line font-semibold">Écrire un autre message</button>
        </div>
      </AppShell>
    );
  }

  const fallback = CONTACT_EMAIL && !bad.length ? mailtoUrl(CONTACT_EMAIL, d, d.tech ? tech() : undefined) : null;

  return (
    <AppShell>
      <PageTitle sub="Une question, un bug, une idée ?">Nous écrire</PageTitle>
      <form onSubmit={send} className="max-w-[560px] bg-surface rounded-2xl border border-line-soft p-5 shadow-card space-y-4" noValidate>
        <label className="block">
          <span className="block text-[13px] text-ink-3 mb-1">Sujet</span>
          <select value={d.subject} onChange={(e) => setD({ ...d, subject: e.target.value as Subject })} className={`${field} min-h-[48px]`}>
            {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="block text-[13px] text-ink-3 mb-1">Message</span>
          <textarea value={d.message} onChange={(e) => setD({ ...d, message: e.target.value })} rows={6} maxLength={MAX_MESSAGE} aria-invalid={tried && bad.includes('message')} className={`${field} py-2`} />
          <span className="block text-right text-[12px] text-ink-3 tabular-nums">{d.message.length} / {MAX_MESSAGE}</span>
          {tried && bad.includes('message') && <span className="text-[13px] text-danger" role="alert">Écris un message.</span>}
        </label>
        <label className="block">
          <span className="block text-[13px] text-ink-3 mb-1">Adresse de réponse</span>
          <input type="email" value={d.reply} onChange={(e) => setD({ ...d, reply: e.target.value })} autoComplete="email" aria-invalid={tried && bad.includes('reply')} className={`${field} min-h-[48px]`} />
          {tried && bad.includes('reply') && <span className="text-[13px] text-danger" role="alert">Adresse e-mail non valide.</span>}
        </label>
        {/* trap field: hidden from people, filled by bots */}
        <input tabIndex={-1} autoComplete="off" aria-hidden value={d.trap} onChange={(e) => setD({ ...d, trap: e.target.value })} style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }} name="website" />
        <label className="flex items-start gap-2 text-[14px]">
          <input type="checkbox" checked={d.tech} onChange={(e) => setD({ ...d, tech: e.target.checked })} className="mt-1 w-5 h-5" />
          <span>Joindre les informations techniques <span className="text-ink-3">(version, navigateur, page ouverte)</span></span>
        </label>
        {state === 'error' && <p className="text-[13px] text-danger" role="alert">L’envoi a échoué. Ton brouillon est conservé : réessaie.</p>}
        {!supabase && <p className="text-[13px] text-ink-3">L’envoi en ligne n’est pas disponible sur cette installation.{fallback ? '' : ' Réessaie plus tard.'}</p>}
        <div className="flex flex-wrap gap-2">
          {supabase && (
            <button type="submit" disabled={state === 'sending'} className="min-h-[48px] px-5 rounded-xl text-on-brand font-bold disabled:opacity-60" style={{ background: BRAND }}>
              {state === 'sending' ? 'Envoi…' : state === 'error' ? 'Réessayer' : 'Envoyer'}
            </button>
          )}
          {(!supabase || state === 'error') && fallback && <a href={fallback} className="min-h-[48px] px-5 rounded-xl border border-line font-semibold flex items-center">Envoyer par e-mail</a>}
        </div>
      </form>
    </AppShell>
  );
}
