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
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors">
        <div>
          <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider block mb-1">
            {t('citizenOverview', 'Citizen Overview')}
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t('welcome', 'Welcome')}, {user?.fullName || t('citizen', 'Citizen')}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mt-1">
            {t('citizenSubtitle', 'Monitor and track your registered civic issues from this dashboard.')}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('lodge')}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            {t('lodgeGrievance', 'Lodge Grievance')}
          </button>
          <button
            type="button"
            onClick={loadDashboard}
            title={t('refresh', 'Refresh')}
            className="p-2.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Real Dynamic Citizen Stats (starts at 0 if no records) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {/* Total */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t('myTotal', 'My Total')}
            </span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {stats.myTotalGrievances}
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{t('totalSubmittedByYou', 'Total submitted by you')}</p>
        </div>

        {/* Pending */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t('pending', 'Pending')}
            </span>
            <div className="w-7 h-7 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-purple-600 dark:text-purple-400">
            {stats.pending}
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{t('statusUnderReview', 'Submitted & Under Review')}</p>
        </div>

        {/* In Progress */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t('statusInProgress', 'In Progress')}
            </span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <RefreshCw className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-amber-600 dark:text-amber-400">
            {stats.inProgress}
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{t('statusAssigned', 'Assigned or active field work')}</p>
        </div>

        {/* Resolved */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t('statusResolved', 'Resolved')}
            </span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400">
            {stats.resolved}
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{t('completedCivicActions', 'Completed civic actions')}</p>
        </div>
      </div>

      {/* Recent Grievances List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('recentGrievances', 'Recent Grievances')}</h2>
          {recentGrievances.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('my-grievances')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 flex items-center gap-1 cursor-pointer"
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
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-xs"
              >
                <PlusCircle className="w-4 h-4" />
                {t('lodgeFirstGrievance', 'Lodge Your First Grievance')}
              </button>
            }
          />
        ) : (
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs divide-y divide-slate-100 dark:divide-slate-700">
            {recentGrievances.map((item) => (
              <div
                key={item.id}
                onClick={() => onSelectGrievance(item.id)}
                className="p-4 sm:p-5 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                      {item.trackingId}
                    </span>
                    <StatusBadge status={item.status} size="sm" />
                    <SlaBadge slaStatus={item.slaStatus} dueAt={item.slaDueAt} />
                  </div>
                  <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{item.categoryName}</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">{item.description}</p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 dark:text-slate-500 pt-1">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      {item.wardArea}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div className="sm:text-right shrink-0">
                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 inline-flex items-center gap-1">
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
