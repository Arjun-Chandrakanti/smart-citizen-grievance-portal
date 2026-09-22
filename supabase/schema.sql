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

-- 7. Feedback Table (Submitted by real Citizen after resolution)
CREATE TABLE IF NOT EXISTS public.feedback (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  grievance_id UUID NOT NULL UNIQUE REFERENCES public.grievances(id) ON DELETE CASCADE,
  citizen_id UUID NOT NULL REFERENCES public.profiles(id),
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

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
-- Initial System Configuration Only (NO dummy grievances or users!)
-- ============================================================

INSERT INTO public.departments (name, code, description)
VALUES 
  ('Roads & Infrastructure', 'ROADS', 'Road construction, pothole repairs, footpath maintenance, and road safety.'),
  ('Sanitation & Waste Management', 'SAN', 'Garbage collection, public bins, street sweeping, and dump clearing.'),
  ('Water Supply & Sewerage', 'WATER', 'Drinking water pipelines, leakage, supply shortages, and sewer pipelines.'),
  ('Drainage & Stormwater', 'DRAIN', 'Open storm drains, water-logging, blocked culverts, and canal overflow.'),
  ('Electrical & Street Lighting', 'ELEC', 'Street light failures, flickering lamps, exposed wires, and pole damages.')
ON CONFLICT (code) DO NOTHING;

-- Map Categories with SLA Turnaround Days
INSERT INTO public.categories (name, sla_days, description)
VALUES 
  ('Roads & Potholes', 7, 'Damaged road surfaces, dangerous potholes, uneven road tarring.'),
  ('Sanitation & Garbage', 3, 'Accumulated waste, overflowing dumpsters, uncollected garbage.'),
  ('Water Supply', 2, 'Contaminated water, low pressure, broken supply pipelines.'),
  ('Drainage', 5, 'Clogged stormwater drains, stagnant sewage water, flooded streets.'),
  ('Street Lights', 4, 'Non-functioning street lamps, dark neighborhood lanes, pole faults.')
ON CONFLICT (name) DO NOTHING;
