import React, { useState, useEffect } from 'react';
import { 
  Mail, 
  Search, 
  Filter, 
  CheckCircle2, 
  Clock, 
  RefreshCw, 
  Eye, 
  X,
  AlertCircle,
  Inbox,
  User,
  Calendar,
  Send
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import type { ContactMessage, ContactMessageStatus } from '../../types.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';

export const AdminContactMessagesPage: React.FC = () => {
  const { t } = useLanguage();
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | ContactMessageStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMessage, setSelectedMessage] = useState<ContactMessage | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchMessages = async () => {
    try {
      setIsLoading(true);
      const data = await apiClient.getContactMessages();
      setMessages(data);
    } catch (err: any) {
      console.error('Failed to load contact messages:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMessages();
  }, []);

  const handleOpenDetails = async (msg: ContactMessage) => {
    setSelectedMessage(msg);
    setActionError(null);

    // If message is UNREAD, automatically mark as READ upon opening
    if (msg.status === 'UNREAD') {
      try {
        const res = await apiClient.updateContactMessageStatus(msg.id, 'READ');
        if (res.success && res.message) {
          const updated = res.message;
          setSelectedMessage(updated);
          setMessages(prev => prev.map(m => (m.id === updated.id ? updated : m)));
        }
      } catch (err) {
        console.warn('Could not auto-mark message as read:', err);
      }
    }
  };

  const handleUpdateStatus = async (id: string, newStatus: 'READ' | 'RESOLVED') => {
    try {
      setIsUpdatingStatus(true);
      setActionError(null);
      const res = await apiClient.updateContactMessageStatus(id, newStatus);
      if (res.success && res.message) {
        const updated = res.message;
        setMessages(prev => prev.map(m => (m.id === updated.id ? updated : m)));
        if (selectedMessage && selectedMessage.id === id) {
          setSelectedMessage(updated);
        }
      }
    } catch (err: any) {
      setActionError(err?.message || 'Failed to update message status.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Filter and search
  const filteredMessages = messages.filter(msg => {
    // Status filter
    if (statusFilter !== 'ALL' && msg.status !== statusFilter) {
      return false;
    }
    // Search query filter (Name, Email, Subject)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = msg.name.toLowerCase().includes(q);
      const matchEmail = msg.email.toLowerCase().includes(q);
      const matchSubject = msg.subject.toLowerCase().includes(q);
      if (!matchName && !matchEmail && !matchSubject) {
        return false;
      }
    }
    return true;
  });

  const unreadTotal = messages.filter(m => m.status === 'UNREAD').length;
  const readTotal = messages.filter(m => m.status === 'READ').length;
  const resolvedTotal = messages.filter(m => m.status === 'RESOLVED').length;

  const getStatusBadge = (status: ContactMessageStatus) => {
    switch (status) {
      case 'UNREAD':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
            {t('unread', 'UNREAD')}
          </span>
        );
      case 'READ':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            <Eye className="w-3 h-3 text-blue-500" />
            {t('read', 'READ')}
          </span>
        );
      case 'RESOLVED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
            {t('resolved', 'RESOLVED')}
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors">
        <div>
          <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider block mb-1">
            {t('publicInquiriesDesk', 'Public Inquiries & Communications')}
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t('contactMessages', 'Contact Messages')}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mt-1">
            {t('contactMessagesDesc', 'Review incoming communications, questions, and public feedback sent via the public portal contact form.')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchMessages}
            disabled={isLoading}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{t('refresh', 'Refresh')}</span>
          </button>
        </div>
      </div>

      {/* KPI Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
            statusFilter === 'ALL'
              ? 'bg-indigo-50/50 dark:bg-indigo-950/30 border-indigo-300 dark:border-indigo-700 shadow-xs ring-1 ring-indigo-500/20'
              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
          }`}
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
            {t('totalMessages', 'Total Inquiries')}
          </span>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{messages.length}</div>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 block">{t('allReceived', 'All submissions')}</span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('UNREAD')}
          className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
            statusFilter === 'UNREAD'
              ? 'bg-rose-50/50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-700 shadow-xs ring-1 ring-rose-500/20'
              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
          }`}
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400 block mb-1">
            {t('unread', 'Unread')}
          </span>
          <div className="text-2xl font-bold text-rose-600 dark:text-rose-400">{unreadTotal}</div>
          <span className="text-[10px] text-rose-500 dark:text-rose-400/80 mt-1 block">{t('needsAttention', 'Needs attention')}</span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('READ')}
          className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
            statusFilter === 'READ'
              ? 'bg-blue-50/50 dark:bg-blue-950/30 border-blue-300 dark:border-blue-700 shadow-xs ring-1 ring-blue-500/20'
              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
          }`}
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400 block mb-1">
            {t('read', 'Read')}
          </span>
          <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{readTotal}</div>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 block">{t('openedReviewed', 'Opened & reviewed')}</span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('RESOLVED')}
          className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
            statusFilter === 'RESOLVED'
              ? 'bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 shadow-xs ring-1 ring-emerald-500/20'
              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
          }`}
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block mb-1">
            {t('resolved', 'Resolved')}
          </span>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{resolvedTotal}</div>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 block">{t('addressedClosed', 'Addressed & closed')}</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('searchContactsPlaceholder', 'Search by citizen name, email, or subject...')}
            className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Status Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 mr-1">
            <Filter className="w-3 h-3" />
            {t('filter', 'Filter')}:
          </span>
          {(['ALL', 'UNREAD', 'READ', 'RESOLVED'] as const).map(st => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
              }`}
            >
              {st === 'ALL' ? t('all', 'All') : st}
            </button>
          ))}
        </div>
      </div>

      {/* Messages List / Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden transition-colors">
        {isLoading ? (
          <div className="p-12 text-center text-slate-500 dark:text-slate-400 text-sm flex flex-col items-center gap-3">
            <RefreshCw className="w-6 h-6 animate-spin text-indigo-600 dark:text-indigo-400" />
            <span>{t('loadingMessages', 'Loading contact messages...')}</span>
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="p-12 text-center">
            <Inbox className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              {t('noMessagesFound', 'No contact messages found')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
              {searchQuery || statusFilter !== 'ALL'
                ? t('noFilterMatch', 'Try adjusting your search criteria or filter to see more messages.')
                : t('noMessagesYet', 'Public inquiries submitted through the contact page will appear here.')}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">{t('sender', 'Sender')}</th>
                  <th className="py-3 px-4">{t('subject', 'Subject')}</th>
                  <th className="py-3 px-4 hidden md:table-cell">{t('messagePreview', 'Message Preview')}</th>
                  <th className="py-3 px-4">{t('date', 'Date')}</th>
                  <th className="py-3 px-4">{t('status', 'Status')}</th>
                  <th className="py-3 px-4 text-right">{t('actions', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredMessages.map((msg) => (
                  <tr
                    key={msg.id}
                    className={`hover:bg-slate-50/80 dark:hover:bg-slate-700/40 transition-colors ${
                      msg.status === 'UNREAD' ? 'bg-rose-50/20 dark:bg-rose-950/10 font-medium' : ''
                    }`}
                  >
                    {/* Sender */}
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        {msg.name}
                        {msg.status === 'UNREAD' && (
                          <span className="w-2 h-2 rounded-full bg-rose-500" title="Unread message" />
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                        <Mail className="w-3 h-3" />
                        <span className="truncate max-w-[180px]">{msg.email}</span>
                      </div>
                    </td>

                    {/* Subject */}
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-900 dark:text-white block max-w-xs truncate">
                        {msg.subject}
                      </span>
                    </td>

                    {/* Message Preview */}
                    <td className="py-3 px-4 hidden md:table-cell max-w-md">
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {msg.message}
                      </p>
                    </td>

                    {/* Date */}
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                      {new Date(msg.createdAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric'
                      })}
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      {getStatusBadge(msg.status)}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenDetails(msg)}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                          title="View Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{t('view', 'View')}</span>
                        </button>

                        {msg.status === 'UNREAD' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(msg.id, 'READ')}
                            disabled={isUpdatingStatus}
                            className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-xs font-semibold transition-colors cursor-pointer"
                            title="Mark as Read"
                          >
                            {t('markRead', 'Mark Read')}
                          </button>
                        )}

                        {msg.status !== 'RESOLVED' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(msg.id, 'RESOLVED')}
                            disabled={isUpdatingStatus}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                            title="Mark as Resolved"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t('resolve', 'Resolve')}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Message Details Modal */}
      {selectedMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl max-w-2xl w-full p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-700 pb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  {getStatusBadge(selectedMessage.status)}
                  <span className="text-xs text-slate-400">
                    ID: {selectedMessage.id.slice(0, 8)}...
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {selectedMessage.subject}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMessage(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Error Message if Action fails */}
            {actionError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>{actionError}</span>
              </div>
            )}

            {/* Sender and Meta Information */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/60">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  {t('senderName', 'Sender Name')}
                </span>
                <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <User className="w-4 h-4 text-slate-400" />
                  {selectedMessage.name}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  {t('emailAddress', 'Email Address')}
                </span>
                <div className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-indigo-500" />
                  <a href={`mailto:${selectedMessage.email}`} className="hover:underline">
                    {selectedMessage.email}
                  </a>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  {t('submittedOn', 'Submitted On')}
                </span>
                <div className="text-xs text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  {new Date(selectedMessage.createdAt).toLocaleString()}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  {t('currentStatus', 'Current Status')}
                </span>
                <div>{getStatusBadge(selectedMessage.status)}</div>
              </div>
            </div>

            {/* Complete Message Content */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                {t('completeMessage', 'Message Content')}
              </label>
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed min-h-[120px]">
                {selectedMessage.message}
              </div>
            </div>

            {/* Actions Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-700">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {t('contactMessageScopeNotice', 'Contact messages are independent inquiries and not registered grievances.')}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                {selectedMessage.status === 'UNREAD' && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(selectedMessage.id, 'READ')}
                    disabled={isUpdatingStatus}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {t('markAsRead', 'Mark as Read')}
                  </button>
                )}

                {selectedMessage.status !== 'RESOLVED' && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(selectedMessage.id, 'RESOLVED')}
                    disabled={isUpdatingStatus}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t('markAsResolved', 'Mark as Resolved')}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedMessage(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {t('close', 'Close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminContactMessagesPage;
