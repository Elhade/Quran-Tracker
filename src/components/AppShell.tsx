'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, BookOpen, CalendarRange, BarChart3, Settings, User, Plus, CalendarDays, FileText } from 'lucide-react';
import { formatLong, todayISO } from '@/lib/revision/schedule';

export const GREEN = '#0f4a3a';
export const GREEN_DARK = '#0b3a2d';
export const GOLD = '#d9b45f';

const NAV = [
  { href: '/', label: "Aujourd'hui", mobile: "Aujourd'hui", icon: Home, desktopOnly: false },
  { href: '/sourates', label: 'Mes sourates', mobile: 'Sourates', icon: BookOpen, desktopOnly: false },
  { href: '/coran', label: 'Coran', mobile: 'Coran', icon: FileText, desktopOnly: false },
  { href: '/programme', label: 'Programme', mobile: 'Programme', icon: CalendarRange, desktopOnly: false },
  { href: '/progression', label: 'Progression', mobile: 'Progression', icon: BarChart3, desktopOnly: true },
  { href: '/parametres', label: 'Paramètres', mobile: 'Profil', icon: Settings, mobileIcon: User, desktopOnly: false },
];

export function Brand({ className = '' }: { className?: string }) {
  return (
    <span className={`font-bold tracking-tight ${className}`}>
      Coran <span style={{ color: GOLD }}>Tracker</span>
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
  const date = formatLong(todayISO());

  return (
    <div className="min-h-screen bg-[#f6f4ef] text-[#1b2430]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[244px] flex-col px-4 py-6 text-white" style={{ background: GREEN }}>
        <Brand className="text-[24px] px-3 pb-6 border-b border-white/10 mb-6" />
        <nav className="flex flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-[15px] font-medium transition-colors ${
                active(href) ? 'bg-white/10 text-white' : 'text-white/75 hover:bg-white/5'
              }`}
            >
              <Icon size={19} />
              {label}
            </Link>
          ))}
        </nav>
      </aside>

      <div className="lg:pl-[244px]">
        {/* Mobile header */}
        <header className="lg:hidden text-white px-5 pt-5 pb-5 flex items-center justify-between" style={{ background: GREEN }}>
          <Brand className="text-[22px]" />
          <span className="flex items-center gap-2 text-[13px] text-white/85">
            <CalendarDays size={16} /> {date.replace(/^(\p{L}{3})\p{L}*/u, '$1.')}
          </span>
        </header>

        {/* Desktop top bar */}
        <div className="hidden lg:flex items-center justify-end gap-5 h-16 px-8 bg-white border-b border-[#ece8df]">
          <span className="flex items-center gap-2 text-[14px] text-[#3b4654]">
            <CalendarDays size={17} /> {date}
          </span>
          {onAdd && (
            <button
              onClick={onAdd}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-[14px] font-semibold text-white shadow-sm"
              style={{ background: GREEN }}
            >
              <Plus size={17} /> {addLabel}
            </button>
          )}
        </div>

        <main className="px-5 lg:px-8 pt-5 lg:pt-7 pb-28 lg:pb-10 max-w-[1200px]">{children}</main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#ece8df] px-2 pt-2 pb-3 flex">
        {NAV.filter((n) => !n.desktopOnly).map(({ href, mobile, icon, mobileIcon }) => {
          const Icon = mobileIcon ?? icon;
          const on = active(href);
          return (
            <Link key={href} href={href} className="flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-xl" style={on ? { background: '#e6f1ec' } : undefined}>
              <Icon size={21} style={{ color: on ? GREEN : '#7b8591' }} />
              <span className="text-[11px] font-semibold" style={{ color: on ? GREEN : '#7b8591' }}>{mobile}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function PageTitle({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-5">
      <h1 className="text-[30px] lg:text-[34px] font-bold leading-tight text-[#14202b]">{children}</h1>
      <div className="mt-1.5 h-[3px] w-10 rounded-full" style={{ background: GOLD }} />
      {sub && <p className="mt-2 text-[15px] text-[#6b7683] lg:hidden">{sub}</p>}
    </div>
  );
}
