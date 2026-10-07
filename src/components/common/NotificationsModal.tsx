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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div 
        className="bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 w-full max-w-lg overflow-hidden flex flex-col max-h-[85vh] animate-in fade-in zoom-in-95 duration-150 transition-colors"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/90">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-base">{t('notifications', 'Notifications')}</h3>
            {unreadCount > 0 && (
              <span className="bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-xs font-semibold px-2 py-0.5 rounded-full">
                {unreadCount} {t('newNotifications', 'new')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead()}
                className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-medium flex items-center gap-1 cursor-pointer px-2 py-1 rounded hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                {t('markAllAsRead', 'Mark all read')}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700 flex-1">
          {notifications.length === 0 ? (
            <div className="py-12 text-center text-slate-500 dark:text-slate-400">
              <Bell className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="font-medium text-slate-700 dark:text-slate-200">{t('noNotifications', 'No notifications available.')}</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                {t('noNotificationsDesc', 'You will be notified whenever a real grievance event occurs.')}
              </p>
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`p-3 rounded-lg transition-colors flex items-start justify-between gap-3 ${
                  item.isRead ? 'bg-white dark:bg-slate-800 opacity-80' : 'bg-blue-50/50 dark:bg-blue-950/40 font-medium border-l-3 border-blue-500'
                }`}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">{item.title}</span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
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
                      className="mt-2 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-semibold underline underline-offset-2 inline-flex items-center gap-1 cursor-pointer"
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
                    className="text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/90 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600 cursor-pointer shadow-xs transition-colors"
          >
            {t('close', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
};
