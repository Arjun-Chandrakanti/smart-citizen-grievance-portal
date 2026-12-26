import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Search,
  Building,
  Briefcase,
  Phone,
  Mail,
  Users,
  RefreshCw
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';
import type { PublicOfficer } from '../../types.ts';

interface OfficersPageProps {
  onBackToHome: () => void;
}

export const OfficersPage: React.FC<OfficersPageProps> = ({ onBackToHome }) => {
  const { t } = useLanguage();
  const [officers, setOfficers] = useState<PublicOfficer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [officerSearch, setOfficerSearch] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('All');

  const loadOfficers = async () => {
    try {
      setIsLoading(true);
      const data = await apiClient.getPublicOfficers().catch(() => []);
      setOfficers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error loading public officers directory:', err);
      setOfficers([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadOfficers();
  }, []);

  const safeOfficers = Array.isArray(officers) ? officers : [];

  const departments = [
    'All',
    ...Array.from(new Set(safeOfficers.map((o) => o?.departmentName).filter(Boolean)))
  ];

  const filteredOfficers = safeOfficers.filter((o) => {
    if (!o) return false;
    const matchesDept = selectedDepartment === 'All' || o.departmentName === selectedDepartment;
    const query = officerSearch.trim().toLowerCase();
    const matchesSearch =
      !query ||
      (o.fullName && o.fullName.toLowerCase().includes(query)) ||
      (o.departmentName && o.departmentName.toLowerCase().includes(query)) ||
      (o.designation && o.designation.toLowerCase().includes(query)) ||
      (o.email && o.email.toLowerCase().includes(query));
    return matchesDept && matchesSearch;
  });

  return (
    <div className="bg-white dark:bg-slate-900 transition-colors min-h-[60vh]">
      {/* Page Banner */}
      <section className="bg-[#eef4fb] dark:bg-slate-800/80 border-b border-navy-100 dark:border-slate-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-navy-800 dark:text-sky-300 hover:text-navy-950 dark:hover:text-white mb-4 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('backToHome', 'Back to Home')}</span>
          </button>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="border-l-4 border-navy-900 dark:border-sky-400 pl-4 sm:pl-5">
              <h1 className="text-2xl sm:text-3xl font-bold text-navy-950 dark:text-white tracking-tight">
                {t('officersList', 'Officers List')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-1.5 max-w-2xl">
                {t(
                  'officersListSubtitle',
                  'Contact information of designated nodal and field inspection officers responsible for grievance redressal.'
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={loadOfficers}
              title={t('refresh', 'Refresh')}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-navy-900 dark:text-slate-100 bg-white dark:bg-slate-800 hover:bg-navy-50 dark:hover:bg-slate-700 border border-navy-200 dark:border-slate-600 rounded-md transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{t('refresh', 'Refresh')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Officers Directory Content */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-5 sm:p-8 transition-colors">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-700">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-navy-900 dark:text-sky-200">
              <Users className="w-4 h-4 text-navy-700 dark:text-sky-300" />
              <span>{t('officersDirectory', 'Officers Directory')}</span>
              {!isLoading && (
                <span className="px-2 py-0.5 rounded bg-[#eef4fb] dark:bg-navy-900/70 text-navy-800 dark:text-sky-300 tabular-nums">
                  {filteredOfficers.length}
                </span>
              )}
            </div>

            <div className="relative w-full md:w-80">
              <input
                type="text"
                value={officerSearch}
                onChange={(e) => setOfficerSearch(e.target.value)}
                placeholder={t('searchOfficers', 'Search officer or department...')}
                className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm rounded-md border border-slate-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>

          {departments.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto py-4 border-b border-slate-100 dark:border-slate-700">
              {departments.map((dept) => (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setSelectedDepartment(dept)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    selectedDepartment === dept
                      ? 'bg-navy-900 dark:bg-navy-700 text-white font-semibold'
                      : 'bg-[#eef4fb] dark:bg-slate-700 hover:bg-navy-100 dark:hover:bg-slate-600 text-navy-900 dark:text-slate-200'
                  }`}
                >
                  {dept === 'All' ? t('all', 'All') : dept}
                </button>
              ))}
            </div>
          )}

          {isLoading ? (
            <div className="text-center py-14">
              <RefreshCw className="w-6 h-6 text-navy-700 dark:text-sky-300 animate-spin mx-auto mb-3" />
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {t('loading', 'Loading...')}
              </p>
            </div>
          ) : filteredOfficers.length === 0 ? (
            <div className="text-center py-14">
              <Users className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                {t('noOfficersFound', 'No officers found matching your criteria.')}
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                {t('tryClearingSearch', 'Try clearing the search query or selecting another department.')}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto mt-4">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 bg-[#f0f5fb] dark:bg-slate-800/80 text-[11px] font-semibold text-navy-900 dark:text-slate-300 uppercase tracking-wider">
                      <th className="py-3 px-4">{t('officerName', 'Officer Name')}</th>
                      <th className="py-3 px-4">{t('department', 'Department')}</th>
                      <th className="py-3 px-4">{t('designation', 'Designation')}</th>
                      <th className="py-3 px-4">{t('contactNumber', 'Contact Number')}</th>
                      <th className="py-3 px-4">{t('emailId', 'Email ID')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700 text-xs text-slate-700 dark:text-slate-300">
                    {filteredOfficers.map((officer) => (
                      <tr key={officer.id} className="hover:bg-[#f5f8fc] dark:hover:bg-slate-700/50 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-md bg-navy-100 dark:bg-navy-800 text-navy-900 dark:text-sky-200 flex items-center justify-center font-semibold text-xs shrink-0">
                              {officer.fullName?.charAt(0) || '?'}
                            </div>
                            <span>{officer.fullName}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#eef4fb] dark:bg-slate-700 text-navy-900 dark:text-slate-200 font-medium text-[11px]">
                            <Building className="w-3 h-3 text-navy-600 dark:text-slate-400" />
                            {officer.departmentName || '—'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                          <div className="flex items-center gap-1.5">
                            <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{officer.designation || '—'}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {officer.mobile ? (
                            <a
                              href={`tel:${officer.mobile}`}
                              className="inline-flex items-center gap-1.5 text-navy-700 dark:text-sky-400 hover:underline"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              {officer.mobile}
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          {officer.email ? (
                            <a
                              href={`mailto:${officer.email}`}
                              className="inline-flex items-center gap-1.5 text-navy-700 dark:text-sky-400 hover:underline"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              {officer.email}
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Tablet Cards */}
              <div className="lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                {filteredOfficers.map((officer) => (
                  <div
                    key={officer.id}
                    className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 space-y-3 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-md bg-navy-100 dark:bg-navy-800 text-navy-900 dark:text-sky-200 flex items-center justify-center font-semibold text-sm shrink-0">
                        {officer.fullName?.charAt(0) || '?'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-slate-900 dark:text-white text-sm truncate">
                          {officer.fullName}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1 mt-0.5">
                          <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{officer.designation || '—'}</span>
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-700 text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">{t('department', 'Department')}:</span>
                        <span className="font-medium text-slate-800 dark:text-slate-200 text-right">
                          {officer.departmentName || '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">{t('contactNumber', 'Contact Number')}:</span>
                        {officer.mobile ? (
                          <a
                            href={`tel:${officer.mobile}`}
                            className="font-mono tabular-nums text-navy-700 dark:text-sky-400 hover:underline flex items-center gap-1"
                          >
                            <Phone className="w-3 h-3" />
                            {officer.mobile}
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">{t('emailId', 'Email ID')}:</span>
                        {officer.email ? (
                          <a
                            href={`mailto:${officer.email}`}
                            className="text-navy-700 dark:text-sky-400 hover:underline flex items-center gap-1 truncate max-w-[180px]"
                            title={officer.email}
                          >
                            <Mail className="w-3 h-3 shrink-0" />
                            <span className="truncate">{officer.email}</span>
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default OfficersPage;
