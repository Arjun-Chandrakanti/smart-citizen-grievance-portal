import React from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  FileText,
  Search,
  MessageSquare,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { PortalSidebarLayout, type PortalNavItem } from './PortalSidebarLayout.tsx';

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
  const { user } = useAuth();
  const { t } = useLanguage();

  const navItems: PortalNavItem<CitizenTab>[] = [
    { id: 'dashboard', label: t('dashboard', 'Dashboard'), icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'lodge', label: t('lodgeGrievance', 'Lodge Grievance'), icon: <PlusCircle className="w-4 h-4" /> },
    { id: 'my-grievances', label: t('myGrievances', 'My Grievances'), icon: <FileText className="w-4 h-4" /> },
    { id: 'track', label: t('trackGrievance', 'Track Grievance'), icon: <Search className="w-4 h-4" /> },
    { id: 'feedback', label: t('feedback', 'Feedback'), icon: <MessageSquare className="w-4 h-4" /> },
  ];

  return (
    <PortalSidebarLayout<CitizenTab>
      portalTitle={t('citizenPortal', 'CITIZEN PORTAL')}
      portalSubtitle={`${t('welcome', 'Welcome')}, ${user?.fullName || 'Citizen'}`}
      portalIcon={<ShieldCheck className="w-5 h-5" />}
      userRoleLabel={t('citizen', 'Citizen')}
      navItems={navItems}
      currentTab={currentTab}
      onNavigate={onNavigate}
      onSelectGrievance={onSelectGrievance}
    >
      {children}
    </PortalSidebarLayout>
  );
};
