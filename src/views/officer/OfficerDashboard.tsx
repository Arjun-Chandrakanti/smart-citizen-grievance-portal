import React, { useState, useEffect } from 'react';
import { 
  Briefcase, 
  Clock, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  MapPin, 
  Calendar, 
  ChevronRight,
  ShieldCheck,
  Building
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { apiClient } from '../../api/client.ts';
import type { OfficerStats, Grievance } from '../../types.ts';
import { StatusBadge, SlaBadge } from '../../components/common/StatusBadge.tsx';
import { EmptyState } from '../../components/common/EmptyState.tsx';
import { GrievanceDetailModal } from '../../components/common/GrievanceDetailModal.tsx';
import { OfficerActionModal } from './OfficerActionModal.tsx';
import type { OfficerTab } from '../../components/layout/OfficerLayout.tsx';

interface OfficerDashboardProps {
  onNavigate: (tab: OfficerTab) => void;
}

export const OfficerDashboard: React.FC<OfficerDashboardProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [stats, setStats] = useState<OfficerStats>({
    assigned: 0,
    pendingAction: 0,
    inProgress: 0,
    resolved: 0,
    overdue: 0
  });
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [detailGrievance, setDetailGrievance] = useState<Grievance | null>(null);
  const [actionGrievance, setActionGrievance] = useState<Grievance | null>(null);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [statsData, list] = await Promise.all([
        apiClient.getOfficerStats().catch(() => ({ assigned: 0, pendingAction: 0, inProgress: 0, resolved: 0, overdue: 0 })),
        apiClient.getOfficerGrievances().catch(() => [])
      ]);
      setStats(statsData);
      setGrievances(list);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 12000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-8">
      {/* Officer Header Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider block mb-1">
            Departmental Field Desk
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Officer {user?.fullName}
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-1 flex items-center gap-1.5">
            <Building className="w-3.5 h-3.5 text-slate-400" />
            Assigned Department: <strong className="text-slate-800">{user?.departmentName || 'Civic Services'}</strong>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('assigned')}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <Briefcase className="w-4 h-4" />
            View All Assigned ({stats.assigned})
          </button>
          <button
            type="button"
            onClick={loadData}
            title="Refresh database"
            className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Dynamic Officer Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Assigned */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
            Total Assigned
          </span>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900">{stats.assigned}</div>
          <p className="text-[11px] text-slate-400 mt-1">Cumulative assigned to you</p>
        </div>

        {/* Pending Action */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
            Pending Action
          </span>
          <div className="text-2xl sm:text-3xl font-bold text-indigo-600">{stats.pendingAction}</div>
          <p className="text-[11px] text-slate-400 mt-1">Assigned, awaiting start</p>
        </div>

        {/* In Progress */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
            In Progress
          </span>
          <div className="text-2xl sm:text-3xl font-bold text-amber-600">{stats.inProgress}</div>
          <p className="text-[11px] text-slate-400 mt-1">Active field work</p>
        </div>

        {/* Resolved */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
            Resolved
          </span>
          <div className="text-2xl sm:text-3xl font-bold text-emerald-600">{stats.resolved}</div>
          <p className="text-[11px] text-slate-400 mt-1">Completed & verified</p>
        </div>

        {/* Overdue */}
        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs col-span-2 lg:col-span-1">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
            SLA Overdue
          </span>
          <div className="text-2xl sm:text-3xl font-bold text-rose-600">{stats.overdue}</div>
          <p className="text-[11px] text-slate-400 mt-1">Exceeded target timeline</p>
        </div>
      </div>

      {/* Assigned Grievances Active Queue */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Assigned Grievance Queue</h2>
          {grievances.length > 0 && (
            <span className="text-xs text-slate-500">{grievances.length} total records</span>
          )}
        </div>

        {grievances.length === 0 ? (
          <EmptyState
            title="No grievances assigned."
            description="The central administrator has not assigned any complaints to your account yet. When an administrator allocates a grievance in your department, it will appear here instantly."
            icon={<Briefcase className="w-6 h-6 text-slate-400" />}
          />
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs divide-y divide-slate-100">
            {grievances.slice(0, 6).map((item) => (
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
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400 pt-1">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {item.locationAddress} ({item.wardArea})
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      Submitted: {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDetailGrievance(item)}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    View Details
                  </button>
                  {item.status !== 'RESOLVED' && item.status !== 'CLOSED' && (
                    <button
                      type="button"
                      onClick={() => setActionGrievance(item)}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      Take Action
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <GrievanceDetailModal
        grievance={detailGrievance}
        onClose={() => setDetailGrievance(null)}
        currentUserRole="OFFICER"
        onRefresh={loadData}
      />

      {/* Action Modal */}
      <OfficerActionModal
        grievance={actionGrievance}
        onClose={() => setActionGrievance(null)}
        onSuccess={loadData}
      />
    </div>
  );
};
