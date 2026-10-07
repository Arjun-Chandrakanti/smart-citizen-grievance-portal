import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  CheckCircle2, 
  Clock, 
  FileText, 
  ArrowRight, 
  AlertCircle, 
  MapPin, 
  Layers,
  ShieldCheck,
  Building,
  RefreshCw,
  Check,
  Info,
  User,
  Phone,
  Mail,
  Briefcase,
  Users
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';
import type { PublicStats, PublicGrievanceTrackResult, PublicOfficer } from '../../types.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';

interface HomePageProps {
  onOpenLogin: () => void;
  onOpenRegister: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onOpenLogin }) => {
  const { t } = useLanguage();
  const [stats, setStats] = useState<PublicStats>({
    registeredToday: 0,
    totalGrievances: 0,
    grievancesResolved: 0,
    grievancesUnderProcess: 0
  });
  const [officers, setOfficers] = useState<PublicOfficer[]>([]);
  const [officerSearch, setOfficerSearch] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('All');

  const [trackingIdInput, setTrackingIdInput] = useState('');
  const [trackingResult, setTrackingResult] = useState<PublicGrievanceTrackResult | null>(null);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [isTracking, setIsTracking] = useState(false);
  const [isLoadingStats, setIsLoadingStats] = useState(true);

  const trackerRef = useRef<HTMLDivElement>(null);
  const officersRef = useRef<HTMLDivElement>(null);

  const loadData = async () => {
    try {
      setIsLoadingStats(true);
      const [statsData, officersData] = await Promise.all([
        apiClient.getPublicStats().catch(() => ({ 
          registeredToday: 0, 
          totalGrievances: 0, 
          grievancesResolved: 0, 
          grievancesUnderProcess: 0 
        })),
        apiClient.getPublicOfficers().catch(() => [])
      ]);
      setStats(statsData);
      setOfficers(Array.isArray(officersData) ? officersData : []);
    } catch (err) {
      console.error('Error loading public homepage data:', err);
      setOfficers([]);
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
    trackerRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollToOfficers = () => {
    officersRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Safe officers array guarantee
  const safeOfficers = Array.isArray(officers) ? officers : [];

  // Distinct departments for filtering
  const departments = ['All', ...Array.from(new Set(safeOfficers.map(o => o?.departmentName).filter(Boolean)))];

  // Filtered officers
  const filteredOfficers = safeOfficers.filter(o => {
    if (!o) return false;
    const matchesDept = selectedDepartment === 'All' || o.departmentName === selectedDepartment;
    const query = officerSearch.trim().toLowerCase();
    const matchesSearch = !query || 
      (o.fullName && o.fullName.toLowerCase().includes(query)) ||
      (o.departmentName && o.departmentName.toLowerCase().includes(query)) ||
      (o.designation && o.designation.toLowerCase().includes(query)) ||
      (o.email && o.email.toLowerCase().includes(query));
    return matchesDept && matchesSearch;
  });

  return (
    <div className="space-y-16 pb-16">
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden pt-10 pb-14 sm:pt-16 sm:pb-20 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-b from-blue-50/40 via-white to-white dark:from-slate-900/60 dark:via-slate-900 dark:to-slate-900 transition-colors">
        <div className="max-w-4xl mx-auto text-center px-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100/70 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 text-xs font-semibold mb-6">
            <ShieldCheck className="w-3.5 h-3.5" />
            {t('heroBadge', 'Civic Redressal & Accountability Portal')}
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight sm:leading-tight mb-5">
            {t('heroTitle1', 'Transparent Civic Redressal.')} <br className="hidden sm:inline" />
            <span className="text-blue-700 dark:text-blue-400">{t('heroTitle2', 'Accountable Resolution.')}</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed mb-8">
            {t('heroSubtitle', 'A centralized digital platform connecting citizens, administration, and ground-level officers for systematic resolution and public tracking of civic issues.')}
          </p>

          {/* Hero Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 max-w-lg mx-auto">
            <button
              type="button"
              onClick={scrollToTracker}
              className="w-full sm:w-auto px-6 py-3.5 text-sm font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
              {t('trackGrievance', 'Track Grievance')}
            </button>
            <button
              type="button"
              onClick={scrollToOfficers}
              className="w-full sm:w-auto px-6 py-3.5 text-sm font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4 text-slate-600 dark:text-slate-400" />
              {t('viewOfficers', 'View Officers List')}
            </button>
            <button
              type="button"
              onClick={() => onOpenLogin()}
              className="w-full sm:w-auto px-6 py-3.5 text-sm font-semibold rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {t('login', 'Login')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 2. PUBLIC GRIEVANCE TRACKER */}
      <section ref={trackerRef} className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 sm:p-8 transition-colors">
          <div className="max-w-xl mx-auto text-center mb-6">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 mb-3">
              <Search className="w-5 h-5" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {t('publicTrackerTitle', 'PUBLIC GRIEVANCE TRACKER')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              {t('publicTrackerSubtitle', 'Enter any Grievance ID to inspect its current status, handling department, and chronological progress directly from the database.')}
            </p>
          </div>

          <form onSubmit={handleTrackSubmit} className="max-w-xl mx-auto flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <input
                type="text"
                value={trackingIdInput}
                onChange={(e) => setTrackingIdInput(e.target.value.toUpperCase())}
                placeholder={t('enterGrievanceId', 'Enter Grievance ID (e.g. MUN-2026-00001, PWD-2026-00001)')}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-mono uppercase bg-slate-50/50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                required
              />
            </div>
            <button
              type="submit"
              disabled={isTracking || !trackingIdInput.trim()}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium text-sm rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-xs whitespace-nowrap"
            >
              {isTracking ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              {t('trackNow', 'Track Grievance')}
            </button>
          </form>

          {/* Error / Not Found Message */}
          {trackingError && (
            <div className="max-w-xl mx-auto mt-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-sm flex items-start gap-3">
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
            <div className="max-w-2xl mx-auto mt-8 border border-slate-200 dark:border-slate-700 rounded-xl p-5 sm:p-6 bg-slate-50/60 dark:bg-slate-900/60 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700 gap-3">
                <div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                    {t('grievanceId', 'Grievance ID')}
                  </span>
                  <span className="text-lg font-mono font-bold text-slate-900 dark:text-white">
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
                  <p className="text-xs text-slate-500 dark:text-slate-400 italic">{t('statusSubmitted', 'Submitted')} - {t('statusUnderReview', 'Under Review')}</p>
                ) : (
                  <div className="space-y-3">
                    {trackingResult.statusHistory.map((item, idx) => (
                      <div key={idx} className="flex items-start gap-3 text-xs">
                        <div className="w-2 h-2 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{item.status}</span>
                            <span className="text-slate-400 text-[11px]">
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
      </section>

      {/* 3. PUBLIC GRIEVANCE STATISTICS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              PUBLIC GRIEVANCE STATISTICS
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {t('liveStatsSubtitle', 'Live aggregate statistics dynamically queried from the database.')}
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            title={t('refresh', 'Refresh')}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingStats ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {/* Card 1: Grievances Registered Today */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('registeredToday', 'Grievances Registered Today')}
              </span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {stats.registeredToday}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">{t('newComplaintsToday', 'New complaints registered today')}</p>
          </div>

          {/* Card 2: Total Grievances */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('totalGrievances', 'Total Grievances')}
              </span>
              <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {stats.totalGrievances}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">{t('totalRegisteredOnPortal', 'Total grievances registered on portal')}</p>
          </div>

          {/* Card 3: Grievances Under Process */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('underProcess', 'Grievances Under Process')}
              </span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold text-amber-600 dark:text-amber-400 tracking-tight">
              {stats.grievancesUnderProcess}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">{t('activeFieldWork', 'Under review, assigned, or in progress')}</p>
          </div>

          {/* Card 4: Grievances Resolved */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('resolved', 'Grievances Resolved')}
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold text-emerald-600 dark:text-emerald-400 tracking-tight">
              {stats.grievancesResolved}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">{t('verifiedResolutions', 'Verified resolutions completed')}</p>
          </div>
        </div>
      </section>

      {/* 4. OFFICERS LIST SECTION */}
      <section ref={officersRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 sm:p-8 shadow-xs transition-colors">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-700">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 text-xs font-semibold mb-2">
                <Users className="w-3.5 h-3.5" />
                {t('officersDirectory', 'Officers Directory')}
              </div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                {t('officersList', 'Officers List')}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                {t('officersListSubtitle', 'Contact information of designated nodal and field inspection officers responsible for grievance redressal.')}
              </p>
            </div>

            {/* Search Input */}
            <div className="relative w-full md:w-72">
              <input
                type="text"
                value={officerSearch}
                onChange={(e) => setOfficerSearch(e.target.value)}
                placeholder={t('searchOfficers', 'Search officer or department...')}
                className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/60 dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>

          {/* Department Filter Tabs */}
          {departments.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto py-4 scrollbar-none border-b border-slate-100 dark:border-slate-700">
              {departments.map((dept) => (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setSelectedDepartment(dept)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    selectedDepartment === dept
                      ? 'bg-blue-600 text-white font-semibold shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {dept === 'All' ? t('all', 'All') : dept}
                </button>
              ))}
            </div>
          )}

          {/* Officers List - Responsive Table / Card Layout */}
          {filteredOfficers.length === 0 ? (
            <div className="text-center py-12">
              <Users className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">{t('noOfficersFound', 'No officers found matching your criteria.')}</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">{t('tryClearingSearch', 'Try clearing the search query or selecting another department.')}</p>
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden lg:block overflow-x-auto mt-4">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      <th className="py-3 px-4">{t('officerName', 'Officer Name')}</th>
                      <th className="py-3 px-4">{t('department', 'Department')}</th>
                      <th className="py-3 px-4">{t('designation', 'Designation')}</th>
                      <th className="py-3 px-4">{t('contactNumber', 'Contact Number')}</th>
                      <th className="py-3 px-4">{t('emailId', 'Email ID')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700 text-xs text-slate-700 dark:text-slate-300">
                    {filteredOfficers.map((officer) => (
                      <tr key={officer.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-700/50 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-xs">
                              {officer.fullName.charAt(0)}
                            </div>
                            <span>{officer.fullName}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200 font-medium text-[11px]">
                            <Building className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                            {officer.departmentName}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                          <div className="flex items-center gap-1.5">
                            <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                            <span>{officer.designation}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-800 dark:text-slate-200">
                          <a 
                            href={`tel:${officer.mobile}`} 
                            className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            {officer.mobile}
                          </a>
                        </td>
                        <td className="py-3.5 px-4">
                          <a 
                            href={`mailto:${officer.email}`} 
                            className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            {officer.email}
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Tablet Cards View */}
              <div className="lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                {filteredOfficers.map((officer) => (
                  <div 
                    key={officer.id} 
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 shadow-xs space-y-3 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-sm shrink-0">
                        {officer.fullName.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-slate-900 dark:text-white text-sm truncate">
                          {officer.fullName}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1 mt-0.5">
                          <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{officer.designation}</span>
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-700 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">{t('department', 'Department')}:</span>
                        <span className="font-medium text-slate-700 dark:text-slate-200 text-right">{officer.departmentName}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">{t('contactNumber', 'Contact Number')}:</span>
                        <a 
                          href={`tel:${officer.mobile}`} 
                          className="font-mono text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                        >
                          <Phone className="w-3 h-3" />
                          {officer.mobile}
                        </a>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">{t('emailId', 'Email ID')}:</span>
                        <a 
                          href={`mailto:${officer.email}`} 
                          className="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 truncate max-w-[180px]"
                          title={officer.email}
                        >
                          <Mail className="w-3 h-3 shrink-0" />
                          <span className="truncate">{officer.email}</span>
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      {/* 5. HOW IT WORKS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-xl mx-auto mb-10">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('howItWorks', 'HOW IT WORKS')}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t('howItWorksSubtitle', 'A structured workflow connecting citizens, administration, and ground-level officers.')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { 
              num: '1', 
              title: t('step1Title', '1. Citizen Lodges Grievance'), 
              desc: t('step1Desc', 'Register and submit complaints with live GPS tagging and photo evidence.') 
            },
            { 
              num: '2', 
              title: t('step2Title', '2. Department Assignment'), 
              desc: t('step2Desc', 'Administrators assign complaints to designated nodal officers within SLA turnaround.') 
            },
            { 
              num: '3', 
              title: t('step3Title', '3. Ground Inspection & Fix'), 
              desc: t('step3Desc', 'Field officers inspect the site, perform remedial action, and upload resolution proof.') 
            },
            { 
              num: '4', 
              title: t('step4Title', '4. Verification & Feedback'), 
              desc: t('step4Desc', 'Citizens track real-time resolution timeline and rate service satisfaction.') 
            },
          ].map((item) => (
            <div key={item.num} className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs relative flex flex-col transition-colors">
              <span className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold text-sm flex items-center justify-center mb-4">
                {item.num}
              </span>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-2">{item.title}</h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed flex-1">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. General Information About The Portal */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-50 dark:bg-slate-850/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-10 transition-colors">
          <div className="max-w-2xl mx-auto text-center mb-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold mb-3">
              <Info className="w-3.5 h-3.5" />
              {t('portalInfo', 'Portal Information')}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {t('aboutTitle', 'About Smart Citizen Grievance Portal')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
              {t('portalInfoSubtitle', 'The Smart Citizen Grievance Portal provides a transparent, accountable framework for addressing public service requests and civic infrastructure issues.')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors">
              <h4 className="font-semibold text-slate-900 dark:text-white text-sm mb-2 flex items-center gap-2">
                <Check className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                {t('publicTrackerTitle', 'PUBLIC GRIEVANCE TRACKER')}
              </h4>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                {t('publicTrackerSubtitle', 'Enter any Grievance ID to inspect its current status, handling department, and chronological progress directly from the database.')}
              </p>
            </div>

            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors">
              <h4 className="font-semibold text-slate-900 dark:text-white text-sm mb-2 flex items-center gap-2">
                <Check className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                {t('fieldOfficer', 'Field Officer')}
              </h4>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                {t('officerWorkdeskSubtitle', 'Inspect assigned municipal cases, update redressal statuses, and record resolution proofs.')}
              </p>
            </div>

            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors">
              <h4 className="font-semibold text-slate-900 dark:text-white text-sm mb-2 flex items-center gap-2">
                <Check className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                {t('accountSecurity', 'Account Security')}
              </h4>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                {t('tagline', 'Civic Redressal & Accountability Portal')}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
