import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  FileStack,
  Building2,
  Users,
  Layers,
  Clock,
  BarChart3,
  ShieldAlert,
  CheckSquare,
  Mail
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { apiClient } from '../../api/client.ts';
import { PortalSidebarLayout, type PortalNavItem } from './PortalSidebarLayout.tsx';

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
  const { user } = useAuth();
  const { t } = useLanguage();
  const [unreadContactCount, setUnreadContactCount] = useState(0);

  useEffect(() => {
    apiClient.getContactMessages('UNREAD')
      .then(msgs => setUnreadContactCount(Array.isArray(msgs) ? msgs.length : 0))
      .catch(() => setUnreadContactCount(0));
  }, [currentTab]);

  const navItems: PortalNavItem<AdminTab>[] = [
    { id: 'dashboard', label: t('dashboard', 'Dashboard'), icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'officers', label: t('officers', 'Officers'), icon: <Users className="w-4 h-4" /> },
    { id: 'departments', label: t('departments', 'Departments'), icon: <Building2 className="w-4 h-4" /> },
    { id: 'categories', label: t('categories', 'Categories'), icon: <Layers className="w-4 h-4" /> },
    { id: 'grievances', label: t('grievances', 'Grievances'), icon: <FileStack className="w-4 h-4" /> },
    { id: 'reports', label: t('reports', 'Reports'), icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'feedback-review', label: t('feedbackReview', 'Feedback Review'), icon: <CheckSquare className="w-4 h-4" /> },
    {
      id: 'contact-messages',
      label: t('contactMessages', 'Contact Messages'),
      icon: <Mail className="w-4 h-4" />,
      badgeCount: unreadContactCount
    },
    { id: 'sla', label: t('slaConfig', 'SLA Config'), icon: <Clock className="w-4 h-4" /> },
  ];

  return (
    <PortalSidebarLayout<AdminTab>
      portalTitle={t('adminConsole', 'ADMINISTRATION CONSOLE')}
      portalSubtitle={`${t('admin', 'Admin')}: ${user?.fullName || ''}`}
      portalIcon={<ShieldAlert className="w-5 h-5" />}
      userRoleLabel={t('admin', 'System Admin')}
      navItems={navItems}
      currentTab={currentTab}
      onNavigate={onNavigate}
      onSelectGrievance={onSelectGrievance}
    >
      {children}
    </PortalSidebarLayout>
  );
};
