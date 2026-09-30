import React from 'react';
import { ShieldCheck, GraduationCap } from 'lucide-react';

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
                SMART CITIZEN GRIEVANCE PORTAL
              </span>
            </div>
            <p className="text-slate-400 text-xs sm:text-sm leading-relaxed max-w-md mb-4">
              A transparent, centralized digital framework enabling citizens to lodge civic grievances, 
              empowering officers to record ground-level progress, and providing administrators 
              with real-time SLA oversight.
            </p>
          </div>

          {/* Col 2: Navigation Links */}
          <div>
            <h4 className="text-white font-semibold text-sm mb-3">Navigation</h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  About
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Contact
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenTrack}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Track Grievance
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Portal Access & Legal */}
          <div>
            <h4 className="text-white font-semibold text-sm mb-3">Access</h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLogin()}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Login
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenRegister}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Register
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Disclaimer */}
        <div className="pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            &copy; {new Date().getFullYear()} Smart Citizen Grievance Portal. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <span>Centralized Civic Redressal</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
