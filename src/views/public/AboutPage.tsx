import React from 'react';
import { 
  Building2, 
  FileText, 
  Search, 
  UserCheck, 
  Wrench, 
  KeyRound, 
  Mail, 
  CheckCircle2, 
  Clock, 
  ShieldCheck, 
  Sparkles,
  ArrowRight
} from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
      {/* Page Header */}
      <div className="text-center max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold mb-4">
          <Building2 className="w-3.5 h-3.5 text-blue-600" />
          Civic Governance & Grievance Redressal
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          About Smart Citizen Grievance Portal
        </h1>
        <p className="text-slate-600 text-sm sm:text-base mt-3 leading-relaxed">
          A centralized digital platform engineered to bridge the gap between citizens, municipal administrators, 
          and field officers for transparent, accountable, and time-bound grievance resolution.
        </p>
      </div>

      {/* 1 & 2: Overview and Purpose */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <Building2 className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">What is the Portal?</h2>
          <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
            The Smart Citizen Grievance Portal is a web-based public service platform that allows citizens to report civic problems—such as pothole repairs, street lighting failures, sanitation issues, and water supply disruptions—directly to the concerned municipal authorities.
          </p>
        </div>

        <div className="bg-white p-6 sm:p-7 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <Clock className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Purpose of the System</h2>
          <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
            The core purpose of this system is to replace manual, paper-driven complaint procedures with an automated, transparent workflow. By tracking grievances under strict Service Level Agreements (SLAs), the portal ensures municipal accountability and prompt redressal.
          </p>
        </div>
      </div>

      {/* Citizen Process: Submitting and Tracking */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Citizen Workflow</span>
          <h2 className="text-xl font-bold text-slate-900 mt-1">How Citizens Submit & Track Grievances</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <FileText className="w-4 h-4 text-blue-600" />
              <span>Submitting a Grievance</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Citizens can register or sign in to lodge complaints in just a few steps:
            </p>
            <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
              <li>Select the municipal department and grievance category.</li>
              <li>Provide a clear title, description, and location details (ward/area).</li>
              <li>Attach optional photographic proof of the ground issue.</li>
              <li>Receive an instant unique tracking ID (e.g., <span className="font-mono font-medium text-slate-800">GRV-2026-00001</span>) and email confirmation.</li>
            </ul>
          </div>

          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <Search className="w-4 h-4 text-emerald-600" />
              <span>Tracking Grievance Status</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Citizens can monitor progress transparently at any time:
            </p>
            <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
              <li>Public Search: Check current progress using only the tracking ID without logging in.</li>
              <li>Citizen Dashboard: View an active timeline of all lodged grievances, assigned officers, and estimated resolution dates.</li>
              <li>Status History: Inspect timestamped remarks and audit trails at every step of redressal.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Admin & Officer Process: Management, Assignment, Resolution */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">Administrative Workflow</span>
          <h2 className="text-xl font-bold text-slate-900 mt-1">Management, Assignment & Resolution</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-4 rounded-xl border border-slate-200 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <Building2 className="w-4 h-4 text-indigo-600" />
              <span>Administrator Oversight</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Administrators oversee all incoming grievances across departments, monitor real-time resolution metrics, verify category SLA compliance, and address overdue tickets.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <UserCheck className="w-4 h-4 text-indigo-600" />
              <span>Officer Assignment</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Administrators route grievances to qualified departmental field officers based on location, department, and active workload, triggering immediate assignment notifications.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <Wrench className="w-4 h-4 text-indigo-600" />
              <span>Field Officer Action</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Assigned officers conduct site inspections, update status to <span className="font-semibold text-amber-700">In Progress</span>, and mark grievances as <span className="font-semibold text-emerald-700">Resolved</span> with completion remarks and evidence.
            </p>
          </div>
        </div>
      </div>

      {/* Security & Communication: OTP and Email Notifications */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Security & Communication</span>
          <h2 className="text-xl font-bold text-slate-900 mt-1">Authentication & Email Notifications</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl bg-blue-50/50 border border-blue-100 space-y-2.5">
            <div className="flex items-center gap-2 text-blue-950 font-semibold text-sm">
              <KeyRound className="w-4 h-4 text-blue-600" />
              <span>Email OTP Verification</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              To protect user accounts, logging in requires two-factor email verification. A time-limited 6-digit One-Time Password (OTP) is dispatched to the user’s registered email address. Codes are cryptographically hashed, subject to cooldown rate limits, and expire automatically after 5 minutes.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-blue-50/50 border border-blue-100 space-y-2.5">
            <div className="flex items-center gap-2 text-blue-950 font-semibold text-sm">
              <Mail className="w-4 h-4 text-blue-600" />
              <span>Grievance Email Notifications</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Citizens receive automated email updates at critical milestones: when a grievance is submitted, when an officer is assigned, during in-progress inspections, and when resolution is finalized with closing remarks.
            </p>
          </div>
        </div>
      </div>

      {/* Benefits of the System */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">Impact & Value</span>
          <h2 className="text-xl font-bold text-slate-900 mt-1">Benefits of the System</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs font-bold">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-slate-800 text-xs">Total Transparency</h3>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Citizens and authorities view identical tracking statuses, eliminating ambiguity and lost paperwork.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold">
              <Clock className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-slate-800 text-xs">Time-Bound Redressal</h3>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Departmental SLAs set clear deadlines, helping officers resolve citizen problems within expected timelines.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold">
              <UserCheck className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-slate-800 text-xs">Direct Accountability</h3>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Every action and remark is logged with the assigned officer’s identity, ensuring responsible governance.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center text-xs font-bold">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-slate-800 text-xs">Secure Access</h3>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Strict role-based permissions and email OTP verification safeguard citizen data and municipal records.
            </p>
          </div>
        </div>
      </div>

      {/* Project Note */}
      <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed space-y-1">
        <p className="font-semibold text-slate-800">B.Tech Project Overview</p>
        <p>
          This application was developed as a B.Tech project in Computer Science and Engineering to demonstrate the practical application of modern web technologies in civic administration. It provides a full-stack implementation of citizen service delivery, administrative workload balancing, and multi-channel notification architecture.
        </p>
      </div>
    </div>
  );
};
