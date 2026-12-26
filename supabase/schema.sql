-- ============================================================
-- SMART CITIZEN GRIEVANCE PORTAL
-- Supabase PostgreSQL Relational Database Schema
-- Academic B.Tech Final Year Project
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Departments Table
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Categories Table (with SLA Turnaround in Days)
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  sla_days INTEGER NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Profiles Table (ONLY THREE ROLES: 'CITIZEN', 'OFFICER', 'ADMIN')
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  mobile TEXT,
  address TEXT,
  role TEXT NOT NULL CHECK (role IN ('CITIZEN', 'OFFICER', 'ADMIN')),
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Grievances Table (Starts completely EMPTY — NO dummy records!)
CREATE TABLE IF NOT EXISTS public.grievances (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tracking_id TEXT NOT NULL UNIQUE,
  citizen_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id),
  department_id UUID REFERENCES public.departments(id),
  description TEXT NOT NULL,
  location_address TEXT NOT NULL,
  ward_area TEXT NOT NULL,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  evidence_url TEXT,
  status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (
    status IN ('SUBMITTED', 'UNDER REVIEW', 'ASSIGNED', 'IN PROGRESS', 'RESOLVED', 'CLOSED')
  ),
  assigned_officer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  sla_due_at TIMESTAMPTZ NOT NULL,
  resolved_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  resolution_evidence_url TEXT,
  resolution_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Status History Table (Tracks real workflow progression)
