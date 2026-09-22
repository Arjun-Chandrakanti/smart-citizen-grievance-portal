import React from 'react';
import { ShieldCheck } from 'lucide-react';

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
  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
        {/* Brand */}
        <div 
          onClick={() => onNavigate('home')}
          className="flex items-center gap-3 cursor-pointer select-none group"
        >
          <div className="w-10 h-10 rounded-lg bg-blue-700 text-white flex items-center justify-center shadow-xs group-hover:bg-blue-800 transition-colors">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="font-bold text-slate-900 tracking-tight text-base sm:text-lg block leading-tight">
              SMART CITIZEN GRIEVANCE PORTAL
            </span>
          </div>
        </div>

        {/* Navigation: Home | About | Contact */}
        <nav className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              currentTab === 'home'
                ? 'text-blue-700 bg-blue-50 font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              currentTab === 'about'
                ? 'text-blue-700 bg-blue-50 font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            About
          </button>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              currentTab === 'contact'
                ? 'text-blue-700 bg-blue-50 font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Contact
          </button>
        </nav>

        {/* Right side: Login | Register */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => onOpenLogin()}
            className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-blue-700 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer border border-transparent"
          >
            Login
          </button>
          <button
            type="button"
            onClick={onOpenRegister}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            Register
          </button>
        </div>
      </div>
    </header>
  );
};
