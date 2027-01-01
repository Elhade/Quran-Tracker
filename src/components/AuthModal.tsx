'use client';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/useAuthStore';
import { Brand, BRAND, GOLD } from '@/components/AppShell';

const field = 'w-full rounded-xl border border-line bg-surface text-ink px-4 py-3 text-[15px] outline-none focus:border-brand';

function explain(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'E-mail ou mot de passe incorrect.';
  if (m.includes('already registered')) return 'Un compte existe déjà avec cet e-mail.';
  if (m.includes('email not confirmed')) return 'E-mail non confirmé : clique sur le lien reçu par e-mail.';
  if (m.includes('password') && m.includes('characters')) return 'Le mot de passe doit contenir au moins 6 caractères.';
  if (m.includes('rate limit')) return 'Trop de tentatives, réessaie dans quelques minutes.';
  if (m.includes('fetch') || m.includes('network')) return 'Connexion impossible : vérifie ta connexion internet.';
  return message;
}

/** Sign-in / sign-up dialog, shown over the current page. Opened with useAuthStore().openAuth(). */
export default function AuthModal() {
  const { modal, openAuth, closeAuth } = useAuthStore();
  const signup = modal === 'inscription';
  const forgot = modal === 'oubli';
  const renew = modal === 'nouveau';
  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => { setError(''); setInfo(''); }, [modal]);
  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeAuth(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, closeAuth]);

  if (!modal) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setError(''); setInfo('');
    if ((signup || renew) && password !== confirm) { setError('Les mots de passe ne correspondent pas.'); return; }
    setBusy(true);
    try {
      if (forgot) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/parametres/` });
        if (error) throw error;
        setInfo('Si un compte existe avec cet e-mail, un lien vient de partir : ouvre-le sur cet appareil.');
      } else if (renew) {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setPassword(''); setConfirm(''); closeAuth();
      } else if (signup) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { prenom: prenom.trim(), nom: nom.trim() } },
        });
        if (error) throw error;
        if (!data.session) { setInfo('Compte créé ! Vérifie ta boîte e-mail et clique sur le lien de confirmation, puis connecte-toi.'); setPassword(''); setConfirm(''); }
        // with a session, AuthProvider sets the user and the modal closes
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (err) {
      setError(explain(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  }

  const tab = (mode: 'connexion' | 'inscription', label: string) => (
    <button
      type="button" onClick={() => openAuth(mode)}
      className="flex-1 py-2 rounded-lg text-[14px] font-semibold"
      style={modal === mode ? { background: BRAND, color: 'rgb(var(--qt-on-brand))' } : { color: 'rgb(var(--qt-ink-3))' }}
    >
      {label}
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-scrim p-0 sm:p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) closeAuth(); }}
      role="dialog" aria-modal="true" aria-label={signup ? 'Inscription' : forgot ? 'Mot de passe oublié' : renew ? 'Nouveau mot de passe' : 'Connexion'}
    >
      <form onSubmit={submit} className="relative w-full sm:max-w-[400px] max-h-[92vh] overflow-y-auto bg-surface rounded-t-3xl sm:rounded-2xl p-6 shadow-xl space-y-3">
        <button type="button" onClick={closeAuth} aria-label="Fermer" className="absolute right-4 top-4 text-ink-3"><X size={20} /></button>
        <div className="text-center pb-1">
          <Brand className="text-[26px]" />
          <div className="mx-auto mt-2 h-[3px] w-10 rounded-full" style={{ background: GOLD }} />
        </div>

        {forgot || renew ? <h2 className="text-[17px] font-bold">{forgot ? 'Mot de passe oublié' : 'Nouveau mot de passe'}</h2> : (
          <div className="flex gap-1 p-1 rounded-xl bg-sunken">
            {tab('connexion', 'Connexion')}
            {tab('inscription', 'Inscription')}
          </div>
        )}

        <p className="text-[13px] text-ink-3">
          {signup
            ? 'Tes sourates et ton programme sont sauvegardés en ligne : tu les retrouves même si les données du navigateur sont effacées.'
            : forgot ? 'Indique ton e-mail : tu recevras un lien pour choisir un nouveau mot de passe.'
              : renew ? 'Choisis le nouveau mot de passe de ton compte.' : 'Retrouve tes sourates et ton programme sur cet appareil.'}
        </p>

        {!supabase && (
          <p className="text-[13px] rounded-xl bg-late-tint text-late p-3">
            Service en ligne non configuré (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).
          </p>
        )}

        {signup && (
          <div className="flex gap-3">
            <input className={field} required placeholder="Prénom" autoComplete="given-name" maxLength={40} value={prenom} onChange={(e) => setPrenom(e.target.value)} />
            <input className={field} placeholder="Nom" autoComplete="family-name" value={nom} onChange={(e) => setNom(e.target.value)} />
          </div>
        )}
        {!renew && <input className={field} type="email" required placeholder="E-mail" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
        {!forgot && <input className={field} type="password" required minLength={6} placeholder={renew ? 'Nouveau mot de passe' : 'Mot de passe'} autoComplete={signup || renew ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />}
        {(signup || renew) && (
          <input className={field} type="password" required minLength={6} placeholder="Confirmer le mot de passe" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        )}

        {error && <p className="text-[13px] text-danger" role="alert">{error}</p>}
        {info && <p className="text-[13px] text-brand-ink bg-brand-tint rounded-xl p-3">{info}</p>}

        <button
          type="submit" disabled={busy || !supabase}
          className="w-full rounded-xl py-3 text-[15px] font-semibold text-on-brand disabled:opacity-60"
          style={{ background: BRAND }}
        >
          {busy ? '…' : signup ? 'S’inscrire' : forgot ? 'Envoyer le lien' : renew ? 'Enregistrer' : 'Se connecter'}
        </button>

        {(modal === 'connexion' || forgot) && (
          <button type="button" onClick={() => openAuth(forgot ? 'connexion' : 'oubli')} className="w-full min-h-[44px] text-[13px] font-semibold text-brand-ink underline">
            {forgot ? 'Revenir à la connexion' : 'Mot de passe oublié ?'}
          </button>
        )}
      </form>
    </div>
  );
}
