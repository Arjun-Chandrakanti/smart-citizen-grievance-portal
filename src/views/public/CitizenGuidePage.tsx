import React from 'react';
import {
  FilePlus2,
  UserCheck,
  Wrench,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.tsx';

interface CitizenGuidePageProps {
  onOpenLodge: () => void;
}

const GUIDE_STEPS = [
  {
    number: '1',
    title: 'Citizen Lodges Grievance',
    description:
      'Register and submit complaints with live GPS tagging and photo evidence.',
    icon: FilePlus2,
    markerClass: 'bg-navy-900 dark:bg-navy-700 text-white border-navy-900 dark:border-navy-600',
    accentBorder: 'border-t-saffron-500',
    iconClass: 'text-saffron-600 dark:text-amber-400'
  },
  {
    number: '2',
    title: 'Department Assignment',
    description:
      'Administrators assign complaints to designated nodal officers within SLA turnaround.',
    icon: UserCheck,
    markerClass: 'bg-navy-900 dark:bg-navy-700 text-white border-navy-900 dark:border-navy-600',
    accentBorder: 'border-t-navy-700',
    iconClass: 'text-navy-800 dark:text-sky-300'
  },
  {
    number: '3',
    title: 'Ground Inspection & Fix',
    description:
      'Field officers inspect the site, perform remedial action, and upload resolution proof.',
    icon: Wrench,
    markerClass: 'bg-navy-900 dark:bg-navy-700 text-white border-navy-900 dark:border-navy-600',
    accentBorder: 'border-t-navy-600',
    iconClass: 'text-navy-800 dark:text-sky-300'
  },
  {
    number: '4',
    title: 'Verification & Feedback',
    description:
      'Citizens track real-time resolution timeline and rate service satisfaction.',
    icon: CheckCircle2,
    markerClass: 'bg-civic-700 dark:bg-emerald-700 text-white border-civic-700 dark:border-emerald-600',
    accentBorder: 'border-t-civic-600',
    iconClass: 'text-civic-700 dark:text-emerald-400'
  }
];

export const CitizenGuidePage: React.FC<CitizenGuidePageProps> = ({ onOpenLodge }) => {
  const { t } = useLanguage();

  return (
    <div className="bg-white dark:bg-slate-900 transition-colors">
      {/* Page Banner (Light Blue) */}
      <section className="bg-[#eef4fb] dark:bg-slate-800/80 border-b border-navy-100 dark:border-slate-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="max-w-3xl border-l-4 border-navy-900 dark:border-sky-400 pl-4 sm:pl-5">
            <h1 className="text-2xl sm:text-4xl font-bold text-navy-950 dark:text-white tracking-tight">
              {t('citizenGuide', 'Citizen Guide')}
            </h1>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 mt-2 leading-relaxed">
              Understand how your grievance moves from submission to resolution.
            </p>
          </div>
        </div>
      </section>

      {/* Grievance Process Timeline */}
      <section
        aria-label="Grievance process timeline"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16"
      >
        <div className="mb-10">
          <h2 className="text-xl sm:text-2xl font-bold text-navy-950 dark:text-white tracking-tight">
            How the Grievance Process Works
          </h2>
          <div className="mt-2 h-0.5 w-16 bg-saffron-500" aria-hidden="true" />
        </div>

        {/* Desktop: Connected Horizontal Timeline | Mobile/Tablet: Connected Vertical Timeline */}
        <div className="relative">
          {/* Desktop horizontal connecting line across the center of the 4 numbered markers */}
          <div
            className="hidden lg:block absolute top-6 left-[12.5%] right-[12.5%] h-0.5 bg-navy-200 dark:bg-slate-600"
            aria-hidden="true"
          />

          {/* Mobile/Tablet vertical connecting line */}
          <div
            className="lg:hidden absolute left-6 top-6 bottom-6 w-0.5 bg-navy-200 dark:bg-slate-600"
            aria-hidden="true"
          />

          <ol className="grid grid-cols-1 lg:grid-cols-4 gap-6 lg:gap-5">
            {GUIDE_STEPS.map((step) => {
              const Icon = step.icon;

              return (
                <li
                  key={step.number}
                  className="relative flex flex-row lg:flex-col items-start lg:items-center gap-4 lg:gap-0"
                >
                  {/* Numbered Circular Marker */}
                  <div
                    className={`relative z-10 w-12 h-12 rounded-full border-2 font-bold text-base flex items-center justify-center shrink-0 tabular-nums ring-4 ring-white dark:ring-slate-900 ${step.markerClass}`}
                  >
                    {step.number}
                  </div>

                  {/* Step Content Card (Light Blue Surface) */}
                  <div
                    className={`flex-1 w-full lg:mt-6 bg-[#f3f7fc] dark:bg-slate-800 border border-navy-100 dark:border-slate-700 border-t-3 ${step.accentBorder} rounded-md p-5 flex flex-col lg:text-center`}
                  >
                    <div className="flex lg:justify-center mb-3">
                      <div className="w-10 h-10 rounded-md bg-white dark:bg-slate-900 border border-navy-100 dark:border-slate-700 flex items-center justify-center">
                        <Icon className={`w-5 h-5 ${step.iconClass}`} />
                      </div>
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-navy-950 dark:text-white leading-snug">
                      {step.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed flex-1">
                      {step.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Call-to-Action Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 sm:pb-16">
        <div className="bg-[#eef4fb] dark:bg-slate-800 border border-navy-200 dark:border-slate-700 border-l-4 border-l-civic-600 rounded-md p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-navy-950 dark:text-white tracking-tight">
              Ready to raise an issue?
            </h2>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-1">
              Submit your grievance through the Citizen Portal to start tracking its resolution.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenLodge}
            className="w-full sm:w-auto px-6 py-2.5 rounded-md bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>{t('lodgeGrievance', 'Lodge a Grievance')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
};

export default CitizenGuidePage;
