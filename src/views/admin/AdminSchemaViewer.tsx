import React, { useState, useEffect } from 'react';
import { Database, Copy, Check, Server, ShieldCheck, Terminal } from 'lucide-react';
import { apiClient } from '../../api/client.ts';

export const AdminSchemaViewer: React.FC = () => {
  const [copied, setCopied] = useState(false);
  const [systemStatus, setSystemStatus] = useState<{
    isSupabaseConnected: boolean;
    supabaseUrl: string | null;
    totalGrievances: number;
    hasAdmin: boolean;
  } | null>(null);

  useEffect(() => {
    apiClient.getSystemStatus().then(setSystemStatus).catch(() => {});
  }, []);

  const schemaSql = `-- ============================================================
-- SMART CITIZEN GRIEVANCE PORTAL - POSTGRESQL RELATIONAL SCHEMA
-- Civic Infrastructure & Municipal Redressal Platform
-- ============================================================

CREATE TYPE user_role AS ENUM ('CITIZEN', 'OFFICER', 'ADMIN');
CREATE TYPE grievance_status AS ENUM (
  'SUBMITTED', 'UNDER REVIEW', 'ASSIGNED', 'IN PROGRESS', 'RESOLVED', 'CLOSED'
);

-- Profiles Table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL DEFAULT 'CITIZEN',
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  mobile TEXT,
  address TEXT,
  department_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Departments Table
CREATE TABLE public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Categories Table
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  sla_days INTEGER NOT NULL DEFAULT 3,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Grievances Table (Starts EMPTY)
CREATE TABLE public.grievances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_id TEXT NOT NULL UNIQUE,
  citizen_id UUID NOT NULL REFERENCES public.profiles(id),
  category_id UUID NOT NULL REFERENCES public.categories(id),
  department_id UUID REFERENCES public.departments(id),
  assigned_officer_id UUID REFERENCES public.profiles(id),
  description TEXT NOT NULL,
  location_address TEXT NOT NULL,
  ward_area TEXT NOT NULL,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  evidence_url TEXT,
  resolution_evidence_url TEXT,
  resolution_notes TEXT,
  status grievance_status NOT NULL DEFAULT 'SUBMITTED',
  sla_due_at TIMESTAMPTZ NOT NULL,
  feedback_rating INTEGER CHECK (feedback_rating >= 1 AND feedback_rating <= 5),
  feedback_comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Status History Table
CREATE TABLE public.status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grievance_id UUID NOT NULL REFERENCES public.grievances(id) ON DELETE CASCADE,
  status grievance_status NOT NULL,
  remarks TEXT,
  updated_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Notifications Table
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  grievance_id UUID REFERENCES public.grievances(id) ON DELETE CASCADE,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(schemaSql);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Database Architecture & Supabase Schema
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Relational PostgreSQL schema, UUID primary keys, and table constraints.
          </p>
        </div>
        <button
          type="button"
          onClick={copyToClipboard}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Copied SQL Script!' : 'Copy Schema SQL'}
        </button>
      </div>

      {/* Database Status Card */}
      <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-900 text-sm">PostgreSQL Relational Engine</h3>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                {systemStatus?.isSupabaseConnected ? 'Live Supabase Connected' : 'Central Database Active'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Multi-tenant relational schema ready for centralized multi-laptop demonstration.
            </p>
          </div>
        </div>

        <div className="text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200/70">
          <span>Target Platform: <strong>Supabase Cloud / PostgreSQL 15+</strong></span>
        </div>
      </div>

      {/* Tables Breakdown Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <h4 className="font-mono font-bold text-xs text-indigo-700 mb-1">public.profiles</h4>
          <p className="text-xs text-slate-500 leading-relaxed">
            Stores authenticated Citizens, Officers, and Admins. Restricts role to strictly 3 allowed roles.
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <h4 className="font-mono font-bold text-xs text-indigo-700 mb-1">public.grievances</h4>
          <p className="text-xs text-slate-500 leading-relaxed">
            Core complaints table. Starts empty. Tracks GPS coordinates, evidence URLs, SLA targets, and resolution proofs.
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <h4 className="font-mono font-bold text-xs text-indigo-700 mb-1">public.status_history</h4>
          <p className="text-xs text-slate-500 leading-relaxed">
            Immutable audit trail of every status transition with timestamp and officer/admin remarks.
          </p>
        </div>
      </div>

      {/* SQL Script View */}
      <div className="bg-slate-900 rounded-2xl overflow-hidden shadow-lg border border-slate-800">
        <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between bg-slate-950">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-emerald-400" />
            <span className="font-mono text-xs text-slate-300 font-semibold">
              supabase/schema.sql (PostgreSQL DDL)
            </span>
          </div>
          <button
            type="button"
            onClick={copyToClipboard}
            className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <pre className="p-5 text-xs font-mono text-emerald-400 overflow-x-auto leading-relaxed max-h-96">
          {schemaSql}
        </pre>
      </div>
    </div>
  );
};