CREATE TABLE IF NOT EXISTS public.status_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  grievance_id UUID NOT NULL REFERENCES public.grievances(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  changed_by_id UUID REFERENCES public.profiles(id),
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Remarks / Action Notes Table
CREATE TABLE IF NOT EXISTS public.remarks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  grievance_id UUID NOT NULL REFERENCES public.grievances(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id),
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL,
  remark_text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Feedback Table (Submitted by real Citizen after resolution, reviewed by Admin)
CREATE TABLE IF NOT EXISTS public.feedback (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  grievance_id UUID NOT NULL UNIQUE REFERENCES public.grievances(id) ON DELETE CASCADE,
  citizen_id UUID NOT NULL REFERENCES public.profiles(id),
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  review_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (review_status IN ('PENDING', 'VERIFIED', 'REOPENED')),
  reviewed_by UUID REFERENCES public.profiles(id),
  reviewed_at TIMESTAMPTZ,
  review_remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Migration safety for existing installations
ALTER TABLE public.feedback ADD COLUMN IF NOT EXISTS review_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (review_status IN ('PENDING', 'VERIFIED', 'REOPENED'));
ALTER TABLE public.feedback ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES public.profiles(id);
ALTER TABLE public.feedback ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE public.feedback ADD COLUMN IF NOT EXISTS review_remarks TEXT;

-- 8. Notifications Table
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  grievance_id UUID REFERENCES public.grievances(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Email OTPs Table (Secure hashed OTP storage for authentication)
CREATE TABLE IF NOT EXISTS public.email_otps (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER DEFAULT 0,
  used BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for high-performance multi-laptop queries
CREATE INDEX IF NOT EXISTS idx_grievances_tracking ON public.grievances(tracking_id);
CREATE INDEX IF NOT EXISTS idx_grievances_citizen ON public.grievances(citizen_id);
CREATE INDEX IF NOT EXISTS idx_grievances_assigned ON public.grievances(assigned_officer_id);
CREATE INDEX IF NOT EXISTS idx_grievances_status ON public.grievances(status);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_email_otps_email ON public.email_otps(email);
CREATE INDEX IF NOT EXISTS idx_email_otps_created ON public.email_otps(created_at);

-- ============================================================
-- Initial System Configuration: Five Primary Departments
-- Municipality (MUN), Education (EDU), Electricity (ELE), Water Supply (WAT), Public Works (PWD)
-- ============================================================

-- Safe migration for existing installations with legacy department codes
UPDATE public.departments SET code = 'PWD', name = 'Public Works', description = 'Road construction, government buildings, bridges, and public infrastructure works.' WHERE code = 'ROADS' AND NOT EXISTS (SELECT 1 FROM public.departments WHERE code = 'PWD');
UPDATE public.departments SET code = 'WAT', name = 'Water Supply', description = 'Drinking water pipelines, leakage, supply shortages, and water purification.' WHERE code = 'WATER' AND NOT EXISTS (SELECT 1 FROM public.departments WHERE code = 'WAT');
UPDATE public.departments SET code = 'ELE', name = 'Electricity', description = 'Power outages, street light failures, electrical transformers, and line hazards.' WHERE code = 'ELEC' AND NOT EXISTS (SELECT 1 FROM public.departments WHERE code = 'ELE');

-- Seed canonical five departments (reusing existing records and preventing duplicates)
INSERT INTO public.departments (name, code, description)
VALUES 
  ('Municipality', 'MUN', 'Garbage collection, public bins, street sweeping, dump clearing, and civic sanitation.'),
  ('Education', 'EDU', 'Government schools, educational institutions, admissions, and student welfare facilities.'),
  ('Electricity', 'ELE', 'Power outages, street light failures, electrical transformers, and line hazards.'),
  ('Water Supply', 'WAT', 'Drinking water pipelines, leakage, supply shortages, and water purification.'),
  ('Public Works', 'PWD', 'Road construction, government buildings, bridges, and public infrastructure works.')
ON CONFLICT (code) DO UPDATE SET 
  name = EXCLUDED.name,
  description = EXCLUDED.description;

-- Map Categories with SLA Turnaround Days & Department Associations
INSERT INTO public.categories (name, sla_days, description, department_id)
VALUES 
  ('Roads & Potholes', 7, 'Damaged road surfaces, dangerous potholes, uneven road tarring.', (SELECT id FROM public.departments WHERE code = 'PWD' LIMIT 1)),
  ('Sanitation & Garbage', 3, 'Accumulated waste, overflowing dumpsters, uncollected garbage.', (SELECT id FROM public.departments WHERE code = 'MUN' LIMIT 1)),
  ('Water Supply', 2, 'Contaminated water, low pressure, broken supply pipelines.', (SELECT id FROM public.departments WHERE code = 'WAT' LIMIT 1)),
  ('Drainage', 5, 'Clogged stormwater drains, stagnant sewage water, flooded streets.', (SELECT id FROM public.departments WHERE code = 'MUN' LIMIT 1)),
  ('Street Lights', 4, 'Non-functioning street lamps, dark neighborhood lanes, pole faults.', (SELECT id FROM public.departments WHERE code = 'ELE' LIMIT 1)),
  ('School Infrastructure & Facilities', 5, 'Damaged classrooms, benches, blackboard, or boundary walls.', (SELECT id FROM public.departments WHERE code = 'EDU' LIMIT 1)),
  ('Midday Meal & Drinking Water in Schools', 3, 'Quality of food, kitchen hygiene, and drinking water availability in schools.', (SELECT id FROM public.departments WHERE code = 'EDU' LIMIT 1))
ON CONFLICT (name) DO UPDATE SET 
  department_id = EXCLUDED.department_id,
  sla_days = EXCLUDED.sla_days,
  description = EXCLUDED.description;

-- 10. Department-Specific Grievance Counters Table (for Atomic Sequence Generation)
CREATE TABLE IF NOT EXISTS public.grievance_counters (
  department_code TEXT NOT NULL,
  year INTEGER NOT NULL,
  last_val INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (department_code, year)
);

-- Function to generate atomic sequential department tracking IDs
-- E.g., MUN-2026-00001, EDU-2026-00001, ELE-2026-00001, WAT-2026-00001, PWD-2026-00001
CREATE OR REPLACE FUNCTION public.next_grievance_id(dept_code TEXT, grv_year INTEGER)
RETURNS TEXT AS $$
DECLARE
  v_seq INTEGER;
BEGIN
  INSERT INTO public.grievance_counters (department_code, year, last_val)
  VALUES (UPPER(dept_code), grv_year, 1)
  ON CONFLICT (department_code, year)
  DO UPDATE SET last_val = public.grievance_counters.last_val + 1
  RETURNING last_val INTO v_seq;

  RETURN UPPER(dept_code) || '-' || grv_year || '-' || LPAD(v_seq::TEXT, 5, '0');
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- 11. Contact Messages Table (Completely separate from grievances)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'UNREAD' CHECK (status IN ('UNREAD', 'READ', 'RESOLVED')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_status ON public.contact_messages(status);
CREATE INDEX IF NOT EXISTS idx_contact_messages_created ON public.contact_messages(created_at DESC);

-- ============================================================
-- Safe Additive Account Status Columns on public.profiles
-- ============================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_email_verified BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'ACTIVE'
  CHECK (account_status IN ('PENDING_VERIFICATION', 'EMAIL_VERIFIED', 'ACTIVE', 'REJECTED', 'SUSPENDED'));
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS status_updated_at TIMESTAMPTZ;
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS status_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_profiles_account_status ON public.profiles(account_status);


