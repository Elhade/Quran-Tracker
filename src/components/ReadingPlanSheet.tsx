'use client';
import { useMemo, useState } from 'react';
import { AlertCircle, Minus, Plus, Trash2 } from 'lucide-react';
import BottomSheet from '@/components/BottomSheet';
import ConfirmModal from '@/components/ConfirmModal';
import NumberField from '@/components/NumberField';
import { SURAHS } from '@/data/quran/quran-structure';
import { useReadingStore } from '@/store/useReadingStore';
import { MAX_CYCLE_DAYS, MIN_CYCLE_DAYS, readingPages, readingStatus, type ReadingPlan, type ReadingScopeKind } from '@/lib/reading/plan';
import { checkReadingDraft, draftIds, summarizeDraft, todayPartLabel, type ReadingDraft } from '@/lib/reading/view';
import { formatCompact, todayISO } from '@/lib/revision/schedule';

export interface ReadingSheetResult { text: string; planId?: string }

interface Props {
  open: boolean;
  /** Plan being edited; null to create one. */
  plan: ReadingPlan | null;
  /** Choice shown at first when creating (from the reader: the juz or the surah on screen). */
  prefill?: { kind: ReadingScopeKind; ids: number[] } | null;
  /** Plan that the new one takes the place of (a finished programme). */
  replaceId?: string | null;
  onClose: () => void;
  onDone: (result: ReadingSheetResult) => void;
}

const ALL_JUZ = Array.from({ length: 30 }, (_, k) => k + 1);

function initialDraft(plan: ReadingPlan | null, prefill?: Props['prefill']): ReadingDraft {
  const base: ReadingDraft = { kind: 'juz', juz: ALL_JUZ, from: 1, to: 114, days: MAX_CYCLE_DAYS };
  const scope = plan?.scope ?? prefill;
  if (!scope) return base;
  const ids = [...scope.ids].sort((a, b) => a - b);
  const draft: ReadingDraft = scope.kind === 'juz'
    ? { ...base, kind: 'juz', juz: ids }
    : { ...base, kind: 'sourates', from: ids[0] ?? 1, to: ids[ids.length - 1] ?? 114 };
  if (plan) return { ...draft, days: plan.cycleDays };
  // about 10 pages a day to start with, never more than the longest cycle
  const pages = readingPages({ kind: draft.kind, ids: draftIds(draft) }).length;
  return { ...draft, days: Math.min(MAX_CYCLE_DAYS, Math.max(MIN_CYCLE_DAYS, Math.ceil(pages / 10))) };
}

const selectCls = (bad: boolean) =>
  `w-full min-h-[48px] px-3 rounded-xl border bg-surface text-[15px] font-semibold text-ink ${bad ? 'border-danger' : 'border-line'}`;

function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-start gap-1.5 text-[13px] text-danger">
      <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden /> {message}
    </p>
  );
}

