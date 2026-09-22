import React from 'react';
import { ShieldCheck, Target, Award, Users, CheckCircle, Database, Server, Smartphone } from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      {/* Header */}
      <div className="text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-semibold mb-3">
          <ShieldCheck className="w-3.5 h-3.5" />
          Project Overview
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          About Smart Citizen Grievance Portal
        </h1>
        <p className="text-slate-600 text-sm sm:text-base mt-2 max-w-2xl mx-auto">
          An engineering capstone project designed to modernize municipal issue tracking through a centralized, transparent, multi-stakeholder web architecture.
        </p>
      </div>

      {/* Project Objectives */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Target className="w-5 h-5 text-blue-600" />
          Core Objectives
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-slate-600">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
            <h3 className="font-semibold text-slate-800 text-sm">Centralized Multi-Laptop Demo</h3>
            <p className="text-xs leading-relaxed text-slate-500">
              Citizens, Administrators, and Field Officers operate on separate devices connecting to the exact same live database instance simultaneously without synchronization delays.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
            <h3 className="font-semibold text-slate-800 text-sm">Strict Role Authorization</h3>
            <p className="text-xs leading-relaxed text-slate-500">
              Only three distinct user roles exist: Citizen, Officer, and Admin. Role switching is eliminated, and access is verified cryptographically on the server.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
            <h3 className="font-semibold text-slate-800 text-sm">Dynamic SLA Compliance</h3>
            <p className="text-xs leading-relaxed text-slate-500">
              Turnaround deadlines are determined dynamically per category. Overdue alerts flag bottlenecks before civic services fail.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
            <h3 className="font-semibold text-slate-800 text-sm">Verifiable Photographic Evidence</h3>
            <p className="text-xs leading-relaxed text-slate-500">
              Both grievance lodging and resolution milestone completion require authentic photographic proof and timestamped remarks.
            </p>
          </div>
        </div>
      </div>

      {/* Technology Architecture */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Server className="w-5 h-5 text-indigo-600" />
          Technical Stack
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl border border-slate-200">
            <span className="font-bold text-slate-800 block text-sm mb-1">Frontend Client</span>
            <p className="text-slate-500 leading-relaxed">
              React 19, Vite, TypeScript, Tailwind CSS with responsive layout and real-time state listeners.
            </p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200">
            <span className="font-bold text-slate-800 block text-sm mb-1">Backend REST API</span>
            <p className="text-slate-500 leading-relaxed">
              Node.js, Express.js, HMAC token verification, role-based middlewares, and SLA computation engine.
            </p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200">
            <span className="font-bold text-slate-800 block text-sm mb-1">Database & Storage</span>
            <p className="text-slate-500 leading-relaxed">
              Supabase PostgreSQL relational schema with UUID primary keys, foreign key constraints, and storage bucket.
            </p>
          </div>
        </div>
      </div>

      {/* Academic Disclaimer */}
      <div className="p-5 rounded-xl bg-blue-50/70 border border-blue-200 text-xs text-blue-900 leading-relaxed">
        <p className="font-semibold mb-1">Academic Final-Year B.Tech Project Notice</p>
        <p>
          This application is engineered specifically as an academic project demonstration for degree evaluation. 
          It does not claim official affiliation with any municipal body or government department. All data submitted 
          remains within the authorized test database instance.
        </p>
      </div>
    </div>
  );
};
