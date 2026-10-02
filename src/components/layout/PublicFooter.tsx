import React from 'react';
import { ShieldCheck } from 'lucide-react';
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
    <footer className="bg-slate-900 dark:bg-slate-950 text-slate-300 dark:text-slate-400 pt-12 pb-8 border-t border-slate-800 dark:border-slate-800/80 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {/* Col 1: Project Identity */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <span className="text-white font-bold text-base tracking-tight">
                {t('portalTitle', 'SMART CITIZEN GRIEVANCE PORTAL')}
              </span>
            </div>
            <p className="text-slate-400 text-xs sm:text-sm leading-relaxed max-w-md mb-4">
              {t('heroSubtitle', 'A centralized digital platform connecting citizens, administration, and ground-level officers for systematic resolution and public tracking of civic issues.')}
            </p>
          </div>

          {/* Col 2: Navigation Links */}
          <div>
            <h4 className="text-white font-semibold text-sm mb-3">
              {t('portalInfo', 'Portal Information')}
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-400">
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

          {/* Col 3: Portal Access & Roles */}
          <div>
            <h4 className="text-white font-semibold text-sm mb-3">
              {t('loginAs', 'Login As')}
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLogin()}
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

        {/* Bottom Disclaimer */}
        <div className="pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            &copy; {new Date().getFullYear()} {t('portalTitle', 'Smart Citizen Grievance Portal')}.
          </p>
          <div className="flex items-center gap-4">
            <span>{t('centralizedCivicRedressal', 'Centralized Civic Grievance Redressal')}</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default PublicFooter;
