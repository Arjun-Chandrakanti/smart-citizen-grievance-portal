import React, { useState, useEffect } from 'react';
import {
  Bell,
  LogOut,
  Menu,
  X,
  User,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { LanguageSelector } from '../common/LanguageSelector.tsx';
import { ThemeToggle } from '../../context/ThemeContext.tsx';
import { NotificationsModal } from '../common/NotificationsModal.tsx';

export interface PortalNavItem<T extends string = string> {
  id: T;
  label: string;
  icon: React.ReactNode;
  badgeCount?: number;
}

interface PortalSidebarLayoutProps<T extends string> {
  portalTitle: string;
  portalSubtitle: string;
  portalIcon: React.ReactNode;
  userRoleLabel: string;
  navItems: PortalNavItem<T>[];
  currentTab: T;
  onNavigate: (tab: T) => void;
  onSelectGrievance?: (grievanceId: string) => void;
  children: React.ReactNode;
}

const SIDEBAR_STORAGE_KEY = 'scgp_sidebar_collapsed';

export function PortalSidebarLayout<T extends string>({
  portalTitle,
  portalSubtitle,
  portalIcon,
  userRoleLabel,
  navItems,
  currentTab,
  onNavigate,
  onSelectGrievance,
  children
}: PortalSidebarLayoutProps<T>) {
  const { user, logout, unreadCount } = useAuth();
  const { t } = useLanguage();
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // Persist desktop collapsed preference
  const toggleDesktopCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {}
      return next;
    });
  };

  // Handle left-side header toggle button: drawer on mobile/tablet, collapse on desktop
  const handleSidebarToggle = () => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      toggleDesktopCollapse();
    } else {
      setIsMobileDrawerOpen((prev) => !prev);
    }
  };

  // Close mobile drawer on Escape key
  useEffect(() => {
    if (!isMobileDrawerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileDrawerOpen]);

  // Prevent background scrolling when mobile drawer is open
  useEffect(() => {
    if (!isMobileDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isMobileDrawerOpen]);

  // Close mobile drawer if viewport resizes to desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setIsMobileDrawerOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleNavClick = (tab: T) => {
    onNavigate(tab);
    setIsMobileDrawerOpen(false);
  };

  const renderNavList = (collapsed: boolean) => (
    <nav
      className="flex-1 overflow-y-auto overflow-x-hidden py-3.5 px-2.5 space-y-1"
      aria-label={portalTitle}
    >
      {navItems.map((item) => {
        const isActive = currentTab === item.id;
        const hasBadge = typeof item.badgeCount === 'number' && item.badgeCount > 0;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => handleNavClick(item.id)}
            title={collapsed ? item.label : undefined}
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
            className={`relative w-full flex items-center rounded-md text-sm transition-colors duration-150 cursor-pointer ${
              collapsed ? 'justify-center p-2.5' : 'px-3 py-2.5 gap-3 text-left'
            } ${
              isActive
                ? 'bg-white/14 text-white font-semibold border-l-3 border-l-saffron-500 ring-1 ring-inset ring-white/10'
                : 'text-slate-200/85 hover:bg-white/8 hover:text-white font-medium border-l-3 border-l-transparent'
            }`}
          >
            <span
              className={`shrink-0 flex items-center justify-center ${
                isActive ? 'text-white' : 'text-slate-300/80'
              }`}
            >
              {item.icon}
            </span>

            {!collapsed && (
              <span className="truncate flex-1">{item.label}</span>
            )}

            {hasBadge && !collapsed && (
              <span className="ml-auto shrink-0 text-[11px] bg-saffron-500 text-white font-semibold px-1.5 py-0.5 rounded tabular-nums leading-none">
                {item.badgeCount}
              </span>
            )}

            {hasBadge && collapsed && (
              <span
                className="absolute top-1.5 right-1.5 w-2 h-2 bg-saffron-500 rounded-full ring-2 ring-navy-900"
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </nav>
  );

  const renderSidebarFooter = (collapsed: boolean, isMobile: boolean) => (
    <div className="border-t border-white/12 p-2.5 space-y-1 shrink-0">
      {/* Notifications */}
      <button
        type="button"
        onClick={() => {
          setIsNotificationsOpen(true);
          setIsMobileDrawerOpen(false);
        }}
        title={collapsed ? t('notifications', 'Notifications') : undefined}
        aria-label={t('notifications', 'Notifications')}
        className={`relative w-full flex items-center rounded-md text-sm font-medium text-slate-200/85 hover:bg-white/8 hover:text-white transition-colors cursor-pointer ${
          collapsed ? 'justify-center p-2.5' : 'px-3 py-2.5 gap-3 text-left'
        }`}
      >
        <Bell className="w-4 h-4 shrink-0 text-slate-300/80" />
        {!collapsed && (
          <>
            <span className="truncate flex-1">{t('notifications', 'Notifications')}</span>
            {unreadCount > 0 && (
              <span className="ml-auto text-[11px] bg-saffron-500 text-white font-semibold px-1.5 py-0.5 rounded tabular-nums leading-none">
                {unreadCount}
              </span>
            )}
          </>
        )}
        {collapsed && unreadCount > 0 && (
          <span
            className="absolute top-1.5 right-1.5 w-2 h-2 bg-saffron-500 rounded-full ring-2 ring-navy-900"
            aria-hidden="true"
          />
        )}
      </button>

      {/* Log Out */}
      <button
        type="button"
        onClick={() => {
          setIsMobileDrawerOpen(false);
          logout();
        }}
        title={collapsed ? t('logout', 'Log Out') : undefined}
        aria-label={t('logout', 'Log Out')}
        className={`w-full flex items-center rounded-md text-sm font-medium text-rose-200 hover:bg-rose-500/18 hover:text-white transition-colors cursor-pointer ${
          collapsed ? 'justify-center p-2.5' : 'px-3 py-2.5 gap-3 text-left'
        }`}
      >
        <LogOut className="w-4 h-4 shrink-0" />
        {!collapsed && <span className="truncate">{t('logout', 'Log Out')}</span>}
      </button>

      {/* Desktop Collapse/Expand Footer Control */}
      {!isMobile && (
        <button
          type="button"
          onClick={toggleDesktopCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`w-full flex items-center rounded-md text-xs font-medium text-slate-300/75 hover:bg-white/8 hover:text-white transition-colors cursor-pointer ${
            collapsed ? 'justify-center p-2' : 'px-3 py-2 gap-2.5 text-left'
          }`}
        >
          {collapsed ? (
            <PanelLeftOpen className="w-4 h-4 shrink-0" />
          ) : (
            <>
              <PanelLeftClose className="w-4 h-4 shrink-0" />
              <span className="truncate">Collapse</span>
            </>
          )}
        </button>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#eef4fb] dark:bg-[#0b1220] text-slate-900 dark:text-slate-100 flex transition-colors duration-150">
      {/* Desktop Persistent Left Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col fixed inset-y-0 left-0 z-40 bg-navy-900 dark:bg-navy-950 border-r border-navy-800 dark:border-slate-800 transition-[width] duration-200 ease-in-out ${
          isCollapsed ? 'w-[72px]' : 'w-64'
        }`}
        aria-label={`${portalTitle} Sidebar`}
      >
        <div className="civic-accent-bar shrink-0" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        {/* Top Brand / Portal Logo */}
        <div
          className={`h-16 border-b border-white/12 flex items-center shrink-0 ${
            isCollapsed ? 'justify-center px-2' : 'px-4 gap-3'
          }`}
        >
          <div
            className="w-9 h-9 rounded-md bg-white/12 text-white border border-white/20 flex items-center justify-center shrink-0"
            title={isCollapsed ? portalTitle : undefined}
          >
            {portalIcon}
          </div>
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <span className="font-semibold text-white text-sm leading-tight block truncate">
                {portalTitle}
              </span>
              <span className="text-[11px] text-slate-300 font-normal block truncate mt-0.5">
                {portalSubtitle}
              </span>
            </div>
          )}
        </div>

        {renderNavList(isCollapsed)}
        {renderSidebarFooter(isCollapsed, false)}
      </aside>

      {/* Mobile & Tablet Backdrop Overlay */}
      <div
        className={`fixed inset-0 z-40 bg-slate-950/60 transition-opacity duration-200 lg:hidden ${
          isMobileDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={() => setIsMobileDrawerOpen(false)}
        aria-hidden="true"
      />

      {/* Mobile & Tablet Slide-In Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[82vw] bg-navy-900 dark:bg-navy-950 border-r border-navy-800 dark:border-slate-800 shadow-xl flex flex-col transform transition-transform duration-200 ease-out lg:hidden ${
          isMobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label={`${portalTitle} Mobile Navigation`}
        aria-hidden={!isMobileDrawerOpen}
      >
        <div className="civic-accent-bar shrink-0" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        <div className="h-16 px-4 border-b border-white/12 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-md bg-white/12 text-white border border-white/20 flex items-center justify-center shrink-0">
              {portalIcon}
            </div>
            <div className="min-w-0">
              <span className="font-semibold text-white text-sm leading-tight block truncate">
                {portalTitle}
              </span>
              <span className="text-[11px] text-slate-300 font-normal block truncate mt-0.5">
                {portalSubtitle}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(false)}
            className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer shrink-0"
            aria-label={t('closeMenu', 'Close navigation menu')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {renderNavList(false)}
        {renderSidebarFooter(false, true)}
      </aside>

      {/* Main Layout Column (shifts smoothly with desktop sidebar width) */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[margin-left] duration-200 ease-in-out ${
          isCollapsed ? 'lg:ml-[72px]' : 'lg:ml-64'
        }`}
      >
        {/* Top Header */}
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30">
          <div className="civic-accent-bar" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className="w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            {/* Left Side: Sidebar Toggle + Portal Info */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={handleSidebarToggle}
                className="p-2 text-slate-600 dark:text-slate-300 hover:text-navy-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer shrink-0"
                aria-label={t('toggleMenu', 'Toggle navigation menu')}
                aria-expanded={isMobileDrawerOpen || !isCollapsed}
                title={t('menu', 'Menu')}
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-md bg-navy-900 text-white flex lg:hidden items-center justify-center shrink-0">
                  {portalIcon}
                </div>
                <div className="min-w-0">
                  <span className="font-semibold text-navy-900 dark:text-white text-sm sm:text-base leading-none block truncate">
                    {portalTitle}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate mt-0.5">
                    {portalSubtitle}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Controls: Language, Theme, Notification, User Profile */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <LanguageSelector variant="header" className="scale-95" />

              <ThemeToggle />

              <button
                type="button"
                onClick={() => setIsNotificationsOpen(true)}
                className="relative p-2 text-slate-600 dark:text-slate-300 hover:text-navy-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                title={t('notifications', 'Notifications')}
                aria-label={t('notifications', 'Notifications')}
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-saffron-500 rounded-full ring-2 ring-white dark:ring-slate-900" />
                )}
              </button>

              <div className="hidden sm:flex items-center gap-2.5 pl-3 ml-1 border-l border-slate-200 dark:border-slate-700">
                <div className="w-8 h-8 rounded-md bg-navy-900 dark:bg-navy-700 text-white flex items-center justify-center font-semibold text-xs shrink-0">
                  {user?.fullName?.charAt(0) || <User className="w-4 h-4" />}
                </div>
                <div className="text-left hidden md:block min-w-0">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 block leading-tight truncate max-w-[150px]">
                    {user?.fullName}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block truncate max-w-[150px]">
                    {userRoleLabel}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 min-w-0">
          {children}
        </main>
      </div>

      {/* Notifications Drawer */}
      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        onSelectGrievance={onSelectGrievance}
      />
    </div>
  );
}
