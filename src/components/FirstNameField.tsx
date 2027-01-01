'use client';
import { useEffect, useState } from 'react';
import { myFirstName, saveFirstName } from '@/lib/cloud/teaching';
import { useAuthStore } from '@/store/useAuthStore';

/** « Ton prénom »: what teachers and students see. Also for accounts created without one. */
export default function FirstNameField({ seenBy }: { seenBy: string }) {
  const user = useAuthStore((s) => s.user);
  const [name, setName] = useState('');
  const [saved, setSaved] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { if (user) myFirstName(user.id).then((n) => { setName(n); setSaved(n); }).catch((e) => setErr(e.message)); }, [user]);
  if (!user) return null;
  const save = (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    saveFirstName(user.id, name).then(() => setSaved(name.trim())).catch((x) => setErr(x.message));
  };
  return (
    <form onSubmit={save} className="bg-surface rounded-2xl border border-line-soft p-4 shadow-card space-y-2">
      <label className="block">
        <span className="block text-[13px] text-ink-3 mb-1">Ton prénom, visible par {seenBy}</span>
        <span className="flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className="min-w-0 flex-1 px-3 min-h-[48px] rounded-xl border border-line bg-surface text-[15px] text-ink" />
          <button disabled={!name.trim() || name.trim() === saved} className="min-h-[48px] px-4 rounded-xl border border-line font-semibold disabled:opacity-40">Enregistrer</button>
        </span>
      </label>
      {!saved && <p className="text-[12px] text-ink-3">Sans prénom, tu apparais sans nom.</p>}
      {err && <p className="text-[13px] text-danger" role="alert">{err}</p>}
    </form>
  );
}
