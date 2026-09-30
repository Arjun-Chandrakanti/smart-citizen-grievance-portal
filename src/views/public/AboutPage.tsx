import React from 'react';
import { 
  Building2, 
  FileText, 
  Search, 
  UserCheck, 
  Wrench, 
  Lock, 
  Mail, 
  CheckCircle2, 
  Clock, 
  ShieldCheck, 
  MapPin,
  Users
} from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
      {/* Page Header */}
      <div className="text-center max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 text-xs font-semibold mb-4">
          <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          Civic Governance & Grievance Redressal
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          About Smart Citizen Grievance Portal
        </h1>
        <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base mt-3 leading-relaxed">
          A centralized digital platform engineered to connect citizens, municipal administrators, 
          and field officers for transparent, accountable, and time-bound grievance resolution.
        </p>
      </div>

      {/* 1 & 2: Overview and Purpose */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-800 p-6 sm:p-7 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3 transition-colors">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
            <Building2 className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">What is the Portal?</h2>
          <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm leading-relaxed">
            The Smart Citizen Grievance Portal is a real-world civic governance and municipal service management platform that empowers citizens to report civic problems—such as pothole repairs, street lighting failures, sanitation issues, and water supply disruptions—directly to designated municipal departments.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-6 sm:p-7 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3 transition-colors">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
            <Clock className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Purpose of the System</h2>
          <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm leading-relaxed">
            The core purpose of this system is to replace manual, paper-driven complaint procedures with an automated, transparent workflow. By assigning dedicated field officers, enforcing SLA turnaround guidelines, and providing live tracking, the portal ensures municipal accountability and prompt redressal.
          </p>
        </div>
      </div>

      {/* Citizen Process: Submitting and Tracking */}
      <div className="bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6 transition-colors">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">Citizen Workflow</span>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">How Citizens Submit & Track Grievances</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
              <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Submitting a Grievance</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Citizens can register with email and phone confirmation to lodge complaints in just a few steps:
            </p>
            <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-disc list-inside">
              <li>Select the municipal department and grievance category.</li>
              <li>Provide description and automatically detect device GPS coordinates.</li>
              <li>Attach optional photographic proof of the ground issue.</li>
              <li>Receive an instant unique tracking ID (e.g., <span className="font-mono font-medium text-slate-800 dark:text-slate-200">GRV-2026-0001</span>) and email confirmation.</li>
            </ul>
          </div>

          <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
              <Search className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Tracking Grievance Status</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Citizens can monitor progress transparently at any time:
            </p>
            <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-disc list-inside">
              <li>Public Search: Check current progress using only the tracking ID without logging in.</li>
              <li>Citizen Dashboard: View an active timeline of all lodged grievances and assigned officers.</li>
              <li>Status History: Inspect timestamped remarks and audit trails at every step of redressal.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Admin & Officer Process: Management, Assignment, Resolution */}
      <div className="bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6 transition-colors">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Administrative Workflow</span>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">Management, Assignment & Resolution</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
              <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Administrator Oversight</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Administrators oversee all incoming grievances across departments, monitor real-time resolution metrics, verify jurisdictional alignment, and address escalated issues.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
              <UserCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Officer Assignment</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Administrators route grievances to qualified departmental field officers based on ward location, department, and active workload, triggering immediate assignment notifications.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
              <Wrench className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Field Officer Action</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Assigned officers conduct site inspections using GPS coordinates, update status to <span className="font-semibold text-amber-700 dark:text-amber-400">In Progress</span>, and mark grievances as <span className="font-semibold text-emerald-700 dark:text-emerald-400">Resolved</span> with completion remarks.
            </p>
          </div>
        </div>
      </div>

      {/* Security & Communication */}
      <div className="bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6 transition-colors">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">Security & Communication</span>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">Authentication & Automated Notifications</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl bg-blue-50/50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 space-y-2.5">
            <div className="flex items-center gap-2 text-blue-950 dark:text-blue-200 font-semibold text-sm">
              <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Secure Authentication & Confirmation</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Citizen accounts are safeguarded by cryptographic password hashing and rigorous dual-contact confirmation (email and mobile validation). Access controls strictly segment permissions between Citizens, Field Officers, and Municipal Administrators.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-blue-50/50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 space-y-2.5">
            <div className="flex items-center gap-2 text-blue-950 dark:text-blue-200 font-semibold text-sm">
              <Mail className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Grievance Email Notifications</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Citizens receive automated email updates at critical milestones: when a grievance is submitted, when an officer is assigned, during in-progress inspections, and when resolution is finalized with closing remarks.
            </p>
          </div>
        </div>
      </div>

      {/* Benefits of the System */}
      <div className="bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6 transition-colors">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Impact & Value</span>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">Benefits of the System</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center text-xs font-bold">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-slate-800 dark:text-slate-200 text-xs">Total Transparency</h3>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Citizens and authorities view identical tracking statuses, eliminating ambiguity and lost paperwork.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center text-xs font-bold">
              <Clock className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-slate-800 dark:text-slate-200 text-xs">Time-Bound Redressal</h3>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Structured departmental workflows set clear targets, helping officers resolve citizen problems promptly.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 flex items-center justify-center text-xs font-bold">
              <UserCheck className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-slate-800 dark:text-slate-200 text-xs">Direct Accountability</h3>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Every action and remark is logged with the assigned officer’s identity, ensuring responsible governance.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center text-xs font-bold">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-slate-800 dark:text-slate-200 text-xs">Secure Access</h3>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Strict role-based permissions and secure sessions safeguard citizen data and municipal records.
            </p>
          </div>
        </div>
      </div>

      {/* Platform Architecture & Infrastructure Note */}
      <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 leading-relaxed space-y-1 transition-colors">
        <p className="font-semibold text-slate-800 dark:text-slate-200">Municipal Platform & Digital Governance Standards</p>
        <p>
          The Smart Citizen Grievance Portal is engineered to enterprise civic technology standards, delivering resilient citizen complaint intake, automated department routing, GPS location verification, transparent audit trails, and multi-tier administrative governance for municipal corporations and local government bodies.
        </p>
      </div>
    </div>
  );
};
