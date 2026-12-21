'use client';
import { Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { syncNow } from '@/lib/cloud/sync';
import { useAuthStore } from '@/store/useAuthStore';
import { BRAND } from '@/components/AppShell';

const card = 'bg-surface rounded-2xl border border-line-soft p-5 shadow-card';

export default function AccountCard() {
  const { user, ready, sync, openAuth } = useAuthStore();
  if (!ready) return null;

  if (!user) {
    return (
      <section className={card}>
        <h2 className="text-[17px] font-bold mb-1 flex items-center gap-2"><CloudOff size={18} /> Compte</h2>
        <p className="text-[13px] text-ink-3 mb-4">
          Tes données sont uniquement sur cet appareil : si le navigateur est vidé, tout est perdu. Crée un compte pour les sauvegarder en ligne.
        </p>
        {supabase ? (
          <div className="flex gap-2">
            <button onClick={() => openAuth('connexion')} className="flex-1 rounded-xl py-2.5 text-[14px] font-semibold text-on-brand" style={{ background: BRAND }}>Se connecter</button>
            <button onClick={() => openAuth('inscription')} className="flex-1 rounded-xl py-2.5 text-[14px] font-semibold border border-line">S’inscrire</button>
          </div>
        ) : (
          <p className="text-[13px] text-late">Service en ligne non configuré.</p>
        )}
      </section>
    );
  }

  const label =
    sync.status === 'syncing' ? 'Synchronisation…' :
    sync.status === 'error' ? `Erreur de synchronisation : ${sync.error}` :
    sync.at ? `Sauvegardé le ${new Date(sync.at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}` : 'Connecté';

  return (
    <section className={card}>
      <h2 className="text-[17px] font-bold mb-1 flex items-center gap-2"><Cloud size={18} /> Compte</h2>
      <p className="text-[14px] font-medium break-all">{user.email}</p>
      <p className="text-[13px] mt-1" style={{ color: sync.status === 'error' ? 'rgb(var(--qt-danger))' : 'rgb(var(--qt-ink-3))' }}>{label}</p>
      <div className="flex gap-2 mt-4">
        <button
          onClick={() => void syncNow()} disabled={sync.status === 'syncing'}
          className="flex items-center justify-center gap-2 flex-1 rounded-xl py-2.5 text-[14px] font-semibold text-on-brand disabled:opacity-60"
          style={{ background: BRAND }}
        >
          <RefreshCw size={15} /> Sauvegarder maintenant
        </button>
        <button
          onClick={() => void supabase?.auth.signOut()}
          className="flex-1 rounded-xl py-2.5 text-[14px] font-semibold border border-line"
        >
          Se déconnecter
        </button>
      </div>
    </section>
  );
}
