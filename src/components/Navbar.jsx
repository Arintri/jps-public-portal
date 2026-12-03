import { useState } from 'react';
import {
  FileSearch,
  Home,
  LogIn,
  Menu,
  UserCog,
  UserPlus,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import ClubLogo from './ClubLogo';

function LanguageSwitcher() {
  const { mode, setMode, t } = useLanguage();

  const options = [
    { id: 'auto', label: t('langAuto'), isAuto: true },
    { id: 'en', label: t('langEn') },
    { id: 'bn', label: t('langBn') },
  ];

  return (
    <div
      role="group"
      aria-label="Language selector"
      className="inline-flex items-center rounded-full bg-slate-900 border border-slate-700/80 p-0.5 shadow-inner shrink-0"
    >
      {options.map((opt) => {
        const active = mode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setMode(opt.id)}
            className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-bold transition cursor-pointer ${
              active
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {opt.isAuto && (
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  active
                    ? 'bg-emerald-700 animate-ping'
                    : 'bg-emerald-400/70'
                }`}
              />
            )}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function Navbar({ activeView, isLoggedIn, onNavigate }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { t } = useLanguage();

  const handleNavClick = (view) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  const navItems = [
    {
      id: 'home',
      label: t('navHome'),
      icon: Home,
      isActive: activeView === 'home',
    },
    {
      id: 'register',
      label: t('navNewReg'),
      icon: UserPlus,
      isActive: activeView === 'register',
      highlight: true,
    },
    {
      id: 'track',
      label: t('navTrack'),
      icon: FileSearch,
      isActive: activeView === 'track',
    },
    {
      id: 'update',
      label: t('navUpdate'),
      icon: UserCog,
      isActive: activeView === 'update',
    },
    {
      id: 'login',
      label: t('navLogin'),
      icon: LogIn,
      isActive: activeView === 'login' || activeView === 'dashboard',
      hasLoggedInDot: isLoggedIn,
    },
  ];

  return (
    <nav className="sticky top-0 z-40 bg-slate-950/95 backdrop-blur-md border-b border-slate-800 text-white shadow-sm">
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div className="flex items-center justify-between gap-2 h-16">
          {/* Left: Brand Emblem + Club Name */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-2.5 sm:gap-3 text-left group cursor-pointer focus:outline-none min-w-0"
          >
            <ClubLogo
              sizeClass="w-9 h-9 sm:w-10 sm:h-10"
              textClass="text-xs sm:text-sm"
              className="ring-2 ring-amber-400/40 group-hover:ring-amber-400/75 transition"
            />
            <div className="leading-tight min-w-0">
              <div className="text-xs sm:text-sm md:text-base font-bold tracking-wide text-white group-hover:text-amber-200 transition truncate">
                {t('clubName')}
              </div>
              <div className="text-[10px] sm:text-[11px] font-medium text-amber-300/90 truncate">
                {t('estdShort')}
              </div>
            </div>
          </button>

          {/* Right: Desktop Navigation + Language Switcher */}
          <div className="hidden xl:flex items-center gap-2">
            <div className="flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                      item.highlight
                        ? item.isActive
                          ? 'bg-amber-400 text-slate-950 shadow-xs'
                          : 'bg-amber-500/90 hover:bg-amber-400 text-slate-950 shadow-xs'
                        : item.isActive
                        ? 'bg-slate-800 text-amber-300 border border-amber-400/30'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                    {item.hasLoggedInDot && (
                      <span
                        className="w-2 h-2 rounded-full bg-emerald-400"
                        title="Logged in"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pl-2 border-l border-slate-800">
              <LanguageSwitcher />
            </div>
          </div>

          {/* Mobile / Tablet Right Controls: Always-visible Language Switcher + Hamburger */}
          <div className="xl:hidden flex items-center gap-2 shrink-0">
            <LanguageSwitcher />

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={
                mobileMenuOpen
                  ? 'Close navigation menu'
                  : 'Open navigation menu'
              }
              aria-expanded={mobileMenuOpen}
              className="inline-flex items-center justify-center p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5 sm:w-6 sm:h-6" />
              ) : (
                <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-slate-800 bg-slate-900 px-4 py-3 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-semibold transition cursor-pointer ${
                  item.highlight
                    ? 'bg-amber-500/95 hover:bg-amber-400 text-slate-950'
                    : item.isActive
                    ? 'bg-slate-800 text-amber-300 border border-amber-400/30'
                    : 'text-slate-200 hover:bg-slate-800'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.hasLoggedInDot && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                    {t('activeBadge')}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </nav>
  );
}
