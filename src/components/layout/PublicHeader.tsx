import React, { useState, useEffect } from 'react';
import { ShieldCheck, Menu, X, Mail, LogIn, UserPlus, ArrowDownToLine } from 'lucide-react';
import { LanguageSelector } from '../common/LanguageSelector.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { ThemeToggle } from '../../context/ThemeContext.tsx';

interface PublicHeaderProps {
  currentTab: 'home' | 'about' | 'citizen-guide' | 'contact';
  onNavigate: (tab: 'home' | 'about' | 'citizen-guide' | 'contact') => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
}

const FONT_SCALE_KEY = 'scgp_font_scale';
type FontScale = 'sm' | 'md' | 'lg';

const FONT_SCALE_PX: Record<FontScale, string> = {
  sm: '14.5px',
  md: '16px',
  lg: '17.5px'
};

export const PublicHeader: React.FC<PublicHeaderProps> = ({
  currentTab,
  onNavigate,
  onOpenLogin,
  onOpenRegister
}) => {
  const { t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [fontScale, setFontScale] = useState<FontScale>(() => {
    try {
      const saved = localStorage.getItem(FONT_SCALE_KEY) as FontScale | null;
      return saved && saved in FONT_SCALE_PX ? saved : 'md';
    } catch {
      return 'md';
    }
  });

  useEffect(() => {
    document.documentElement.style.fontSize = FONT_SCALE_PX[fontScale];
    try {
      localStorage.setItem(FONT_SCALE_KEY, fontScale);
    } catch {}
  }, [fontScale]);

  const navItems: Array<{ id: 'home' | 'about' | 'citizen-guide' | 'contact'; label: string }> = [
    { id: 'home', label: t('home', 'Home') },
    { id: 'about', label: t('about', 'About') },
    { id: 'citizen-guide', label: t('citizenGuide', 'Citizen Guide') },
    { id: 'contact', label: t('contact', 'Contact') }
  ];

  return (
    <header className="relative z-40 bg-white dark:bg-slate-900 shadow-xs transition-colors duration-150">
      {/* Subtle 3px saffron / white / green top accent bar */}
      <div className="civic-accent-bar" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      {/* Tier 1: Top Utility Bar */}
      <div className="bg-navy-950 text-slate-200 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-9 py-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs">
          {/* Left: Contact Link & Skip to main content */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                onNavigate('contact');
                setMobileMenuOpen(false);
              }}
              className="inline-flex items-center gap-1.5 text-slate-200 hover:text-white transition-colors cursor-pointer font-medium"
            >
              <Mail className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span>{t('contact', 'Contact')}</span>
            </button>

            <span className="hidden sm:inline text-white/20" aria-hidden="true">|</span>

            <a
              href="#main-content"
              className="hidden sm:inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
            >
              <ArrowDownToLine className="w-3 h-3 text-slate-400" />
              <span>{t('skipToMain', 'Skip to main content')}</span>
            </a>
          </div>

          {/* Right: Accessibility text size, Theme, Language, Login, Register */}
          <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
            {/* Font-size accessibility controls */}
            <div
              className="hidden sm:inline-flex items-center rounded border border-white/15 bg-white/6 overflow-hidden"
              role="group"
              aria-label={t('textSizeControls', 'Text size controls')}
            >
              {(
                [
                  { id: 'sm', label: 'A-', title: 'Decrease text size' },
                  { id: 'md', label: 'A', title: 'Default text size' },
                  { id: 'lg', label: 'A+', title: 'Increase text size' }
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFontScale(opt.id)}
                  title={opt.title}
                  aria-label={opt.title}
                  aria-pressed={fontScale === opt.id}
                  className={`px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer border-r last:border-r-0 border-white/15 ${
                    fontScale === opt.id
                      ? 'bg-sky-500/30 text-white'
                      : 'text-slate-300 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <ThemeToggle variant="topbar" />
            <LanguageSelector variant="topbar" />

            <span className="hidden md:inline text-white/20" aria-hidden="true">|</span>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenLogin();
              }}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/12 rounded border border-white/20 transition-colors cursor-pointer"
            >
              <LogIn className="w-3 h-3 text-sky-300" />
              <span>{t('login', 'Login')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenRegister();
              }}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-saffron-600 hover:bg-saffron-500 rounded transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3 h-3" />
              <span>{t('register', 'Register')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tier 2: Main Branding Header */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 flex items-center justify-between gap-4">
          <div
            onClick={() => {
              onNavigate('home');
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-3 sm:gap-4 cursor-pointer select-none group min-w-0"
          >
            <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-md bg-navy-900 dark:bg-navy-800 text-white flex items-center justify-center shrink-0 overflow-hidden border border-navy-800 dark:border-navy-700 group-hover:bg-navy-800 transition-colors">
              <ShieldCheck className="w-6 h-6 sm:w-7 sm:h-7" />
              <div className="absolute bottom-0 inset-x-0 grid grid-cols-3 h-[3px]" aria-hidden="true">
                <span className="bg-saffron-500" />
                <span className="bg-white" />
                <span className="bg-civic-600" />
              </div>
            </div>

            <div className="min-w-0">
              <span className="font-bold text-navy-950 dark:text-white tracking-tight text-base sm:text-xl lg:text-2xl block leading-tight">
                {t('portalTitle', 'SMART CITIZEN GRIEVANCE PORTAL')}
              </span>
              <span className="text-xs sm:text-sm text-navy-700 dark:text-sky-300 font-medium block leading-snug mt-0.5">
                {t('tagline', 'Civic Redressal & Accountability Portal')}
              </span>
            </div>
          </div>

          {/* Right side: compact civic descriptor on desktop, hamburger on mobile */}
          <div className="hidden lg:flex items-center gap-6 shrink-0 text-right">
            <div className="border-l-2 border-civic-600 pl-3.5 py-0.5">
              <p className="text-xs font-semibold text-navy-900 dark:text-slate-100">
                {t('heroTitle1', 'Transparent Civic Redressal.')}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {t('heroTitle2', 'Accountable Resolution.')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 text-navy-900 dark:text-slate-200 hover:bg-navy-50 dark:hover:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer shrink-0"
            aria-label={t('toggleMenu', 'Toggle navigation menu')}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Tier 3: Horizontal Navy Navigation Bar */}
      <nav
        className="hidden md:block bg-navy-900 dark:bg-navy-950 text-white border-b border-navy-800 dark:border-slate-800"
        aria-label="Primary navigation"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between">
          <div className="flex items-center h-full">
            {navItems.map((item) => {
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative h-full px-5 text-sm font-medium transition-colors cursor-pointer flex items-center border-r border-white/10 first:border-l first:border-white/10 ${
                    isActive
                      ? 'bg-navy-800 dark:bg-navy-900 text-white font-semibold'
                      : 'text-slate-100/90 hover:bg-navy-800/70 hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      className="absolute bottom-0 inset-x-0 h-[3px] bg-saffron-500"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-navy-800 bg-navy-900 dark:bg-navy-950 text-white px-4 py-3 space-y-1.5">
          {navItems.map((item) => {
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3.5 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-navy-800 text-white font-semibold border-l-3 border-saffron-500'
                    : 'text-slate-200 hover:bg-navy-800/70 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          <div className="pt-2.5 mt-2 border-t border-white/12 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenLogin();
              }}
              className="px-3 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/18 rounded-md border border-white/15 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <LogIn className="w-3.5 h-3.5" />
              {t('login', 'Login')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenRegister();
              }}
              className="px-3 py-2 text-xs font-semibold text-white bg-saffron-600 hover:bg-saffron-500 rounded-md cursor-pointer flex items-center justify-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {t('register', 'Register')}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
