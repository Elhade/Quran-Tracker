'use client';
import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Monitor, Moon, Sun } from 'lucide-react';
import AppShell, { PageTitle, BRAND, BRAND_INK } from '@/components/AppShell';
import AccountCard from '@/components/AccountCard';
import NumberField from '@/components/NumberField';
import MarksCard from '@/components/MarksCard';
import InkPrefsCard from '@/components/InkPrefsCard';
import TeachersCard from '@/components/TeachersCard';
import HeaderColorCard from '@/components/HeaderColorCard';
import ConfirmModal from '@/components/ConfirmModal';
import { useAuthStore } from '@/store/useAuthStore';
import { useRevisionStore } from '@/store/useRevisionStore';
import { useThemeStore } from '@/store/useThemeStore';
import type { Theme } from '@/lib/theme';
import { MAX_CYCLE, AUTO_MAX_CYCLE, LEVELS, LEVEL_LABEL, fmtQty, getSurah, itemPages, levelLoads, smoothedProfile, overload, scopeLabel, toHizb, todayISO, totalPerDay } from '@/lib/revision/schedule';
import { LEVEL_STYLE } from '@/lib/revision/level-style';

const card = 'bg-surface rounded-2xl border border-line-soft p-5 shadow-card';

const THEME_CHOICES: { key: Theme; label: string; icon: typeof Sun }[] = [
  { key: 'light', label: 'Clair', icon: Sun },
  { key: 'dark', label: 'Sombre', icon: Moon },
  { key: 'system', label: 'Système', icon: Monitor },
];

/** Thème de l'application : s'applique tout de suite et se retient sur cet appareil. */
function DisplayCard({ className }: { className: string }) {
  const { theme, setTheme } = useThemeStore();
  return (
    <section className={className} aria-labelledby="affichage-titre">
      <h2 id="affichage-titre" className="text-[17px] font-bold">Thème</h2>
      <p className="text-[13px] text-ink-3 mt-1 mb-3">Apparence de l’application</p>
      <div role="radiogroup" aria-label="Thème" className="grid grid-cols-3 gap-1 p-1 rounded-[14px] bg-sunken">
        {THEME_CHOICES.map(({ key, label, icon: Icon }) => {
          const on = theme === key;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setTheme(key)}
              className={`min-h-[44px] rounded-[10px] flex items-center justify-center gap-1 sm:gap-2 text-[13px] sm:text-[15px] font-semibold outline-none focus-visible:ring-2 ring-gold ${on ? 'bg-surface text-ink shadow-card dark:bg-line' : 'text-ink-3'}`}
            >
              <Icon size={16} aria-hidden /> {label}
            </button>
          );
        })}
      </div>
      <p className="text-[13px] text-ink-3 mt-2.5 leading-snug">
        « Système » suit le réglage du téléphone. En sombre, la page du Coran peut rester en papier : choix sur la page Coran.
      </p>

    </section>
  );
}

/** Sources of the text and fonts (moved here from the removed Profil page). */
function AboutCard({ className }: { className: string }) {
  return (
    <section className={className}>
      <h2 className="text-[17px] font-bold mb-2">À propos</h2>
      <p className="text-[13px] text-ink-2">Texte et polices de page : King Fahd Glorious Quran Printing Complex (polices QPC v4, mushaf de Médine), servies par Quran Foundation ; versets et données : API quran.com ; cartouches de sourate : police « Surah Header » du Complexe. Application gratuite et non commerciale.</p>
      <p className="text-[12px] text-ink-3 mt-1">Les droits d’utilisation des polices du Complexe sont en cours de confirmation.</p>
      <p className="text-[13px] font-semibold text-ink-2 mt-3">Quran Tracker · version {process.env.NEXT_PUBLIC_APP_VERSION}</p>
    </section>
  );
}

/** A titled, collapsible group of cards (all open by default); the cards keep their own design. */
function Group({ id, title, summary, children }: { id: string; title: string; summary: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section aria-labelledby={`g-${id}`}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="w-full min-h-[44px] flex items-center gap-3 text-left mb-3">
        <h2 id={`g-${id}`} className="text-[20px] font-bold">{title}</h2>
        <span className="text-[13px] text-ink-3 truncate">{summary}</span>
        <span className="ml-auto text-ink-3">{open ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}</span>
      </button>
      {open && children}
    </section>
  );
}

