import React, { useState, useEffect } from 'react';
import { 
  FileStack, 
  Clock, 
  UserCheck, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  Building2, 
  Users, 
  Layers, 
  ChevronRight,
  Database,
  ShieldAlert,
  Mail
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import type { AdminStats, Grievance } from '../../types.ts';
import { StatusBadge, SlaBadge } from '../../components/common/StatusBadge.tsx';
import { EmptyState } from '../../components/common/EmptyState.tsx';
import { GrievanceDetailModal } from '../../components/common/GrievanceDetailModal.tsx';
import { AdminSmtpModal } from './AdminSmtpModal.tsx';
import type { AdminTab } from '../../components/layout/AdminLayout.tsx';

interface AdminDashboardProps {
  onNavigate: (tab: AdminTab) => void;
  onSelectGrievance: (id: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onNavigate,
  onSelectGrievance
}) => {
  const [stats, setStats] = useState<AdminStats>({
    totalGrievances: 0,
    pending: 0,
    underReview: 0,
    assigned: 0,
    inProgress: 0,
    resolved: 0,
    overdue: 0,
    totalOfficers: 0,
    totalCitizens: 0,
    totalDepartments: 0
  });
  const [recentGrievances, setRecentGrievances] = useState<Grievance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [detailGrievance, setDetailGrievance] = useState<Grievance | null>(null);
  const [isSmtpModalOpen, setIsSmtpModalOpen] = useState(false);

  const loadDashboard = async () => {
    try {
      setIsLoading(true);
      const [statsData, list] = await Promise.all([
        apiClient.getAdminStats().catch(() => ({
          totalGrievances: 0,
          pending: 0,
          underReview: 0,
          assigned: 0,
          inProgress: 0,
          resolved: 0,
          overdue: 0,
          totalOfficers: 0,
          totalCitizens: 0,
          totalDepartments: 0
        })),
        apiClient.getAdminGrievances().catch(() => [])
      ]);
      setStats(statsData);
      setRecentGrievances(list.slice(0, 6));
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    const interval = setInterval(loadDashboard, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-indigo-700 uppercase tracking-wider block mb-1">
            Central Administrative Command
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Admin Overview & SLA Monitoring
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-1">
            Real-time multi-departmental grievance oversight and officer allocation desk.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsSmtpModalOpen(true)}
            className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer border border-slate-200"
          >
            <Mail className="w-4 h-4 text-blue-600" />
            <span>Email (SMTP)</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('grievances')}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <FileStack className="w-4 h-4" />
            Manage Grievances
          </button>
          <button
            type="button"
            onClick={loadDashboard}
            title="Refresh database"
            className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Dynamic Metric Cards (starts at 0 if no records) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 sm:gap-4">
        {/* Total Grievances */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
            Total
          </span>
          <div className="text-2xl font-bold text-slate-900">{stats.totalGrievances}</div>
          <span className="text-[10px] text-slate-400 mt-1 block">Registered</span>
        </div>

        {/* Pending / Submitted */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
            Submitted
          </span>
          <div className="text-2xl font-bold text-blue-600">{stats.pending}</div>
          <span className="text-[10px] text-slate-400 mt-1 block">Needs Review</span>
        </div>

        {/* Under Review */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
            Under Review
          </span>
          <div className="text-2xl font-bold text-purple-600">{stats.underReview}</div>
          <span className="text-[10px] text-slate-400 mt-1 block">Screening</span>
        </div>

        {/* Assigned */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
            Assigned
          </span>
          <div className="text-2xl font-bold text-indigo-600">{stats.assigned}</div>
          <span className="text-[10px] text-slate-400 mt-1 block">Officer Allocated</span>
        </div>

        {/* In Progress */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
            In Progress
          </span>
          <div className="text-2xl font-bold text-amber-600">{stats.inProgress}</div>
          <span className="text-[10px] text-slate-400 mt-1 block">Field Action</span>
        </div>

        {/* Resolved */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-1">
            Resolved
          </span>
          <div className="text-2xl font-bold text-emerald-600">{stats.resolved}</div>
          <span className="text-[10px] text-slate-400 mt-1 block">Completed</span>
        </div>

        {/* Overdue */}
        <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-xs bg-rose-50/20 col-span-2 sm:col-span-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 block mb-1">
            Overdue
          </span>
          <div className="text-2xl font-bold text-rose-600">{stats.overdue}</div>
          <span className="text-[10px] text-rose-500 mt-1 block">SLA Breached</span>
        </div>
      </div>

      {/* Quick Administrative Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('officers')}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-indigo-400 shadow-xs text-left transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              <Users className="w-4 h-4" />
            </span>
            <span className="text-xs font-bold text-slate-700">{stats.totalOfficers} Active</span>
          </div>
          <h4 className="text-sm font-semibold text-slate-900">Manage Officers</h4>
          <p className="text-xs text-slate-500 mt-0.5">Register and allocate field personnel</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('departments')}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-indigo-400 shadow-xs text-left transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <Building2 className="w-4 h-4" />
            </span>
            <span className="text-xs font-bold text-slate-700">Civic Depts</span>
          </div>
          <h4 className="text-sm font-semibold text-slate-900">Departments</h4>
          <p className="text-xs text-slate-500 mt-0.5">Roads, Water, Sanitation, Lighting</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('sla')}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-indigo-400 shadow-xs text-left transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center group-hover:bg-amber-600 group-hover:text-white transition-colors">
              <Clock className="w-4 h-4" />
            </span>
            <span className="text-xs font-bold text-slate-700">Config</span>
          </div>
          <h4 className="text-sm font-semibold text-slate-900">SLA Timelines</h4>
          <p className="text-xs text-slate-500 mt-0.5">Tune category turnaround targets</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('schema')}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-indigo-400 shadow-xs text-left transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <Database className="w-4 h-4" />
            </span>
            <span className="text-xs font-bold text-emerald-700">Supabase</span>
          </div>
          <h4 className="text-sm font-semibold text-slate-900">Database & DDL</h4>
          <p className="text-xs text-slate-500 mt-0.5">Inspect SQL schema & tables</p>
        </button>
      </div>

      {/* Recent Central Grievances */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Live Grievance Stream</h2>
          {recentGrievances.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('grievances')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
            >
              View All ({stats.totalGrievances}) &rarr;
            </button>
          )}
        </div>

        {recentGrievances.length === 0 ? (
          <EmptyState
            title="No grievances found."
            description="The central database table starts empty. When a citizen registers an issue, it will immediately show up here for administrative review and officer assignment."
            icon={<FileStack className="w-6 h-6 text-slate-400" />}
          />
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs divide-y divide-slate-100">
            {recentGrievances.map((item) => (
              <div
                key={item.id}
                className="p-5 hover:bg-slate-50/80 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-sm text-slate-900">
                      {item.trackingId}
                    </span>
                    <StatusBadge status={item.status} size="sm" />
                    <SlaBadge slaStatus={item.slaStatus} dueAt={item.slaDueAt} />
                  </div>

                  <h3 className="text-sm font-semibold text-slate-800">{item.categoryName}</h3>
                  <p className="text-xs text-slate-600 line-clamp-1">{item.description}</p>

                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400 pt-1">
                    <span>Citizen: <strong className="text-slate-700">{item.citizenName}</strong></span>
                    <span>Ward: <strong className="text-slate-700">{item.wardArea}</strong></span>
                    <span>Officer: <strong className="text-slate-700">{item.assignedOfficerName || 'Unassigned'}</strong></span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDetailGrievance(item)}
                    className="px-3.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                  >
                    Inspect & Assign
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Grievance Detail Modal */}
      <GrievanceDetailModal
        grievance={detailGrievance}
        onClose={() => setDetailGrievance(null)}
        currentUserRole="ADMIN"
        onRefresh={loadDashboard}
      />

      {/* Admin Email / SMTP Configuration Modal */}
      <AdminSmtpModal
        isOpen={isSmtpModalOpen}
        onClose={() => setIsSmtpModalOpen(false)}
      />
    </div>
  );
};
