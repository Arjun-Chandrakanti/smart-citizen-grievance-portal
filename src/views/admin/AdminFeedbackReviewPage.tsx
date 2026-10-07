import React, { useState, useEffect } from 'react';
import { 
  Star, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Search, 
  Eye, 
  RotateCcw, 
  CheckSquare, 
  FileText, 
  User, 
  Calendar, 
  MapPin, 
  Clock, 
  X,
  MessageSquare,
  ShieldCheck,
  ExternalLink
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';
import type { GrievanceFeedback, FeedbackReviewStatus, Grievance } from '../../types.ts';
import { EmptyState } from '../../components/common/EmptyState.tsx';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';

interface AdminFeedbackReviewPageProps {
  onSelectGrievance?: (grievanceId: string) => void;
}

export const AdminFeedbackReviewPage: React.FC<AdminFeedbackReviewPageProps> = ({
  onSelectGrievance
}) => {
  const { t } = useLanguage();
  const [reviews, setReviews] = useState<GrievanceFeedback[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<'ALL' | FeedbackReviewStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Inspection & Action Modal State
  const [selectedReview, setSelectedReview] = useState<GrievanceFeedback | null>(null);
  const [grievanceDetails, setGrievanceDetails] = useState<Grievance | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  
  // Action Modals State
  const [actionType, setActionType] = useState<'VERIFY' | 'REOPEN' | null>(null);
  const [verifyRemarks, setVerifyRemarks] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  
  // Alerts
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchReviews = async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const data = await apiClient.getFeedbackReviews();
      setReviews(data);
    } catch (err: any) {
      console.error('Error fetching feedback reviews:', err);
      setErrorMessage(err.message || 'Failed to load feedback reviews.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const openInspector = async (review: GrievanceFeedback) => {
    setSelectedReview(review);
    setActionType(null);
    setVerifyRemarks('');
    setReopenReason('');
    setIsLoadingDetails(true);
    try {
      const fullG = await apiClient.getAdminGrievanceById(review.grievanceId);
      setGrievanceDetails(fullG);
    } catch (err) {
      console.error('Error fetching grievance details for review:', err);
      setGrievanceDetails(null);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const handleVerify = async () => {
    if (!selectedReview) return;
    setIsSubmittingAction(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await apiClient.verifyResolution(selectedReview.grievanceId, verifyRemarks.trim() || undefined);
      setSuccessMessage(t('verifySuccess', 'Resolution verified successfully and grievance closed.'));
      // Update local state
      setReviews(prev => prev.map(r => r.grievanceId === selectedReview.grievanceId ? { ...r, reviewStatus: 'VERIFIED', reviewedByName: 'Administrator', reviewRemarks: verifyRemarks.trim() } : r));
      if (selectedReview) {
        setSelectedReview({ ...selectedReview, reviewStatus: 'VERIFIED', reviewRemarks: verifyRemarks.trim() });
      }
      setActionType(null);
      fetchReviews();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to verify resolution.');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleReopen = async () => {
    if (!selectedReview) return;
    if (!reopenReason.trim()) {
      setErrorMessage(t('reopeningReasonRequired', 'Please provide a reason for reopening this grievance.'));
      return;
    }
    setIsSubmittingAction(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await apiClient.reopenGrievance(selectedReview.grievanceId, reopenReason.trim());
      setSuccessMessage(t('reopenSuccess', 'Grievance reopened and assigned officer notified.'));
      setReviews(prev => prev.map(r => r.grievanceId === selectedReview.grievanceId ? { ...r, reviewStatus: 'REOPENED', reviewedByName: 'Administrator', reviewRemarks: reopenReason.trim() } : r));
      if (selectedReview) {
        setSelectedReview({ ...selectedReview, reviewStatus: 'REOPENED', reviewRemarks: reopenReason.trim() });
      }
      setActionType(null);
      fetchReviews();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to reopen grievance.');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // Filtered reviews
  const filteredReviews = reviews.filter(item => {
    if (activeFilter !== 'ALL' && item.reviewStatus !== activeFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTracking = item.trackingId?.toLowerCase().includes(q);
      const matchCitizen = item.citizenName?.toLowerCase().includes(q);
      const matchOfficer = item.assignedOfficerName?.toLowerCase().includes(q);
      const matchCategory = item.categoryName?.toLowerCase().includes(q);
      const matchComment = item.comment?.toLowerCase().includes(q);
      return matchTracking || matchCitizen || matchOfficer || matchCategory || matchComment;
    }
    return true;
  });

  const counts = {
    all: reviews.length,
    pending: reviews.filter(r => r.reviewStatus === 'PENDING').length,
    verified: reviews.filter(r => r.reviewStatus === 'VERIFIED').length,
    reopened: reviews.filter(r => r.reviewStatus === 'REOPENED').length
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {t('feedbackReview', 'Feedback Review')}
            </h1>
            <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300">
              {reviews.length}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t('feedbackReviewSubtitle', 'Review citizen feedback, inspect officer resolution evidence, and verify closure or reopen complaints.')}
          </p>
        </div>
        <button
          type="button"
          onClick={fetchReviews}
          title={t('refresh', 'Refresh')}
          className="p-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl text-slate-600 dark:text-slate-300 transition-colors shadow-xs cursor-pointer flex items-center gap-2 self-start sm:self-auto text-xs font-medium"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          <span>{t('refresh', 'Refresh')}</span>
        </button>
      </div>

      {/* Global Alerts */}
      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button type="button" onClick={() => setSuccessMessage(null)} className="text-emerald-700 hover:text-emerald-900 dark:hover:text-emerald-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs sm:text-sm flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button type="button" onClick={() => setErrorMessage(null)} className="text-rose-700 hover:text-rose-900 dark:hover:text-rose-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white dark:bg-slate-800 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
        {/* Status Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
              activeFilter === 'ALL'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            <span>{t('allReviews', 'All Reviews')}</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/15 dark:bg-white/20">
              {counts.all}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveFilter('PENDING')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
              activeFilter === 'PENDING'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40'
            }`}
          >
            <span>{t('pendingReviewFilter', 'Pending Review')}</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/15 dark:bg-white/20">
              {counts.pending}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveFilter('VERIFIED')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
              activeFilter === 'VERIFIED'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
            }`}
          >
            <span>{t('verifiedFilter', 'Verified')}</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/15 dark:bg-white/20">
              {counts.verified}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveFilter('REOPENED')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
              activeFilter === 'REOPENED'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
            }`}
          >
            <span>{t('reopenedFilter', 'Reopened')}</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/15 dark:bg-white/20">
              {counts.reopened}
            </span>
          </button>
        </div>

        {/* Search */}
        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('searchPlaceholder', 'Search tracking ID, citizen, officer...')}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Main Reviews List */}
      {isLoading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3">
          <div className="w-9 h-9 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('loading', 'Loading data...')}
          </p>
        </div>
      ) : filteredReviews.length === 0 ? (
        <EmptyState
          title={t('noFeedbackReviews', 'No feedback reviews available.')}
          description={t('noFeedbackReviewsDesc', 'When citizens submit feedback on resolved grievances, they will appear here for administrative verification.')}
          icon={<MessageSquare className="w-8 h-8 text-slate-400 dark:text-slate-500" />}
        />
      ) : (
        <div className="space-y-4">
          {filteredReviews.map((item) => {
            const isPending = item.reviewStatus === 'PENDING';
            const isVerified = item.reviewStatus === 'VERIFIED';
            const isReopened = item.reviewStatus === 'REOPENED';

            return (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs hover:border-slate-300 dark:hover:border-slate-600 transition-all space-y-4"
              >
                {/* Header row: Tracking ID, category, review status, grievance status */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-700">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-mono font-bold text-sm text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800">
                      {item.trackingId}
                    </span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {item.categoryName}
                    </span>
                    {item.departmentName && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        • {item.departmentName}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Review Status Badge */}
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full uppercase tracking-wider flex items-center gap-1.5 ${
                        isPending
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                          : isVerified
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                          : 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      {isPending && t('pendingReviewFilter', 'Pending Review')}
                      {isVerified && t('verifiedFilter', 'Verified')}
                      {isReopened && t('reopenedFilter', 'Reopened')}
                    </span>

                    {/* Current Grievance Status */}
                    {item.currentStatus && (
                      <StatusBadge status={item.currentStatus} />
                    )}
                  </div>
                </div>

                {/* Complaint Summary */}
                <div className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{t('description', 'Description')}: </span>
                  {item.description}
                </div>

                {/* Key metadata grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 text-xs">
                  <div>
                    <span className="text-slate-400 dark:text-slate-500 block text-[11px] uppercase tracking-wide">
                      {t('citizen', 'Citizen')}
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                      {item.citizenName || 'Citizen'}
                    </span>
                    {item.citizenMobile && (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">{item.citizenMobile}</span>
                    )}
                  </div>

                  <div>
                    <span className="text-slate-400 dark:text-slate-500 block text-[11px] uppercase tracking-wide">
                      {t('assignedOfficer', 'Assigned Officer')}
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                      {item.assignedOfficerName || 'Not Assigned'}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 dark:text-slate-500 block text-[11px] uppercase tracking-wide">
                      {t('citizenRating', 'Citizen Rating')}
                    </span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <div className="flex text-amber-500">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= item.rating
                                ? 'fill-amber-400 text-amber-500'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="font-bold text-slate-700 dark:text-slate-300">{item.rating}/5</span>
                    </div>
                  </div>

                  <div>
                    <span className="text-slate-400 dark:text-slate-500 block text-[11px] uppercase tracking-wide">
                      {t('feedbackDate', 'Feedback Submitted')}
                    </span>
                    <span className="font-medium text-slate-700 dark:text-slate-300 mt-0.5 block">
                      {new Date(item.createdAt).toLocaleDateString()} {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>

                {/* Citizen Comments Box */}
                {item.comment ? (
                  <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/40 text-xs space-y-1">
                    <span className="font-semibold text-amber-900 dark:text-amber-300 block">
                      {t('citizenComments', 'Citizen Comments')}:
                    </span>
                    <p className="italic text-amber-800 dark:text-amber-200">
                      "{item.comment}"
                    </p>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 dark:text-slate-500 italic">
                    {t('noWrittenFeedback', 'No written comments submitted.')}
                  </div>
                )}

                {/* Audit verification info if already reviewed */}
                {(isVerified || isReopened) && item.reviewRemarks && (
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        {isVerified ? t('verifiedFilter', 'Verified') : t('reopenedFilter', 'Reopened')} {t('reviewedByAdmin', 'Reviewed By')}:
                      </span>
                      <span className="font-semibold text-indigo-700 dark:text-indigo-400">
                        {item.reviewedByName || 'Administrator'}
                      </span>
                      {item.reviewedAt && (
                        <span className="text-[11px] text-slate-400">
                          ({new Date(item.reviewedAt).toLocaleDateString()})
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">
                      {item.reviewRemarks}
                    </p>
                  </div>
                )}

                {/* Actions Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => openInspector(item)}
                    className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{t('inspectAndDecide', 'Inspect & Review')}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedReview(item);
                        setActionType('REOPEN');
                        setReopenReason('');
                      }}
                      className="px-3.5 py-1.5 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t('reopenGrievance', 'Reopen Grievance')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedReview(item);
                        setActionType('VERIFY');
                        setVerifyRemarks('');
                      }}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                      <span>{t('verifyResolution', 'Verify Resolution')}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Inspect & Full Details Modal */}
      {selectedReview && actionType === null && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-5 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-2.5">
                <span className="font-mono font-bold text-sm bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800">
                  {selectedReview.trackingId}
                </span>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  {t('inspectAndDecide', 'Inspect & Review')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReview(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isLoadingDetails ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                <p className="text-xs text-slate-500">{t('loading', 'Loading full complaint details...')}</p>
              </div>
            ) : (
              <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
                {/* Complaint Category & Location */}
                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div>
                    <span className="text-slate-400 uppercase tracking-wide text-[10px] block">{t('category', 'Category')}</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedReview.categoryName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 uppercase tracking-wide text-[10px] block">{t('wardArea', 'Ward / Area')}</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedReview.wardArea}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-400 uppercase tracking-wide text-[10px] block">{t('locationAddress', 'Address')}</span>
                    <span className="text-slate-700 dark:text-slate-300">{selectedReview.locationAddress}</span>
                  </div>
                </div>

                {/* Complaint Description */}
                <div className="space-y-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">{t('complaintDetails', 'Complaint Description')}</span>
                  <p className="text-xs text-slate-600 dark:text-slate-300 p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 leading-relaxed">
                    {selectedReview.description}
                  </p>
                </div>

                {/* Citizen Rating & Feedback */}
                <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-900 dark:text-amber-200">{t('citizenFeedback', 'Citizen Feedback & Rating')}</span>
                    <div className="flex items-center gap-1.5">
                      <div className="flex text-amber-500">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star key={s} className={`w-4 h-4 ${s <= selectedReview.rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300 dark:text-slate-600'}`} />
                        ))}
                      </div>
                      <span className="font-bold text-xs text-amber-900 dark:text-amber-200">{selectedReview.rating}/5</span>
                    </div>
                  </div>
                  {selectedReview.comment && (
                    <p className="text-xs italic text-amber-800 dark:text-amber-200">
                      "{selectedReview.comment}"
                    </p>
                  )}
                </div>

                {/* Officer Resolution Details & Evidence */}
                <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">{t('resolutionDetails', 'Resolution Details')}</span>
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {t('assignedOfficer', 'Officer')}: {selectedReview.assignedOfficerName || 'Not Assigned'}
                    </span>
                  </div>
                  {grievanceDetails?.resolutionNotes || selectedReview.resolutionNotes ? (
                    <p className="text-xs text-emerald-800 dark:text-emerald-200 leading-relaxed">
                      {grievanceDetails?.resolutionNotes || selectedReview.resolutionNotes}
                    </p>
                  ) : (
                    <p className="text-xs text-emerald-700/70 dark:text-emerald-400/70 italic">
                      {t('noResolutionNotes', 'No detailed resolution remarks provided.')}
                    </p>
                  )}

                  {(grievanceDetails?.resolutionEvidenceUrl || selectedReview.resolutionEvidenceUrl) && (
                    <div className="pt-2">
                      <span className="text-[11px] font-semibold text-emerald-900 dark:text-emerald-300 block mb-1">
                        {t('resolutionEvidence', 'Resolution Evidence')}:
                      </span>
                      <a
                        href={grievanceDetails?.resolutionEvidenceUrl || selectedReview.resolutionEvidenceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{t('viewResolutionPhoto', 'View Resolution Evidence Attachment')}</span>
                      </a>
                    </div>
                  )}
                </div>

                {/* Officer Remarks & History */}
                {grievanceDetails?.statusHistory && grievanceDetails.statusHistory.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                      {t('statusHistory', 'Workflow Audit History')}
                    </span>
                    <div className="space-y-2 text-xs">
                      {grievanceDetails.statusHistory.map((item, idx) => (
                        <div key={item.id || idx} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2">
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{item.status}</span>
                            {item.remarks && <p className="text-slate-500 dark:text-slate-400 mt-0.5">{item.remarks}</p>}
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {new Date(item.createdAt || item.date || '').toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Action Buttons inside inspection modal */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setActionType('REOPEN')}
                className="px-4 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 text-xs font-semibold rounded-xl cursor-pointer transition-colors flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('reopenGrievance', 'Reopen Grievance')}</span>
              </button>

              <button
                type="button"
                onClick={() => setActionType('VERIFY')}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>{t('verifyResolution', 'Verify Resolution')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Verify Action Dialog */}
      {selectedReview && actionType === 'VERIFY' && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  {t('verifyResolution', 'Verify Resolution')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActionType(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t('verifyConfirmPrompt', 'Confirm that the reported issue has been verified and successfully resolved. The grievance will be closed and the citizen will be notified.')}
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t('verificationRemarks', 'Administrative Verification Notes')}
              </label>
              <textarea
                rows={3}
                value={verifyRemarks}
                onChange={(e) => setVerifyRemarks(e.target.value)}
                placeholder={t('verifyRemarksPlaceholder', 'Optional administrative verification notes...')}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setActionType(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
              >
                {t('cancel', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={isSubmittingAction}
                onClick={handleVerify}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors shadow-xs"
              >
                {isSubmittingAction ? t('saving', 'Saving...') : t('confirmVerification', 'Confirm Resolution Verification')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reopen Action Dialog */}
      {selectedReview && actionType === 'REOPEN' && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-rose-600" />
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  {t('reopenGrievance', 'Reopen Grievance')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActionType(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
              {t('reopenWarning', 'Reopening will move the grievance back to in-progress status and alert the assigned officer.')}
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t('reopeningReason', 'Reopening Reason')} <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder={t('reopeningReasonPlaceholder', 'Specify why the resolution was unsatisfactory or what additional work is required...')}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setActionType(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
              >
                {t('cancel', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={isSubmittingAction || !reopenReason.trim()}
                onClick={handleReopen}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors shadow-xs"
              >
                {isSubmittingAction ? t('saving', 'Saving...') : t('confirmReopen', 'Confirm Reopen Grievance')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
