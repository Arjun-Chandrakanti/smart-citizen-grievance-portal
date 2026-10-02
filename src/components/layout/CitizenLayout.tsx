import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  PlusCircle, 
  FileText, 
  Search, 
  Bell, 
  MessageSquare, 
  LogOut, 
  User, 
  ShieldCheck,
  Menu,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { NotificationsModal } from '../common/NotificationsModal.tsx';
import { LanguageSelector } from '../common/LanguageSelector.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { ThemeToggle } from '../../context/ThemeContext.tsx';

export type CitizenTab = 'dashboard' | 'lodge' | 'my-grievances' | 'track' | 'feedback';

interface CitizenLayoutProps {
  currentTab: CitizenTab;
  onNavigate: (tab: CitizenTab) => void;
  onSelectGrievance?: (grievanceId: string) => void;
  children: React.ReactNode;
}

export const CitizenLayout: React.FC<CitizenLayoutProps> = ({
  currentTab,
  onNavigate,
  onSelectGrievance,
  children
}) => {
  const { user, logout, unreadCount } = useAuth();
  const { t } = useLanguage();
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navItems: { id: CitizenTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: t('dashboard', 'Dashboard'), icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'lodge', label: t('lodgeGrievance', 'Lodge Grievance'), icon: <PlusCircle className="w-4 h-4" /> },
    { id: 'my-grievances', label: t('myGrievances', 'My Grievances'), icon: <FileText className="w-4 h-4" /> },
    { id: 'track', label: t('trackGrievance', 'Track Grievance'), icon: <Search className="w-4 h-4" /> },
    { id: 'feedback', label: t('feedback', 'Feedback'), icon: <MessageSquare className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-150">
      {/* Top Navbar */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo & Portal Info */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-slate-900 dark:text-white text-sm sm:text-base leading-none block">
                {t('citizenPortal', 'CITIZEN PORTAL')}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {t('welcome', 'Welcome')}, {user?.fullName || 'Citizen'}
              </span>
            </div>
          </div>

          {/* Desktop Nav Items */}
          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`px-3 py-2 text-xs sm:text-sm font-medium rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer ${
                  currentTab === item.id
                    ? 'text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {/* Language Selector */}
            <LanguageSelector variant="header" className="scale-95" />

            {/* Theme Toggle */}
            <ThemeToggle />

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => setIsNotificationsOpen(true)}
              className="relative p-2 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              title={t('notifications', 'Notifications')}
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-rose-500 rounded-full ring-2 ring-white dark:ring-slate-900" />
              )}
            </button>

            {/* User Profile Badge */}
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
              <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 flex items-center justify-center font-semibold text-xs">
                {user?.fullName?.charAt(0) || <User className="w-4 h-4" />}
              </div>
              <div className="text-left hidden md:block">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block leading-tight">
                  {user?.fullName}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase tracking-wide">
                  {t('citizen', 'Citizen')}
                </span>
              </div>
            </div>

            {/* 3-line Hamburger Menu Toggle */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              aria-label="Toggle navigation menu"
              title="Menu"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* 3-line Navigation Menu Dropdown */}
        {isMobileMenuOpen && (
          <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 pt-2 pb-4 space-y-1 shadow-lg animate-in fade-in duration-100">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setIsMobileMenuOpen(false);
                }}
                className={`w-full px-3 py-2 text-sm font-medium rounded-lg flex items-center gap-2.5 transition-colors text-left cursor-pointer ${
                  currentTab === item.id
                    ? 'text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}

            {/* Notifications Menu Option */}
            <button
              type="button"
              onClick={() => {
                setIsNotificationsOpen(true);
                setIsMobileMenuOpen(false);
              }}
              className="w-full px-3 py-2 text-sm font-medium rounded-lg flex items-center justify-between text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <Bell className="w-4 h-4" />
                <span>{t('notifications', 'Notifications')}</span>
              </div>
              {unreadCount > 0 && (
                <span className="text-xs bg-rose-500 text-white font-bold px-2 py-0.5 rounded-full">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Logout Option */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  logout();
                }}
                className="w-full px-3 py-2 text-sm font-medium rounded-lg flex items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors text-left cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('logout', 'Log Out')}</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {children}
      </main>

      {/* Notifications Drawer */}
      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        onSelectGrievance={onSelectGrievance}
      />
    </div>
  );
};
