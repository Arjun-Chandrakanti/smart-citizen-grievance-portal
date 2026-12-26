import React, { useState, useEffect } from 'react';
import { 
  Briefcase, 
  Search, 
  Filter, 
  RefreshCw, 
  MapPin, 
  Calendar, 
  ChevronRight,
  ExternalLink
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';
import type { Grievance } from '../../types.ts';
import { StatusBadge, SlaBadge } from '../../components/common/StatusBadge.tsx';
import { EmptyState } from '../../components/common/EmptyState.tsx';
import { GrievanceDetailModal } from '../../components/common/GrievanceDetailModal.tsx';
import { OfficerActionModal } from './OfficerActionModal.tsx';

export const OfficerGrievancesPage: React.FC = () => {
  const { t } = useLanguage();
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [filtered, setFiltered] = useState<Grievance[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [slaFilter, setSlaFilter] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState(true);

  const [detailGrievance, setDetailGrievance] = useState<Grievance | null>(null);
  const [actionGrievance, setActionGrievance] = useState<Grievance | null>(null);

  const fetchGrievances = async () => {
    try {
      setIsLoading(true);
      const data = await apiClient.getOfficerGrievances();
      setGrievances(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchGrievances();
  }, []);

  useEffect(() => {
    let result = [...grievances];

    if (statusFilter !== 'ALL') {
      result = result.filter(g => g.status === statusFilter);
    }

    if (slaFilter !== 'ALL') {
      result = result.filter(g => g.slaStatus === slaFilter);
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      result = result.filter(g =>
        g.trackingId.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.categoryName.toLowerCase().includes(q) ||
        g.wardArea.toLowerCase().includes(q)
      );
    }

    setFiltered(result);
  }, [grievances, searchTerm, statusFilter, slaFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t('assignedGrievances', 'Assigned Grievances')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t('assignedGrievancesSubtitle', 'Full queue of civic cases assigned to you for inspection and resolution.')}
          </p>
        </div>
        <button
          type="button"
          onClick={fetchGrievances}
          title={t('refresh', 'Refresh')}
          className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-md transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700 flex flex-col md:flex-row gap-3 items-center justify-between transition-colors">
        <div className="relative w-full md:w-80">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t('searchAssignedCases', 'Search assigned cases...')}
            className="w-full pl-9 pr-4 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-navy-700/30 focus:border-navy-700 bg-slate-50/50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-2.5 top-2.5" />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <Filter className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-md border border-slate-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-navy-700/30 focus:border-navy-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white cursor-pointer"
          >
            <option value="ALL">{t('allStatuses', 'All Statuses')}</option>
            <option value="ASSIGNED">{t('statusAssigned', 'Assigned')}</option>
            <option value="IN PROGRESS">{t('statusInProgress', 'In Progress')}</option>
            <option value="RESOLVED">{t('statusResolved', 'Resolved')}</option>
            <option value="CLOSED">{t('statusClosed', 'Closed')}</option>
          </select>

          <select
            value={slaFilter}
            onChange={(e) => setSlaFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-md border border-slate-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-navy-700/30 focus:border-navy-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white cursor-pointer"
          >
            <option value="ALL">{t('allSlaStates', 'All SLA States')}</option>
            <option value="ON_TIME">{t('onTime', 'On Time')}</option>
            <option value="DUE_SOON">{t('dueSoon', 'Due Soon')}</option>
            <option value="OVERDUE">{t('overdue', 'Overdue')}</option>
          </select>
        </div>
      </div>

      {/* Grievance list */}
      {filtered.length === 0 ? (
        <EmptyState
          title={t('noGrievancesAssigned', 'No grievances assigned.')}
          description={
            grievances.length === 0
              ? t('noGrievancesAssignedQueue', 'You currently have 0 complaints allocated in your queue.')
              : t('noGrievancesMatch', 'No grievances match the active filter criteria.')
          }
          actionButton={
            grievances.length > 0 ? (
              <button
                type="button"
                onClick={() => { setSearchTerm(''); setStatusFilter('ALL'); setSlaFilter('ALL'); }}
                className="text-xs font-semibold text-navy-800 dark:text-sky-300 hover:text-navy-600 dark:hover:text-sky-200 cursor-pointer"
              >
                {t('clearFilters', 'Clear Filters')}
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden divide-y divide-slate-100 dark:divide-slate-700 transition-colors">
          {filtered.map((item) => (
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
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 max-w-3xl leading-relaxed">
                  {item.description}
                </p>

                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                    {item.locationAddress} ({item.wardArea})
                  </span>
                  <span className="flex items-center gap-1 tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                    {t('dueBy', 'Due by')}: {new Date(item.slaDueAt).toLocaleDateString()}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 shrink-0 pt-2 md:pt-0">
                <button
                  type="button"
                  onClick={() => setDetailGrievance(item)}
                  className="px-3 py-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-md transition-colors cursor-pointer"
                >
                  {t('inspectDetails', 'Inspect Details')}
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

      {/* Modals */}
      <GrievanceDetailModal
        grievance={detailGrievance}
        onClose={() => setDetailGrievance(null)}
        currentUserRole="OFFICER"
        onRefresh={fetchGrievances}
      />

      <OfficerActionModal
        grievance={actionGrievance}
        onClose={() => setActionGrievance(null)}
        onSuccess={fetchGrievances}
      />
    </div>
  );
};
