import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  MapPin, 
  Calendar, 
  Search, 
  PlusCircle, 
  RefreshCw, 
  Filter, 
  Star,
  ExternalLink,
  ChevronRight
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';
import type { Grievance, GrievanceStatus } from '../../types.ts';
import { StatusBadge, SlaBadge } from '../../components/common/StatusBadge.tsx';
import { EmptyState } from '../../components/common/EmptyState.tsx';
import { GrievanceDetailModal } from '../../components/common/GrievanceDetailModal.tsx';
import type { CitizenTab } from '../../components/layout/CitizenLayout.tsx';

interface MyGrievancesPageProps {
  onNavigate: (tab: CitizenTab) => void;
  initialSelectedId?: string;
}

export const MyGrievancesPage: React.FC<MyGrievancesPageProps> = ({
  onNavigate,
  initialSelectedId
}) => {
  const { t } = useLanguage();
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [filteredGrievances, setFilteredGrievances] = useState<Grievance[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [selectedGrievance, setSelectedGrievance] = useState<Grievance | null>(null);

  const fetchGrievances = async () => {
    try {
      setIsLoading(true);
      const list = await apiClient.getCitizenGrievances();
      setGrievances(list);

      if (initialSelectedId) {
        const found = list.find(g => g.id === initialSelectedId);
        if (found) setSelectedGrievance(found);
      }
    } catch (err) {
      console.error('Failed to load citizen grievances:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchGrievances();
  }, [initialSelectedId]);

  // Apply local filtering
  useEffect(() => {
    let result = [...grievances];

    if (statusFilter !== 'ALL') {
      result = result.filter(g => g.status === statusFilter);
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

    setFilteredGrievances(result);
  }, [grievances, searchTerm, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t('myGrievances', 'My Grievances')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t('myGrievancesSubtitle', 'Complete record of your registered civic issues and real-time status updates.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('lodge')}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            {t('lodgeGrievance', 'Lodge Grievance')}
          </button>
          <button
            type="button"
            onClick={fetchGrievances}
            title={t('refresh', 'Refresh')}
            className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition-colors cursor-pointer shadow-xs"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between transition-colors">
        <div className="relative w-full sm:w-80">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t('searchPlaceholder', 'Search by ID, keyword, ward...')}
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-2.5 top-2.5" />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-white cursor-pointer w-full sm:w-auto"
          >
            <option value="ALL">{t('allStatuses', 'All Statuses')}</option>
            <option value="SUBMITTED">{t('statusSubmitted', 'Submitted')}</option>
            <option value="UNDER REVIEW">{t('statusUnderReview', 'Under Review')}</option>
            <option value="ASSIGNED">{t('statusAssigned', 'Assigned')}</option>
            <option value="IN PROGRESS">{t('statusInProgress', 'In Progress')}</option>
            <option value="RESOLVED">{t('statusResolved', 'Resolved')}</option>
            <option value="CLOSED">{t('statusClosed', 'Closed')}</option>
          </select>
        </div>
      </div>

      {/* Grievances List or Empty State */}
      {filteredGrievances.length === 0 ? (
        <EmptyState
          title={t('noGrievancesYet', 'No grievances found.')}
          description={
            grievances.length === 0
              ? t('noGrievancesDesc', "You haven't submitted any grievances yet. Any complaints you lodge will appear here.")
              : t('noGrievancesMatch', 'No grievances match your current search or status filter.')
          }
          actionButton={
            grievances.length === 0 ? (
              <button
                type="button"
                onClick={() => onNavigate('lodge')}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-xs"
              >
                <PlusCircle className="w-4 h-4" />
                {t('lodgeFirstGrievance', 'Lodge Grievance Now')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => { setSearchTerm(''); setStatusFilter('ALL'); }}
                className="px-3 py-1.5 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-semibold cursor-pointer"
              >
                {t('clearFilters', 'Clear Filters')}
              </button>
            )
          }
        />
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs divide-y divide-slate-100 dark:divide-slate-700 transition-colors">
          {filteredGrievances.map((item) => (
            <div
              key={item.id}
              className="p-5 hover:bg-slate-50/80 dark:hover:bg-slate-700/50 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                    {item.trackingId}
                  </span>
                  <StatusBadge status={item.status} size="sm" />
                  <SlaBadge slaStatus={item.slaStatus} dueAt={item.slaDueAt} />
                  {item.feedbackRating && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                      {t('rated', 'Rated')} {item.feedbackRating}/5
                    </span>
                  )}
                </div>

                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{item.categoryName}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 max-w-3xl leading-relaxed">
                  {item.description}
                </p>

                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400 dark:text-slate-500 pt-1">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                    {item.locationAddress} ({item.wardArea})
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                    {new Date(item.createdAt).toLocaleDateString()}
                  </span>
                  <span>{t('department', 'Dept')}: {item.departmentName || t('generalCivic', 'General Civic')}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setSelectedGrievance(item)}
                  className="px-3 py-1.5 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 border border-transparent dark:border-blue-800/40"
                >
                  {t('viewDetailsTimeline', 'View Details & Timeline')}
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Detail View */}
      <GrievanceDetailModal
        grievance={selectedGrievance}
        onClose={() => setSelectedGrievance(null)}
        currentUserRole="CITIZEN"
        onRefresh={fetchGrievances}
      />
    </div>
  );
};
