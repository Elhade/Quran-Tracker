'use client';
import { useAuthStore } from '@/store/useAuthStore';
import { supabase } from '@/lib/supabase';
import { BRAND } from './AppShell';

/** Sharing needs an account: logged-out visitors get the invitation to create one (spec V4 § 2 bis, criterion 2). */
export default function AuthGate({ why, children }: { why: string; children: React.ReactNode }) {
  const { user, ready, openAuth } = useAuthStore();
  if (!ready) return null;
  if (user) return <>{children}</>;
  return (
    <div className="max-w-[560px] bg-surface rounded-2xl border border-line-soft p-6 shadow-card text-center">
      <p className="text-[17px] font-bold mb-1">Un compte est nécessaire</p>
      <p className="text-[14px] text-ink-3 mb-4">{why}</p>
      {supabase ? (
        <button onClick={() => openAuth('inscription')} className="min-h-[48px] px-5 rounded-xl text-on-brand font-bold" style={{ background: BRAND }}>Créer un compte ou me connecter</button>
      ) : (
        <p className="text-[13px] text-ink-3">La sauvegarde en ligne n’est pas configurée sur cette installation.</p>
      )}
    </div>
  );
}
