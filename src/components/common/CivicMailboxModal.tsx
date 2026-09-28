import React, { useState, useEffect } from 'react';
import { 
  X, 
  Mail, 
  RefreshCw, 
  Trash2, 
  ExternalLink, 
  Clock, 
  CheckCircle2, 
  ShieldCheck, 
  Inbox,
  AlertCircle
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';

export interface DispatchedEmail {
  id: string;
  to: string;
  from: string;
  subject: string;
  html: string;
  text: string;
  type: string;
  trackingId?: string;
  sentAt: string;
  deliveredViaSmtp: boolean;
  smtpError?: string;
}

interface CivicMailboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  filterEmail?: string;
  onEmailVerified?: () => void;
}

export const CivicMailboxModal: React.FC<CivicMailboxModalProps> = ({
  isOpen,
  onClose,
  filterEmail,
  onEmailVerified
}) => {
  const [emails, setEmails] = useState<DispatchedEmail[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<DispatchedEmail | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const fetchMailbox = async () => {
    try {
      setIsLoading(true);
      const list = await apiClient.getMailboxEmails(filterEmail);
      setEmails(list);
      if (list.length > 0) {
        // Keep currently selected or pick the first
        setSelectedEmail(prev => {
          if (!prev) return list[0];
          const found = list.find(e => e.id === prev.id);
          return found || list[0];
        });
      } else {
        setSelectedEmail(null);
      }
    } catch (err) {
      console.error('Failed to load mailbox:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchMailbox();
    }
  }, [isOpen, filterEmail]);

  if (!isOpen) return null;

  const handleClear = async () => {
    try {
      await apiClient.clearMailbox();
      setEmails([]);
      setSelectedEmail(null);
    } catch (err) {
      console.error('Failed to clear mailbox:', err);
    }
  };

  // Helper to extract the verification link from HTML content
  const extractVerificationUrl = (html: string): string | null => {
    const match = html.match(/href="([^"]*\?action=verify-email[^"]*)"/);
    return match ? match[1] : null;
  };

  const handleOpenVerification = (url: string) => {
    // Open in current window to trigger the app's verify-email flow
    window.location.href = url;
    if (onEmailVerified) onEmailVerified();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-600/30 rounded-lg text-blue-400">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold flex items-center gap-2">
                Civic Mailbox & Transactional Outbox
                <span className="text-[11px] font-mono bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded-full border border-blue-400/30">
                  {emails.length} {emails.length === 1 ? 'Message' : 'Messages'}
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                {filterEmail ? `Filtered for ${filterEmail}` : 'All outgoing civic notifications and verification emails'}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button 
              type="button"
              onClick={fetchMailbox}
              title="Refresh mailbox"
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            {emails.length > 0 && (
              <button 
                type="button"
                onClick={handleClear}
                title="Clear mailbox"
                className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button 
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body Split View */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-0">
          
          {/* Email List Column */}
          <div className="md:col-span-5 border-r border-slate-200 overflow-y-auto bg-slate-50 p-2 space-y-1.5 max-h-56 md:max-h-none">
            {emails.length === 0 ? (
              <div className="py-12 px-4 text-center text-slate-400 space-y-2">
                <Inbox className="w-8 h-8 mx-auto stroke-1" />
                <p className="text-xs">No emails dispatched yet.</p>
                <p className="text-[11px] text-slate-400 leading-relaxed max-w-xs mx-auto">
                  When you request an email verification or submit a grievance, outgoing emails appear here immediately.
                </p>
              </div>
            ) : (
              emails.map((e) => {
                const isSelected = selectedEmail?.id === e.id;
                const formattedTime = new Date(e.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setSelectedEmail(e)}
                    className={`w-full text-left p-3 rounded-xl border transition-all text-xs cursor-pointer ${
                      isSelected 
                        ? 'bg-white border-blue-500 shadow-xs ring-1 ring-blue-500' 
                        : 'bg-white/80 border-slate-200 hover:bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="font-semibold text-slate-700 truncate max-w-[170px]">
                        To: {e.to}
                      </span>
                      <span className="text-slate-400 shrink-0 font-mono text-[10px]">
                        {formattedTime}
                      </span>
                    </div>
                    <div className="font-bold text-slate-900 truncate mb-1">
                      {e.subject}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px]">
                      {e.deliveredViaSmtp ? (
                        <span className="inline-flex items-center gap-0.5 text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          SMTP Delivered
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          <Mail className="w-2.5 h-2.5" />
                          Civic Mailbox
                        </span>
                      )}
                      {e.trackingId && (
                        <span className="font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                          #{e.trackingId}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Email Preview Column */}
          <div className="md:col-span-7 flex flex-col overflow-y-auto bg-white min-h-[300px]">
            {selectedEmail ? (
              <div className="flex-1 flex flex-col">
                
                {/* Email Header Details */}
                <div className="p-4 border-b border-slate-100 bg-slate-50/60 space-y-2 text-xs shrink-0">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{selectedEmail.subject}</h4>
                      <div className="text-slate-500 mt-0.5">
                        From: <span className="font-medium text-slate-700">{selectedEmail.from}</span>
                      </div>
                      <div className="text-slate-500">
                        To: <span className="font-bold text-blue-700">{selectedEmail.to}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[10px] text-slate-400 font-mono block">
                        {new Date(selectedEmail.sentAt).toLocaleString()}
                      </span>
                      {selectedEmail.deliveredViaSmtp ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 mt-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Sent to Real Inbox
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200 mt-1">
                          <Inbox className="w-3 h-3" />
                          Portal Mailbox Delivery
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quick Action Button for Email Verification Links */}
                  {selectedEmail.type === 'VERIFY_EMAIL' && (() => {
                    const url = extractVerificationUrl(selectedEmail.html);
                    if (!url) return null;
                    return (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => handleOpenVerification(url)}
                          className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>Open & Verify Email Link Now</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })()}
                </div>

                {/* Email Body Content Viewer */}
                <div className="flex-1 p-4 overflow-y-auto">
                  <div 
                    className="email-html-wrapper prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ __html: selectedEmail.html }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-2">
                <Mail className="w-10 h-10 stroke-1 text-slate-300" />
                <p className="text-xs font-medium">Select an email to view full message content.</p>
              </div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
};
