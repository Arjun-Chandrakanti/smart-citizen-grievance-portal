import React, { useState, useEffect } from 'react';
import { 
  Users, 
  UserPlus, 
  Mail, 
  Phone, 
  Building2, 
  Lock, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw,
  Briefcase,
  ShieldCheck,
  Ban
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import type { UserProfile, Department, AccountStatus } from '../../types.ts';
import { EmptyState } from '../../components/common/EmptyState.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';
import { useAuth } from '../../context/AuthContext.tsx';

const ACCOUNT_STATUS_META: Record<AccountStatus, { label: string; className: string }> = {
  ACTIVE: {
    label: 'Active',
    className: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
  },
  EMAIL_VERIFIED: {
    label: 'Email Verified',
    className: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
  },
  PENDING_VERIFICATION: {
    label: 'Pending Verification',
    className: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
  },
  REJECTED: {
    label: 'Rejected',
    className: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600'
  },
  SUSPENDED: {
    label: 'Suspended',
    className: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
  }
};

function getDisplayAccountStatus(user: UserProfile): AccountStatus {
  if (user.accountStatus && ACCOUNT_STATUS_META[user.accountStatus]) {
    return user.accountStatus;
  }
  if (user.isEmailVerified === false) return 'PENDING_VERIFICATION';
  if (!user.isActive) return 'SUSPENDED';
  return 'ACTIVE';
}

export const AdminOfficersPage: React.FC = () => {
  const { t } = useLanguage();
  const { user: currentAdmin } = useAuth();
  const [officers, setOfficers] = useState<(UserProfile & { assignedActiveCount: number; resolvedCount: number })[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [portalUsers, setPortalUsers] = useState<UserProfile[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  // New Officer Form
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    departmentId: ''
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchOfficers = async () => {
    try {
      setIsLoading(true);
      const [rawList, depts, usersList] = await Promise.all([
        apiClient.getOfficersList().catch(() => []),
        apiClient.getAdminDepartments().catch(() => []),
        apiClient.getAdminUsers().catch(() => [])
      ]);
      const list = Array.isArray(rawList) ? rawList : [];
      // Guarantee distinct officers by ID or email
      const seen = new Set<string>();
      const distinctOfficers = list.filter(o => {
        if (!o) return false;
        const key = (o.email || o.id || '').toLowerCase().trim();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      setOfficers(distinctOfficers);
      setPortalUsers(Array.isArray(usersList) ? usersList : []);
      const safeDepts = Array.isArray(depts) ? depts : [];
      setDepartments(safeDepts);
      if (safeDepts.length > 0 && !formData.departmentId) {
        setFormData(prev => ({ ...prev, departmentId: safeDepts[0].id }));
      }
    } catch (err) {
      console.error(err);
      setOfficers([]);
      setPortalUsers([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateAccountStatus = async (
    targetUser: UserProfile,
    nextStatus: 'ACTIVE' | 'SUSPENDED' | 'REJECTED'
  ) => {
    setActionError(null);
    setSuccessMsg(null);
    setUpdatingUserId(targetUser.id);
    try {
      const res = await apiClient.updateUserAccountStatus(targetUser.id, nextStatus);
      setSuccessMsg(res.message);
      await fetchOfficers();
    } catch (err: any) {
      setActionError(err?.message || 'Failed to update account status.');
    } finally {
      setUpdatingUserId(null);
    }
  };

  useEffect(() => {
    fetchOfficers();
  }, []);

  const handleCreateOfficer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);

    try {
      await apiClient.createOfficer(formData);
      setSuccessMsg(t('officerRegistrationSuccess', 'Officer successfully registered!'));
      setShowAddModal(false);
      setFormData({ fullName: '', email: '', mobile: '', password: '', departmentId: departments[0]?.id || '' });
      fetchOfficers();
    } catch (err: any) {
      setFormError(err.message || t('failedToCreateOfficer', 'Failed to create officer.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('officersDirectory', 'Field Officers Directory')}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t('officersDirectorySubtitle', 'Register and manage municipal officers responsible for on-ground inspection and resolution.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { setShowAddModal(true); setFormError(null); }}
            className="px-4 py-2 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white rounded-md text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            {t('registerNewOfficer', 'Register New Officer')}
          </button>
          <button
            type="button"
            onClick={fetchOfficers}
            className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-md transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {successMsg}
          </span>
          <button type="button" onClick={() => setSuccessMsg(null)} className="text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 font-bold cursor-pointer">
            &times;
          </button>
        </div>
      )}

      {actionError && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            {actionError}
          </span>
          <button type="button" onClick={() => setActionError(null)} className="text-rose-700 dark:text-rose-400 hover:text-rose-900 font-bold cursor-pointer">
            &times;
          </button>
        </div>
      )}

      {/* Officers List */}
      {(() => {
        const safeOfficers = Array.isArray(officers) ? officers : [];
        if (safeOfficers.length === 0) {
          return (
            <EmptyState
              title={t('noOfficersRegisteredTitle', 'No officers registered.')}
              description={t('noOfficersRegisteredDesc', 'There are currently no departmental field officers registered in the system. Use the button below to register officers for assignment.')}
              icon={<Users className="w-6 h-6 text-slate-400 dark:text-slate-500" />}
              actionButton={
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="px-4 py-2 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white rounded-md text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  {t('registerFirstOfficer', 'Register First Officer')}
                </button>
              }
            />
          );
        }

        return (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {safeOfficers.map((off) => (
              <div key={off.id} className="bg-white dark:bg-slate-800 p-5 rounded-lg border border-slate-200 dark:border-slate-700 space-y-4 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-md bg-navy-50 dark:bg-slate-700 text-navy-900 dark:text-sky-200 font-bold flex items-center justify-center text-sm border border-navy-200 dark:border-slate-600">
                    {off.fullName ? off.fullName.charAt(0) : 'O'}
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white text-sm">{off.fullName}</h3>
                    <span className="text-[11px] text-navy-700 dark:text-sky-300 font-medium flex items-center gap-1">
                      <Building2 className="w-3 h-3" />
                      {off.departmentName || t('generalCivic', 'General Civic')}
                    </span>
                  </div>
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-700">
                  <p className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                    <span>{off.email}</span>
                  </p>
                  {off.mobile && (
                    <p className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                      <span>{off.mobile}</span>
                    </p>
                  )}
                </div>

                {/* Account & Verification Status */}
                {(() => {
                  const status = getDisplayAccountStatus(off);
                  const meta = ACCOUNT_STATUS_META[status];
                  const isVerified = off.isEmailVerified !== false;
                  const isUpdating = updatingUserId === off.id;
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${meta.className}`}>
                          {meta.label}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <ShieldCheck className={`w-3 h-3 ${isVerified ? 'text-emerald-600' : 'text-amber-500'}`} />
                          {isVerified ? 'Email Verified' : 'Email Pending'}
                        </span>
                      </div>
                      {status === 'SUSPENDED' || status === 'REJECTED' ? (
                        <button
                          type="button"
                          disabled={isUpdating || !isVerified}
                          onClick={() => handleUpdateAccountStatus(off, 'ACTIVE')}
                          className="px-2.5 py-1 text-[10px] font-semibold rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 disabled:opacity-50 cursor-pointer transition-colors"
                        >
                          {isUpdating ? 'Updating...' : 'Activate'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleUpdateAccountStatus(off, 'SUSPENDED')}
                          className="px-2.5 py-1 text-[10px] font-semibold rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800 disabled:opacity-50 cursor-pointer transition-colors"
                        >
                          {isUpdating ? 'Updating...' : 'Suspend'}
                        </button>
                      )}
                    </div>
                  );
                })()}

                {/* Workload Stats */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-700 text-center">
                  <div className="p-2 rounded-md bg-saffron-50/70 dark:bg-amber-950/40 border border-saffron-200/70 dark:border-amber-800/60">
                    <span className="font-bold text-saffron-800 dark:text-amber-300 text-sm block tabular-nums">{off.assignedActiveCount || 0}</span>
                    <span className="text-[10px] text-saffron-700 dark:text-amber-400 font-medium">{t('activeCases', 'Active Cases')}</span>
                  </div>
                  <div className="p-2 rounded-md bg-civic-50/70 dark:bg-emerald-950/40 border border-civic-200/70 dark:border-emerald-800/60">
                    <span className="font-bold text-civic-800 dark:text-emerald-300 text-sm block tabular-nums">{off.resolvedCount || 0}</span>
                    <span className="text-[10px] text-civic-700 dark:text-emerald-400 font-medium">{t('statusResolved', 'Resolved')}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        );
      })()}

      {/* Portal Accounts & Status Management */}
      {(() => {
        const pendingCount = portalUsers.filter(u => getDisplayAccountStatus(u) === 'PENDING_VERIFICATION').length;
        const suspendedCount = portalUsers.filter(u => getDisplayAccountStatus(u) === 'SUSPENDED').length;
        const activeCount = portalUsers.filter(u => getDisplayAccountStatus(u) === 'ACTIVE').length;
        const filteredUsers = portalUsers.filter(u => {
          const st = getDisplayAccountStatus(u);
          if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
          if (statusFilter !== 'ALL' && st !== statusFilter) return false;
          return true;
        });

        return (
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden transition-colors">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-navy-800 dark:text-sky-300" />
                  Account Status Management
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  View verification and activation status across portal accounts. Email verification is confirmed only by Supabase Auth.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tabular-nums">
                <span className="px-2.5 py-1 rounded bg-civic-50 dark:bg-emerald-950/60 text-civic-700 dark:text-emerald-300 border border-civic-200 dark:border-emerald-800">
                  Active: {activeCount}
                </span>
                <span className="px-2.5 py-1 rounded bg-saffron-50 dark:bg-amber-950/60 text-saffron-700 dark:text-amber-300 border border-saffron-200 dark:border-amber-800">
                  Pending Verification: {pendingCount}
                </span>
                <span className="px-2.5 py-1 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                  Suspended: {suspendedCount}
                </span>
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs">
                <label className="text-slate-600 dark:text-slate-400 font-medium">Role:</label>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white cursor-pointer"
                >
                  <option value="ALL">All Roles</option>
                  <option value="CITIZEN">Citizen</option>
                  <option value="OFFICER">Officer</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <label className="text-slate-600 dark:text-slate-400 font-medium">Status:</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white cursor-pointer"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING_VERIFICATION">Pending Verification</option>
                  <option value="EMAIL_VERIFIED">Email Verified</option>
                  <option value="ACTIVE">Active</option>
                  <option value="SUSPENDED">Suspended</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="px-5 py-3">Account</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Email Verification</th>
                    <th className="px-5 py-3">Account Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-xs">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-6 text-center text-slate-500 dark:text-slate-400">
                        No accounts match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const status = getDisplayAccountStatus(u);
                      const meta = ACCOUNT_STATUS_META[status];
                      const isVerified = u.isEmailVerified !== false;
                      const isSelf = currentAdmin?.id === u.id;
                      const isUpdating = updatingUserId === u.id;

                      return (
                        <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-700/30 transition-colors">
                          <td className="px-5 py-3">
                            <div className="font-semibold text-slate-900 dark:text-white">{u.fullName}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">{u.email}</div>
                          </td>
                          <td className="px-5 py-3">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                              {u.role}
                            </span>
                          </td>
                          <td className="px-5 py-3">
                            <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${isVerified ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                              {isVerified ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                              {isVerified ? 'Verified (Supabase Auth)' : 'Pending Verification'}
                            </span>
                          </td>
                          <td className="px-5 py-3">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${meta.className}`}>
                              {meta.label}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right">
                            {isSelf ? (
                              <span className="text-[10px] text-slate-400 italic">Current Admin</span>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                {status !== 'ACTIVE' && (
                                  <button
                                    type="button"
                                    disabled={isUpdating || !isVerified}
                                    title={!isVerified ? 'Email must be verified by Supabase Auth before activation' : 'Activate account'}
                                    onClick={() => handleUpdateAccountStatus(u, 'ACTIVE')}
                                    className="px-2.5 py-1 text-[10px] font-semibold rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
                                  >
                                    Activate
                                  </button>
                                )}
                                {status !== 'SUSPENDED' && (
                                  <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() => handleUpdateAccountStatus(u, 'SUSPENDED')}
                                    className="px-2.5 py-1 text-[10px] font-semibold rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800 disabled:opacity-40 cursor-pointer transition-colors inline-flex items-center gap-1"
                                  >
                                    <Ban className="w-3 h-3" />
                                    Suspend
                                  </button>
                                )}
                                {status !== 'REJECTED' && status !== 'ACTIVE' && (
                                  <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() => handleUpdateAccountStatus(u, 'REJECTED')}
                                    className="px-2.5 py-1 text-[10px] font-semibold rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600 disabled:opacity-40 cursor-pointer transition-colors"
                                  >
                                    Reject
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* Modal: Register Officer */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl border border-slate-200 dark:border-slate-700 w-full max-w-md overflow-hidden transition-colors">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-navy-800 dark:text-sky-300" />
                <h3 className="font-bold text-slate-900 dark:text-white text-base">{t('registerNewOfficer', 'Register Field Officer')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateOfficer} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t('officerFullName', 'Officer Full Name')} *</label>
                <input
                  type="text"
                  required
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  placeholder={t('officerNamePlaceholder', 'e.g. Ramesh Verma')}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-navy-700/30 focus:border-navy-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t('officerEmailLabel', 'Official Email Address')} *</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder={t('officerEmailPlaceholder', 'officer.roads@civicportal.org')}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-navy-700/30 focus:border-navy-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t('officerPhoneLabel', 'Mobile Number')}</label>
                <input
                  type="tel"
                  value={formData.mobile}
                  onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                  placeholder={t('mobilePlaceholder', '10-digit mobile')}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-navy-700/30 focus:border-navy-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t('selectJurisdictionDept', 'Assign Department')} *</label>
                <select
                  value={formData.departmentId}
                  onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-navy-700/30 focus:border-navy-700 cursor-pointer"
                  required
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t('temporaryPassword', 'Temporary Initial Password')} *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder={t('min6Characters', 'Min 6 characters')}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-navy-700/30 focus:border-navy-700"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
                >
                  {t('cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white text-xs font-semibold rounded-md cursor-pointer transition-colors"
                >
                  {isSubmitting ? t('registering', 'Registering...') : t('createOfficerAccount', 'Create Officer Account')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

