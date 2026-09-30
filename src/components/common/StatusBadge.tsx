import React from 'react';
import type { GrievanceStatus } from '../../types.ts';

interface StatusBadgeProps {
  status: GrievanceStatus;
  size?: 'sm' | 'md' | 'lg';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
    lg: 'text-sm px-3 py-1.5'
  }[size];

  const getStyle = () => {
    switch (status) {
      case 'SUBMITTED':
        return 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'UNDER REVIEW':
        return 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800';
      case 'ASSIGNED':
        return 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
      case 'IN PROGRESS':
        return 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      case 'RESOLVED':
        return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'CLOSED':
        return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700';
      default:
        return 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  const getDotColor = () => {
    switch (status) {
      case 'SUBMITTED': return 'bg-blue-500';
      case 'UNDER REVIEW': return 'bg-purple-500';
      case 'ASSIGNED': return 'bg-indigo-500';
      case 'IN PROGRESS': return 'bg-amber-500';
      case 'RESOLVED': return 'bg-emerald-500';
      case 'CLOSED': return 'bg-slate-500';
      default: return 'bg-slate-400';
    }
  };

  return (
    <span
      className={`inline-flex items-center font-medium rounded-md border whitespace-nowrap ${sizeClasses} ${getStyle()}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${getDotColor()}`} />
      {status}
    </span>
  );
};

export const SlaBadge: React.FC<{ slaStatus: 'ON_TIME' | 'DUE_SOON' | 'OVERDUE'; dueAt?: string }> = ({
  slaStatus,
  dueAt
}) => {
  const getStyle = () => {
    switch (slaStatus) {
      case 'ON_TIME':
        return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'DUE_SOON':
        return 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      case 'OVERDUE':
        return 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
      default:
        return 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  const label = {
    ON_TIME: 'SLA: On Time',
    DUE_SOON: 'SLA: Due Soon',
    OVERDUE: 'SLA: Overdue'
  }[slaStatus];

  return (
    <span
      title={dueAt ? `SLA Due: ${new Date(dueAt).toLocaleString()}` : undefined}
      className={`inline-flex items-center text-xs font-semibold px-2 py-0.5 rounded border whitespace-nowrap ${getStyle()}`}
    >
      {label}
    </span>
  );
};
