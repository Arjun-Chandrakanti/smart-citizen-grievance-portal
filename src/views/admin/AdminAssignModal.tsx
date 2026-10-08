import React, { useState, useEffect } from 'react';
import { X, UserCheck, AlertCircle, Sparkles } from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import type { Grievance, UserProfile, AiAssignmentResult } from '../../types.ts';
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
  const [aiRecommendation, setAiRecommendation] = useState<AiAssignmentResult | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);

  const [showManualPicker, setShowManualPicker] = useState(false);

  useEffect(() => {
    if (!grievance) return;

    // Load AI Recommendation
    if (grievance.recommendedOfficerId && grievance.recommendedOfficerName) {
      setAiRecommendation({
        predictedDepartmentId: grievance.predictedDepartmentId || grievance.departmentId || '',
        predictedDepartmentName: grievance.predictedDepartmentName || grievance.departmentName || 'General Civic',
        predictedCategoryId: grievance.predictedCategoryId || grievance.categoryId || '',
        predictedCategoryName: grievance.predictedCategoryName || grievance.categoryName || 'General',
        recommendedOfficerId: grievance.recommendedOfficerId,
        recommendedOfficerName: grievance.recommendedOfficerName,
        confidence: 0.95,
        reasoning: grievance.aiReasoning || `Recommended ${grievance.recommendedOfficerName} based on complaint analysis and workload balancing.`,
        source: 'gemini'
      });
    } else {
      setIsAiLoading(true);
      apiClient.getGrievanceAiRecommendation(grievance.id)
        .then(rec => {
          if (rec) setAiRecommendation(rec);
        })
        .catch(() => {})
        .finally(() => setIsAiLoading(false));
    }

    // Load officers directory
    apiClient.getOfficersList().then(rawList => {
      const list = Array.isArray(rawList) ? rawList : [];
      setOfficers(list);
      if (list.length > 0) {
        if (grievance.assignedOfficerId) {
          const match = list.find(o => o && o.id === grievance.assignedOfficerId);
          setSelectedOfficerId(match ? match.id : list[0].id);
        } else if (grievance.recommendedOfficerId) {
          const aiMatch = list.find(o => o && o.id === grievance.recommendedOfficerId);
          setSelectedOfficerId(aiMatch ? aiMatch.id : list[0].id);
        } else {
          setSelectedOfficerId(list[0].id);
        }
      }
    }).catch(() => {
      setOfficers([]);
    });
  }, [grievance]);

  // If AI recommendation loads after officer list and no officer was manually picked
  useEffect(() => {
    if (aiRecommendation && !grievance?.assignedOfficerId && officers.length > 0) {
      const match = officers.find(o => o.id === aiRecommendation.recommendedOfficerId);
      if (match) {
        setSelectedOfficerId(match.id);
      }
    }
  }, [aiRecommendation, officers, grievance]);

  if (!grievance) return null;

  const safeOfficers = Array.isArray(officers) ? officers : [];

  // Filter officers matching predicted/assigned department
  const currentDeptName = (aiRecommendation?.predictedDepartmentName || grievance.departmentName || '').toLowerCase();
  const availableDeptOfficers = safeOfficers.filter(o => {
    if (!currentDeptName) return true;
    const offDept = (o.departmentName || '').toLowerCase();
    return offDept.includes(currentDeptName) || currentDeptName.includes(offDept);
  });
  const displayAvailableOfficers = availableDeptOfficers.length > 0 ? availableDeptOfficers : safeOfficers;

  // 1. One-click Accept & Assign AI Recommendation
  const handleAcceptAiAndAssign = async () => {
    if (!aiRecommendation?.recommendedOfficerId) return;
    setIsLoading(true);
    setError(null);
    try {
      const autoRemarks = remarks.trim() || `Accepted AI recommendation: Assigned to ${aiRecommendation.recommendedOfficerName} (${aiRecommendation.predictedDepartmentName || grievance.departmentName}).`;
      await apiClient.assignOfficer(grievance.id, aiRecommendation.recommendedOfficerId, autoRemarks);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || t('failedToAssignOfficer', 'Failed to assign officer.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleApplyAi = () => {
    if (!aiRecommendation) return;
    const match = safeOfficers.find(o => o.id === aiRecommendation.recommendedOfficerId);
    if (match) {
      setSelectedOfficerId(match.id);
      setRemarks(`Assigned via AI recommendation to ${aiRecommendation.recommendedOfficerName} (${aiRecommendation.predictedDepartmentName || grievance.departmentName}).`);
    }
  };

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

          {/* AI-Assisted Recommendation Card */}
          {aiRecommendation && (
            <div className="p-4 rounded-xl bg-indigo-50/90 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs space-y-3 animate-in fade-in duration-150">
              <div className="flex items-center justify-between pb-1.5 border-b border-indigo-100 dark:border-indigo-900/60">
                <div className="flex items-center gap-1.5 font-bold uppercase tracking-wide text-indigo-950 dark:text-indigo-200 text-xs">
                  <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>AI Assignment Recommendation</span>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300">
                  {aiRecommendation.source === 'gemini' ? 'Gemini AI' : 'Smart Redressal Engine'}
                </span>
              </div>

              {/* Complaint summary */}
              <div>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-0.5">Complaint:</span>
                <p className="text-slate-800 dark:text-slate-200 bg-white/80 dark:bg-slate-900/60 p-2 rounded-lg border border-indigo-100/80 dark:border-indigo-900/40 line-clamp-2">
                  {grievance.description || grievance.categoryName}
                </p>
              </div>

              {/* Department & Category */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-white/80 dark:bg-slate-900/60 p-2 rounded-lg border border-indigo-100/80 dark:border-indigo-900/40">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase font-medium">Department:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{aiRecommendation.predictedDepartmentName}</span>
                </div>
                <div className="bg-white/80 dark:bg-slate-900/60 p-2 rounded-lg border border-indigo-100/80 dark:border-indigo-900/40">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase font-medium">Category:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{aiRecommendation.predictedCategoryName}</span>
                </div>
              </div>

              {/* Recommended Officer */}
              <div className="bg-white/90 dark:bg-slate-900/70 p-2.5 rounded-lg border border-indigo-200 dark:border-indigo-800">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Recommended Officer:</span>
                  <span className="font-bold text-indigo-700 dark:text-indigo-300 text-sm">
                    {aiRecommendation.recommendedOfficerName}
                  </span>
                </div>
                {aiRecommendation.reasoning && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 italic leading-snug">
                    {aiRecommendation.reasoning}
                  </p>
                )}
              </div>

              {/* Available Officers in Department */}
              <div className="bg-indigo-100/50 dark:bg-slate-900/50 p-2 rounded-lg border border-indigo-200/60 dark:border-indigo-900/40">
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Available Officers:
                </span>
                <ul className="text-[11px] text-slate-700 dark:text-slate-300 space-y-0.5">
                  {displayAvailableOfficers.map(off => (
                    <li key={off.id} className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <span className="text-indigo-600 dark:text-indigo-400 font-bold">•</span>
                        <span className={off.id === aiRecommendation.recommendedOfficerId ? 'font-bold text-indigo-700 dark:text-indigo-300' : ''}>
                          {off.fullName}
                        </span>
                      </span>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500">
                        ({off.departmentName || 'Civic'} • {off.assignedActiveCount || 0} active)
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Two Admin Actions: [ Accept & Assign ] and [ Choose Different Officer ] */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleAcceptAiAndAssign}
                  className="w-full py-2 px-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-xs flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Accept & Assign</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowManualPicker(true)}
                  className="w-full py-2 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-center"
                >
                  Choose Different Officer
                </button>
              </div>
            </div>
          )}

          {/* Manual Selection Form (Always available or expanded via Choose Different Officer) */}
          <div className={!aiRecommendation || showManualPicker ? 'space-y-4 pt-1' : 'hidden'}>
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
                  {safeOfficers.map((off) => {
                    const isAiChoice = aiRecommendation?.recommendedOfficerId === off.id;
                    return (
                      <option key={off.id} value={off.id}>
                        {isAiChoice ? '⭐ [AI Recommended] ' : ''}{off.fullName} ({off.departmentName || t('generalCivic', 'General Civic')}) — {t('activeCases', 'Active Cases')}: {off.assignedActiveCount || 0}
                      </option>
                    );
                  })}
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
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder={t('adminRemarksPlaceholder', 'e.g. Assigned to Ward maintenance team for immediate physical inspection...')}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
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


