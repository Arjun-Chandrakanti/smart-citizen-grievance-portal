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
  Briefcase
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import type { UserProfile, Department } from '../../types.ts';
import { EmptyState } from '../../components/common/EmptyState.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';

export const AdminOfficersPage: React.FC = () => {
  const { t } = useLanguage();
  const [officers, setOfficers] = useState<(UserProfile & { assignedActiveCount: number; resolvedCount: number })[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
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
      const [rawList, depts] = await Promise.all([
        apiClient.getOfficersList().catch(() => []),
        apiClient.getAdminDepartments().catch(() => [])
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
      const safeDepts = Array.isArray(depts) ? depts : [];
      setDepartments(safeDepts);
      if (safeDepts.length > 0 && !formData.departmentId) {
        setFormData(prev => ({ ...prev, departmentId: safeDepts[0].id }));
      }
    } catch (err) {
      console.error(err);
      setOfficers([]);
    } finally {
      setIsLoading(false);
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
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            {t('registerNewOfficer', 'Register New Officer')}
          </button>
          <button
            type="button"
            onClick={fetchOfficers}
            className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition-colors shadow-xs cursor-pointer"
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
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-xs"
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
              <div key={off.id} className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 font-bold flex items-center justify-center text-sm border border-indigo-100 dark:border-indigo-800/60">
                    {off.fullName ? off.fullName.charAt(0) : 'O'}
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white text-sm">{off.fullName}</h3>
                    <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium flex items-center gap-1">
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

                {/* Workload Stats */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-700 text-center">
                  <div className="p-2 rounded-lg bg-amber-50/70 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-800/60">
                    <span className="font-bold text-amber-900 dark:text-amber-300 text-sm block">{off.assignedActiveCount || 0}</span>
                    <span className="text-[10px] text-amber-700 dark:text-amber-400 font-medium">{t('activeCases', 'Active Cases')}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-800/60">
                    <span className="font-bold text-emerald-900 dark:text-emerald-300 text-sm block">{off.resolvedCount || 0}</span>
                    <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">{t('statusResolved', 'Resolved')}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        );
      })()}

      {/* Modal: Register Officer */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150 transition-colors">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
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
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t('officerPhoneLabel', 'Mobile Number')}</label>
                <input
                  type="tel"
                  value={formData.mobile}
                  onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                  placeholder={t('mobilePlaceholder', '10-digit mobile')}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t('selectJurisdictionDept', 'Assign Department')} *</label>
                <select
                  value={formData.departmentId}
                  onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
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
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer transition-colors"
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

