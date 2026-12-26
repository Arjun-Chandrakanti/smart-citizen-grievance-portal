import React, { useState, useEffect } from 'react';
import { 
  FileStack, 
  Search, 
  Filter, 
  RefreshCw, 
  UserCheck, 
  Calendar, 
  MapPin, 
  Building2, 
  ChevronRight,
  ShieldCheck,
  AlertTriangle,
  Sparkles
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import type { Grievance, GrievanceStatus, Category, Department } from '../../types.ts';
import { StatusBadge, SlaBadge } from '../../components/common/StatusBadge.tsx';
import { EmptyState } from '../../components/common/EmptyState.tsx';
import { GrievanceDetailModal } from '../../components/common/GrievanceDetailModal.tsx';
import { AdminAssignModal } from './AdminAssignModal.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';

interface AdminGrievancesPageProps {
  initialSelectedId?: string;
}

export const AdminGrievancesPage: React.FC<AdminGrievancesPageProps> = ({
  initialSelectedId
}) => {
  const { t } = useLanguage();
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');

  const [departmentCounts, setDepartmentCounts] = useState<Record<string, number>>({});
  const [totalGrievancesCount, setTotalGrievancesCount] = useState<number>(0);

  const [isLoading, setIsLoading] = useState(true);
  const [detailGrievance, setDetailGrievance] = useState<Grievance | null>(null);
  const [assignGrievance, setAssignGrievance] = useState<Grievance | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [allList, list, cats, depts] = await Promise.all([
        apiClient.getAdminGrievances(),
        apiClient.getAdminGrievances({
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          categoryId: categoryFilter !== 'ALL' ? categoryFilter : undefined,
          departmentId: departmentFilter !== 'ALL' ? departmentFilter : undefined,
          search: searchTerm.trim() || undefined
        }),
        apiClient.getAdminCategories().catch(() => []),
        apiClient.getAdminDepartments().catch(() => [])
      ]);

      setTotalGrievancesCount(allList.length);
      const counts: Record<string, number> = {};
      allList.forEach(g => {
        if (g.departmentId) {
          counts[g.departmentId] = (counts[g.departmentId] || 0) + 1;
        }
        if (g.departmentName) {
          counts[g.departmentName.toLowerCase()] = (counts[g.departmentName.toLowerCase()] || 0) + 1;
        }
      });
      setDepartmentCounts(counts);

      setGrievances(list);
      setCategories(cats);
      setDepartments(depts);

      if (initialSelectedId) {
        const match = list.find(g => g.id === initialSelectedId);
        if (match) setDetailGrievance(match);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [statusFilter, categoryFilter, departmentFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData();
  };

  const handleDirectStatusChange = async (grievanceId: string, newStatus: GrievanceStatus) => {
    setActionError(null);
    try {
      await apiClient.updateGrievanceStatusAdmin(grievanceId, newStatus, `Status updated to ${newStatus} by central administrator`);
      fetchData();
    } catch (err: any) {
      setActionError(err.message || t('statusUpdateFailed', 'Status update failed.'));
    }
  };

  // Canonical Department Order for consistent government organization
  const DEPARTMENT_ORDER = [
    'Municipality',
    'Education',
    'Electricity',
    'Water Supply',
    'Public Works'
  ];

  const sortedDepartments = [...departments].sort((a, b) => {
    const idxA = DEPARTMENT_ORDER.indexOf(a.name);
    const idxB = DEPARTMENT_ORDER.indexOf(b.name);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.name.localeCompare(b.name);
  });

  const selectedDepartmentObj = departments.find(d => d.id === departmentFilter);
  const availableCategories = departmentFilter !== 'ALL'
    ? categories.filter(c => c.departmentId === departmentFilter)
    : categories;

  return (
    <div className="space-y-6">
      {actionError && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-rose-600 hover:text-rose-800 text-xs font-semibold cursor-pointer"
          >
            {t('dismiss', 'Dismiss')}
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('grievanceManagement', 'Grievance Management')}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t('grievanceManagementSubtitle', 'Review, verify, assign field officers, and supervise SLA turnaround compliance.')}
          </p>
        </div>
        <button
          type="button"
          onClick={fetchData}
          className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-md transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Row of Department Filter Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setDepartmentFilter('ALL');
            setCategoryFilter('ALL');
          }}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer border ${
            departmentFilter === 'ALL'
              ? 'bg-navy-900 border-navy-900 text-white dark:bg-navy-700 dark:border-navy-600'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/80 border-slate-200 dark:border-slate-700'
          }`}
        >
          <span>{t('allGrievances', 'All Grievances')}</span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
              departmentFilter === 'ALL'
                ? 'bg-white/15 text-white'
                : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {totalGrievancesCount}
          </span>
        </button>

        {sortedDepartments.map((dept) => {
          const count = departmentCounts[dept.id] || departmentCounts[dept.name.toLowerCase()] || 0;
          const isActive = departmentFilter === dept.id;
          return (
            <button
              key={dept.id}
              type="button"
              onClick={() => {
                setDepartmentFilter(dept.id);
                setCategoryFilter('ALL');
              }}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer border ${
                isActive
                  ? 'bg-navy-900 border-navy-900 text-white dark:bg-navy-700 dark:border-navy-600'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/80 border-slate-200 dark:border-slate-700'
              }`}
            >
              <span>{dept.name}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                  isActive
                    ? 'bg-white/15 text-white'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter and Search Controls */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700 space-y-3 transition-colors">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('searchAdminGrievancesPlaceholder', 'Search by ID, keyword, citizen name, address, ward...')}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-navy-700/30 focus:border-navy-700 bg-slate-50/50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-2.5 top-2.5" />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white rounded-md text-xs font-semibold cursor-pointer transition-colors"
          >
            {t('search', 'Search')}
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-700 text-xs">
          <div>
            <label className="block text-slate-400 dark:text-slate-400 mb-1">{t('statusFilter', 'Status Filter')}</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white cursor-pointer"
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

          <div>
            <label className="block text-slate-400 dark:text-slate-400 mb-1">{t('departmentFilter', 'Department Filter')}</label>
            <select
              value={departmentFilter}
              onChange={(e) => {
                setDepartmentFilter(e.target.value);
                setCategoryFilter('ALL');
              }}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white cursor-pointer"
            >
              <option value="ALL">{t('allDepartments', 'All Departments')}</option>
              {sortedDepartments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-400 dark:text-slate-400 mb-1">{t('categoryFilter', 'Category Filter')}</label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white cursor-pointer"
            >
              <option value="ALL">{t('allCategories', 'All Categories')}</option>
              {availableCategories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Grievance Table / List */}
      {grievances.length === 0 ? (
        <EmptyState
          title={
            selectedDepartmentObj
              ? `${t('noGrievancesIn', 'No grievances found in')} ${selectedDepartmentObj.name}`
              : t('noGrievancesFound', 'No grievances found.')
          }
          description={
            selectedDepartmentObj
              ? `${t('noGrievancesInDeptDesc', 'There are currently no recorded grievances for the')} ${selectedDepartmentObj.name} ${t('department', 'department')}.`
              : t('noGrievancesMatchCriteria', 'There are currently no grievances matching your query in the central database.')
          }
          icon={<FileStack className="w-6 h-6 text-slate-400 dark:text-slate-500" />}
          actionButton={
            (searchTerm || statusFilter !== 'ALL' || categoryFilter !== 'ALL' || departmentFilter !== 'ALL') ? (
              <button
                type="button"
                onClick={() => { setSearchTerm(''); setStatusFilter('ALL'); setCategoryFilter('ALL'); setDepartmentFilter('ALL'); }}
                className="text-xs font-semibold text-navy-800 dark:text-sky-300 hover:text-navy-600 dark:hover:text-sky-200 cursor-pointer"
              >
                {departmentFilter !== 'ALL' ? t('viewAllGrievances', 'View All Grievances') : t('clearAllFilters', 'Clear all filters')}
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden divide-y divide-slate-100 dark:divide-slate-700 transition-colors">
          {grievances.map((item) => (
            <div
              key={item.id}
              className="p-5 hover:bg-slate-50/80 dark:hover:bg-slate-700/50 transition-colors flex flex-col xl:flex-row xl:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-sm text-navy-900 dark:text-sky-300 tabular-nums">
                    {item.trackingId}
                  </span>
                  <StatusBadge status={item.status} size="sm" />
                  <SlaBadge slaStatus={item.slaStatus} dueAt={item.slaDueAt} />
                  <span className="text-[11px] text-slate-600 dark:text-slate-300 font-medium px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700">
                    {item.departmentName || t('generalCivic', 'General Civic')}
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{item.categoryName}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                  {item.description}
                </p>

                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                  <span>{t('citizen', 'Citizen')}: <strong className="text-slate-700 dark:text-slate-200">{item.citizenName}</strong></span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400 dark:text-slate-500" />
                    {item.locationAddress} ({item.wardArea})
                  </span>
                  <span>
                    {t('officer', 'Officer')}: <strong className={item.assignedOfficerName ? "text-navy-800 dark:text-sky-300" : "text-saffron-700 dark:text-amber-400 font-normal italic"}>
                      {item.assignedOfficerName || t('pendingAssignment', 'Pending Allocation')}
                    </strong>
                  </span>
                  <span className="tabular-nums">{t('slaDueAt', 'SLA Due')}: {new Date(item.slaDueAt).toLocaleDateString()}</span>
                </div>
              </div>

              {/* Administrative Actions */}
              <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2 xl:pt-0">
                {/* Direct quick status update */}
                <select
                  value={item.status}
                  onChange={(e) => handleDirectStatusChange(item.id, e.target.value as GrievanceStatus)}
                  className="text-xs px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <option value="SUBMITTED">{t('setSubmitted', 'Set: Submitted')}</option>
                  <option value="UNDER REVIEW">{t('setUnderReview', 'Set: Under Review')}</option>
                  <option value="ASSIGNED">{t('setAssigned', 'Set: Assigned')}</option>
                  <option value="IN PROGRESS">{t('setInProgress', 'Set: In Progress')}</option>
                  <option value="RESOLVED">{t('setResolved', 'Set: Resolved')}</option>
                  <option value="CLOSED">{t('setClosed', 'Set: Closed')}</option>
                </select>

                <button
                  type="button"
                  onClick={() => setAssignGrievance(item)}
                  className="px-3 py-1.5 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white text-xs font-semibold rounded-md transition-colors cursor-pointer flex items-center gap-1"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  {item.assignedOfficerId ? t('reassignOfficer', 'Reassign Officer') : t('assignOfficer', 'Assign Officer')}
                </button>

                <button
                  type="button"
                  onClick={() => setDetailGrievance(item)}
                  className="px-3 py-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-md transition-colors cursor-pointer"
                >
                  {t('viewDetails', 'Details')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      <GrievanceDetailModal
        grievance={detailGrievance}
        onClose={() => setDetailGrievance(null)}
        currentUserRole="ADMIN"
        onRefresh={fetchData}
      />

      <AdminAssignModal
        grievance={assignGrievance}
        onClose={() => setAssignGrievance(null)}
        onSuccess={fetchData}
      />
    </div>
  );
};

