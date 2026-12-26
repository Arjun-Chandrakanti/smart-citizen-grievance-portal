import React, { useState } from 'react';
import { Search, AlertCircle, RefreshCw, MapPin, Calendar, Building } from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';
import type { PublicGrievanceTrackResult } from '../../types.ts';
import { StatusBadge, SlaBadge } from '../../components/common/StatusBadge.tsx';

export const CitizenTrackPage: React.FC = () => {
  const { t } = useLanguage();
  const [trackingIdInput, setTrackingIdInput] = useState('');
  const [result, setResult] = useState<PublicGrievanceTrackResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingIdInput.trim()) return;

    setIsSearching(true);
    setError(null);
    setResult(null);

    try {
      const data = await apiClient.trackPublicGrievance(trackingIdInput.trim());
      setResult(data);
    } catch (err: any) {
      setError(err.message || t('noGrievanceFound', 'No grievance found with this ID.'));
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950 dark:text-white tracking-tight">
          {t('trackGrievanceStatus', 'Track Grievance Status')}
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
          {t('trackSubtitle', 'Enter any Grievance Tracking ID to inspect milestone progression and administrative remarks.')}
        </p>
      </div>

      <div className="bg-white dark:bg-slate-800 p-6 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            required
            value={trackingIdInput}
            onChange={(e) => setTrackingIdInput(e.target.value.toUpperCase())}
            placeholder={t('trackingPlaceholder', 'e.g. MUN-2026-00001, PWD-2026-00001')}
            className="flex-1 px-4 py-2.5 rounded-md border border-slate-300 dark:border-slate-600 font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={isSearching}
            className="px-6 py-2.5 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white rounded-md text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {isSearching ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            {t('trackStatus', 'Track Status')}
          </button>
        </form>

        {error && (
          <div className="mt-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div className="mt-6 border-t border-slate-200 dark:border-slate-700 pt-6 space-y-6 animate-in fade-in duration-150">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/60 p-4 rounded-md border border-slate-200 dark:border-slate-700">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  {t('trackingIdentifier', 'Tracking Identifier')}
                </span>
                <span className="font-mono font-bold text-lg text-navy-950 dark:text-white tabular-nums">
                  {result.trackingId}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={result.currentStatus} size="md" />
                <SlaBadge slaStatus={result.slaStatus} dueAt={result.slaDueAt} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-md border border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400 block mb-0.5">{t('category', 'Category')}</span>
                <span className="font-semibold text-slate-900 dark:text-slate-200">{result.categoryName}</span>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-md border border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400 block mb-0.5">{t('department', 'Department')}</span>
                <span className="font-semibold text-slate-900 dark:text-slate-200">{result.departmentName}</span>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-md border border-slate-200 dark:border-slate-700">
                <span className="text-slate-500 dark:text-slate-400 block mb-0.5">{t('wardArea', 'Ward / Locality')}</span>
                <span className="font-semibold text-slate-900 dark:text-slate-200">{result.wardArea}</span>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                {t('chronologicalTimeline', 'Chronological Progress Timeline')}
              </h4>
              <div className="space-y-3">
                {result.statusHistory.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3 text-xs p-3 bg-slate-50 dark:bg-slate-900/60 rounded-md border border-slate-200 dark:border-slate-700">
                    <div className="w-2 h-2 rounded-full bg-navy-800 dark:bg-sky-400 mt-1.5 shrink-0" />
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">{item.status}</span>
                        <span className="text-slate-500 dark:text-slate-400 text-[11px] tabular-nums">
                          {new Date(item.date).toLocaleString()}
                        </span>
                      </div>
                      {item.remarks && (
                        <p className="text-slate-600 dark:text-slate-300 mt-1">{item.remarks}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