function Form({ plan, prefill, replaceId, onDone }: Omit<Props, 'open' | 'onClose'>) {
  const { createPlan, updatePlan, deletePlan } = useReadingStore();
  const editing = !!plan;
  const [draft, setDraft] = useState<ReadingDraft>(() => initialDraft(plan, prefill));
  const [confirming, setConfirming] = useState(false);
  const today = todayISO();
  const problem = checkReadingDraft(draft);
  const ids = draftIds(draft);
  const alreadyRead = useMemo(() => {
    if (!plan) return 0;
    const inScope = new Set(readingPages({ kind: draft.kind, ids }));
    return plan.pagesRead.filter((p) => inScope.has(p)).length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, draft.kind, ids.join(',')]);
  const summary = problem ? null : summarizeDraft(draft, today, alreadyRead);
  const set = (patch: Partial<ReadingDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const toggleJuz = (n: number) => set({ juz: draft.juz.includes(n) ? draft.juz.filter((j) => j !== n) : [...draft.juz, n] });
  const everyJuz = draft.juz.length === ALL_JUZ.length;

  const submit = () => {
    if (problem) return;
    const input = { kind: draft.kind, ids, cycleDays: draft.days };
    if (plan) {
      const r = updatePlan(plan.id, input);
      if (r.ok) onDone({ text: 'Programme modifié', planId: plan.id });
      return;
    }
    const r = createPlan(input);
    if (!r.ok) return;
    if (replaceId) deletePlan(replaceId);
    const created = useReadingStore.getState().plans.find((p) => p.id === r.id);
    onDone({ text: `Programme créé${created ? ` · ${todayPartLabel(readingStatus(created, today))}` : ''}`, planId: r.id });
  };

  const reason = problem
    ? problem.field === 'to' ? 'Corrigez la sourate de fin pour enregistrer.'
      : problem.field === 'days' ? 'Corrigez la durée pour enregistrer.'
      : draft.kind === 'juz' ? 'Choisissez au moins un juz pour continuer.' : 'Choisissez des sourates pour continuer.'
    : null;
  const seg = (on: boolean) => `min-h-[44px] rounded-[10px] text-[14px] font-semibold outline-none focus-visible:ring-2 ring-gold ${on ? 'bg-surface text-ink shadow-card dark:bg-line' : 'text-ink-3'}`;

  return (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-4">
        <fieldset>
          <legend className="text-[14px] font-bold text-ink mb-2">Que voulez-vous lire ?</legend>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-sunken">
            {([['juz', 'Par juz'], ['sourates', 'Par sourates']] as const).map(([k, label]) => (
              <button key={k} type="button" aria-pressed={draft.kind === k} onClick={() => set({ kind: k })} className={seg(draft.kind === k)}>{label}</button>
            ))}
          </div>
        </fieldset>

        {draft.kind === 'juz' ? (
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <span id="juz-help" className="text-[13px] text-ink-3">Touchez les juz à lire</span>
              <button type="button" onClick={() => set({ juz: everyJuz ? [] : ALL_JUZ })} className="min-h-[44px] px-1 -mr-1 text-[14px] font-semibold text-brand-ink">
                {everyJuz ? 'Tout désélectionner' : 'Tout le Coran'}
              </button>
            </div>
            <div role="group" aria-labelledby="juz-help" aria-describedby={problem?.field === 'ids' ? 'juz-error' : undefined} className="grid grid-cols-6 gap-2">
              {ALL_JUZ.map((n) => {
                const on = draft.juz.includes(n);
                return (
                  <button
                    key={n} type="button" aria-pressed={on} aria-label={`Juz ${n}`} onClick={() => toggleJuz(n)}
                    className={`h-11 rounded-[10px] text-[14px] font-bold tabular-nums outline-none focus-visible:ring-2 ring-gold border ${on ? 'bg-brand text-on-brand border-brand' : 'bg-surface text-ink-2 border-line'}`}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
            {problem?.field === 'ids' && <FieldError id="juz-error" message={problem.message} />}
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="block text-[13px] text-ink-3 mb-1">De la sourate</span>
              <select value={draft.from} onChange={(e) => set({ from: Number(e.target.value) })} className={selectCls(false)}>
                {SURAHS.map((s) => <option key={s.number} value={s.number}>{s.number}. {s.name}</option>)}
              </select>
            </label>
            <div>
              <label className="block">
                <span className="block text-[13px] text-ink-3 mb-1">À la sourate</span>
                <select
                  value={draft.to} onChange={(e) => set({ to: Number(e.target.value) })}
                  aria-invalid={problem?.field === 'to'} aria-describedby={problem?.field === 'to' ? 'to-error' : undefined}
                  className={selectCls(problem?.field === 'to')}
                >
                  {SURAHS.map((s) => <option key={s.number} value={s.number}>{s.number}. {s.name}</option>)}
                </select>
              </label>
              {problem?.field === 'to' && <FieldError id="to-error" message={problem.message} />}
            </div>
          </div>
        )}

        <div className="mt-5">
          <label htmlFor="reading-days" className="block text-[14px] font-bold text-ink mb-2">En combien de jours ?</label>
          <div className="inline-flex items-center rounded-xl border border-line bg-surface">
            <button type="button" aria-label="Un jour de moins" disabled={draft.days <= MIN_CYCLE_DAYS} onClick={() => set({ days: draft.days - 1 })} className="w-12 h-12 flex items-center justify-center text-brand-ink disabled:text-ink-4">
              <Minus size={18} aria-hidden />
            </button>
            <NumberField
              id="reading-days" aria-describedby="days-help" aria-invalid={problem?.field === 'days'}
              min={MIN_CYCLE_DAYS} max={MAX_CYCLE_DAYS} value={draft.days} onCommit={(n) => set({ days: n })}
              className="w-16 h-12 text-center text-[17px] font-bold tabular-nums bg-transparent text-ink outline-none"
            />
            <button type="button" aria-label="Un jour de plus" disabled={draft.days >= MAX_CYCLE_DAYS} onClick={() => set({ days: draft.days + 1 })} className="w-12 h-12 flex items-center justify-center text-brand-ink disabled:text-ink-4">
              <Plus size={18} aria-hidden />
            </button>
          </div>
          <p id="days-help" className="mt-1.5 text-[13px] text-ink-3">
            {draft.days >= MAX_CYCLE_DAYS ? `${MAX_CYCLE_DAYS} jours au plus.` : draft.days <= MIN_CYCLE_DAYS ? `${MIN_CYCLE_DAYS} jour au moins.` : `De ${MIN_CYCLE_DAYS} à ${MAX_CYCLE_DAYS} jours.`}
          </p>
          {problem?.field === 'days' && <FieldError id="days-error" message={problem.message} />}
        </div>

        <div aria-live="polite" className="mt-4 rounded-xl bg-sunken px-4 py-3 text-[14px] text-ink-2 min-h-[72px]">
          {summary ? (
            <>
              <p>
                <b className="text-ink tabular-nums">{summary.pages} pages en {draft.days} jour{draft.days > 1 ? 's' : ''}</b>
                {`, soit ${summary.perDayMin === summary.perDayMax ? summary.perDayMax : `${summary.perDayMin} à ${summary.perDayMax}`} page${summary.perDayMax > 1 ? 's' : ''} par jour.`}
              </p>
              <p>Fin le <b className="text-ink">{formatCompact(summary.endDate)}</b></p>
              {editing && alreadyRead > 0 && <p className="mt-1">Déjà lu : <b className="text-ink">{alreadyRead} page{alreadyRead > 1 ? 's' : ''}</b>. Les pages restantes seront réparties à partir d’aujourd’hui.</p>}
            </>
          ) : (
            <p>Le résumé s’affiche dès que le choix est valide.</p>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-line-soft px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button
          type="button" onClick={submit} disabled={!!problem}
          className="w-full min-h-[48px] rounded-xl bg-brand text-on-brand text-[16px] font-bold disabled:opacity-45"
        >
          {editing ? 'Enregistrer' : 'Commencer le programme'}
        </button>
        {reason && <p className="mt-2 text-center text-[13px] text-ink-3">{reason}</p>}
        {editing && (
          <div className="mt-3 pt-1 border-t border-line-soft flex justify-center">
            <button type="button" onClick={() => setConfirming(true)} className="min-h-[44px] px-3 mt-2 flex items-center gap-1.5 text-[14px] font-semibold text-danger">
              <Trash2 size={16} aria-hidden /> Supprimer le programme
            </button>
          </div>
        )}
      </div>

      {confirming && plan && (
        <ConfirmModal
          title="Supprimer le programme de lecture ?"
          actions={[{ label: 'Supprimer', onConfirm: () => { deletePlan(plan.id); onDone({ text: 'Programme supprimé' }); } }]}
          onClose={() => setConfirming(false)}
        >
          Votre avancée ({plan.pagesRead.length} page{plan.pagesRead.length > 1 ? 's' : ''} lue{plan.pagesRead.length > 1 ? 's' : ''}) sera effacée. Cette action est définitive.
        </ConfirmModal>
      )}
    </>
  );
}

/** Creation and edition of a reading programme, in one sheet (Programme tab and reader). */
export default function ReadingPlanSheet({ open, plan, prefill, replaceId, onClose, onDone }: Props) {
  return (
    <BottomSheet open={open} title={plan ? 'Modifier le programme' : 'Nouveau programme de lecture'} onClose={onClose}>
      <Form plan={plan} prefill={prefill} replaceId={replaceId} onDone={onDone} />
    </BottomSheet>
  );
}
