'use client';
import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import AppShell, { PageTitle, BRAND } from '@/components/AppShell';
import LevelsBoard from '@/components/LevelsBoard';
import ItemSheet from '@/components/ItemSheet';
import { useRevisionStore } from '@/store/useRevisionStore';
import type { Level, RevisionItem } from '@/lib/revision/schedule';

export default function SouratesPage() {
  const items = useRevisionStore((s) => s.items);
  const [mounted, setMounted] = useState(false);
  const [sheet, setSheet] = useState<{ open: boolean; item: RevisionItem | null; level: Level }>({ open: false, item: null, level: 'nouveau' });
  useEffect(() => setMounted(true), []);
  const openAdd = (level: Level = 'nouveau') => setSheet({ open: true, item: null, level });

  const suivies = new Set(items.map((i) => i.surahNumber)).size;

  return (
    <AppShell onAdd={() => openAdd()}>
      <div className="flex items-start justify-between gap-3">
        <PageTitle sub={mounted ? `${suivies} sourate${suivies > 1 ? 's' : ''} suivie${suivies > 1 ? 's' : ''}` : undefined}>Mes sourates</PageTitle>
        <button onClick={() => openAdd()} className="lg:hidden flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-on-brand text-[14px] font-semibold" style={{ background: BRAND }}>
          <Plus size={16} /> Ajouter
        </button>
      </div>
      {mounted && <LevelsBoard items={items} onEdit={(item) => setSheet({ open: true, item, level: item.level })} onAdd={openAdd} />}
      <ItemSheet open={sheet.open} item={sheet.item} defaultLevel={sheet.level} onClose={() => setSheet((s) => ({ ...s, open: false }))} />
    </AppShell>
  );
}
