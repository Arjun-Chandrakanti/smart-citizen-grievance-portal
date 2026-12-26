import React from 'react';
import { Building2, Clock } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.tsx';

export const AboutPage: React.FC = () => {
  const { t } = useLanguage();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
      {/* Page Header */}
      <div className="text-center max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-navy-50 dark:bg-navy-900/70 border border-navy-200 dark:border-navy-700 text-navy-900 dark:text-sky-200 text-xs font-medium mb-4">
          <Building2 className="w-3.5 h-3.5 text-navy-700 dark:text-sky-300" />
          {t('tagline', 'Civic Redressal & Accountability Portal')}
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-navy-950 dark:text-white tracking-tight">
          {t('aboutTitle', 'About Smart Citizen Grievance Portal')}
        </h1>
        <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base mt-3 leading-relaxed">
          {t('aboutSubtitle', 'A digital platform that enables citizens to report, track, and provide feedback on public and civic service grievances.')}
        </p>
      </div>

      {/* 1 & 2: Overview and Purpose (Two-Card Design) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* First Card */}
        <div className="bg-white dark:bg-slate-800 p-6 sm:p-7 rounded-lg border border-slate-200 dark:border-slate-700 space-y-3 transition-colors">
          <div className="w-10 h-10 rounded-md bg-navy-50 dark:bg-navy-900/70 border border-navy-200 dark:border-navy-700 text-navy-800 dark:text-sky-300 flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-navy-950 dark:text-white">
            {t('whatIsPortal', 'What is the Citizen Grievance Portal?')}
          </h2>
          <div className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm leading-relaxed space-y-3">
            <p>
              {t('whatIsPortalP1', 'The Smart Citizen Grievance Portal is a centralized digital platform that allows citizens to report public and civic issues through a simple and transparent online system.')}
            </p>
            <p>
              {t('whatIsPortalP2', 'Citizens can submit grievances related to roads, garbage collection, drainage, water supply, electricity, public infrastructure, education facilities, and other public services. They can select the appropriate department and complaint category, provide a description, capture their current location, and upload photographic evidence.')}
            </p>
            <p>
              {t('whatIsPortalP3', 'Each grievance receives a unique department-specific tracking ID, allowing citizens to follow its progress from submission to resolution.')}
            </p>
          </div>
        </div>

        {/* Second Card */}
        <div className="bg-white dark:bg-slate-800 p-6 sm:p-7 rounded-lg border border-slate-200 dark:border-slate-700 space-y-3 transition-colors">
          <div className="w-10 h-10 rounded-md bg-civic-50 dark:bg-emerald-950/60 border border-civic-200 dark:border-emerald-800 text-civic-700 dark:text-emerald-400 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-navy-950 dark:text-white">
            {t('purposeSystem', 'Purpose of the Portal')}
          </h2>
          <div className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm leading-relaxed space-y-3">
            <p>
              {t('purposePortalP1', 'The main purpose of the Smart Citizen Grievance Portal is to make the grievance reporting and resolution process simple, transparent, accessible, and accountable.')}
            </p>
            <p>
              {t('purposePortalP2', 'The portal provides citizens with a convenient way to submit complaints, track grievance status, view progress history, receive notifications, and provide feedback after resolution.')}
            </p>
            <p>
              {t('purposePortalP3', 'It also enables administrators to manage grievances and assign them to appropriate department officers, while officers can inspect reported issues, update grievance status, and submit resolution details.')}
            </p>
            <p>
              {t('purposePortalP4', 'The portal creates a structured connection between citizens, administrators, and department officers to support efficient and transparent grievance resolution.')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AboutPage;
