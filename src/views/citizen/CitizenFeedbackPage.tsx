import React, { useState, useEffect } from 'react';
import { Star, CheckCircle2, MessageSquare, AlertCircle, RefreshCw } from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import type { Grievance } from '../../types.ts';
import { EmptyState } from '../../components/common/EmptyState.tsx';

export const CitizenFeedbackPage: React.FC = () => {
  const [resolvedGrievances, setResolvedGrievances] = useState<Grievance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [feedbackForms, setFeedbackForms] = useState<Record<string, { rating: number; comment: string }>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchResolved = async () => {
    try {
      setIsLoading(true);
      const list = await apiClient.getCitizenGrievances();
      const resolved = list.filter(g => g.status === 'RESOLVED' || g.status === 'CLOSED');
      setResolvedGrievances(resolved);

      // Initialize feedback form state
      const initial: Record<string, { rating: number; comment: string }> = {};
      resolved.forEach(g => {
        initial[g.id] = { rating: g.feedbackRating || 5, comment: g.feedbackComment || '' };
      });
      setFeedbackForms(initial);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchResolved();
  }, []);

  const handleSubmit = async (grievanceId: string) => {
    const data = feedbackForms[grievanceId];
    if (!data) return;

    setSubmittingId(grievanceId);
    setSuccessMsg(null);

    try {
      await apiClient.submitFeedback({
        grievanceId,
        rating: data.rating,
        comment: data.comment.trim()
      });
      setSuccessMsg('Your feedback has been saved in the database.');
      fetchResolved();
    } catch (err: any) {
      alert(err.message || 'Failed to submit feedback.');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Grievance Feedback</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Evaluate the resolution quality and service performance for your resolved grievances.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchResolved}
          className="p-2 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-slate-600 transition-colors shadow-xs cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {resolvedGrievances.length === 0 ? (
        <EmptyState
          title="No feedback available."
          description="You currently have no resolved grievances awaiting feedback. Once a filed complaint is resolved by a field officer, you can rate its outcome here."
          icon={<MessageSquare className="w-6 h-6 text-slate-400" />}
        />
      ) : (
        <div className="space-y-4">
          {resolvedGrievances.map((item) => {
            const formData = feedbackForms[item.id] || { rating: 5, comment: '' };
            const hasExisting = Boolean(item.feedbackRating);

            return (
              <div key={item.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                  <div>
                    <span className="font-mono font-bold text-sm text-slate-900">{item.trackingId}</span>
                    <span className="text-xs text-slate-500 block">{item.categoryName} — {item.wardArea}</span>
                  </div>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 w-fit">
                    Status: {item.status}
                  </span>
                </div>

                <p className="text-xs text-slate-600 line-clamp-2">{item.description}</p>

                {/* Feedback Input / Display */}
                {hasExisting ? (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">Your Rating:</span>
                      <div className="flex text-amber-500">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-4 h-4 ${s <= item.feedbackRating! ? 'fill-amber-400 text-amber-500' : 'text-amber-200'}`}
                          />
                        ))}
                      </div>
                      <span className="font-bold">{item.feedbackRating} / 5</span>
                    </div>
                    {item.feedbackComment && (
                      <p className="italic text-amber-800 mt-1">"{item.feedbackComment}"</p>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-700">Select Rating:</span>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setFeedbackForms({
                              ...feedbackForms,
                              [item.id]: { ...formData, rating: star }
                            })}
                            className="p-1 hover:scale-110 transition-transform cursor-pointer"
                          >
                            <Star
                              className={`w-5 h-5 ${
                                star <= formData.rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      <span className="text-xs font-bold text-slate-600">{formData.rating} Stars</span>
                    </div>

                    <textarea
                      rows={2}
                      value={formData.comment}
                      onChange={(e) => setFeedbackForms({
                        ...feedbackForms,
                        [item.id]: { ...formData, comment: e.target.value }
                      })}
                      placeholder="Was the resolution satisfactory? Any notes on the repair or response time?"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />

                    <button
                      type="button"
                      disabled={submittingId === item.id}
                      onClick={() => handleSubmit(item.id)}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer"
                    >
                      {submittingId === item.id ? 'Saving...' : 'Submit Feedback'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
