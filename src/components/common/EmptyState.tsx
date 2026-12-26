import React from 'react';
import { Inbox } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.tsx';

interface EmptyStateProps {
  title?: string;
  description?: string;
  actionButton?: React.ReactNode;
  icon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionButton,
  icon
}) => {
  const { t } = useLanguage();
  const displayTitle = title || t('noRecordsFound', 'No records found');
  const displayDesc = description !== undefined ? description : t('noGrievancesMatchCriteria', 'No grievances match the current filter criteria.');

  return (
    <div className="flex flex-col items-center justify-center p-8 md:p-12 text-center bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
      <div className="w-11 h-11 rounded-lg bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-slate-500 dark:text-slate-400 mb-3 border border-slate-200 dark:border-slate-700">
        {icon || <Inbox className="w-5 h-5" />}
      </div>
      <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100 mb-1">{displayTitle}</h3>
      {displayDesc && (
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mb-4 leading-relaxed">{displayDesc}</p>
      )}
      {actionButton && <div className="mt-2">{actionButton}</div>}
    </div>
  );
};

