import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Clock, 
  CheckCircle2, 
  PlusCircle, 
  ArrowRight, 
  Search, 
  RefreshCw,
  MapPin,
  Calendar
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { apiClient } from '../../api/client.ts';
import type { CitizenStats, Grievance } from '../../types.ts';
import { StatusBadge, SlaBadge } from '../../components/common/StatusBadge.tsx';
import { EmptyState } from '../../components/common/EmptyState.tsx';
import type { CitizenTab } from '../../components/layout/CitizenLayout.tsx';

interface CitizenDashboardProps {
  onNavigate: (tab: CitizenTab) => void;
  onSelectGrievance: (id: string) => void;
}

export const CitizenDashboard: React.FC<CitizenDashboardProps> = ({
  onNavigate,
  onSelectGrievance
}) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [stats, setStats] = useState<CitizenStats>({
    myTotalGrievances: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0
  });
  const [recentGrievances, setRecentGrievances] = useState<Grievance[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadDashboard = async () => {
    try {
      setIsLoading(true);
      const [statsData, list] = await Promise.all([
        apiClient.getCitizenStats().catch(() => ({ myTotalGrievances: 0, pending: 0, inProgress: 0, resolved: 0 })),
        apiClient.getCitizenGrievances().catch(() => [])
      ]);
      setStats(statsData);
      setRecentGrievances(list.slice(0, 5));
    } catch (err) {
      console.error('Failed to load citizen dashboard data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-white dark:bg-slate-800 p-6 sm:p-7 rounded-lg border border-slate-200 dark:border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors">
        <div>
          <span className="text-xs font-semibold text-navy-700 dark:text-sky-300 block mb-1">
            {t('citizenOverview', 'Citizen Overview')}
          </span>
          <h1 className="text-2xl font-bold text-navy-950 dark:text-white tracking-tight">
            {t('welcome', 'Welcome')}, {user?.fullName || t('citizen', 'Citizen')}
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm mt-1">
            {t('citizenSubtitle', 'Monitor and track your registered civic issues from this dashboard.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('lodge')}
            className="px-4 py-2.5 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white rounded-md text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            {t('lodgeGrievance', 'Lodge Grievance')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('track')}
            className="px-4 py-2.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-700 text-navy-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            {t('trackGrievance', 'Track Grievance')}
          </button>
          <button
            type="button"
            onClick={loadDashboard}
            title={t('refresh', 'Refresh')}
            aria-label={t('refresh', 'Refresh')}
            className="p-2.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 rounded-md transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Real Dynamic Citizen Stats (starts at 0 if no records) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {t('myTotal', 'My Total')}
            </span>
            <div className="w-7 h-7 rounded-md bg-navy-50 dark:bg-navy-900/70 text-navy-800 dark:text-sky-300 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-navy-950 dark:text-white tabular-nums">
            {stats.myTotalGrievances}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{t('totalSubmittedByYou', 'Total submitted by you')}</p>
        </div>

        {/* Pending */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {t('pending', 'Pending')}
            </span>
            <div className="w-7 h-7 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-navy-950 dark:text-white tabular-nums">
            {stats.pending}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{t('statusUnderReview', 'Submitted & Under Review')}</p>
        </div>

        {/* In Progress */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {t('statusInProgress', 'In Progress')}
            </span>
            <div className="w-7 h-7 rounded-md bg-saffron-50 dark:bg-amber-950/50 text-saffron-600 dark:text-amber-400 flex items-center justify-center">
              <RefreshCw className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-saffron-700 dark:text-amber-400 tabular-nums">
            {stats.inProgress}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{t('statusAssigned', 'Assigned or active field work')}</p>
        </div>

        {/* Resolved */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {t('statusResolved', 'Resolved')}
            </span>
            <div className="w-7 h-7 rounded-md bg-civic-50 dark:bg-emerald-950/50 text-civic-700 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-civic-700 dark:text-emerald-400 tabular-nums">
            {stats.resolved}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{t('completedCivicActions', 'Completed civic actions')}</p>
        </div>
      </div>

      {/* Recent Grievances List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-navy-950 dark:text-white">{t('recentGrievances', 'Recent Grievances')}</h2>
          {recentGrievances.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('my-grievances')}
              className="text-xs font-semibold text-navy-700 dark:text-sky-300 hover:underline flex items-center gap-1 cursor-pointer tabular-nums"
            >
              {t('viewAll', 'View All')} ({stats.myTotalGrievances}) &rarr;
            </button>
          )}
        </div>

        {recentGrievances.length === 0 ? (
          <EmptyState
            title={t('noGrievancesYet', 'No grievances found.')}
            description={t('noGrievancesDesc', 'You have not submitted any complaints yet. The first grievance in this portal will be created when you lodge one below.')}
            actionButton={
              <button
                type="button"
                onClick={() => onNavigate('lodge')}
                className="px-4 py-2 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white rounded-md text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                {t('lodgeFirstGrievance', 'Lodge Your First Grievance')}
              </button>
            }
          />
        ) : (
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden divide-y divide-slate-100 dark:divide-slate-700">
            {recentGrievances.map((item) => (
              <div
                key={item.id}
                onClick={() => onSelectGrievance(item.id)}
                className="p-4 sm:p-5 hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold text-sm text-navy-900 dark:text-white tabular-nums">
                      {item.trackingId}
                    </span>
                    <StatusBadge status={item.status} size="sm" />
                    <SlaBadge slaStatus={item.slaStatus} dueAt={item.slaDueAt} />
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.categoryName}</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1">{item.description}</p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      {item.wardArea}
                    </span>
                    <span className="flex items-center gap-1 tabular-nums">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div className="sm:text-right shrink-0">
                  <span className="text-xs font-semibold text-navy-700 dark:text-sky-300 hover:underline inline-flex items-center gap-1">
                    {t('viewDetails', 'View Details')}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
