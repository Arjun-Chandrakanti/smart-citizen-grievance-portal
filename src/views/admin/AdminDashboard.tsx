import React, { useState, useEffect } from 'react';
import { 
  FileStack, 
  Clock, 
  UserCheck, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  Building2, 
  Users, 
  Layers, 
  ChevronRight,
  ShieldAlert,
  Mail
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import type { AdminStats, Grievance } from '../../types.ts';
import { StatusBadge, SlaBadge } from '../../components/common/StatusBadge.tsx';
import { EmptyState } from '../../components/common/EmptyState.tsx';
import { GrievanceDetailModal } from '../../components/common/GrievanceDetailModal.tsx';
import type { AdminTab } from '../../components/layout/AdminLayout.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';

interface AdminDashboardProps {
  onNavigate: (tab: AdminTab) => void;
  onSelectGrievance: (id: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onNavigate,
  onSelectGrievance
}) => {
  const { t } = useLanguage();
  const [stats, setStats] = useState<AdminStats>({
    totalGrievances: 0,
    pending: 0,
    underReview: 0,
    assigned: 0,
    inProgress: 0,
    resolved: 0,
    overdue: 0,
    totalOfficers: 0,
    totalCitizens: 0,
    totalDepartments: 0
  });
  const [recentGrievances, setRecentGrievances] = useState<Grievance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [detailGrievance, setDetailGrievance] = useState<Grievance | null>(null);

  const loadDashboard = async () => {
    try {
      setIsLoading(true);
      const [statsData, list] = await Promise.all([
        apiClient.getAdminStats().catch(() => ({
          totalGrievances: 0,
          pending: 0,
          underReview: 0,
          assigned: 0,
          inProgress: 0,
          resolved: 0,
          overdue: 0,
          totalOfficers: 0,
          totalCitizens: 0,
          totalDepartments: 0
        })),
        apiClient.getAdminGrievances().catch(() => [])
      ]);
      setStats(statsData);
      setRecentGrievances(list.slice(0, 6));
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    const interval = setInterval(loadDashboard, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-800 p-6 sm:p-7 rounded-lg border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors">
        <div>
          <span className="text-[11px] font-semibold text-navy-700 dark:text-sky-300 uppercase tracking-wider block mb-1">
            {t('centralAdminCommand', 'Central Administrative Command')}
          </span>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t('adminOverviewTitle', 'Admin Overview & SLA Monitoring')}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mt-1">
            {t('adminOverviewSubtitle', 'Real-time multi-departmental grievance oversight and officer allocation desk.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('grievances')}
            className="px-4 py-2 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white rounded-md text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <FileStack className="w-4 h-4" />
            {t('manageGrievances', 'Manage Grievances')}
          </button>
          <button
            type="button"
            onClick={loadDashboard}
            title={t('refreshDatabase', 'Refresh database')}
            className="p-2 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-200 rounded-md transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Dynamic Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        {/* Total Grievances */}
        <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
            {t('totalGrievances', 'Total')}
          </span>
          <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{stats.totalGrievances}</div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">{t('registered', 'Registered')}</span>
        </div>

        {/* Pending / Submitted */}
        <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
            {t('submitted', 'Submitted')}
          </span>
          <div className="text-2xl font-bold text-navy-800 dark:text-sky-300 tabular-nums">{stats.pending}</div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">{t('needsReview', 'Needs Review')}</span>
        </div>

        {/* Under Review */}
        <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
            {t('statusUnderReview', 'Under Review')}
          </span>
          <div className="text-2xl font-bold text-slate-700 dark:text-slate-200 tabular-nums">{stats.underReview}</div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">{t('screening', 'Screening')}</span>
        </div>

        {/* Assigned */}
        <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
            {t('statusAssigned', 'Assigned')}
          </span>
          <div className="text-2xl font-bold text-navy-700 dark:text-sky-300 tabular-nums">{stats.assigned}</div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">{t('officerAllocated', 'Officer Allocated')}</span>
        </div>

        {/* In Progress */}
        <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
            {t('statusInProgress', 'In Progress')}
          </span>
          <div className="text-2xl font-bold text-saffron-600 dark:text-amber-400 tabular-nums">{stats.inProgress}</div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">{t('fieldAction', 'Field Action')}</span>
        </div>

        {/* Resolved */}
        <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
            {t('statusResolved', 'Resolved')}
          </span>
          <div className="text-2xl font-bold text-civic-700 dark:text-emerald-400 tabular-nums">{stats.resolved}</div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">{t('completed', 'Completed')}</span>
        </div>

        {/* Overdue */}
        <div className="bg-rose-50/40 dark:bg-rose-950/20 p-4 rounded-lg border border-rose-200 dark:border-rose-900/60 col-span-2 sm:col-span-1 transition-colors">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400 block mb-1">
            {t('overdue', 'Overdue')}
          </span>
          <div className="text-2xl font-bold text-rose-700 dark:text-rose-400 tabular-nums">{stats.overdue}</div>
          <span className="text-[11px] text-rose-600 dark:text-rose-400/80 mt-1 block">{t('slaBreached', 'SLA Breached')}</span>
        </div>
      </div>

      {/* Quick Administrative Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('officers')}
          className="p-4 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-navy-400 dark:hover:border-slate-500 text-left transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="w-8 h-8 rounded-md bg-navy-50 dark:bg-slate-700 text-navy-800 dark:text-sky-300 flex items-center justify-center group-hover:bg-navy-900 group-hover:text-white transition-colors">
              <Users className="w-4 h-4" />
            </span>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">{stats.totalOfficers} {t('activeCasesCount', 'Active')}</span>
          </div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{t('manageOfficers', 'Manage Officers')}</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('manageOfficersDesc', 'Register and allocate field personnel')}</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('departments')}
          className="p-4 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-navy-400 dark:hover:border-slate-500 text-left transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="w-8 h-8 rounded-md bg-navy-50 dark:bg-slate-700 text-navy-800 dark:text-sky-300 flex items-center justify-center group-hover:bg-navy-900 group-hover:text-white transition-colors">
              <Building2 className="w-4 h-4" />
            </span>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{t('civicDeptsShortcut', 'Civic Depts')}</span>
          </div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{t('departments', 'Departments')}</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('civicDeptsDesc', 'Roads, Water, Sanitation, Lighting')}</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('contact-messages')}
          className="p-4 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-navy-400 dark:hover:border-slate-500 text-left transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="w-8 h-8 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 flex items-center justify-center group-hover:bg-rose-700 group-hover:text-white transition-colors">
              <Mail className="w-4 h-4" />
            </span>
            <span className="text-xs font-semibold text-rose-700 dark:text-rose-400 tabular-nums">
              {stats.unreadContactMessages ?? 0} {t('unread', 'Unread')}
            </span>
          </div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{t('contactMessages', 'Contact Messages')}</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('reviewInquiriesDesc', 'Public inquiries & portal feedback')}</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('sla')}
          className="p-4 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-navy-400 dark:hover:border-slate-500 text-left transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="w-8 h-8 rounded-md bg-saffron-50 dark:bg-amber-950/60 text-saffron-700 dark:text-amber-400 flex items-center justify-center group-hover:bg-saffron-600 group-hover:text-white transition-colors">
              <Clock className="w-4 h-4" />
            </span>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{t('slaShort', 'SLA')}</span>
          </div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{t('slaTimelinesShortcut', 'SLA Timelines')}</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('slaTimelinesDesc', 'Tune category turnaround targets')}</p>
        </button>
      </div>

      {/* Recent Central Grievances */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('liveGrievanceStream', 'Live Grievance Stream')}</h2>
          {recentGrievances.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('grievances')}
              className="text-xs font-semibold text-navy-800 dark:text-sky-300 hover:text-navy-600 dark:hover:text-sky-200 flex items-center gap-1 cursor-pointer tabular-nums"
            >
              {t('viewAll', 'View All')} ({stats.totalGrievances}) &rarr;
            </button>
          )}
        </div>

        {recentGrievances.length === 0 ? (
          <EmptyState
            title={t('noGrievancesMatch', 'No grievances found.')}
            description={t('noAdminGrievancesDesc', 'The central database table starts empty. When a citizen registers an issue, it will immediately show up here for administrative review and officer assignment.')}
            icon={<FileStack className="w-6 h-6 text-slate-400 dark:text-slate-500" />}
          />
        ) : (
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden divide-y divide-slate-100 dark:divide-slate-700 transition-colors">
            {recentGrievances.map((item) => (
              <div
                key={item.id}
                className="p-5 hover:bg-slate-50/80 dark:hover:bg-slate-700/50 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-sm text-navy-900 dark:text-sky-300 tabular-nums">
                      {item.trackingId}
                    </span>
                    <StatusBadge status={item.status} size="sm" />
                    <SlaBadge slaStatus={item.slaStatus} dueAt={item.slaDueAt} />
                  </div>

                  <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{item.categoryName}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1">{item.description}</p>

                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    <span>{t('citizen', 'Citizen')}: <strong className="text-slate-700 dark:text-slate-200">{item.citizenName}</strong></span>
                    <span>{t('wardArea', 'Ward / Area')}: <strong className="text-slate-700 dark:text-slate-200">{item.wardArea}</strong></span>
                    <span>{t('officer', 'Officer')}: <strong className="text-slate-700 dark:text-slate-200">{item.assignedOfficerName || t('unassigned', 'Unassigned')}</strong></span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDetailGrievance(item)}
                    className="px-3.5 py-1.5 bg-navy-50 dark:bg-slate-700 hover:bg-navy-100 dark:hover:bg-slate-600 text-navy-900 dark:text-sky-200 text-xs font-semibold rounded-md transition-colors cursor-pointer flex items-center gap-1 border border-navy-200 dark:border-slate-600"
                  >
                    {t('inspectAndAssign', 'Inspect & Assign')}
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Grievance Detail Modal */}
      <GrievanceDetailModal
        grievance={detailGrievance}
        onClose={() => setDetailGrievance(null)}
        currentUserRole="ADMIN"
        onRefresh={loadDashboard}
      />

    </div>
  );
};
