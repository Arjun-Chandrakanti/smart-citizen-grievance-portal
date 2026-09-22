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
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'UNDER REVIEW':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'ASSIGNED':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'IN PROGRESS':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'RESOLVED':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'CLOSED':
        return 'bg-slate-100 text-slate-700 border-slate-300';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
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
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'DUE_SOON':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'OVERDUE':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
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