export default function ParametresPage() {
  const { items, levelDays, plan, setLevelDays, setPlan, removeItem } = useRevisionStore();
  const user = useAuthStore((st) => st.user);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [wipe, setWipe] = useState(false);

  const loads = useMemo(() => levelLoads(items, levelDays), [items, levelDays]);
  const total = totalPerDay(items, levelDays);
  const cap = plan.mode === 'auto' ? plan.maxHizbPerDay : undefined;
  const profile = useMemo(() => smoothedProfile(items, levelDays, todayISO(), cap), [items, levelDays, cap]);
  const over = cap ? overload(profile.perDay, cap) : null;
  const heavy = useMemo(
    () => items.filter((i) => levelDays[i.level] > 1 && toHizb(itemPages(i)) > Math.max(1, profile.avg)).sort((a, b) => itemPages(b) - itemPages(a)).slice(0, 3),
    [items, levelDays, profile.avg]
  );
  const auto = plan.mode === 'auto';

  const modeBtn = (mode: 'manuel' | 'auto', label: string, hint: string) => (
    <button
      onClick={() => setPlan({ mode })}
      className="flex-1 text-left rounded-xl border p-3"
      style={plan.mode === mode ? { background: BRAND, borderColor: BRAND, color: 'rgb(var(--qt-on-brand))' } : { background: 'rgb(var(--qt-surface))', borderColor: 'rgb(var(--qt-line))' }}
    >
      <div className="text-[15px] font-semibold">{label}</div>
      <div className={`text-[12px] ${plan.mode === mode ? '' : 'text-ink-3'}`}>{hint}</div>
    </button>
  );

  return (
    <AppShell>
      <PageTitle>Paramètres</PageTitle>
      {mounted && (
        <div className="space-y-6">
        <Group id="affichage" title="Affichage" summary={'Thème et cartouche'}>
          <div className="grid gap-5 lg:grid-cols-2 items-start">
          <DisplayCard className={`${card}`} />

          {/* Ligne 1 : les deux réglages qui se complètent */}
          <HeaderColorCard className="bg-surface rounded-2xl border border-line-soft px-5 py-3 shadow-card" />
          </div>
        </Group>
        <Group id="planification" title="Planification" summary={auto ? 'Semi-auto' : 'Manuel'}>
          <div className="grid gap-5 lg:grid-cols-2 items-stretch">
          <section className={card}>
            <h2 className="text-[17px] font-bold mb-1">Cycle des tableaux</h2>
            <p className="text-[13px] text-ink-3 mb-4">
              Chaque tableau est autonome : il doit être relu en entier pendant son cycle. Charge par jour = taille du tableau ÷ jours du cycle.
            </p>
            <div className="flex gap-2 mb-5">
              {modeBtn('manuel', 'Manuel', 'Je fixe le cycle de chaque tableau')}
              {modeBtn('auto', 'Semi-auto', 'Je fixe un maximum de hizb par jour')}
            </div>

            {auto && (
              <label className="flex items-center gap-3 mb-5">
                <span className="flex-1 text-[15px] font-medium">Maximum de hizb par jour</span>
                <NumberField
                  decimal min={0.5} max={60} value={plan.maxHizbPerDay}
                  onCommit={(n) => setPlan({ maxHizbPerDay: n })}
                  className="w-24 px-3 py-2 rounded-xl border border-line text-[16px] text-center"
                />
              </label>
            )}

            <div className="space-y-3">
              {loads.map((l) => (
                <div key={l.level} className="flex items-center gap-3">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ background: LEVEL_STYLE[l.level].dot }} />
                  <div className="flex-1 min-w-0">
                    <div className="text-[15px] font-medium">{LEVEL_LABEL[l.level]} <span className="text-[12px] font-normal text-ink-3">(max {auto ? AUTO_MAX_CYCLE[l.level] : MAX_CYCLE[l.level]} j)</span></div>
                    <div className="text-[12px] text-ink-3">{l.count} sourate{l.count > 1 ? 's' : ''} · {fmtQty(l.hizb)} hizb → <b>{fmtQty(l.perDay)} hizb/jour</b></div>
                  </div>
                  <NumberField
                    min={1} max={MAX_CYCLE[l.level]} value={levelDays[l.level]} disabled={auto}
                    onCommit={(n) => setLevelDays({ [l.level]: n })}
                    className="w-20 px-3 py-2 rounded-xl border border-line text-[16px] text-center disabled:bg-canvas disabled:text-ink-3"
                  />
                  <span className="text-[13px] text-ink-3 w-8">jours</span>
                </div>
              ))}
            </div>

            <div className="mt-5 pt-4 border-t border-line-soft flex items-baseline justify-between">
              <span className="text-[14px] font-semibold">Minimum par jour</span>
              <span className="text-[20px] font-bold" style={{ color: BRAND_INK }}>≈ {fmtQty(Math.ceil(total * 10) / 10)} hizb</span>
            </div>
            {over && !over.ok && (
              <p className="mt-2 text-[13px] text-danger">
                Maximum de {fmtQty(cap!)} hizb dépassé trop souvent ou de trop : jusqu’à {over.days} jour{over.days > 1 ? 's' : ''} par semaine, +{fmtQty(over.worst)} hizb au plus. Augmentez le maximum ou retirez des sourates.
              </p>
            )}
            {over?.ok && over.days > 0 && (
              <p className="mt-2 text-[13px] text-gold-ink">
                Petit dépassement, sans gravité : {over.days} jour{over.days > 1 ? 's' : ''} par semaine au plus, +{fmtQty(over.worst)} hizb.
              </p>
            )}
            {over?.ok && <p className="mt-2 text-[12px] text-ink-3">Les cycles s’adaptent automatiquement quand vous ajoutez, retirez ou déplacez des sourates.</p>}

          </section>

          <section className={`${card} flex flex-col`}>
            <h2 className="text-[17px] font-bold mb-1">Régularité des journées</h2>
            <p className="text-[13px] text-ink-3 mb-4">
              Les prochains jours avec les cycles choisis. Les jours légers, des sourates « Intermédiaire » sont avancées pour réduire l’écart.
            </p>
            {items.length === 0 ? (
              <p className="flex-1 flex items-center justify-center text-center text-[14px] text-ink-3 rounded-xl bg-canvas p-6">
                Ajoutez des sourates pour voir la charge de vos journées.
              </p>
            ) : (
              <>
                <div className="flex items-end gap-1 h-44 mb-4">
                  {profile.perDay.map((v, i) => (
                    <div key={i} className="flex-1 rounded-t" title={`Jour ${i + 1} : ${fmtQty(v)} hizb`} style={{ height: `${(v / Math.max(profile.max, 0.1)) * 100}%`, minHeight: 2, background: cap && v > cap + 1e-6 ? 'rgb(var(--qt-danger))' : BRAND }} />
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[['Min', profile.min], ['Moyenne', profile.avg], ['Max', profile.max]].map(([label, v]) => (
                    <div key={label as string} className="rounded-xl bg-canvas py-2.5">
                      <div className="text-[18px] font-bold" style={{ color: BRAND_INK }}>{fmtQty(v as number)}</div>
                      <div className="text-[12px] text-ink-3">{label} · hizb/jour</div>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[12px] text-ink-3">Sur {profile.perDay.length} jours.</p>
                {(over ? !over.ok : profile.spread > 1) && heavy.length > 0 && (
                  <p className="mt-2 text-[13px] text-danger">
                    Écart de {fmtQty(profile.spread)} hizb entre vos jours : des blocs sont trop gros pour être lissés. Découpez-les (moitié, tiers, quart, pages…) :{' '}
                    {heavy.map((i) => `${getSurah(i.surahNumber)?.name} (${scopeLabel(i)}, ${fmtQty(toHizb(itemPages(i)))} hizb)`).join(' · ')}.
                  </p>
                )}
              </>
            )}
          </section>

          {/* Ligne 2 : compte et données */}
          </div>
        </Group>
        <Group id="annotations" title="Annotations" summary={'Couleurs et gestes du stylet'}>
          <div className="grid gap-5 lg:grid-cols-2 items-start">
          <InkPrefsCard className={card} />
          </div>
        </Group>
        <Group id="compte" title="Compte et données" summary={user ? 'Connecté' : 'Non connecté'}>
          <div className="grid gap-5 lg:grid-cols-2 items-stretch">
          <AccountCard />

          <MarksCard className={card} />
          <TeachersCard className={card} />
          <section className={card}>
            <h2 className="text-[17px] font-bold mb-1">Données</h2>
            <p className="text-[13px] text-ink-3 mb-4">{user ? 'Sauvegardées sur cet appareil et sur ton compte.' : 'Stockées uniquement sur cet appareil.'} {items.length} sourate{items.length > 1 ? 's' : ''} suivie{items.length > 1 ? 's' : ''}.</p>
            <button
              disabled={items.length === 0}
              onClick={() => setWipe(true)}
              className="px-4 py-2.5 rounded-xl text-[14px] font-semibold border border-danger-line text-danger disabled:opacity-40"
            >
              Tout supprimer
            </button>
            {wipe && (
              <ConfirmModal title="Tout supprimer ?" onClose={() => setWipe(false)} actions={[{ label: 'Supprimer les sourates', onConfirm: () => items.forEach((i) => removeItem(i.id)) }]}>
                Les sourates suivies et leur historique de révision seront supprimés. Les traits du stylet sont conservés.
              </ConfirmModal>
            )}
          </section>

          </div>
        </Group>
        <Group id="apropos" title="À propos" summary={`Version ${process.env.NEXT_PUBLIC_APP_VERSION}`}>
          <div className="grid gap-5 lg:grid-cols-2 items-start">
          <AboutCard className={card} />
          </div>
        </Group>
        </div>
      )}
    </AppShell>
  );
}
