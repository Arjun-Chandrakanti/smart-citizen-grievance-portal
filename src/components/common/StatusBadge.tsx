import React from 'react';
import type { GrievanceStatus } from '../../types.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';

interface StatusBadgeProps {
  status: GrievanceStatus | 'REJECTED';
  size?: 'sm' | 'md' | 'lg';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const { t } = useLanguage();

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
    lg: 'text-sm px-3 py-1.5'
  }[size];

  const getStyle = () => {
    switch (status) {
      case 'SUBMITTED':
        return 'bg-navy-50 dark:bg-navy-900/60 text-navy-800 dark:text-sky-200 border-navy-200 dark:border-navy-700';
      case 'UNDER REVIEW':
        return 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-600';
      case 'ASSIGNED':
        return 'bg-navy-100/70 dark:bg-navy-900/80 text-navy-900 dark:text-sky-200 border-navy-200 dark:border-navy-700';
      case 'IN PROGRESS':
        return 'bg-saffron-50 dark:bg-amber-950/50 text-saffron-700 dark:text-amber-300 border-saffron-200 dark:border-amber-800';
      case 'RESOLVED':
        return 'bg-civic-50 dark:bg-emerald-950/50 text-civic-700 dark:text-emerald-300 border-civic-200 dark:border-emerald-800';
      case 'CLOSED':
        return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700';
      case 'REJECTED':
        return 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800';
      default:
        return 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  const getDotColor = () => {
    switch (status) {
      case 'SUBMITTED': return 'bg-navy-600 dark:bg-sky-400';
      case 'UNDER REVIEW': return 'bg-slate-500 dark:bg-slate-400';
      case 'ASSIGNED': return 'bg-navy-800 dark:bg-sky-300';
      case 'IN PROGRESS': return 'bg-saffron-500';
      case 'RESOLVED': return 'bg-civic-700 dark:bg-emerald-400';
      case 'CLOSED': return 'bg-slate-500';
      case 'REJECTED': return 'bg-rose-600';
      default: return 'bg-slate-400';
    }
  };

  const getLocalizedLabel = () => {
    switch (status) {
      case 'SUBMITTED':
        return t('statusSubmitted', 'Submitted');
      case 'UNDER REVIEW':
        return t('statusUnderReview', 'Under Review');
      case 'ASSIGNED':
        return t('statusAssigned', 'Assigned');
      case 'IN PROGRESS':
        return t('statusInProgress', 'In Progress');
      case 'RESOLVED':
        return t('statusResolved', 'Resolved');
      case 'CLOSED':
        return t('statusClosed', 'Closed');
      case 'REJECTED':
        return t('statusRejected', 'Rejected');
      default:
        return status;
    }
  };

  return (
    <span
      className={`inline-flex items-center font-medium rounded border whitespace-nowrap ${sizeClasses} ${getStyle()}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full mr-1.5 shrink-0 ${getDotColor()}`} aria-hidden="true" />
      {getLocalizedLabel()}
    </span>
  );
};

export const SlaBadge: React.FC<{ slaStatus: 'ON_TIME' | 'DUE_SOON' | 'OVERDUE'; dueAt?: string }> = ({
  slaStatus,
  dueAt
}) => {
  const { t } = useLanguage();

  const getStyle = () => {
    switch (slaStatus) {
      case 'ON_TIME':
        return 'bg-civic-50 dark:bg-emerald-950/50 text-civic-700 dark:text-emerald-300 border-civic-200 dark:border-emerald-800';
      case 'DUE_SOON':
        return 'bg-saffron-50 dark:bg-amber-950/50 text-saffron-700 dark:text-amber-300 border-saffron-200 dark:border-amber-800';
      case 'OVERDUE':
        return 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800';
      default:
        return 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  const getLabel = () => {
    switch (slaStatus) {
      case 'ON_TIME':
        return `SLA: ${t('statusOnTime', 'On Time')}`;
      case 'DUE_SOON':
        return `SLA: ${t('statusDueSoon', 'Due Soon')}`;
      case 'OVERDUE':
        return `SLA: ${t('statusOverdue', 'Overdue')}`;
      default:
        return slaStatus;
    }
  };

  return (
    <span
      title={dueAt ? `${t('slaDueAt', 'SLA Due')}: ${new Date(dueAt).toLocaleString()}` : undefined}
      className={`inline-flex items-center text-xs font-medium px-2 py-0.5 rounded border whitespace-nowrap tabular-nums ${getStyle()}`}
    >
      {getLabel()}
    </span>
  );
};

export default StatusBadge;
