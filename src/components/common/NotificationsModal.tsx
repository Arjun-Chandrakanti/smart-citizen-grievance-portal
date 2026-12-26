import React from 'react';
import { Bell, Check, CheckCheck, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useLanguage } from '../../context/LanguageContext.tsx';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectGrievance?: (grievanceId: string, trackingId?: string) => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  onSelectGrievance
}) => {
  const { notifications, unreadCount, markNotificationRead, markAllNotificationsRead } = useAuth();
  const { t } = useLanguage();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div
        className="bg-white dark:bg-slate-800 rounded-lg shadow-xl border border-slate-200 dark:border-slate-700 w-full max-w-lg overflow-hidden flex flex-col max-h-[85vh] transition-colors"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-navy-800 dark:text-sky-300" />
            <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm sm:text-base">{t('notifications', 'Notifications')}</h3>
            {unreadCount > 0 && (
              <span className="bg-navy-100 dark:bg-navy-800 text-navy-900 dark:text-sky-200 text-xs font-semibold px-2 py-0.5 rounded tabular-nums">
                {unreadCount} {t('newNotifications', 'new')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead()}
                className="text-xs text-navy-700 dark:text-sky-300 hover:text-navy-900 dark:hover:text-white font-medium flex items-center gap-1 cursor-pointer px-2 py-1 rounded hover:bg-navy-50 dark:hover:bg-slate-700 transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                {t('markAllAsRead', 'Mark all read')}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-3 overflow-y-auto space-y-2 flex-1">
          {notifications.length === 0 ? (
            <div className="py-12 text-center text-slate-500 dark:text-slate-400">
              <Bell className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="font-medium text-sm text-slate-700 dark:text-slate-200">{t('noNotifications', 'No notifications available.')}</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                {t('noNotificationsDesc', 'You will be notified whenever a real grievance event occurs.')}
              </p>
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`p-3 rounded-md border transition-colors flex items-start justify-between gap-3 ${
                  item.isRead
                    ? 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700/70'
                    : 'bg-navy-50/70 dark:bg-navy-900/40 border-navy-200 dark:border-navy-700'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {!item.isRead && <span className="w-1.5 h-1.5 rounded-full bg-saffron-500 shrink-0" aria-hidden="true" />}
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">{item.title}</span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                      {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{item.message}</p>
                  {item.grievanceId && onSelectGrievance && (
                    <button
                      type="button"
                      onClick={() => {
                        markNotificationRead(item.id);
                        onClose();
                        onSelectGrievance(item.grievanceId!, item.trackingId);
                      }}
                      className="mt-2 text-xs text-navy-700 dark:text-sky-300 hover:text-navy-900 dark:hover:text-white font-semibold underline underline-offset-2 inline-flex items-center gap-1 cursor-pointer"
                    >
                      {t('viewGrievanceDetails', 'View Grievance Details')} &rarr;
                    </button>
                  )}
                </div>
                {!item.isRead && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(item.id)}
                    title={t('markAsRead', 'Mark as read')}
                    className="text-slate-400 hover:text-navy-800 dark:hover:text-sky-300 p-1 hover:bg-white dark:hover:bg-slate-700 rounded cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors"
          >
            {t('close', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
};
