import React, { useState, useEffect } from 'react';
import { 
  Briefcase, 
  Clock, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  MapPin, 
  Calendar, 
  ChevronRight,
  ShieldCheck,
  Building
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { apiClient } from '../../api/client.ts';
import type { OfficerStats, Grievance } from '../../types.ts';
import { StatusBadge, SlaBadge } from '../../components/common/StatusBadge.tsx';
import { EmptyState } from '../../components/common/EmptyState.tsx';
import { GrievanceDetailModal } from '../../components/common/GrievanceDetailModal.tsx';
import { OfficerActionModal } from './OfficerActionModal.tsx';
import type { OfficerTab } from '../../components/layout/OfficerLayout.tsx';

interface OfficerDashboardProps {
  onNavigate: (tab: OfficerTab) => void;
}

export const OfficerDashboard: React.FC<OfficerDashboardProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [stats, setStats] = useState<OfficerStats>({
    assigned: 0,
    pendingAction: 0,
    inProgress: 0,
    resolved: 0,
    overdue: 0
  });
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [detailGrievance, setDetailGrievance] = useState<Grievance | null>(null);
  const [actionGrievance, setActionGrievance] = useState<Grievance | null>(null);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [statsData, list] = await Promise.all([
        apiClient.getOfficerStats().catch(() => ({ assigned: 0, pendingAction: 0, inProgress: 0, resolved: 0, overdue: 0 })),
        apiClient.getOfficerGrievances().catch(() => [])
      ]);
      setStats(statsData);
      setGrievances(list);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 12000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-8">
      {/* Officer Header Banner */}
      <div className="bg-white dark:bg-slate-800 p-6 sm:p-7 rounded-lg border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors">
        <div>
          <span className="text-[11px] font-semibold text-navy-700 dark:text-sky-300 uppercase tracking-wider block mb-1">
            {t('departmentalFieldDesk', 'Departmental Field Desk')}
          </span>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t('officer', 'Officer')} {user?.fullName}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mt-1 flex items-center gap-1.5">
            <Building className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
            {t('assignedDepartment', 'Assigned Department')}: <strong className="text-slate-800 dark:text-slate-200">{user?.departmentName || t('civicServices', 'Civic Services')}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('assigned')}
            className="px-4 py-2 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white rounded-md text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer tabular-nums"
          >
            <Briefcase className="w-4 h-4" />
            {t('viewAllAssigned', 'View All Assigned')} ({stats.assigned})
          </button>
          <button
            type="button"
            onClick={loadData}
            title={t('refresh', 'Refresh')}
            className="p-2 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-200 rounded-md transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Dynamic Officer Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Assigned */}
        <div className="bg-white dark:bg-slate-800 p-4 sm:p-5 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
            {t('totalAssigned', 'Total Assigned')}
          </span>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">{stats.assigned}</div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{t('cumulativeAssigned', 'Cumulative assigned to you')}</p>
        </div>

        {/* Pending Action */}
        <div className="bg-white dark:bg-slate-800 p-4 sm:p-5 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
            {t('pendingAction', 'Pending Action')}
          </span>
          <div className="text-2xl sm:text-3xl font-bold text-navy-800 dark:text-sky-300 tabular-nums">{stats.pendingAction}</div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{t('awaitingStart', 'Assigned, awaiting start')}</p>
        </div>

        {/* In Progress */}
        <div className="bg-white dark:bg-slate-800 p-4 sm:p-5 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
            {t('statusInProgress', 'In Progress')}
          </span>
          <div className="text-2xl sm:text-3xl font-bold text-saffron-600 dark:text-amber-400 tabular-nums">{stats.inProgress}</div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{t('activeFieldWork', 'Active field work')}</p>
        </div>

        {/* Resolved */}
        <div className="bg-white dark:bg-slate-800 p-4 sm:p-5 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
            {t('statusResolved', 'Resolved')}
          </span>
          <div className="text-2xl sm:text-3xl font-bold text-civic-700 dark:text-emerald-400 tabular-nums">{stats.resolved}</div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{t('completedVerified', 'Completed & verified')}</p>
        </div>

        {/* Overdue */}
        <div className="bg-white dark:bg-slate-800 p-4 sm:p-5 rounded-lg border border-slate-200 dark:border-slate-700 col-span-2 lg:col-span-1 transition-colors">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
            {t('slaOverdue', 'SLA Overdue')}
          </span>
          <div className="text-2xl sm:text-3xl font-bold text-rose-700 dark:text-rose-400 tabular-nums">{stats.overdue}</div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{t('exceededTimeline', 'Exceeded target timeline')}</p>
        </div>
      </div>

      {/* Assigned Grievances Active Queue */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {t('assignedGrievanceQueue', 'Assigned Grievance Queue')}
          </h2>
          {grievances.length > 0 && (
            <span className="text-xs text-slate-500 dark:text-slate-400">{grievances.length} {t('totalRecords', 'total records')}</span>
          )}
        </div>

        {grievances.length === 0 ? (
          <EmptyState
            title={t('noGrievancesAssigned', 'No grievances assigned.')}
            description={t('noGrievancesAssignedDesc', 'The central administrator has not assigned any complaints to your account yet. When an administrator allocates a grievance in your department, it will appear here instantly.')}
            icon={<Briefcase className="w-6 h-6 text-slate-400 dark:text-slate-500" />}
          />
        ) : (
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden divide-y divide-slate-100 dark:divide-slate-700 transition-colors">
            {grievances.slice(0, 6).map((item) => (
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
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                      {item.locationAddress} ({item.wardArea})
                    </span>
                    <span className="flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                      {t('submitted', 'Submitted')}: {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDetailGrievance(item)}
                    className="px-3 py-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-md transition-colors cursor-pointer"
                  >
                    {t('viewDetails', 'View Details')}
                  </button>
                  {item.status !== 'RESOLVED' && item.status !== 'CLOSED' && (
                    <button
                      type="button"
                      onClick={() => setActionGrievance(item)}
                      className="px-3.5 py-1.5 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      {t('takeAction', 'Take Action')}
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <GrievanceDetailModal
        grievance={detailGrievance}
        onClose={() => setDetailGrievance(null)}
        currentUserRole="OFFICER"
        onRefresh={loadData}
      />

      {/* Action Modal */}
      <OfficerActionModal
        grievance={actionGrievance}
        onClose={() => setActionGrievance(null)}
        onSuccess={loadData}
      />
    </div>
  );
};
