'use client';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, BookOpen, CalendarRange, BarChart3, Settings, Bookmark, Mail, GraduationCap, Users, Plus, CalendarDays, FileText, Menu, type LucideIcon } from 'lucide-react';
import { formatCompact, todayISO } from '@/lib/revision/schedule';
import MobileMenu from '@/components/MobileMenu';

/** Raw colours for inline styles (dynamic values); everywhere else prefer the Tailwind tokens (bg-brand, text-brand-ink…). */
export const BRAND = 'rgb(var(--qt-brand))';
export const BRAND_INK = 'rgb(var(--qt-brand-ink))';
export const GOLD = 'rgb(var(--qt-gold))';

export interface NavEntry {
  href: string;
  label: string;
  /** short label of the bottom bar */
  short?: string;
  /** line under the label in the mobile menu */
  hint?: string;
  icon: LucideIcon;
  /** true: also a tab of the mobile bottom bar (the menu and the desktop sidebar list every entry) */
  mobile: boolean;
  /** filet above the entry in the mobile menu */
  separated?: boolean;
}

export const NAV: NavEntry[] = [
  { href: '/', label: "Aujourd'hui", icon: Home, mobile: true },
  { href: '/sourates', label: 'Mes sourates', short: 'Sourates', icon: FileText, mobile: true },
  { href: '/coran', label: 'Coran', icon: BookOpen, mobile: true },
  { href: '/programme', label: 'Programme', hint: 'Révision et lecture', icon: CalendarRange, mobile: true },
  { href: '/pages', label: 'Mes pages', hint: 'Marque-pages et sourates favorites', icon: Bookmark, mobile: false },
  { href: '/progression', label: 'Progression', hint: 'Pages lues, maîtrise des sourates', icon: BarChart3, mobile: false },
  { href: '/mes-profs', label: 'Mes profs', hint: 'Invitation, partage, révocation', icon: GraduationCap, mobile: false },
  { href: '/mes-eleves', label: 'Mes élèves', hint: 'Pour les profs', icon: Users, mobile: false },
  { href: '/contact', label: 'Nous écrire', hint: 'Une question, un bug, une idée', icon: Mail, mobile: false },
  { href: '/parametres', label: 'Paramètres', hint: 'Affichage, cycles, données', icon: Settings, mobile: false, separated: true },
];

export function Brand({ className = '', onSurface = false }: { className?: string; onSurface?: boolean }) {
  return (
    <span className={`font-bold tracking-tight ${className}`}>
      Quran <span className={onSurface ? 'text-gold-ink' : 'text-gold'}>Tracker</span>
    </span>
  );
}

interface Props {
  children: React.ReactNode;
  onAdd?: () => void;
  addLabel?: string;
}

export default function AppShell({ children, onAdd, addLabel = 'Ajouter une sourate' }: Props) {
  const pathname = usePathname() || '/';
  const active = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));
  const date = formatCompact(todayISO());
  const menuId = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  // the page below the menu must not take focus or taps: `inert` (not typed by React 18, set on the node)
  useEffect(() => {
    const el = page.current;
    if (!el) return;
    if (menuOpen) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
    return () => el.removeAttribute('inert');
  }, [menuOpen]);
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <>
      <div ref={page} className="min-h-screen bg-canvas text-ink">
        {/* Desktop sidebar */}
        <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[244px] flex-col px-4 py-6 text-on-chrome bg-chrome">
          <Brand className="text-[24px] px-3 pb-6 border-b border-on-chrome/10 mb-6" />
          <nav className="flex flex-col gap-1" aria-label="Navigation">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={active(href) ? 'page' : undefined}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-[15px] font-medium transition-colors ${
                  active(href) ? 'bg-on-chrome/10 text-on-chrome' : 'text-on-chrome/75 hover:bg-on-chrome/5'
                }`}
              >
                <Icon size={19} aria-hidden />
                {label}
              </Link>
            ))}
          </nav>
        </aside>

        <div className="lg:pl-[244px]">
          {/* Mobile header */}
          <header
            data-app-header
            className="lg:hidden bg-chrome text-on-chrome pb-3.5 flex items-center gap-2 pt-[max(0.875rem,env(safe-area-inset-top))] pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))]"
          >
            <Brand className="text-[22px]" />
            <span className="ml-auto flex items-center gap-2 text-[13px] text-on-chrome/85">
              <CalendarDays size={16} aria-hidden /> {date}
            </span>
            <button
              ref={menuButton}
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Ouvrir le menu"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-controls={menuId}
              className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center outline-none active:bg-on-chrome/10 focus-visible:ring-2 ring-gold"
            >
              <Menu size={24} aria-hidden />
            </button>
          </header>

          {/* Desktop top bar */}
          <div data-app-header className="hidden lg:flex items-center justify-end gap-5 h-16 px-8 bg-surface border-b border-line-soft">
            <span className="flex items-center gap-2 text-[14px] text-ink-2">
              <CalendarDays size={17} aria-hidden /> {date}
            </span>
            {onAdd && (
              <button
                onClick={onAdd}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-[14px] font-semibold text-on-brand bg-brand shadow-card"
              >
                <Plus size={17} aria-hidden /> {addLabel}
              </button>
            )}
          </div>

          <main className="px-5 lg:px-8 pt-5 lg:pt-7 pb-[calc(7rem+env(safe-area-inset-bottom))] lg:pb-10 max-w-[1200px]">{children}</main>
        </div>

        {/* Mobile bottom nav */}
        <nav aria-label="Navigation principale" className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-line px-2 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex">
          {NAV.filter((n) => n.mobile).map(({ href, label, short, icon: Icon }) => {
            const on = active(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={on ? 'page' : undefined}
                className={`flex-1 min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl ${on ? 'bg-brand-tint text-brand-ink' : 'text-ink-3'}`}
              >
                <Icon size={21} aria-hidden />
                <span className="text-[12px] font-semibold">{short ?? label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <MobileMenu id={menuId} open={menuOpen} entries={NAV} isActive={active} date={date} brand={<Brand className="text-[20px]" onSurface />} onClose={closeMenu} opener={menuButton} />
    </>
  );
}

export function PageTitle({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-5">
      <h1 className="text-[30px] lg:text-[34px] font-bold leading-tight text-ink">{children}</h1>
      <div className="mt-1.5 h-[3px] w-10 rounded-full bg-gold" />
      {sub && <p className="mt-2 text-[15px] text-ink-3 lg:hidden">{sub}</p>}
    </div>
  );
}
