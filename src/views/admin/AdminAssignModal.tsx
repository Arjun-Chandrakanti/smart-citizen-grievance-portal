import React, { useState, useEffect } from 'react';
import { X, UserCheck, AlertCircle } from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import type { Grievance, UserProfile } from '../../types.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';

interface AdminAssignModalProps {
  grievance: Grievance | null;
  onClose: () => void;
  onSuccess: () => void;
}

export const AdminAssignModal: React.FC<AdminAssignModalProps> = ({
  grievance,
  onClose,
  onSuccess
}) => {
  const { t } = useLanguage();
  const [officers, setOfficers] = useState<(UserProfile & { assignedActiveCount: number; resolvedCount: number })[]>([]);
  const [selectedOfficerId, setSelectedOfficerId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient.getOfficersList().then(rawList => {
      const list = Array.isArray(rawList) ? rawList : [];
      setOfficers(list);
      if (list.length > 0) {
        // If grievance already has assigned officer, pre-select
        const match = list.find(o => o && o.id === grievance?.assignedOfficerId);
        setSelectedOfficerId(match ? match.id : list[0].id);
      }
    }).catch(() => {
      setOfficers([]);
    });
  }, [grievance]);

  if (!grievance) return null;

  const safeOfficers = Array.isArray(officers) ? officers : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOfficerId) {
      setError(t('pleaseSelectOfficer', 'Please select an officer.'));
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      await apiClient.assignOfficer(grievance.id, selectedOfficerId, remarks.trim() || undefined);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || t('failedToAssignOfficer', 'Failed to assign officer.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150 transition-colors">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="font-bold text-slate-900 dark:text-white text-base">{t('assignOfficerTitle', 'Assign Officer to Grievance')}</h3>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">{t('trackingId', 'Tracking ID')}:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">{grievance.trackingId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">{t('category', 'Category')}:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{grievance.categoryName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">{t('wardArea', 'Ward / Area')}:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{grievance.wardArea}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t('selectDesignatedOfficer', 'Select Designated Field Officer')} *
            </label>
            {safeOfficers.length === 0 ? (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs">
                {t('noOfficersRegisteredWarning', 'No officers registered in the system yet. Please register an Officer first under the "Officers" tab.')}
              </div>
            ) : (
              <select
                value={selectedOfficerId}
                onChange={(e) => setSelectedOfficerId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-white cursor-pointer"
                required
              >
                {safeOfficers.map((off) => (
                  <option key={off.id} value={off.id}>
                    {off.fullName} ({off.departmentName || t('generalCivic', 'General Civic')}) — {t('activeCases', 'Active Cases')}: {off.assignedActiveCount || 0}
                  </option>
                ))}
              </select>
            )}
            <span className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 block">
              {t('listsOnlyVerifiedOfficers', 'Lists only verified officers registered in the database.')}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t('adminRemarksOptional', 'Administrative Assignment Remarks (Optional)')}
            </label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder={t('adminRemarksPlaceholder', 'e.g. Assigned to Ward maintenance team for immediate physical inspection...')}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
            >
              {t('cancel', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={isLoading || safeOfficers.length === 0}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer flex items-center gap-1.5 transition-colors"
            >
              {isLoading ? t('allocating', 'Allocating...') : t('confirmAssignment', 'Confirm Assignment')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

