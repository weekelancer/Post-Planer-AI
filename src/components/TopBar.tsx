import React from 'react';
import { CalendarClock, Layers, PenSquare, Settings, Sparkles } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export type AppView = 'composer' | 'brand-build' | 'studio' | 'schedule' | 'settings';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onPrimaryPublish: () => void;
  accentHex: string;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onSelectView,
  onPrimaryPublish,
  accentHex,
}) => {
  const { lang, setLang, t } = useLanguage();

  const navItems: Array<{ id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'composer', label: t.navComposer, icon: PenSquare },
    { id: 'brand-build', label: t.navBrandBuild, icon: Layers },
    { id: 'studio', label: t.navStudio, icon: Sparkles },
    { id: 'schedule', label: t.navSchedule, icon: CalendarClock },
    { id: 'settings', label: t.navSettings, icon: Settings },
  ];

  return (
    <>
      {/* Desktop & Mobile 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => onSelectView('composer')}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md"
          >
            PulseCraft Social
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-slate-900 dark:text-white border-current font-semibold'
                      : 'text-slate-500 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                  style={isActive ? { borderColor: accentHex } : undefined}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Language Switcher + Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label={t.langSwitchLabel}
              className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 p-0.5"
            >
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  lang === 'bn'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  lang === 'en'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={onPrimaryPublish}
              style={{ backgroundColor: accentHex }}
              className="px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white rounded-lg hover:opacity-90 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
            >
              {t.schedulePostCta}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar (under 15% mobile viewport height) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center px-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className="flex flex-col items-center justify-center min-h-[44px] min-w-[44px] cursor-pointer"
              style={isActive ? { color: accentHex } : undefined}
            >
              <Icon
                className={`w-5 h-5 ${
                  isActive ? '' : 'text-slate-500 dark:text-slate-400'
                }`}
              />
              <span
                className={`text-[11px] font-medium mt-0.5 tracking-tight whitespace-nowrap ${
                  isActive ? 'font-semibold' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
