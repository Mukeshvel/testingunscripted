import React from 'react';
import {
  CalendarCheck,
  Eye,
  History,
  PlusCircle,
  Users,
  Volume2,
} from 'lucide-react';
import type { AppScreen } from '../types/dosebridge';

interface HeaderNavProps {
  activeScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  onOpenAccessibility: () => void;
  highContrast: boolean;
}

const NAV_ITEMS: {
  id: Exclude<AppScreen, 'onboarding'>;
  desktopLabel: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'voice',
    desktopLabel: 'Voice Guide',
    mobileLabel: 'Guide',
    icon: Volume2,
  },
  {
    id: 'schedule',
    desktopLabel: 'Schedule',
    mobileLabel: 'Schedule',
    icon: CalendarCheck,
  },
  {
    id: 'add',
    desktopLabel: 'Add Rx',
    mobileLabel: 'Add Rx',
    icon: PlusCircle,
  },
  {
    id: 'caregiver',
    desktopLabel: 'Caregiver',
    mobileLabel: 'Care',
    icon: Users,
  },
  {
    id: 'history',
    desktopLabel: 'History',
    mobileLabel: 'History',
    icon: History,
  },
];

export const HeaderNav: React.FC<HeaderNavProps> = ({
  activeScreen,
  onNavigate,
  onOpenAccessibility,
  highContrast,
}) => {
  const borderCls = highContrast
    ? 'border-slate-900'
    : 'border-[var(--border-hairline)]';

  return (
    <>
      {/* Desktop & Mobile Top Bar (follows strict 3-zone contract on desktop, compact 56px on mobile) */}
      <header
        className={`sticky top-0 z-30 bg-[var(--surface-card)]/95 backdrop-blur-md border-b ${borderCls}`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 lg:h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('voice')}
            className="font-display text-xl font-bold tracking-tight text-[var(--ink-primary)] whitespace-nowrap shrink-0 min-h-[44px] flex items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] rounded-lg"
          >
            DoseBridge
          </button>

          {/* Zone 2: 5 concise single-line navigation links (desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-6"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[44px] px-1 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors ease-settle duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                    isActive
                      ? 'border-[var(--accent-primary)] text-[var(--accent-primary)]'
                      : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:border-slate-300'
                  }`}
                >
                  {item.desktopLabel}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary accessibility action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenAccessibility}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-colors ease-settle duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${
                highContrast
                  ? 'bg-[#0047AB] text-white hover:bg-[#003580]'
                  : 'bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)]'
              }`}
            >
              <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Display & Audio</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation Bar (hidden on lg+) */}
      <nav
        aria-label="Mobile navigation"
        className={`lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--surface-card)]/95 backdrop-blur-md border-t ${borderCls} pb-safe`}
      >
        <div className="grid grid-cols-5 h-16 max-w-xl mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 px-1 transition-colors ease-settle duration-150 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--accent-primary)] ${
                  isActive
                    ? 'text-[var(--accent-primary)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Icon
                  className={`w-5 h-5 shrink-0 ${isActive ? 'stroke-[2.5]' : 'stroke-[2]'}`}
                />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap truncate max-w-full">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
