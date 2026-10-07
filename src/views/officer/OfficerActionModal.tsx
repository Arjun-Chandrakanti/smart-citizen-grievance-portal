import React, { useState } from 'react';
import { X, UploadCloud, CheckCircle2, AlertCircle, RefreshCw, Camera, FileText } from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import type { Grievance, GrievanceStatus } from '../../types.ts';
import { StatusBadge, SlaBadge } from '../../components/common/StatusBadge.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';

interface OfficerActionModalProps {
  grievance: Grievance | null;
  onClose: () => void;
  onSuccess: () => void;
}

export const OfficerActionModal: React.FC<OfficerActionModalProps> = ({
  grievance,
  onClose,
  onSuccess
}) => {
  const { t } = useLanguage();
  const [newStatus, setNewStatus] = useState<GrievanceStatus>('IN PROGRESS');
  const [remarks, setRemarks] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [resolutionEvidenceBase64, setResolutionEvidenceBase64] = useState<string | null>(null);
  const [evidenceFileName, setEvidenceFileName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!grievance) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError(t('selectImageFile', 'Please select an image file (JPEG, PNG, WebP).'));
      return;
    }

    setEvidenceFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setResolutionEvidenceBase64(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!remarks.trim()) {
      setError(t('provideActionRemarks', 'Please provide inspection/action remarks.'));
      return;
    }

    if (newStatus === 'RESOLVED' && !resolutionNotes.trim()) {
      setError(t('provideResolutionNotes', 'Please provide resolution notes explaining how the issue was fixed.'));
      return;
    }

    setIsLoading(true);

    try {
      let finalResolutionPhotoUrl: string | undefined = undefined;

      if (resolutionEvidenceBase64) {
        try {
          const uploadRes = await apiClient.uploadEvidence(resolutionEvidenceBase64, evidenceFileName);
          finalResolutionPhotoUrl = uploadRes.url;
        } catch {
          finalResolutionPhotoUrl = resolutionEvidenceBase64;
        }
      }

      await apiClient.updateOfficerStatus(grievance.id, {
        newStatus,
        remarks: remarks.trim(),
        resolutionNotes: newStatus === 'RESOLVED' ? resolutionNotes.trim() : undefined,
        resolutionEvidenceUrl: finalResolutionPhotoUrl
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || t('updateStatusFailed', 'Failed to update grievance status.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-auto transition-colors">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-base text-slate-900 dark:text-white">{grievance.trackingId}</span>
              <StatusBadge status={grievance.status} size="sm" />
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">{t('officerActionTitle', 'Officer Action & Field Update')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Grievance Brief */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700 text-xs space-y-1">
            <p className="font-semibold text-slate-800 dark:text-slate-200">{grievance.categoryName} — {grievance.wardArea}</p>
            <p className="text-slate-600 dark:text-slate-300 line-clamp-2">{grievance.description}</p>
            <p className="text-slate-500 dark:text-slate-400 text-[11px] pt-1">{t('location', 'Location')}: {grievance.locationAddress}</p>
          </div>

          {/* New Status Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t('selectActionStatus', 'Select Action Status')} *
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNewStatus('IN PROGRESS')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  newStatus === 'IN PROGRESS'
                    ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-400 dark:border-amber-600 text-amber-900 dark:text-amber-200 ring-2 ring-amber-400/20 shadow-xs'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-600" />
                {t('markInProgress', 'Mark In Progress')}
              </button>
              <button
                type="button"
                onClick={() => setNewStatus('RESOLVED')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  newStatus === 'RESOLVED'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 dark:border-emerald-600 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/20 shadow-xs'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                {t('markResolved', 'Mark Resolved')}
              </button>
            </div>
          </div>

          {/* Inspection / Action Remarks */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t('fieldActionRemarks', 'Field Action Remarks')} *
            </label>
            <textarea
              rows={3}
              required
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder={t('remarksPlaceholder', 'e.g. Field inspection conducted. Maintenance crew mobilized with replacement parts...')}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* If Marking Resolved: Resolution Notes & Completion Photo */}
          {newStatus === 'RESOLVED' && (
            <div className="space-y-4 p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 animate-in fade-in duration-150">
              <h4 className="text-xs font-bold text-emerald-900 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                {t('resolutionVerificationProof', 'Resolution Verification Proof')}
              </h4>

              <div>
                <label className="block text-xs font-semibold text-emerald-950 dark:text-emerald-200 mb-1">
                  {t('resolutionSummary', 'Resolution Summary / Completion Notes')} *
                </label>
                <textarea
                  rows={2}
                  required
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder={t('resolutionSummaryPlaceholder', 'Detail the exact repair, cleaning, or fix applied at the site...')}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Upload Resolution Photo */}
              <div>
                <label className="block text-xs font-semibold text-emerald-950 dark:text-emerald-200 mb-1">
                  {t('uploadPostFixPhoto', 'Upload Post-Fix Photo (Resolution Proof)')}
                </label>
                {resolutionEvidenceBase64 ? (
                  <div className="relative rounded-lg border border-emerald-300 dark:border-emerald-700 p-2 bg-white dark:bg-slate-900 inline-block">
                    <img
                      src={resolutionEvidenceBase64}
                      alt={t('resolutionEvidence', 'Resolution Evidence')}
                      className="h-28 w-auto rounded object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <button
                      type="button"
                      onClick={() => { setResolutionEvidenceBase64(null); setEvidenceFileName(''); }}
                      className="absolute top-1 right-1 p-1 bg-rose-600 text-white rounded-full text-xs cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-mono">{evidenceFileName}</span>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center p-4 border border-dashed border-emerald-300 dark:border-emerald-700 hover:border-emerald-500 rounded-lg bg-white dark:bg-slate-900 cursor-pointer transition-colors">
                    <Camera className="w-6 h-6 text-emerald-600 mb-1" />
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('attachCompletionPhoto', 'Attach field completion photo')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>
          )}

          {/* Footer Submit */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
            >
              {t('cancel', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer flex items-center gap-1.5 transition-colors"
            >
              {isLoading ? t('updating', 'Updating...') : `${t('confirmUpdate', 'Confirm Update')} (${newStatus})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
