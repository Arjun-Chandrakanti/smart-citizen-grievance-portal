import React, { useState } from 'react';
import { 
  X, 
  MapPin, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  Building, 
  User, 
  FileText, 
  Navigation, 
  MessageSquare, 
  Star,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  Sparkles
} from 'lucide-react';
import type { Grievance, UserRole } from '../../types.ts';
import { StatusBadge, SlaBadge } from './StatusBadge.tsx';
import { apiClient } from '../../api/client.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';

interface GrievanceDetailModalProps {
  grievance: Grievance | null;
  onClose: () => void;
  currentUserRole: UserRole;
  onRefresh?: () => void;
}

export const GrievanceDetailModal: React.FC<GrievanceDetailModalProps> = ({
  grievance,
  onClose,
  currentUserRole,
  onRefresh
}) => {
  const { t } = useLanguage();
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  if (!grievance) return null;

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingFeedback(true);
    setFeedbackError(null);

    try {
      await apiClient.submitFeedback({
        grievanceId: grievance.id,
        rating: feedbackRating,
        comment: feedbackComment.trim()
      });
      setFeedbackSuccess(true);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      setFeedbackError(err.message || t('submitFeedbackFailed', 'Failed to submit feedback.'));
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  const isResolvedOrClosed = grievance.status === 'RESOLVED' || grievance.status === 'CLOSED';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-auto transition-colors">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <span className="font-mono font-bold text-base sm:text-lg text-slate-900 dark:text-white">
              {grievance.trackingId}
            </span>
            <StatusBadge status={grievance.status} size="md" />
            <SlaBadge slaStatus={grievance.slaStatus} dueAt={grievance.slaDueAt} />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-700 dark:text-slate-300">
          {/* Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 text-xs">
            <div>
              <span className="text-slate-400 dark:text-slate-500 block mb-0.5">{t('category', 'Category')}</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{grievance.categoryName}</span>
            </div>
            <div>
              <span className="text-slate-400 dark:text-slate-500 block mb-0.5">{t('department', 'Department')}</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{grievance.departmentName || t('generalCivic', 'General Civic')}</span>
            </div>
            <div>
              <span className="text-slate-400 dark:text-slate-500 block mb-0.5">{t('assignedOfficer', 'Assigned Officer')}</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {grievance.assignedOfficerName || <em className="text-slate-400 dark:text-slate-500 font-normal">{t('pendingAssignment', 'Pending Assignment')}</em>}
              </span>
            </div>
            <div>
              <span className="text-slate-400 dark:text-slate-500 block mb-0.5">{t('slaDueAt', 'Resolution SLA Due')}</span>
              <span className="font-semibold text-blue-700 dark:text-blue-400">
                {new Date(grievance.slaDueAt).toLocaleDateString()}
              </span>
            </div>
          </div>

          {/* Description */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              {t('grievanceDescription', 'Grievance Description')}
            </h4>
            <div className="p-4 rounded-xl bg-slate-50/50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-700 text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
              {grievance.description}
            </div>
          </div>

          {/* AI-Assisted Complaint Analysis Card */}
          {(grievance.recommendedOfficerName || grievance.predictedDepartmentName || grievance.aiReasoning) && (
            <div className="p-4 rounded-xl bg-gradient-to-br from-indigo-50/70 to-blue-50/50 dark:from-indigo-950/40 dark:to-blue-950/30 border border-indigo-200/80 dark:border-indigo-800/80 space-y-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-950 dark:text-indigo-200">
                  AI Complaint Classification & Routing
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs pt-1">
                <div className="bg-white/80 dark:bg-slate-900/60 p-2.5 rounded-lg border border-indigo-100 dark:border-indigo-900">
                  <span className="text-[10px] text-slate-400 block font-medium">Predicted Department</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{grievance.predictedDepartmentName || grievance.departmentName}</span>
                </div>
                <div className="bg-white/80 dark:bg-slate-900/60 p-2.5 rounded-lg border border-indigo-100 dark:border-indigo-900">
                  <span className="text-[10px] text-slate-400 block font-medium">Predicted Category</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{grievance.predictedCategoryName || grievance.categoryName}</span>
                </div>
                <div className="bg-white/80 dark:bg-slate-900/60 p-2.5 rounded-lg border border-indigo-100 dark:border-indigo-900">
                  <span className="text-[10px] text-slate-400 block font-medium">Recommended Officer</span>
                  <span className="font-bold text-indigo-700 dark:text-indigo-400">{grievance.recommendedOfficerName || 'Assigned'}</span>
                </div>
              </div>
              {grievance.aiReasoning && (
                <p className="text-[11px] text-slate-600 dark:text-slate-300 italic pt-1 leading-snug">
                  💡 <span className="font-semibold">AI Routing Note:</span> {grievance.aiReasoning}
                </p>
              )}
            </div>
          )}

          {/* Location & GPS Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                {t('physicalLocation', 'Physical Location')}
              </h4>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mb-1">{grievance.locationAddress}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('wardArea', 'Ward / Area')}: {grievance.wardArea}</p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                {t('geographicalCoordinates', 'Geographical Coordinates')}
              </h4>
              {grievance.latitude && grievance.longitude ? (
                <div className="space-y-1 text-xs">
                  <p className="text-slate-700 dark:text-slate-300">
                    <span className="text-slate-400 dark:text-slate-500">{t('latitude', 'Latitude')}:</span> {grievance.latitude} | <span className="text-slate-400 dark:text-slate-500">{t('longitude', 'Longitude')}:</span> {grievance.longitude}
                  </p>
                  <a
                    href={`https://maps.google.com/?q=${grievance.latitude},${grievance.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 inline-flex items-center gap-1 pt-1"
                  >
                    {t('openInGoogleMaps', 'Open in Google Maps')}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ) : (
                <p className="text-xs text-slate-400 dark:text-slate-500 italic">{t('noGpsRecorded', 'No GPS coordinates recorded')}</p>
              )}
            </div>
          </div>

          {/* Evidence Photos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Citizen Submission Evidence */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                {t('citizenPhotoEvidence', 'Citizen Photo Evidence')}
              </h4>
              {grievance.evidenceUrl ? (
                <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 max-h-48 bg-slate-100 dark:bg-slate-900 flex items-center justify-center">
                  <img
                    src={grievance.evidenceUrl}
                    alt={t('citizenEvidence', 'Citizen Evidence')}
                    className="max-h-48 w-auto object-contain cursor-pointer hover:opacity-90 transition-opacity"
                    onClick={() => setPreviewImage(grievance.evidenceUrl || null)}
                    referrerPolicy="no-referrer"
                  />
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-slate-400 dark:text-slate-500 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
                  {t('noSubmissionPhoto', 'No submission photo attached')}
                </div>
              )}
            </div>

            {/* Officer Resolution Evidence */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                {t('officerResolutionProof', 'Officer Resolution Proof')}
              </h4>
              {grievance.resolutionEvidenceUrl ? (
                <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 max-h-48 bg-slate-100 dark:bg-slate-900 flex items-center justify-center">
                  <img
                    src={grievance.resolutionEvidenceUrl}
                    alt={t('resolutionEvidence', 'Resolution Evidence')}
                    className="max-h-48 w-auto object-contain cursor-pointer hover:opacity-90 transition-opacity"
                    onClick={() => setPreviewImage(grievance.resolutionEvidenceUrl || null)}
                    referrerPolicy="no-referrer"
                  />
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-slate-400 dark:text-slate-500 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
                  {t('resolutionPhotoPending', 'Resolution photo will appear once officer resolves the issue')}
                </div>
              )}
              {grievance.resolutionNotes && (
                <div className="mt-2 p-2 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-100 dark:border-emerald-800/80 rounded text-xs text-emerald-900 dark:text-emerald-200">
                  <span className="font-semibold block">{t('officerResolutionNote', 'Officer Resolution Note')}:</span>
                  {grievance.resolutionNotes}
                </div>
              )}
            </div>
          </div>

          {/* Status Timeline History */}
          <div className="pt-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4">
              {t('statusTimeline', 'Status Progression Timeline')}
            </h4>
            <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-700">
              {(grievance.statusHistory || []).map((hist, idx) => (
                <div key={idx} className="relative">
                  <div className="absolute -left-6 top-0.5 w-4 h-4 rounded-full bg-blue-600 ring-4 ring-white dark:ring-slate-800 flex items-center justify-center" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">{hist.status}</span>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500">
                        {new Date(hist.date || hist.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {hist.remarks && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 bg-slate-50 dark:bg-slate-900/60 p-2 rounded-lg border border-slate-100 dark:border-slate-700">
                        {hist.remarks}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Citizen Feedback Section */}
          {currentUserRole === 'CITIZEN' && isResolvedOrClosed && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-1.5">
                <Star className="w-4 h-4 text-amber-500" />
                {t('citizenRedressalFeedback', 'Citizen Redressal Feedback')}
              </h4>

              {grievance.feedbackRating ? (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                  <div className="flex items-center gap-1">
                    <span className="font-semibold">{t('yourRating', 'Your Rating')}:</span>
                    <div className="flex text-amber-500">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${s <= grievance.feedbackRating! ? 'fill-amber-400 text-amber-500' : 'text-amber-200 dark:text-amber-800'}`}
                        />
                      ))}
                    </div>
                  </div>
                  {grievance.feedbackComment && (
                    <p className="text-amber-800 dark:text-amber-300 italic mt-1">"{grievance.feedbackComment}"</p>
                  )}
                </div>
              ) : feedbackSuccess ? (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs">
                  {t('feedbackRecorded', 'Thank you! Your feedback has been recorded in the database.')}
                </div>
              ) : (
                <form onSubmit={handleFeedbackSubmit} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {t('rateResolutionQuestion', 'This grievance has been resolved. How satisfied are you with the civic resolution?')}
                  </p>
                  {feedbackError && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">{feedbackError}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t('rating', 'Rating')}:</span>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setFeedbackRating(star)}
                          className="p-1 hover:scale-110 transition-transform cursor-pointer"
                        >
                          <Star
                            className={`w-5 h-5 ${
                              star <= feedbackRating ? 'fill-amber-400 text-amber-500' : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">{feedbackRating} / 5</span>
                  </div>

                  <input
                    type="text"
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder={t('feedbackCommentPlaceholder', 'Add brief feedback comments on the resolution quality...')}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />

                  <button
                    type="submit"
                    disabled={isSubmittingFeedback}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer"
                  >
                    {isSubmittingFeedback ? t('submitting', 'Submitting...') : t('submitResolutionFeedback', 'Submit Resolution Feedback')}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shadow-xs transition-colors"
          >
            {t('close', 'Close')}
          </button>
        </div>
      </div>

      {/* Evidence Photo Lightbox Modal */}
      {previewImage && (
        <div 
          className="fixed inset-0 z-60 bg-black/80 flex items-center justify-center p-4 backdrop-blur-xs cursor-pointer animate-in fade-in duration-150"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center">
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute -top-10 right-0 text-white hover:text-slate-300 p-1 cursor-pointer"
              aria-label={t('closePreview', 'Close Preview')}
            >
              <X className="w-6 h-6" />
            </button>
            <img
              src={previewImage}
              alt={t('evidenceFullView', 'Evidence Full View')}
              className="max-h-[85vh] max-w-full rounded-xl object-contain shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  );
};
