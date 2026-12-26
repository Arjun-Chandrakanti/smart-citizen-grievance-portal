import React from 'react';
import {
  LayoutDashboard,
  Briefcase,
  User,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { PortalSidebarLayout, type PortalNavItem } from './PortalSidebarLayout.tsx';

export type OfficerTab = 'dashboard' | 'assigned' | 'profile';

interface OfficerLayoutProps {
  currentTab: OfficerTab;
  onNavigate: (tab: OfficerTab) => void;
  onSelectGrievance?: (grievanceId: string) => void;
  children: React.ReactNode;
}

export const OfficerLayout: React.FC<OfficerLayoutProps> = ({
  currentTab,
  onNavigate,
  onSelectGrievance,
  children
}) => {
  const { user } = useAuth();
  const { t } = useLanguage();

  const navItems: PortalNavItem<OfficerTab>[] = [
    { id: 'dashboard', label: t('dashboard', 'Dashboard'), icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'assigned', label: t('assignedGrievances', 'Assigned Grievances'), icon: <Briefcase className="w-4 h-4" /> },
    { id: 'profile', label: t('profile', 'Officer Profile'), icon: <User className="w-4 h-4" /> },
  ];

  return (
    <PortalSidebarLayout<OfficerTab>
      portalTitle={t('officerWorkdesk', 'OFFICER WORKDESK')}
      portalSubtitle={`${t('fieldOfficer', 'Field Officer')}: ${user?.fullName || ''}`}
      portalIcon={<ShieldCheck className="w-5 h-5" />}
      userRoleLabel={user?.departmentName || 'Civic Services'}
      navItems={navItems}
      currentTab={currentTab}
      onNavigate={onNavigate}
      onSelectGrievance={onSelectGrievance}
    >
      {children}
    </PortalSidebarLayout>
  );
};
