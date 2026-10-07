import React, { useState, useEffect } from 'react';
import { BarChart3, PieChart, CheckCircle2, AlertTriangle, Clock, RefreshCw, Layers, Building2 } from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';

export const AdminReportsPage: React.FC = () => {
  const { t } = useLanguage();
  const [reports, setReports] = useState<{
    totalGrievances: number;
    statusCounts: Record<string, number>;
    departmentReport: { departmentId: string; departmentName: string; departmentCode: string; total: number; resolved: number; overdue: number }[];
    categoryReport: { categoryId: string; categoryName: string; total: number; resolved: number }[];
    slaComplianceRate: number;
    onTimeResolutions: number;
    totalResolved: number;
    overdueActive: number;
  } | null>(null);

  const [isLoading, setIsLoading] = useState(true);

  const fetchReports = async () => {
    try {
      setIsLoading(true);
      const data = await apiClient.getAdminReports();
      setReports(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('reportsTitle', 'Administrative SLA & Analytics Reports')}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t('reportsSubtitle', 'Audit civic resolution metrics, department turnaround efficiency, and overall SLA compliance.')}
          </p>
        </div>
        <button
          type="button"
          onClick={fetchReports}
          className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition-colors shadow-xs cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {reports && (
        <>
          {/* Key Compliance Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* SLA Compliance Rate */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                {t('slaComplianceRate', 'SLA Compliance Rate')}
              </span>
              <div className="text-3xl font-extrabold text-indigo-700 dark:text-indigo-400 tracking-tight">
                {reports.slaComplianceRate}%
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                {reports.onTimeResolutions} {t('onTimeResolutions', 'on-time resolutions')} / {reports.totalResolved} {t('statusResolved', 'Resolved')}
              </p>
            </div>

            {/* Total Registered */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                {t('totalGrievances', 'Total Grievances')}
              </span>
              <div className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {reports.totalGrievances}
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{t('loggedAcrossWards', 'Logged across all wards')}</p>
            </div>

            {/* Resolved */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                {t('resolvedComplaints', 'Resolved Complaints')}
              </span>
              <div className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight">
                {reports.totalResolved}
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{t('fieldVerifiedCompletions', 'Field verified completions')}</p>
            </div>

            {/* Overdue Active */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                {t('activeSlaOverdue', 'Active SLA Overdue')}
              </span>
              <div className="text-3xl font-extrabold text-rose-600 dark:text-rose-400 tracking-tight">
                {reports.overdueActive}
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">{t('immediateInterventionRequired', 'Immediate intervention required')}</p>
            </div>
          </div>

          {/* Department Performance Breakdown */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4 transition-colors">
            <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
              <Building2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              {t('departmentPerformance', 'Civic Department Resolution Performance')}
            </h3>

            {reports.departmentReport.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500 italic">{t('noDeptDataRecorded', 'No departmental grievance data recorded yet.')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 uppercase font-semibold border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="py-3 px-4">{t('department', 'Department')}</th>
                      <th className="py-3 px-4">{t('code', 'Code')}</th>
                      <th className="py-3 px-4 text-center">{t('totalCases', 'Total Cases')}</th>
                      <th className="py-3 px-4 text-center">{t('statusResolved', 'Resolved')}</th>
                      <th className="py-3 px-4 text-center">{t('overdue', 'Overdue')}</th>
                      <th className="py-3 px-4 text-right">{t('resolutionRate', 'Resolution Rate')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {reports.departmentReport.map((dept, index) => {
                      const rate = dept.total > 0 ? Math.round((dept.resolved / dept.total) * 100) : 0;
                      return (
                        <tr key={dept.departmentId || dept.departmentCode || `dept-${index}`} className="hover:bg-slate-50/60 dark:hover:bg-slate-700/50 transition-colors">
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{dept.departmentName}</td>
                          <td className="py-3 px-4 font-mono font-medium text-slate-500 dark:text-slate-400">{dept.departmentCode}</td>
                          <td className="py-3 px-4 text-center font-semibold text-slate-800 dark:text-slate-200">{dept.total}</td>
                          <td className="py-3 px-4 text-center font-semibold text-emerald-600 dark:text-emerald-400">{dept.resolved}</td>
                          <td className="py-3 px-4 text-center font-semibold text-rose-600 dark:text-rose-400">{dept.overdue}</td>
                          <td className="py-3 px-4 text-right">
                            <span className="font-bold text-slate-800 dark:text-slate-200">{rate}%</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Category Breakdown */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4 transition-colors">
            <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
              <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              {t('categoryDistribution', 'Category Breakdown')}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {reports.categoryReport.map((cat, index) => (
                <div key={cat.categoryId || cat.categoryName || `cat-${index}`} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700 space-y-2">
                  <div className="flex justify-between items-center">
                    <h4 className="font-semibold text-slate-900 dark:text-white text-xs">{cat.categoryName}</h4>
                    <span className="font-bold text-indigo-700 dark:text-indigo-400 text-xs">{cat.total} {t('totalRecords', 'total')}</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-500 h-1.5 rounded-full transition-all"
                      style={{
                        width: cat.total > 0 ? `${Math.round((cat.resolved / cat.total) * 100)}%` : '0%'
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{t('statusResolved', 'Resolved')}: {cat.resolved}</span>
                    <span>{t('pendingCases', 'Pending')}: {cat.total - cat.resolved}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

