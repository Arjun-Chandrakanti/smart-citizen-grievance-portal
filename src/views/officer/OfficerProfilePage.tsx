import React, { useState, useEffect } from 'react';
import { User, Mail, Phone, Building, Briefcase, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { apiClient } from '../../api/client.ts';
import type { OfficerStats } from '../../types.ts';

export const OfficerProfilePage: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<OfficerStats | null>(null);

  useEffect(() => {
    apiClient.getOfficerStats().then(setStats).catch(() => {});
  }, []);

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Field Officer Profile</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Designated officer credentials and real-time workload statistics.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-4 pb-6 border-b border-slate-100">
          <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-2xl border border-emerald-200">
            {user?.fullName?.charAt(0) || <User className="w-8 h-8" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">{user?.fullName}</h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                OFFICER
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-slate-400" />
              {user?.departmentName || 'Civic Services Department'}
            </p>
          </div>
        </div>

        {/* Info Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
            <span className="text-slate-400 font-medium block">Official Email</span>
            <span className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              {user?.email}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
            <span className="text-slate-400 font-medium block">Contact Mobile</span>
            <span className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              {user?.mobile || 'Not recorded'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
            <span className="text-slate-400 font-medium block">Jurisdiction Department</span>
            <span className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-slate-400" />
              {user?.departmentName || 'General Municipal Workdesk'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
            <span className="text-slate-400 font-medium block">Account Status</span>
            <span className="font-semibold text-emerald-700 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Active & Authorized
            </span>
          </div>
        </div>

        {/* Workload Summary */}
        {stats && (
          <div className="pt-4 border-t border-slate-100">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
              Field Workload Performance
            </h4>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-xl font-bold text-slate-900 block">{stats.assigned}</span>
                <span className="text-[11px] text-slate-500">Total Cases</span>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-100">
                <span className="text-xl font-bold text-amber-700 block">{stats.inProgress}</span>
                <span className="text-[11px] text-amber-800">In Progress</span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                <span className="text-xl font-bold text-emerald-700 block">{stats.resolved}</span>
                <span className="text-[11px] text-emerald-800">Resolved</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
