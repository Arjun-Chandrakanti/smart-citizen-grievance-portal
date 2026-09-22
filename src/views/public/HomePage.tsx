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
  Info
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import type { PublicStats, PublicGrievanceTrackResult, Category } from '../../types.ts';
import { StatusBadge, SlaBadge } from '../../components/common/StatusBadge.tsx';

interface HomePageProps {
  onOpenLogin: () => void;
  onOpenRegister: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onOpenLogin }) => {
  const [stats, setStats] = useState<PublicStats>({
    registeredToday: 0,
    totalGrievances: 0,
    grievancesResolved: 0,
    grievancesUnderProcess: 0
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [trackingIdInput, setTrackingIdInput] = useState('');
  const [trackingResult, setTrackingResult] = useState<PublicGrievanceTrackResult | null>(null);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [isTracking, setIsTracking] = useState(false);
  const [isLoadingStats, setIsLoadingStats] = useState(true);

  const trackerRef = useRef<HTMLDivElement>(null);

  const loadData = async () => {
    try {
      setIsLoadingStats(true);
      const [statsData, catData] = await Promise.all([
        apiClient.getPublicStats().catch(() => ({ registeredToday: 0, totalGrievances: 0, grievancesResolved: 0, grievancesUnderProcess: 0 })),
        apiClient.getPublicCategories().catch(() => [])
      ]);
      setStats(statsData);
      setCategories(catData);
    } catch (err) {
      console.error('Error loading public homepage data:', err);
    } finally {
      setIsLoadingStats(false);
    }
  };

  useEffect(() => {
    loadData();
    // Refresh stats periodically to reflect real database updates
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
      setTrackingError(err.message || 'No grievance found with this ID.');
    } finally {
      setIsTracking(false);
    }
  };

  const scrollToTracker = () => {
    trackerRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-16 pb-16">
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden pt-10 pb-14 sm:pt-16 sm:pb-20 border-b border-slate-200/80 bg-gradient-to-b from-blue-50/40 via-white to-white">
        <div className="max-w-4xl mx-auto text-center px-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100/70 border border-blue-200 text-blue-800 text-xs font-semibold mb-6">
            <ShieldCheck className="w-3.5 h-3.5" />
            Civic Redressal & Accountability Portal
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight sm:leading-tight mb-5">
            Transparent Civic Redressal. <br className="hidden sm:inline" />
            <span className="text-blue-700">Accountable Resolution.</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed mb-8">
            A centralized digital platform connecting citizens, administration, and ground-level officers 
            for systematic resolution and public tracking of civic issues.
          </p>

          {/* Hero Actions: Track Grievance & Login (NO Lodge Grievance button on public home page) */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 max-w-md mx-auto">
            <button
              type="button"
              onClick={scrollToTracker}
              className="w-full sm:w-auto px-6 py-3.5 text-sm font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
              Track Grievance
            </button>
            <button
              type="button"
              onClick={() => onOpenLogin()}
              className="w-full sm:w-auto px-6 py-3.5 text-sm font-semibold rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              Login
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 2. PUBLIC GRIEVANCE TRACKER (Item 5: Clearly visible on public Home page) */}
      <section ref={trackerRef} className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <div className="max-w-xl mx-auto text-center mb-6">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-blue-100 text-blue-700 mb-3">
              <Search className="w-5 h-5" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              PUBLIC GRIEVANCE TRACKER
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Enter any Grievance ID to inspect its current status, handling department, and chronological timeline directly from the database.
            </p>
          </div>

          <form onSubmit={handleTrackSubmit} className="max-w-xl mx-auto flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <input
                type="text"
                value={trackingIdInput}
                onChange={(e) => setTrackingIdInput(e.target.value.toUpperCase())}
                placeholder="Enter Grievance ID"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-mono uppercase bg-slate-50/50"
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
              Track Grievance
            </button>
          </form>

          {/* Error / Not Found Message */}
          {trackingError && (
            <div className="max-w-xl mx-auto mt-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{trackingError}</p>
                <p className="text-xs text-rose-700 mt-0.5">
                  Please verify that you entered the exact Grievance ID received when the issue was lodged.
                </p>
              </div>
            </div>
          )}

          {/* Valid Tracking Result (Public View: strictly NO personal citizen data) */}
          {trackingResult && (
            <div className="max-w-2xl mx-auto mt-8 border border-slate-200 rounded-xl p-5 sm:p-6 bg-slate-50/60">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 gap-3">
                <div>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                    Grievance ID
                  </span>
                  <span className="text-lg font-mono font-bold text-slate-900">
                    {trackingResult.trackingId}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={trackingResult.currentStatus} size="md" />
                  <SlaBadge slaStatus={trackingResult.slaStatus} dueAt={trackingResult.slaDueAt} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 border-b border-slate-200 text-xs sm:text-sm">
                <div>
                  <span className="text-slate-500 block text-xs">Category:</span>
                  <span className="font-medium text-slate-800">{trackingResult.categoryName}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs">Department:</span>
                  <span className="font-medium text-slate-800">{trackingResult.departmentName}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs">Ward / Area:</span>
                  <span className="font-medium text-slate-800 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {trackingResult.wardArea}
                  </span>
                </div>
              </div>

              {/* Status Timeline */}
              <div className="pt-4">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                  Progress History
                </h4>
                {trackingResult.statusHistory.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">Grievance submitted, awaiting review.</p>
                ) : (
                  <div className="space-y-3">
                    {trackingResult.statusHistory.map((item, idx) => (
                      <div key={idx} className="flex items-start gap-3 text-xs">
                        <div className="w-2 h-2 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-800">{item.status}</span>
                            <span className="text-slate-400 text-[11px]">
                              {new Date(item.date).toLocaleString()}
                            </span>
                          </div>
                          {item.remarks && (
                            <p className="text-slate-600 text-xs mt-0.5">{item.remarks}</p>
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

      {/* 3. PUBLIC GRIEVANCE STATISTICS (Item 6: Directly below the tracker, real dynamic values, 0 if empty) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              PUBLIC GRIEVANCE STATISTICS
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Live aggregate statistics dynamically queried from the database.
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            title="Refresh database statistics"
            className="p-2 text-slate-500 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer border border-slate-200"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingStats ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {/* Card 1: Grievances Registered Today */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Grievances Registered Today
              </span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              {stats.registeredToday}
            </div>
            <p className="text-xs text-slate-500 mt-2">New complaints registered today</p>
          </div>

          {/* Card 2: Total Grievances */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Grievances
              </span>
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              {stats.totalGrievances}
            </div>
            <p className="text-xs text-slate-500 mt-2">Total grievances registered on portal</p>
          </div>

          {/* Card 3: Grievances Under Process */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Grievances Under Process
              </span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold text-amber-600 tracking-tight">
              {stats.grievancesUnderProcess}
            </div>
            <p className="text-xs text-slate-500 mt-2">Under review, assigned, or in progress</p>
          </div>

          {/* Card 4: Grievances Resolved */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Grievances Resolved
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold text-emerald-600 tracking-tight">
              {stats.grievancesResolved}
            </div>
            <p className="text-xs text-slate-500 mt-2">Verified resolutions completed</p>
          </div>
        </div>
      </section>

      {/* 4. HOW IT WORKS (Item 7: Exactly the 4 requested steps) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-xl mx-auto mb-10">
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">HOW IT WORKS</h2>
          <p className="text-sm text-slate-500 mt-1">
            A structured workflow connecting citizens, administration, and ground-level officers.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { 
              num: '1', 
              title: 'Submit Grievance', 
              desc: 'Registered citizens lodge complaints by selecting the category, specifying the location, and attaching photographic evidence.' 
            },
            { 
              num: '2', 
              title: 'Admin Reviews', 
              desc: 'Central administrators evaluate incoming grievances, verify jurisdiction, enforce SLA rules, and assign designated officers.' 
            },
            { 
              num: '3', 
              title: 'Officer Takes Action', 
              desc: 'Field officers inspect the site, initiate corrective measures, submit status updates, and document resolution proof.' 
            },
            { 
              num: '4', 
              title: 'Track Resolution', 
              desc: 'Citizens and the public monitor milestone progress in real time using the unique Grievance Tracking ID.' 
            },
          ].map((item) => (
            <div key={item.num} className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs relative flex flex-col">
              <span className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 font-bold text-sm flex items-center justify-center mb-4">
                {item.num}
              </span>
              <h3 className="text-base font-semibold text-slate-900 mb-2">{item.title}</h3>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed flex-1">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Useful General Information About The Portal (Item 8 & 10) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 sm:p-10">
          <div className="max-w-2xl mx-auto text-center mb-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-200/70 text-slate-700 text-xs font-semibold mb-3">
              <Info className="w-3.5 h-3.5" />
              Portal Information
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              About the Grievance Redressal System
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              The Smart Citizen Grievance Portal provides a transparent, accountable framework for addressing public service requests and civic infrastructure issues.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
              <h4 className="font-semibold text-slate-900 text-sm mb-2 flex items-center gap-2">
                <Check className="w-4 h-4 text-blue-600" />
                Transparent Tracking
              </h4>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                Every grievance generates a unique tracking identifier. Anyone can look up progress milestones openly while keeping sensitive citizen details completely confidential.
              </p>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
              <h4 className="font-semibold text-slate-900 text-sm mb-2 flex items-center gap-2">
                <Check className="w-4 h-4 text-blue-600" />
                Service Level Agreements (SLA)
              </h4>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                Each civic issue category has a clearly defined SLA turnaround duration. Timers automatically calculate compliance to ensure timely resolution.
              </p>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
              <h4 className="font-semibold text-slate-900 text-sm mb-2 flex items-center gap-2">
                <Check className="w-4 h-4 text-blue-600" />
                Structured Roles
              </h4>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                Dedicated interfaces for Citizens, Departmental Officers, and Central Administrators ensure distinct responsibilities and accountability across every stage.
              </p>
            </div>
          </div>

          {/* Categories Overview */}
          {categories.length > 0 && (
            <div className="mt-8 pt-8 border-t border-slate-200">
              <h3 className="text-base font-bold text-slate-900 text-center mb-6">
                Civic Categories & Standard Turnaround Timelines
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {categories.map((cat) => (
                  <div key={cat.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                    <div className="flex items-center justify-between mb-2">
                      <h5 className="font-semibold text-slate-800 text-sm">{cat.name}</h5>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                        SLA: {cat.slaDays} Days
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">{cat.description}</p>
                    {cat.departmentName && (
                      <div className="mt-3 pt-2 border-t border-slate-100 flex items-center gap-1.5 text-[11px] text-slate-400">
                        <Building className="w-3.5 h-3.5" />
                        <span>Department: {cat.departmentName}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
