import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { LanguageSelector } from '../common/LanguageSelector.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { ThemeToggle } from '../../context/ThemeContext.tsx';

interface PublicHeaderProps {
  currentTab: 'home' | 'about' | 'contact';
  onNavigate: (tab: 'home' | 'about' | 'contact') => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
}

export const PublicHeader: React.FC<PublicHeaderProps> = ({
  currentTab,
  onNavigate,
  onOpenLogin,
  onOpenRegister
}) => {
  const { t } = useLanguage();

  return (
    <header className="sticky top-0 z-40 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-xs transition-colors duration-150">
      {/* Top Government Strip with Language Dropdown */}
      <div className="bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 text-xs border-b border-slate-200 dark:border-slate-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] sm:text-xs text-slate-800 dark:text-slate-300 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="hidden sm:inline">Official Public Grievance Redressal System</span>
            <span className="sm:hidden">Public Grievance Portal</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Multi-language Selector matching screenshot */}
            <LanguageSelector variant="topbar" className="scale-90 sm:scale-95" />
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-17 flex items-center justify-between">
        {/* Brand */}
        <div 
          onClick={() => onNavigate('home')}
          className="flex items-center gap-3 cursor-pointer select-none group"
        >
          <div className="w-10 h-10 rounded-lg bg-blue-700 text-white flex items-center justify-center shadow-xs group-hover:bg-blue-800 transition-colors">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="font-bold text-slate-900 dark:text-white tracking-tight text-base sm:text-lg block leading-tight">
              {t('portalTitle', 'SMART CITIZEN GRIEVANCE PORTAL')}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              {t('tagline', 'Civic Redressal & Accountability Portal')}
            </span>
          </div>
        </div>

        {/* Navigation: Home | About | Contact */}
        <nav className="hidden md:flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              currentTab === 'home'
                ? 'text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 font-semibold'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {t('home', 'Home')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              currentTab === 'about'
                ? 'text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 font-semibold'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {t('about', 'About')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              currentTab === 'contact'
                ? 'text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 font-semibold'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {t('contact', 'Contact')}
          </button>
        </nav>

        {/* Right side: Language Selector + ThemeToggle + Login | Register */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden sm:block md:hidden">
            <LanguageSelector />
          </div>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => onOpenLogin()}
            className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer border border-transparent"
          >
            {t('login', 'Login')}
          </button>
          <button
            type="button"
            onClick={onOpenRegister}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            {t('register', 'Register')}
          </button>
        </div>
      </div>
    </header>
  );
};
