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
  ShieldCheck
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.tsx';

export const AboutPage: React.FC = () => {
  const { t } = useLanguage();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
      {/* Page Header */}
      <div className="text-center max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 text-xs font-semibold mb-4">
          <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          {t('tagline', 'Civic Redressal & Accountability Portal')}
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          {t('aboutTitle', 'About Smart Citizen Grievance Portal')}
        </h1>
        <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base mt-3 leading-relaxed">
          {t('aboutSubtitle', 'A centralized digital platform engineered to connect citizens, municipal administrators, and field officers for transparent, accountable, and time-bound grievance resolution.')}
        </p>
      </div>

      {/* 1 & 2: Overview and Purpose */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-800 p-6 sm:p-7 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3 transition-colors">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
            <Building2 className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {t('whatIsPortal', 'What is the Portal?')}
          </h2>
          <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm leading-relaxed">
            {t('whatIsPortalDesc', 'The Smart Citizen Grievance Portal is a real-world civic governance and municipal service management platform that empowers citizens to report civic problems—such as pothole repairs, street lighting failures, sanitation issues, and water supply disruptions—directly to designated municipal departments.')}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-6 sm:p-7 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3 transition-colors">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
            <Clock className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {t('purposeSystem', 'Purpose of the System')}
          </h2>
          <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm leading-relaxed">
            {t('purposeSystemDesc', 'The core purpose of this system is to replace manual, paper-driven complaint procedures with an automated, transparent workflow. By assigning dedicated field officers, enforcing SLA turnaround guidelines, and providing live tracking, the portal ensures municipal accountability and prompt redressal.')}
          </p>
        </div>
      </div>

      {/* Citizen Process: Submitting and Tracking */}
      <div className="bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6 transition-colors">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            {t('citizenPortal', 'CITIZEN PORTAL')}
          </span>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            {t('howItWorksSubtitle', 'A structured workflow connecting citizens, administration, and ground-level officers.')}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
              <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{t('step1Title', '1. Citizen Lodges Grievance')}</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('step1Desc', 'Register and submit complaints with live GPS tagging and photo evidence.')}
            </p>
            <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-disc list-inside">
              <li>{t('selectDepartment', 'Select Department')} & {t('selectCategory', 'Select Category')}</li>
              <li>{t('detectLocation', 'Detect GPS Location')} & {t('locationAddress', 'Location Address')}</li>
              <li>{t('uploadEvidence', 'Upload Evidence (Optional)')}</li>
              <li>{t('trackingId', 'Tracking ID')} (e.g. GRV-2026-0001)</li>
            </ul>
          </div>

          <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
              <Search className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{t('trackGrievance', 'Track Grievance')}</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('trackSubtitle', 'Enter Grievance Tracking ID to view detailed resolution steps and timestamps.')}
            </p>
            <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-disc list-inside">
              <li>{t('publicTrackerTitle', 'PUBLIC GRIEVANCE TRACKER')}</li>
              <li>{t('myGrievances', 'My Grievances')} {t('timeline', 'Timeline')}</li>
              <li>{t('progressHistory', 'Progress History')} & {t('inspectionNotes', 'Inspection Remarks')}</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Admin & Officer Process: Management, Assignment, Resolution */}
      <div className="bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6 transition-colors">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            {t('adminConsole', 'Admin Console')}
          </span>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            {t('step2Title', '2. Department Assignment')} & {t('step3Title', '3. Ground Inspection & Fix')}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
              <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>{t('adminDashboard', 'Admin Dashboard')}</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('step2Desc', 'Administrators assign complaints to designated nodal officers within SLA turnaround.')}
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
              <UserCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>{t('assignOfficer', 'Assign Officer')}</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('assignGrievanceTitle', 'Assign Grievance to Officer')} ({t('wardArea', 'Ward / Area')}, {t('department', 'Department')}).
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
              <Wrench className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>{t('officerWorkdesk', 'Officer Workdesk')}</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('step3Desc', 'Field officers inspect the site, perform remedial action, and upload resolution proof.')}
            </p>
          </div>
        </div>
      </div>

      {/* Security & Communication */}
      <div className="bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6 transition-colors">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            {t('accountSecurity', 'Account Security')}
          </span>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            {t('verifyEmail', 'Verify Email')} & {t('notifications', 'Notifications')}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl bg-blue-50/50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 space-y-2.5">
            <div className="flex items-center gap-2 text-blue-950 dark:text-blue-200 font-semibold text-sm">
              <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{t('accountSecurity', 'Account Security')}</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('completeProfileToRegister', 'Complete your citizen profile to register.')} {t('min6Characters', 'At least 6 characters')}.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-blue-50/50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 space-y-2.5">
            <div className="flex items-center gap-2 text-blue-950 dark:text-blue-200 font-semibold text-sm">
              <Mail className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{t('notifications', 'Notifications')}</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('step4Desc', 'Citizens track real-time resolution timeline and rate service satisfaction.')}
            </p>
          </div>
        </div>
      </div>

      {/* Benefits of the System */}
      <div className="bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6 transition-colors">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            {t('step4Title', '4. Verification & Feedback')}
          </span>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            {t('portalInfo', 'Portal Information')}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center text-xs font-bold">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
              {t('statusResolved', 'Resolved')}
            </h3>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {t('verifiedResolutions', 'Verified resolutions completed')}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center text-xs font-bold">
              <Clock className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
              {t('slaConfig', 'SLA Config')}
            </h3>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {t('slaTurnaround', 'SLA Turnaround')}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 flex items-center justify-center text-xs font-bold">
              <UserCheck className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
              {t('officersDirectory', 'Officers Directory')}
            </h3>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {t('officersListSubtitle', 'Contact information of designated nodal and field inspection officers responsible for grievance redressal.')}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700 space-y-1.5">
            <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center text-xs font-bold">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
              {t('accountSecurity', 'Account Security')}
            </h3>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {t('selectRole', 'Select Role')} ({t('citizen', 'Citizen')}, {t('officer', 'Officer')}, {t('admin', 'Admin')})
            </p>
          </div>
        </div>
      </div>

      {/* Platform Architecture & Infrastructure Note */}
      <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 leading-relaxed space-y-1 transition-colors">
        <p className="font-semibold text-slate-800 dark:text-slate-200">
          {t('municipalAdministration', 'Municipal Administration')} • {t('municipalPortalTagline', 'Municipal Public Service & Civic Grievance Portal')}
        </p>
        <p>
          {t('portalInfoSubtitle', 'The Smart Citizen Grievance Portal provides a transparent, accountable framework for addressing public service requests and civic infrastructure issues.')}
        </p>
      </div>
    </div>
  );
};

export default AboutPage;
