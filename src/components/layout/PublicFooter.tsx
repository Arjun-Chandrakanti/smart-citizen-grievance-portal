import React from 'react';
import { ShieldCheck, Mail, Search, Building2, LogIn } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.tsx';

interface PublicFooterProps {
  onNavigate: (tab: 'home' | 'about' | 'contact') => void;
  onOpenTrack: () => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
}

export const PublicFooter: React.FC<PublicFooterProps> = ({
  onNavigate,
  onOpenTrack,
  onOpenLogin,
  onOpenRegister
}) => {
  const { t } = useLanguage();

  return (
    <footer className="bg-navy-950 text-slate-300 border-t border-navy-800 transition-colors">
      <div className="civic-accent-bar" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Col 1: Portal Identity */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-3 mb-3.5">
              <div className="relative w-10 h-10 rounded-md bg-white/10 border border-white/20 text-white flex items-center justify-center shrink-0 overflow-hidden">
                <ShieldCheck className="w-5 h-5" />
                <div className="absolute bottom-0 inset-x-0 grid grid-cols-3 h-[2px]" aria-hidden="true">
                  <span className="bg-saffron-500" />
                  <span className="bg-white" />
                  <span className="bg-civic-600" />
                </div>
              </div>
              <div>
                <span className="text-white font-bold text-sm sm:text-base tracking-tight block leading-tight">
                  {t('portalTitle', 'SMART CITIZEN GRIEVANCE PORTAL')}
                </span>
                <span className="text-xs text-sky-300/90 block mt-0.5">
                  {t('tagline', 'Civic Redressal & Accountability Portal')}
                </span>
              </div>
            </div>
            <p className="text-slate-300/80 text-xs sm:text-sm leading-relaxed max-w-md mb-5">
              {t('heroSubtitle', 'A centralized digital platform connecting citizens, administration, and ground-level officers for systematic resolution and public tracking of civic issues.')}
            </p>

            {/* Quick Channel Icons (mapped strictly to real portal routes) */}
            <div className="flex items-center gap-2.5" aria-label="Portal quick links">
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                title={t('contact', 'Contact')}
                aria-label={t('contact', 'Contact')}
                className="w-9 h-9 rounded-md bg-white/8 hover:bg-navy-700 border border-white/15 text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <Mail className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenTrack}
                title={t('trackGrievance', 'Track Grievance')}
                aria-label={t('trackGrievance', 'Track Grievance')}
                className="w-9 h-9 rounded-md bg-white/8 hover:bg-navy-700 border border-white/15 text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                title={t('about', 'About')}
                aria-label={t('about', 'About')}
                className="w-9 h-9 rounded-md bg-white/8 hover:bg-navy-700 border border-white/15 text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <Building2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenLogin}
                title={t('login', 'Login')}
                aria-label={t('login', 'Login')}
                className="w-9 h-9 rounded-md bg-white/8 hover:bg-navy-700 border border-white/15 text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Col 2: Navigation Links */}
          <div>
            <h4 className="text-white font-semibold text-sm mb-3 pb-1.5 border-b border-white/12">
              {t('portalInfo', 'Portal Information')}
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-300/85">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {t('home', 'Home')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {t('about', 'About')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {t('contact', 'Contact')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenTrack}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {t('trackGrievance', 'Track Grievance')}
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Portal Access */}
          <div>
            <h4 className="text-white font-semibold text-sm mb-3 pb-1.5 border-b border-white/12">
              {t('loginAs', 'Login As')}
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-300/85">
              <li>
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {t('login', 'Login')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenRegister}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {t('register', 'Register')}
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-white/12 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>
            &copy; {new Date().getFullYear()} {t('portalTitle', 'Smart Citizen Grievance Portal')}.
          </p>
          <span>{t('centralizedCivicRedressal', 'Centralized Civic Grievance Redressal')}</span>
        </div>
      </div>
    </footer>
  );
};

export default PublicFooter;
