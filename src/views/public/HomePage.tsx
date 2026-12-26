import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  CheckCircle2,
  Clock,
  FileText,
  FilePlus2,
  ArrowRight,
  AlertCircle,
  MapPin,
  Layers,
  RefreshCw,
  Users
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';
import type { PublicStats, PublicGrievanceTrackResult } from '../../types.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';

interface HomePageProps {
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onNavigate?: (tab: 'home' | 'about' | 'contact' | 'officers') => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  onOpenLogin,
  onOpenRegister,
  onNavigate
}) => {
  const { t } = useLanguage();
  const [stats, setStats] = useState<PublicStats>({
    registeredToday: 0,
    totalGrievances: 0,
    grievancesResolved: 0,
    grievancesUnderProcess: 0
  });
  const [trackingIdInput, setTrackingIdInput] = useState('');
  const [trackingResult, setTrackingResult] = useState<PublicGrievanceTrackResult | null>(null);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [isTracking, setIsTracking] = useState(false);
  const [isLoadingStats, setIsLoadingStats] = useState(true);

  const trackerRef = useRef<HTMLDivElement>(null);

  const loadData = async () => {
    try {
      setIsLoadingStats(true);
      const statsData = await apiClient.getPublicStats().catch(() => ({
        registeredToday: 0,
        totalGrievances: 0,
        grievancesResolved: 0,
        grievancesUnderProcess: 0
      }));
      setStats(statsData);
    } catch (err) {
      console.error('Error loading public homepage data:', err);
    } finally {
      setIsLoadingStats(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingIdInput.trim()) return;

    setIsTracking(true);
    setTrackingError(null);
    setTrackingResult(null);

    try {
      const result = await apiClient.trackPublicGrievance(trackingIdInput.trim());
      setTrackingResult(result);
    } catch (err: any) {
      setTrackingError(err.message || t('noGrievanceFoundWithId', 'No grievance found with this ID.'));
    } finally {
      setIsTracking(false);
    }
  };

  const scrollToTracker = () => {
    trackerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openOfficersPage = () => {
    onNavigate?.('officers');
  };

  return (
    <div className="pb-16 bg-[#eef4fb] dark:bg-[#0b1220] transition-colors">
      {/* 1. HERO BANNER with civic building photography */}
      <section className="relative bg-navy-950 overflow-hidden border-b border-navy-800">
        <img
          src="/civic-hero.jpg"
          alt="Civic administration building"
          className="absolute inset-0 w-full h-full object-cover object-center lg:object-[center_35%]"
        />
        {/* Left-to-right navy gradient overlay keeps white typography crisp while showcasing the architecture */}
        <div
          className="absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-900/82 to-navy-900/35"
          aria-hidden="true"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-20 sm:pt-20 sm:pb-28">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-white/12 border border-white/25 text-sky-100 text-xs font-medium mb-5">
              <span className="w-2 h-2 rounded-full bg-saffron-500 shrink-0" aria-hidden="true" />
              {t('heroBadge', 'Civic Redressal & Accountability Portal')}
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight leading-[1.14] mb-4">
              {t('heroTitle1', 'Transparent Civic Redressal.')}{' '}
              <span className="text-sky-200">{t('heroTitle2', 'Accountable Resolution.')}</span>
            </h1>

            <p className="text-sm sm:text-base lg:text-lg text-slate-100/90 leading-relaxed max-w-xl mb-8">
              {t(
                'heroSubtitle',
                'A centralized digital platform connecting citizens, administration, and ground-level officers for systematic resolution and public tracking of civic issues.'
              )}
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={onOpenLogin}
                className="px-6 py-3 text-sm font-semibold rounded-md bg-saffron-600 hover:bg-saffron-500 text-white shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <FilePlus2 className="w-4 h-4" />
                {t('lodgeGrievance', 'Lodge a Grievance')}
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={scrollToTracker}
                className="px-6 py-3 text-sm font-semibold rounded-md bg-white/12 hover:bg-white/20 text-white border border-white/35 flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
                {t('trackGrievance', 'Track Your Grievance')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. TWO PROMINENT HORIZONTAL ACTION CARDS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10 sm:-mt-12 relative z-10 mb-10 sm:mb-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Card 1: Lodge a Grievance */}
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 border-l-4 border-l-saffron-500 shadow-md p-6 sm:p-7 flex flex-col sm:flex-row items-start gap-5 transition-colors">
            <div className="w-12 h-12 rounded-md bg-navy-900 dark:bg-navy-700 text-white flex items-center justify-center shrink-0">
              <FilePlus2 className="w-6 h-6 text-saffron-200" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-navy-950 dark:text-white tracking-tight">
                {t('lodgeGrievance', 'Lodge a Grievance')}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                {t(
                  'step1Desc',
                  'Register and submit complaints with live GPS tagging and photo evidence.'
                )}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white transition-colors cursor-pointer"
                >
                  {t('lodgeGrievance', 'Lodge a Grievance')}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onOpenRegister}
                  className="text-xs font-semibold text-navy-700 dark:text-sky-300 hover:underline cursor-pointer"
                >
                  {t('register', 'Register')} &rarr;
                </button>
              </div>
            </div>
          </div>

          {/* Card 2: Track Your Grievance */}
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 border-l-4 border-l-civic-600 shadow-md p-6 sm:p-7 flex flex-col sm:flex-row items-start gap-5 transition-colors">
            <div className="w-12 h-12 rounded-md bg-navy-900 dark:bg-navy-700 text-white flex items-center justify-center shrink-0">
              <Search className="w-6 h-6 text-emerald-300" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-navy-950 dark:text-white tracking-tight">
                {t('trackGrievance', 'Track Your Grievance')}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                {t(
                  'publicTrackerSubtitle',
                  'Enter any Grievance ID to inspect its current status, handling department, and chronological progress directly from the database.'
                )}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={scrollToTracker}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md bg-civic-700 hover:bg-civic-800 text-white transition-colors cursor-pointer"
                >
                  {t('trackNow', 'Track Now')}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. PUBLIC GRIEVANCE TRACKER */}
      <section ref={trackerRef} className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mb-12 sm:mb-14 scroll-mt-6">
        <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden transition-colors">
          <div className="bg-navy-900 dark:bg-navy-950 px-6 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-md bg-white/12 border border-white/20 text-sky-200 flex items-center justify-center shrink-0">
                <Search className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  {t('publicTrackerTitle', 'PUBLIC GRIEVANCE TRACKER')}
                </h2>
                <p className="text-xs text-slate-300/85">
                  {t(
                    'publicTrackerSubtitle',
                    'Enter any Grievance ID to inspect its current status, handling department, and chronological progress directly from the database.'
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <form onSubmit={handleTrackSubmit} className="max-w-2xl mx-auto flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={trackingIdInput}
                  onChange={(e) => setTrackingIdInput(e.target.value.toUpperCase())}
                  placeholder={t('enterGrievanceId', 'Enter Grievance ID (e.g. MUN-2026-00001, PWD-2026-00001)')}
                  className="w-full px-4 py-2.5 rounded-md border border-slate-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-navy-600 focus:border-navy-600 text-sm font-mono uppercase bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isTracking || !trackingIdInput.trim()}
                className="px-6 py-2.5 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 disabled:opacity-50 text-white font-semibold text-sm rounded-md transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {isTracking ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                {t('trackNow', 'Track Grievance')}
              </button>
            </form>

            {/* Error / Not Found Message */}
            {trackingError && (
              <div className="max-w-2xl mx-auto mt-6 p-4 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-sm flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{trackingError}</p>
                  <p className="text-xs text-rose-700 dark:text-rose-400 mt-0.5">
                    Please verify that you entered the exact Grievance ID received when the issue was lodged.
                  </p>
                </div>
              </div>
            )}

            {/* Valid Tracking Result */}
            {trackingResult && (
              <div className="max-w-2xl mx-auto mt-8 border border-slate-200 dark:border-slate-700 rounded-md p-5 sm:p-6 bg-[#f5f8fc] dark:bg-slate-900/60 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700 gap-3">
                  <div>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                      {t('grievanceId', 'Grievance ID')}
                    </span>
                    <span className="text-lg font-mono font-bold text-navy-950 dark:text-white">
                      {trackingResult.trackingId}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={trackingResult.currentStatus} size="md" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 border-b border-slate-200 dark:border-slate-700 text-xs sm:text-sm">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block text-xs">{t('category', 'Category')}:</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">{trackingResult.categoryName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block text-xs">{t('department', 'Department')}:</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">{trackingResult.departmentName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block text-xs">{t('wardArea', 'Ward / Area')}:</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {trackingResult.wardArea}
                    </span>
                  </div>
                </div>

                {/* Status Timeline */}
                <div className="pt-4">
                  <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
                    {t('progressHistory', 'Progress History')}
                  </h4>
                  {trackingResult.statusHistory.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                      {t('statusSubmitted', 'Submitted')} - {t('statusUnderReview', 'Under Review')}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {trackingResult.statusHistory.map((item, idx) => (
                        <div key={idx} className="flex items-start gap-3 text-xs">
                          <div className="w-2 h-2 rounded-full bg-navy-800 dark:bg-sky-400 mt-1.5 shrink-0" />
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900 dark:text-slate-200">{item.status}</span>
                              <span className="text-slate-500 dark:text-slate-400 text-[11px] tabular-nums">
                                {new Date(item.date).toLocaleString()}
                              </span>
                            </div>
                            {item.remarks && (
                              <p className="text-slate-600 dark:text-slate-300 text-xs mt-0.5">{item.remarks}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 5. PUBLIC GRIEVANCE STATISTICS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-12 sm:mb-14">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-navy-950 dark:text-white tracking-tight">
              PUBLIC GRIEVANCE STATISTICS
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              {t('liveStatsSubtitle', 'Live aggregate statistics dynamically queried from the database.')}
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            title={t('refresh', 'Refresh')}
            className="p-2 text-navy-800 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer border border-navy-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingStats ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-lg border border-slate-200 dark:border-slate-700 border-t-3 border-t-navy-800 transition-colors">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                {t('registeredToday', 'Grievances Registered Today')}
              </span>
              <div className="w-8 h-8 rounded-md bg-navy-50 dark:bg-navy-900/70 text-navy-800 dark:text-sky-300 flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-bold text-navy-950 dark:text-white tracking-tight tabular-nums">
              {stats.registeredToday}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              {t('newComplaintsToday', 'New complaints registered today')}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-800 p-6 rounded-lg border border-slate-200 dark:border-slate-700 border-t-3 border-t-navy-500 transition-colors">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                {t('totalGrievances', 'Total Grievances')}
              </span>
              <div className="w-8 h-8 rounded-md bg-slate-100 dark:bg-slate-700 text-navy-800 dark:text-slate-200 flex items-center justify-center">
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-bold text-navy-950 dark:text-white tracking-tight tabular-nums">
              {stats.totalGrievances}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              {t('totalRegisteredOnPortal', 'Total grievances registered on portal')}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-800 p-6 rounded-lg border border-slate-200 dark:border-slate-700 border-t-3 border-t-saffron-500 transition-colors">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                {t('underProcess', 'Grievances Under Process')}
              </span>
              <div className="w-8 h-8 rounded-md bg-saffron-50 dark:bg-amber-950/50 text-saffron-600 dark:text-amber-400 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-bold text-saffron-700 dark:text-amber-400 tracking-tight tabular-nums">
              {stats.grievancesUnderProcess}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              {t('activeFieldWork', 'Under review, assigned, or in progress')}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-800 p-6 rounded-lg border border-slate-200 dark:border-slate-700 border-t-3 border-t-civic-600 transition-colors">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                {t('resolved', 'Grievances Resolved')}
              </span>
              <div className="w-8 h-8 rounded-md bg-civic-50 dark:bg-emerald-950/50 text-civic-700 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl font-bold text-civic-700 dark:text-emerald-400 tracking-tight tabular-nums">
              {stats.grievancesResolved}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              {t('verifiedResolutions', 'Verified resolutions completed')}
            </p>
          </div>
        </div>
      </section>

      {/* 6. OFFICERS DIRECTORY NAVIGATION BUTTON */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 transition-colors">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-navy-950 dark:text-white tracking-tight">
              {t('officersDirectory', 'Officers Directory')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
              {t(
                'officersListSubtitle',
                'Contact information of designated nodal and field inspection officers responsible for grievance redressal.'
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={openOfficersPage}
            className="w-full sm:w-auto px-6 py-2.5 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white text-sm font-semibold rounded-md transition-colors inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <Users className="w-4 h-4" />
            <span>{t('viewOfficers', 'View Officers List')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
};
