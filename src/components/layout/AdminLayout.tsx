import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  FileStack, 
  Building2, 
  Users, 
  Layers, 
  Clock, 
  BarChart3, 
  Bell, 
  LogOut, 
  ShieldAlert,
  CheckSquare,
  Menu,
  X,
  Mail
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { NotificationsModal } from '../common/NotificationsModal.tsx';
import { LanguageSelector } from '../common/LanguageSelector.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { ThemeToggle } from '../../context/ThemeContext.tsx';
import { apiClient } from '../../api/client.ts';

export type AdminTab = 
  | 'dashboard' 
  | 'officers'
  | 'departments'
  | 'categories'
  | 'grievances' 
  | 'reports'
  | 'feedback-review'
  | 'sla'
  | 'contact-messages';

interface AdminLayoutProps {
  currentTab: AdminTab;
  onNavigate: (tab: AdminTab) => void;
  onSelectGrievance?: (grievanceId: string) => void;
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  currentTab,
  onNavigate,
  onSelectGrievance,
  children
}) => {
  const { user, logout, unreadCount } = useAuth();
  const { t } = useLanguage();
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [unreadContactCount, setUnreadContactCount] = useState(0);

  useEffect(() => {
    apiClient.getContactMessages('UNREAD')
      .then(msgs => setUnreadContactCount(Array.isArray(msgs) ? msgs.length : 0))
      .catch(() => setUnreadContactCount(0));
  }, [currentTab]);

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: t('dashboard', 'Dashboard'), icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'officers', label: t('officers', 'Officers'), icon: <Users className="w-4 h-4" /> },
    { id: 'departments', label: t('departments', 'Departments'), icon: <Building2 className="w-4 h-4" /> },
    { id: 'categories', label: t('categories', 'Categories'), icon: <Layers className="w-4 h-4" /> },
    { id: 'grievances', label: t('grievances', 'Grievances'), icon: <FileStack className="w-4 h-4" /> },
    { id: 'reports', label: t('reports', 'Reports'), icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'feedback-review', label: t('feedbackReview', 'Feedback Review'), icon: <CheckSquare className="w-4 h-4" /> },
    { id: 'contact-messages', label: t('contactMessages', 'Contact Messages'), icon: <Mail className="w-4 h-4" /> },
    { id: 'sla', label: t('slaConfig', 'SLA Config'), icon: <Clock className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-150">
      {/* Top Navbar - Clean: Only logo/title, user name/role, language, theme, notifications, hamburger */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-700 text-white flex items-center justify-center font-bold">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-slate-900 dark:text-white text-sm sm:text-base leading-none block">
                {t('adminConsole', 'ADMINISTRATION CONSOLE')}
              </span>
              <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
                {t('admin', 'Admin')}: {user?.fullName}
              </span>
            </div>
          </div>

          {/* Right Controls - Essential elements only */}
          <div className="flex items-center gap-2">
            {/* Language Selector */}
            <LanguageSelector variant="header" className="scale-95" />

            {/* Theme Toggle */}
            <ThemeToggle />

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => setIsNotificationsOpen(true)}
              className="relative p-2 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              title={t('notifications', 'Notifications')}
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-rose-500 rounded-full ring-2 ring-white dark:ring-slate-900" />
              )}
            </button>

            {/* Admin Badge */}
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
              <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-bold text-xs">
                {user?.fullName?.charAt(0) || 'A'}
              </div>
              <div className="text-left hidden md:block">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block leading-tight">
                  {user?.fullName}
                </span>
                <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium block uppercase tracking-wide">
                  {t('admin', 'System Admin')}
                </span>
              </div>
            </div>

            {/* 3-line Hamburger Menu Toggle */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              aria-label={t('toggleMenu', 'Toggle navigation menu')}
              title={t('menu', 'Menu')}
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
                className={`w-full px-3 py-2 text-xs sm:text-sm font-medium rounded-lg flex items-center gap-2.5 transition-colors text-left cursor-pointer ${
                  currentTab === item.id
                    ? 'text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </div>
                {item.id === 'contact-messages' && unreadContactCount > 0 && (
                  <span className="text-[11px] bg-rose-500 text-white font-bold px-2 py-0.5 rounded-full ml-auto">
                    {unreadContactCount}
                  </span>
                )}
              </button>
            ))}

            {/* Notifications Menu Option */}
            <button
              type="button"
              onClick={() => {
                setIsNotificationsOpen(true);
                setIsMobileMenuOpen(false);
              }}
              className="w-full px-3 py-2 text-xs sm:text-sm font-medium rounded-lg flex items-center justify-between text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left cursor-pointer"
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
                className="w-full px-3 py-2 text-xs sm:text-sm font-medium rounded-lg flex items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors text-left cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('logout', 'Log Out')}</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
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
