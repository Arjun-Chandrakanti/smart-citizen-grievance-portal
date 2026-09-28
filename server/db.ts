import crypto from 'crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { 
  UserProfile, 
  Department, 
  Category, 
  Grievance, 
  StatusHistoryItem, 
  RemarkItem, 
  GrievanceFeedback, 
  NotificationItem, 
  GrievanceStatus,
  UserRole,
  PublicStats,
  CitizenStats,
  OfficerStats,
  AdminStats
} from '../src/types.ts';
import {
  sendGrievanceSubmittedEmail,
  sendGrievanceAssignedEmail,
  sendGrievanceStatusEmail,
  sendGrievanceResolvedEmail
} from './services/email.ts';

export interface StoredProfile extends UserProfile {
  passwordHash: string;
  isEmailVerified?: boolean;
}

export interface EmailVerificationToken {
  id: string;
  userId: string;
  email: string;
  token: string;
  expiresAt: string;
  used: boolean;
  createdAt: string;
}

export interface RegistrationVerificationRecord {
  id: string;
  email: string;
  token: string;
  expiresAt: string;
  isVerified: boolean;
  verifiedAt?: string;
  used: boolean;
  createdAt: string;
}

export interface PasswordResetTokenRecord {
  id: string;
  email: string;
  token: string;
  code: string;
  expiresAt: string;
  used: boolean;
  createdAt: string;
}

// SLA Calculation Helper
export function computeSlaStatus(slaDueAtStr: string, currentStatus: GrievanceStatus): 'ON_TIME' | 'DUE_SOON' | 'OVERDUE' {
  if (currentStatus === 'RESOLVED' || currentStatus === 'CLOSED') {
    return 'ON_TIME';
  }
  const now = Date.now();
  const due = new Date(slaDueAtStr).getTime();
  const diffHours = (due - now) / (1000 * 60 * 60);

  if (diffHours < 0) {
    return 'OVERDUE';
  } else if (diffHours <= 24) {
    return 'DUE_SOON';
  }
  return 'ON_TIME';
}

// Tracking ID Generator (e.g., GRV-2026-52051)
export function generateTrackingId(): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `GRV-${year}-${rand}`;
}

const GRIEVANCE_SELECT = `
  *,
  citizen:profiles!grievances_citizen_id_fkey(full_name, mobile),
  category:categories(name, sla_days, department_id),
  department:departments(name, code),
  officer:profiles!grievances_assigned_officer_id_fkey(full_name)
`;

function mapGrievanceRow(row: any): Grievance {
  const slaStatus = computeSlaStatus(row.sla_due_at, row.status as GrievanceStatus);
  return {
    id: row.id,
    trackingId: row.tracking_id,
    citizenId: row.citizen_id,
    citizenName: row.citizen?.full_name || 'Citizen',
    citizenMobile: row.citizen?.mobile || undefined,
    categoryId: row.category_id,
    categoryName: row.category?.name || 'General',
    departmentId: row.department_id || row.category?.department_id || undefined,
    departmentName: row.department?.name || undefined,
    description: row.description,
    locationAddress: row.location_address,
    wardArea: row.ward_area,
    latitude: row.latitude != null ? Number(row.latitude) : undefined,
    longitude: row.longitude != null ? Number(row.longitude) : undefined,
    evidenceUrl: row.evidence_url || undefined,
    status: row.status as GrievanceStatus,
    assignedOfficerId: row.assigned_officer_id || undefined,
    assignedOfficerName: row.officer?.full_name || undefined,
    slaDueAt: row.sla_due_at,
    slaStatus,
    resolvedAt: row.resolved_at || undefined,
    closedAt: row.closed_at || undefined,
    resolutionEvidenceUrl: row.resolution_evidence_url || undefined,
    resolutionNotes: row.resolution_notes || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapProfileRow(row: any): StoredProfile {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    fullName: row.full_name,
    mobile: row.mobile || undefined,
    address: row.address || undefined,
    role: row.role as UserRole,
    departmentId: row.department_id || undefined,
    departmentName: row.department?.name || undefined,
    isActive: row.is_active ?? true,
    isEmailVerified: row.is_email_verified ?? (row.is_active ?? true),
    createdAt: row.created_at
  };
}

function mapDepartmentRow(row: any): Department {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    description: row.description || undefined,
    createdAt: row.created_at
  };
}

function mapCategoryRow(row: any): Category {
  return {
    id: row.id,
    name: row.name,
    departmentId: row.department_id || undefined,
    departmentName: row.department?.name || undefined,
    slaDays: row.sla_days,
    description: row.description || undefined,
    createdAt: row.created_at
  };
}

function mapStatusHistoryRow(row: any): StatusHistoryItem {
  return {
    id: row.id,
    grievanceId: row.grievance_id,
    status: row.status as GrievanceStatus,
    changedById: row.changed_by_id || undefined,
    changedByName: row.changed_by?.full_name || undefined,
    changedByRole: row.changed_by?.role as UserRole | undefined,
    remarks: row.remarks || undefined,
    createdAt: row.created_at,
    date: row.created_at
  };
}

function mapRemarkRow(row: any): RemarkItem {
  return {
    id: row.id,
    grievanceId: row.grievance_id,
    authorId: row.author_id,
    authorName: row.author_name,
    authorRole: row.author_role as UserRole,
    remarkText: row.remark_text,
    createdAt: row.created_at
  };
}

function mapFeedbackRow(row: any): GrievanceFeedback {
  return {
    id: row.id,
    grievanceId: row.grievance_id,
    citizenId: row.citizen_id,
    rating: row.rating,
    comment: row.comment || undefined,
    createdAt: row.created_at
  };
}

function mapNotificationRow(row: any): NotificationItem {
  return {
    id: row.id,
    userId: row.user_id,
    grievanceId: row.grievance_id || undefined,
    trackingId: row.grievance?.tracking_id || undefined,
    title: row.title,
    message: row.message,
    isRead: row.is_read,
    createdAt: row.created_at
  };
}

function computePasswordHash(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

export interface PendingRegistration {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  mobile: string;
  address?: string;
  token: string;
  expiresAt: string;
  createdAt: string;
}

class CentralizedDatabase {
  private supabase: SupabaseClient | null = null;
  public isSupabaseConnected = false;

  // In-memory data store for standalone/preview operation
  private memProfiles = new Map<string, StoredProfile>();
  private memPendingRegistrations = new Map<string, PendingRegistration>();
  private memDepartments = new Map<string, Department>();
  private memCategories = new Map<string, Category>();
  private memGrievances = new Map<string, Grievance>();
  private memStatusHistory = new Map<string, StatusHistoryItem[]>();
  private memRemarks = new Map<string, RemarkItem[]>();
  private memFeedback = new Map<string, GrievanceFeedback>();
  private memNotifications: NotificationItem[] = [];
  private memVerificationTokens: EmailVerificationToken[] = [];
  private memPasswordResetTokens: PasswordResetTokenRecord[] = [];
  private memRegistrationVerifications = new Map<string, RegistrationVerificationRecord>();

  constructor() {
    this.seedInMemoryStore();

    const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

    if (supabaseUrl && supabaseKey) {
      try {
        this.supabase = createClient(supabaseUrl, supabaseKey, {
          auth: {
            persistSession: false,
            autoRefreshToken: false
          }
        });
        this.isSupabaseConnected = true;
        console.log('✅ Supabase client initialized.');
      } catch (err: any) {
        console.warn('⚠️ Supabase client initialization failed; using in-memory store:', err.message);
        this.isSupabaseConnected = false;
      }
    } else {
      console.log('ℹ️ Supabase environment variables not found; running with standalone in-memory database.');
      this.isSupabaseConnected = false;
    }
  }

  private seedInMemoryStore() {
    // 1. Departments
    const deptRoads: Department = {
      id: '11111111-1111-1111-1111-111111111111',
      name: 'Roads & Infrastructure',
      code: 'ROADS',
      description: 'Road construction, pothole repairs, footpath maintenance, and road safety.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const deptSan: Department = {
      id: '22222222-2222-2222-2222-222222222222',
      name: 'Sanitation & Waste Management',
      code: 'SAN',
      description: 'Garbage collection, public bins, street sweeping, and dump clearing.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const deptWater: Department = {
      id: '33333333-3333-3333-3333-333333333333',
      name: 'Water Supply & Sewerage',
      code: 'WATER',
      description: 'Drinking water pipelines, leakage, supply shortages, and sewer pipelines.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const deptDrain: Department = {
      id: '44444444-4444-4444-4444-444444444444',
      name: 'Drainage & Stormwater',
      code: 'DRAIN',
      description: 'Open storm drains, water-logging, blocked culverts, and canal overflow.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const deptElec: Department = {
      id: '55555555-5555-5555-5555-555555555555',
      name: 'Electrical & Street Lighting',
      code: 'ELEC',
      description: 'Street light failures, flickering lamps, exposed wires, and pole damages.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };

    [deptRoads, deptSan, deptWater, deptDrain, deptElec].forEach(d => this.memDepartments.set(d.id, d));

    // 2. Categories
    const catRoads: Category = {
      id: 'c1111111-1111-1111-1111-111111111111',
      name: 'Roads & Potholes',
      departmentId: deptRoads.id,
      departmentName: deptRoads.name,
      slaDays: 7,
      description: 'Damaged road surfaces, dangerous potholes, uneven road tarring.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const catSan: Category = {
      id: 'c2222222-2222-2222-2222-222222222222',
      name: 'Sanitation & Garbage',
      departmentId: deptSan.id,
      departmentName: deptSan.name,
      slaDays: 3,
      description: 'Accumulated waste, overflowing dumpsters, uncollected garbage.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const catWater: Category = {
      id: 'c3333333-3333-3333-3333-333333333333',
      name: 'Water Supply',
      departmentId: deptWater.id,
      departmentName: deptWater.name,
      slaDays: 2,
      description: 'Contaminated water, low pressure, broken supply pipelines.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const catDrain: Category = {
      id: 'c4444444-4444-4444-4444-444444444444',
      name: 'Drainage',
      departmentId: deptDrain.id,
      departmentName: deptDrain.name,
      slaDays: 5,
      description: 'Clogged stormwater drains, stagnant sewage water, flooded streets.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const catElec: Category = {
      id: 'c5555555-5555-5555-5555-555555555555',
      name: 'Street Lights',
      departmentId: deptElec.id,
      departmentName: deptElec.name,
      slaDays: 4,
      description: 'Non-functioning street lamps, dark neighborhood lanes, pole faults.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };

    [catRoads, catSan, catWater, catDrain, catElec].forEach(c => this.memCategories.set(c.id, c));

    // 3. User Profiles
    const defaultPasswordHash = computePasswordHash('15042006');

    const adminUser: StoredProfile = {
      id: 'a0000000-0000-0000-0000-000000000001',
      email: '239x1a0551@gmail.com',
      passwordHash: defaultPasswordHash,
      fullName: 'Central Administrator',
      mobile: '9876543210',
      role: 'ADMIN',
      isActive: true,
      isEmailVerified: true,
      createdAt: '2026-01-01T00:00:00.000Z'
    };

    const officerUser: StoredProfile = {
      id: 'a0000000-0000-0000-0000-000000000002',
      email: 'chandrakantiarjun1@gmail.com',
      passwordHash: defaultPasswordHash,
      fullName: 'Rajesh Sharma',
      mobile: '9876543211',
      role: 'OFFICER',
      departmentId: deptRoads.id,
      departmentName: deptRoads.name,
      isActive: true,
      isEmailVerified: true,
      createdAt: '2026-01-01T00:00:00.000Z'
    };

    // Alias for legacy officer spelling
    const officerAliasUser: StoredProfile = {
      id: 'a0000000-0000-0000-0000-000000000008',
      email: 'chandrkantiarjun1@gmail.com',
      passwordHash: defaultPasswordHash,
      fullName: 'Rajesh Sharma',
      mobile: '9876543211',
      role: 'OFFICER',
      departmentId: deptRoads.id,
      departmentName: deptRoads.name,
      isActive: true,
      isEmailVerified: true,
      createdAt: '2026-01-01T00:00:00.000Z'
    };

    const citizenUser: StoredProfile = {
      id: 'a0000000-0000-0000-0000-000000000003',
      email: 'citizen.demo@example.com',
      passwordHash: defaultPasswordHash,
      fullName: 'Ramesh Kumar (Demo)',
      mobile: '9876543212',
      address: 'Flat 302, Green Valley Apartments, Ward 14',
      role: 'CITIZEN',
      isActive: true,
      isEmailVerified: true,
      createdAt: '2026-01-01T00:00:00.000Z'
    };

    [adminUser, officerUser, officerAliasUser, citizenUser].forEach(p => this.memProfiles.set(p.id, p));

    // 4. Sample Grievances
    const now = Date.now();
    const grv1Id = 'g0000000-0000-0000-0000-000000000001';
    const grv1SlaDue = new Date(now + 5 * 24 * 3600 * 1000).toISOString();
    const grv1: Grievance = {
      id: grv1Id,
      trackingId: 'GRV-2026-52051',
      citizenId: citizenUser.id,
      citizenName: citizenUser.fullName,
      citizenMobile: citizenUser.mobile,
      categoryId: catRoads.id,
      categoryName: catRoads.name,
      departmentId: deptRoads.id,
      departmentName: deptRoads.name,
      description: 'Dangerous deep pothole on Main Market Road causing traffic hazard and severe vehicle damage near Metro Pillar 42.',
      locationAddress: 'Main Market Road, Near Metro Pillar 42',
      wardArea: 'Ward 14 - Central',
      latitude: 17.385044,
      longitude: 78.486671,
      status: 'ASSIGNED',
      assignedOfficerId: officerUser.id,
      assignedOfficerName: officerUser.fullName,
      slaDueAt: grv1SlaDue,
      slaStatus: 'ON_TIME',
      createdAt: new Date(now - 2 * 24 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now - 1 * 24 * 3600 * 1000).toISOString()
    };

    const grv2Id = 'g0000000-0000-0000-0000-000000000002';
    const grv2SlaDue = new Date(now - 1 * 24 * 3600 * 1000).toISOString();
    const grv2: Grievance = {
      id: grv2Id,
      trackingId: 'GRV-2026-48192',
      citizenId: citizenUser.id,
      citizenName: citizenUser.fullName,
      citizenMobile: citizenUser.mobile,
      categoryId: catSan.id,
      categoryName: catSan.name,
      departmentId: deptSan.id,
      departmentName: deptSan.name,
      description: 'Overflowing community garbage dumpster near municipal park corner not cleared for three days.',
      locationAddress: 'Corner of 4th Cross, Green Park Extension',
      wardArea: 'Ward 7 - West',
      latitude: 17.4065,
      longitude: 78.4772,
      status: 'RESOLVED',
      assignedOfficerId: officerUser.id,
      assignedOfficerName: officerUser.fullName,
      slaDueAt: grv2SlaDue,
      slaStatus: 'ON_TIME',
      resolvedAt: new Date(now - 1 * 24 * 3600 * 1000).toISOString(),
      resolutionNotes: 'Sanitation crew dispatched; dumpster cleared and disinfectant spray applied.',
      createdAt: new Date(now - 3 * 24 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now - 1 * 24 * 3600 * 1000).toISOString()
    };

    const grv3Id = 'g0000000-0000-0000-0000-000000000003';
    const grv3SlaDue = new Date(now + 1 * 24 * 3600 * 1000).toISOString();
    const grv3: Grievance = {
      id: grv3Id,
      trackingId: 'GRV-2026-31904',
      citizenId: citizenUser.id,
      citizenName: citizenUser.fullName,
      citizenMobile: citizenUser.mobile,
      categoryId: catWater.id,
      categoryName: catWater.name,
      departmentId: deptWater.id,
      departmentName: deptWater.name,
      description: 'Low water pressure and muddy water supply reported in Sector 3 pipelines since yesterday.',
      locationAddress: 'Lane 5, Sector 3, Shanti Nagar',
      wardArea: 'Ward 3 - North',
      latitude: 17.4401,
      longitude: 78.3489,
      status: 'IN PROGRESS',
      assignedOfficerId: officerUser.id,
      assignedOfficerName: officerUser.fullName,
      slaDueAt: grv3SlaDue,
      slaStatus: 'DUE_SOON',
      createdAt: new Date(now - 1 * 24 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now - 4 * 3600 * 1000).toISOString()
    };

    const grv4Id = 'g0000000-0000-0000-0000-000000000004';
    const grv4SlaDue = new Date(now + 3 * 24 * 3600 * 1000).toISOString();
    const grv4: Grievance = {
      id: grv4Id,
      trackingId: 'GRV-2026-10294',
      citizenId: citizenUser.id,
      citizenName: citizenUser.fullName,
      citizenMobile: citizenUser.mobile,
      categoryId: catElec.id,
      categoryName: catElec.name,
      departmentId: deptElec.id,
      departmentName: deptElec.name,
      description: 'Three consecutive street lights not functioning on Outer Ring Link Road, leading to severe night darkness.',
      locationAddress: 'Outer Ring Link Road, near Overbridge',
      wardArea: 'Ward 12 - South',
      latitude: 17.3616,
      longitude: 78.4747,
      status: 'SUBMITTED',
      slaDueAt: grv4SlaDue,
      slaStatus: 'ON_TIME',
      createdAt: new Date(now - 12 * 3600 * 1000).toISOString(),
      updatedAt: new Date(now - 12 * 3600 * 1000).toISOString()
    };

    [grv1, grv2, grv3, grv4].forEach(g => this.memGrievances.set(g.id, g));

    // Status history
    this.memStatusHistory.set(grv1Id, [
      { id: crypto.randomUUID(), grievanceId: grv1Id, status: 'SUBMITTED', remarks: 'Grievance lodged by citizen.', createdAt: grv1.createdAt, date: grv1.createdAt },
      { id: crypto.randomUUID(), grievanceId: grv1Id, status: 'ASSIGNED', changedById: adminUser.id, changedByName: adminUser.fullName, changedByRole: 'ADMIN', remarks: 'Assigned to field officer for road inspection.', createdAt: grv1.updatedAt!, date: grv1.updatedAt! }
    ]);

    this.memStatusHistory.set(grv2Id, [
      { id: crypto.randomUUID(), grievanceId: grv2Id, status: 'SUBMITTED', remarks: 'Grievance lodged by citizen.', createdAt: grv2.createdAt, date: grv2.createdAt },
      { id: crypto.randomUUID(), grievanceId: grv2Id, status: 'ASSIGNED', changedById: adminUser.id, changedByName: adminUser.fullName, changedByRole: 'ADMIN', remarks: 'Assigned to sanitation zone supervisor.', createdAt: new Date(now - 2 * 24 * 3600 * 1000).toISOString(), date: new Date(now - 2 * 24 * 3600 * 1000).toISOString() },
      { id: crypto.randomUUID(), grievanceId: grv2Id, status: 'IN PROGRESS', changedById: officerUser.id, changedByName: officerUser.fullName, changedByRole: 'OFFICER', remarks: 'Sanitation truck and team deployed.', createdAt: new Date(now - 36 * 3600 * 1000).toISOString(), date: new Date(now - 36 * 3600 * 1000).toISOString() },
      { id: crypto.randomUUID(), grievanceId: grv2Id, status: 'RESOLVED', changedById: officerUser.id, changedByName: officerUser.fullName, changedByRole: 'OFFICER', remarks: grv2.resolutionNotes, createdAt: grv2.resolvedAt!, date: grv2.resolvedAt! }
    ]);

    // Remarks
    this.memRemarks.set(grv1Id, [
      { id: crypto.randomUUID(), grievanceId: grv1Id, authorId: officerUser.id, authorName: officerUser.fullName, authorRole: 'OFFICER', remarkText: 'Initial road survey completed. Material requested for asphalt patch repairs.', createdAt: grv1.updatedAt! }
    ]);

    // Feedback
    const fb2: GrievanceFeedback = {
      id: crypto.randomUUID(),
      grievanceId: grv2Id,
      citizenId: citizenUser.id,
      rating: 5,
      comment: 'Very quick response by the municipal team. Dumpster is clean now.',
      createdAt: grv2.resolvedAt!
    };
    this.memFeedback.set(grv2Id, fb2);

    // Notifications
    this.memNotifications = [
      {
        id: crypto.randomUUID(),
        userId: citizenUser.id,
        grievanceId: grv1Id,
        trackingId: grv1.trackingId,
        title: 'Grievance Assigned',
        message: `Your grievance ${grv1.trackingId} has been assigned to Rajesh Sharma.`,
        isRead: false,
        createdAt: grv1.updatedAt!
      },
      {
        id: crypto.randomUUID(),
        userId: citizenUser.id,
        grievanceId: grv2Id,
        trackingId: grv2.trackingId,
        title: 'Grievance Resolved',
        message: `Your grievance ${grv2.trackingId} has been marked as Resolved. Please provide your feedback.`,
        isRead: true,
        createdAt: grv2.resolvedAt!
      },
      {
        id: crypto.randomUUID(),
        userId: officerUser.id,
        grievanceId: grv1Id,
        trackingId: grv1.trackingId,
        title: 'New Grievance Assigned',
        message: `You have been assigned grievance ${grv1.trackingId} in ${deptRoads.name}.`,
        isRead: false,
        createdAt: grv1.updatedAt!
      }
    ];
  }

  public getSupabaseClient(): SupabaseClient | null {
    return this.supabase;
  }

  // ==========================================
  // 1. PROFILES (Citizen, Officer, Admin)
  // ==========================================

  public async findProfileByEmail(email: string): Promise<StoredProfile | null> {
    const cleanEmail = email.trim().toLowerCase();

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('profiles')
          .select('*, department:departments(name, code)')
          .ilike('email', cleanEmail)
          .maybeSingle();

        if (!error && data) {
          const profile = mapProfileRow(data);
          this.memProfiles.set(profile.id, profile);
          return profile;
        }
      } catch {}
    }

    for (const p of this.memProfiles.values()) {
      if (p.email.toLowerCase() === cleanEmail) {
        return p;
      }
    }
    return null;
  }

  public async findProfileById(id: string): Promise<StoredProfile | null> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('profiles')
          .select('*, department:departments(name, code)')
          .eq('id', id)
          .maybeSingle();

        if (!error && data) {
          const profile = mapProfileRow(data);
          this.memProfiles.set(profile.id, profile);
          return profile;
        }
      } catch {}
    }

    return this.memProfiles.get(id) || null;
  }

  public async getProfilesByRole(role: UserRole): Promise<StoredProfile[]> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        let query = this.supabase
          .from('profiles')
          .select('*, department:departments(name, code)')
          .eq('role', role);

        if (role === 'OFFICER') {
          query = query.ilike('email', 'chandrakantiarjun1@gmail.com');
        }

        const { data, error } = await query.order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
          const profiles = data.map(mapProfileRow).map(p => {
            if (p.role === 'OFFICER') {
              return { ...p, fullName: 'Rajesh Sharma' };
            }
            return p;
          });
          profiles.forEach(p => this.memProfiles.set(p.id, p));
          return profiles;
        }
      } catch {}
    }

    if (role === 'OFFICER') {
      const officer = Array.from(this.memProfiles.values())
        .find(p => p.role === 'OFFICER' && p.email.toLowerCase() === 'chandrakantiarjun1@gmail.com');
      if (officer) {
        return [{ ...officer, fullName: 'Rajesh Sharma' }];
      }
    }

    return Array.from(this.memProfiles.values())
      .filter(p => p.role === role)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public async createProfile(profile: StoredProfile): Promise<StoredProfile> {
    const id = profile.id || crypto.randomUUID();
    const created: StoredProfile = {
      ...profile,
      id,
      email: profile.email.toLowerCase().trim(),
      fullName: profile.fullName.trim(),
      isActive: profile.isActive ?? false,
      isEmailVerified: profile.isEmailVerified ?? false,
      createdAt: profile.createdAt || new Date().toISOString()
    };

    if (created.departmentId && !created.departmentName) {
      const dept = this.memDepartments.get(created.departmentId);
      if (dept) created.departmentName = dept.name;
    }

    this.memProfiles.set(created.id, created);

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('profiles')
          .insert({
            id: created.id,
            email: created.email,
            password_hash: created.passwordHash,
            full_name: created.fullName,
            mobile: created.mobile || null,
            address: created.address || null,
            role: created.role,
            department_id: created.departmentId || null,
            is_active: created.isActive
          })
          .select('*, department:departments(name, code)')
          .single();

        if (!error && data) {
          const mapped = mapProfileRow(data);
          // Preserve memory flags if Supabase schema doesn't have is_email_verified column yet
          mapped.isEmailVerified = created.isEmailVerified;
          mapped.isActive = created.isActive;
          this.memProfiles.set(mapped.id, mapped);
          return mapped;
        }
      } catch (err: any) {
        console.warn('[DB] Supabase profile insert notice, using in-memory store:', err.message);
      }
    }

    return created;
  }

  public async countProfiles(role?: UserRole): Promise<number> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        let query = this.supabase.from('profiles').select('*', { count: 'exact', head: true });
        if (role) query = query.eq('role', role);
        const { count, error } = await query;
        if (!error && count != null) return count;
      } catch {}
    }

    if (role) {
      return Array.from(this.memProfiles.values()).filter(p => p.role === role).length;
    }
    return this.memProfiles.size;
  }

  // ==========================================
  // 2. DEPARTMENTS
  // ==========================================

  public async getDepartments(): Promise<Department[]> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('departments')
          .select('*')
          .order('name', { ascending: true });

        if (!error && data && data.length > 0) {
          const depts = data.map(mapDepartmentRow);
          depts.forEach(d => this.memDepartments.set(d.id, d));
          return depts;
        }
      } catch {}
    }

    return Array.from(this.memDepartments.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  public async findDepartmentById(id: string): Promise<Department | null> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('departments')
          .select('*')
          .eq('id', id)
          .maybeSingle();

        if (!error && data) {
          const dept = mapDepartmentRow(data);
          this.memDepartments.set(dept.id, dept);
          return dept;
        }
      } catch {}
    }

    return this.memDepartments.get(id) || null;
  }

  public async createDepartment(dept: Omit<Department, 'id'>): Promise<Department> {
    const id = crypto.randomUUID();
    const created: Department = {
      id,
      name: dept.name.trim(),
      code: dept.code.trim().toUpperCase(),
      description: dept.description?.trim(),
      createdAt: dept.createdAt || new Date().toISOString()
    };

    this.memDepartments.set(created.id, created);

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('departments')
          .insert({
            id: created.id,
            name: created.name,
            code: created.code,
            description: created.description || null
          })
          .select('*')
          .single();

        if (!error && data) {
          const mapped = mapDepartmentRow(data);
          this.memDepartments.set(mapped.id, mapped);
          return mapped;
        }
      } catch (err: any) {
        console.warn('[DB] Supabase department insert notice:', err.message);
      }
    }

    return created;
  }

  // ==========================================
  // 3. CATEGORIES
  // ==========================================

  public async getCategories(): Promise<Category[]> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('categories')
          .select('*, department:departments(name)')
          .order('name', { ascending: true });

        if (!error && data && data.length > 0) {
          const cats = data.map(mapCategoryRow);
          cats.forEach(c => this.memCategories.set(c.id, c));
          return cats;
        }
      } catch {}
    }

    return Array.from(this.memCategories.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  public async findCategoryById(id: string): Promise<Category | null> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('categories')
          .select('*, department:departments(name)')
          .eq('id', id)
          .maybeSingle();

        if (!error && data) {
          const cat = mapCategoryRow(data);
          this.memCategories.set(cat.id, cat);
          return cat;
        }
      } catch {}
    }

    return this.memCategories.get(id) || null;
  }

  public async createCategory(cat: { name: string; departmentId?: string; departmentName?: string; slaDays: number; description?: string }): Promise<Category> {
    const id = crypto.randomUUID();
    let departmentName: string | undefined = cat.departmentName;
    if (cat.departmentId && !departmentName) {
      const dept = this.memDepartments.get(cat.departmentId);
      if (dept) departmentName = dept.name;
    }

    const created: Category = {
      id,
      name: cat.name.trim(),
      departmentId: cat.departmentId,
      departmentName,
      slaDays: cat.slaDays,
      description: cat.description?.trim(),
      createdAt: new Date().toISOString()
    };

    this.memCategories.set(created.id, created);

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('categories')
          .insert({
            id: created.id,
            name: created.name,
            department_id: created.departmentId || null,
            sla_days: created.slaDays,
            description: created.description || null
          })
          .select('*, department:departments(name)')
          .single();

        if (!error && data) {
          const mapped = mapCategoryRow(data);
          this.memCategories.set(mapped.id, mapped);
          return mapped;
        }
      } catch (err: any) {
        console.warn('[DB] Supabase category insert notice:', err.message);
      }
    }

    return created;
  }

  public async updateCategorySla(id: string, slaDays: number): Promise<Category | null> {
    const existing = this.memCategories.get(id);
    if (existing) {
      existing.slaDays = slaDays;
      this.memCategories.set(id, existing);
    }

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('categories')
          .update({ sla_days: slaDays })
          .eq('id', id)
          .select('*, department:departments(name)')
          .single();

        if (!error && data) {
          const mapped = mapCategoryRow(data);
          this.memCategories.set(mapped.id, mapped);
          return mapped;
        }
      } catch {}
    }

    return existing || null;
  }

  // ==========================================
  // 4. GRIEVANCES
  // ==========================================

  public async getAllGrievances(filters?: { status?: string; categoryId?: string; departmentId?: string; search?: string }): Promise<Grievance[]> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        let query = this.supabase
          .from('grievances')
          .select(GRIEVANCE_SELECT)
          .order('created_at', { ascending: false });

        if (filters?.status && filters.status !== 'ALL') {
          query = query.eq('status', filters.status);
        }
        if (filters?.categoryId) {
          query = query.eq('category_id', filters.categoryId);
        }
        if (filters?.departmentId) {
          query = query.eq('department_id', filters.departmentId);
        }

        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          let list = data.map(mapGrievanceRow);
          if (filters?.search) {
            const s = filters.search.toLowerCase();
            list = list.filter(g =>
              g.trackingId.toLowerCase().includes(s) ||
              g.description.toLowerCase().includes(s) ||
              g.locationAddress.toLowerCase().includes(s) ||
              g.wardArea.toLowerCase().includes(s) ||
              (g.citizenName && g.citizenName.toLowerCase().includes(s))
            );
          }
          list.forEach(g => this.memGrievances.set(g.id, g));
          return list;
        }
      } catch {}
    }

    let result = Array.from(this.memGrievances.values());

    if (filters?.status && filters.status !== 'ALL') {
      result = result.filter(g => g.status === filters.status);
    }
    if (filters?.categoryId) {
      result = result.filter(g => g.categoryId === filters.categoryId);
    }
    if (filters?.departmentId) {
      result = result.filter(g => g.departmentId === filters.departmentId);
    }
    if (filters?.search) {
      const s = filters.search.toLowerCase();
      result = result.filter(g =>
        g.trackingId.toLowerCase().includes(s) ||
        g.description.toLowerCase().includes(s) ||
        g.locationAddress.toLowerCase().includes(s) ||
        g.wardArea.toLowerCase().includes(s) ||
        (g.citizenName && g.citizenName.toLowerCase().includes(s))
      );
    }

    return result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public async findGrievanceById(id: string): Promise<Grievance | null> {
    let grievance: Grievance | null = null;

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('grievances')
          .select(GRIEVANCE_SELECT)
          .eq('id', id)
          .maybeSingle();

        if (!error && data) {
          grievance = mapGrievanceRow(data);
        }
      } catch {}
    }

    if (!grievance) {
      grievance = this.memGrievances.get(id) || null;
    }

    if (grievance) {
      grievance.statusHistory = await this.getStatusHistory(grievance.id);
      grievance.remarks = await this.getRemarks(grievance.id);
      grievance.feedback = await this.getGrievanceFeedback(grievance.id);
    }

    return grievance;
  }

  public async findGrievanceByTrackingId(trackingId: string): Promise<Grievance | null> {
    const cleanId = trackingId.trim().toUpperCase();
    let grievance: Grievance | null = null;

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('grievances')
          .select(GRIEVANCE_SELECT)
          .eq('tracking_id', cleanId)
          .maybeSingle();

        if (!error && data) {
          grievance = mapGrievanceRow(data);
        }
      } catch {}
    }

    if (!grievance) {
      for (const g of this.memGrievances.values()) {
        if (g.trackingId.toUpperCase() === cleanId) {
          grievance = g;
          break;
        }
      }
    }

    if (grievance) {
      grievance.statusHistory = await this.getStatusHistory(grievance.id);
      grievance.remarks = await this.getRemarks(grievance.id);
      grievance.feedback = await this.getGrievanceFeedback(grievance.id);
    }

    return grievance;
  }

  public async getCitizenGrievances(citizenId: string): Promise<Grievance[]> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('grievances')
          .select(GRIEVANCE_SELECT)
          .eq('citizen_id', citizenId)
          .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
          const list = data.map(mapGrievanceRow);
          list.forEach(g => this.memGrievances.set(g.id, g));
          return list;
        }
      } catch {}
    }

    return Array.from(this.memGrievances.values())
      .filter(g => g.citizenId === citizenId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public async getOfficerGrievances(officerId: string): Promise<Grievance[]> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('grievances')
          .select(GRIEVANCE_SELECT)
          .eq('assigned_officer_id', officerId)
          .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
          const list = data.map(mapGrievanceRow);
          list.forEach(g => this.memGrievances.set(g.id, g));
          return list;
        }
      } catch {}
    }

    return Array.from(this.memGrievances.values())
      .filter(g => g.assignedOfficerId === officerId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public async createGrievance(params: {
    citizenId: string;
    categoryId: string;
    description: string;
    locationAddress: string;
    wardArea: string;
    latitude?: number;
    longitude?: number;
    evidenceUrl?: string;
  }): Promise<Grievance> {
    const category = await this.findCategoryById(params.categoryId);
    if (!category) throw new Error('Selected category not found.');

    const citizen = await this.findProfileById(params.citizenId);
    if (!citizen) throw new Error('Citizen user not found.');

    const departmentId = category.departmentId;
    const departmentName = category.departmentName || (departmentId ? (await this.findDepartmentById(departmentId))?.name : undefined);

    const trackingId = generateTrackingId();
    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const slaDueAt = new Date(Date.now() + (category.slaDays || 5) * 24 * 3600 * 1000).toISOString();

    const created: Grievance = {
      id,
      trackingId,
      citizenId: citizen.id,
      citizenName: citizen.fullName,
      citizenMobile: citizen.mobile,
      categoryId: category.id,
      categoryName: category.name,
      departmentId,
      departmentName,
      description: params.description,
      locationAddress: params.locationAddress,
      wardArea: params.wardArea,
      latitude: params.latitude,
      longitude: params.longitude,
      evidenceUrl: params.evidenceUrl,
      status: 'SUBMITTED',
      slaDueAt,
      slaStatus: computeSlaStatus(slaDueAt, 'SUBMITTED'),
      createdAt: nowIso,
      updatedAt: nowIso
    };

    this.memGrievances.set(id, created);

    // Add initial status history
    await this.createStatusHistory({
      grievanceId: id,
      status: 'SUBMITTED',
      changedById: citizen.id,
      remarks: 'Grievance lodged by citizen via portal.'
    });

    // Notify citizen
    await this.createNotification({
      userId: citizen.id,
      grievanceId: id,
      title: 'Grievance Lodged Successfully',
      message: `Your complaint ${trackingId} has been registered with SLA target ${new Date(slaDueAt).toLocaleDateString()}.`
    });

    // Notify administrators
    const admins = await this.getProfilesByRole('ADMIN');
    for (const admin of admins) {
      await this.createNotification({
        userId: admin.id,
        grievanceId: id,
        title: 'New Civic Grievance Submitted',
        message: `Grievance ${trackingId} in ${category.name} (${params.wardArea}) requires officer assignment.`
      });
    }

    // Attempt Supabase insert
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('grievances')
          .insert({
            id,
            tracking_id: trackingId,
            citizen_id: citizen.id,
            category_id: category.id,
            department_id: departmentId || null,
            description: params.description,
            location_address: params.locationAddress,
            ward_area: params.wardArea,
            latitude: params.latitude || null,
            longitude: params.longitude || null,
            evidence_url: params.evidenceUrl || null,
            status: 'SUBMITTED',
            sla_due_at: slaDueAt
          })
          .select(GRIEVANCE_SELECT)
          .single();

        if (!error && data) {
          const mapped = mapGrievanceRow(data);
          this.memGrievances.set(mapped.id, mapped);
        }
      } catch (err: any) {
        console.warn('[DB] Supabase grievance insert warning:', err.message);
      }
    }

    // Send email notification non-blocking
    sendGrievanceSubmittedEmail({
      citizenEmail: citizen.email,
      citizenName: citizen.fullName,
      trackingId,
      categoryName: category.name,
      departmentName: departmentName || undefined,
      wardArea: params.wardArea,
      submissionDate: nowIso
    }).catch(() => {});

    return created;
  }

  public async assignOfficer(grievanceId: string, officerId: string, assignedById: string, remarks?: string): Promise<Grievance | null> {
    const grievance = await this.findGrievanceById(grievanceId);
    if (!grievance) throw new Error('Grievance not found');

    const officer = await this.findProfileById(officerId);
    if (!officer) throw new Error('Officer not found');

    const nowIso = new Date().toISOString();
    grievance.assignedOfficerId = officer.id;
    grievance.assignedOfficerName = officer.fullName;
    grievance.status = 'ASSIGNED';
    grievance.updatedAt = nowIso;
    grievance.slaStatus = computeSlaStatus(grievance.slaDueAt, 'ASSIGNED');

    this.memGrievances.set(grievanceId, grievance);

    await this.createStatusHistory({
      grievanceId,
      status: 'ASSIGNED',
      changedById: assignedById,
      remarks: remarks || `Assigned to ${officer.fullName}.`
    });

    await this.createNotification({
      userId: officer.id,
      grievanceId,
      title: 'New Grievance Assigned',
      message: `You have been assigned grievance ${grievance.trackingId} in ${grievance.categoryName}.`
    });

    await this.createNotification({
      userId: grievance.citizenId,
      grievanceId,
      title: 'Grievance Assigned to Officer',
      message: `Your complaint ${grievance.trackingId} has been assigned to Officer ${officer.fullName} for resolution.`
    });

    if (this.supabase && this.isSupabaseConnected) {
      try {
        await this.supabase
          .from('grievances')
          .update({
            assigned_officer_id: officer.id,
            status: 'ASSIGNED',
            updated_at: nowIso
          })
          .eq('id', grievanceId);
      } catch {}
    }

    const citizen = await this.findProfileById(grievance.citizenId);
    if (citizen) {
      sendGrievanceAssignedEmail({
        citizenEmail: citizen.email,
        citizenName: citizen.fullName,
        trackingId: grievance.trackingId,
        categoryName: grievance.categoryName,
        departmentName: grievance.departmentName,
        wardArea: grievance.wardArea,
        officerName: officer.fullName,
        assignmentDate: nowIso
      }).catch(() => {});
    }

    return grievance;
  }

  public async updateOfficerStatus(params: {
    grievanceId: string;
    officerId: string;
    newStatus: GrievanceStatus;
    remarks?: string;
    resolutionEvidenceUrl?: string;
    resolutionNotes?: string;
  }): Promise<Grievance> {
    const grievance = await this.findGrievanceById(params.grievanceId);
    if (!grievance) throw new Error('Grievance not found');

    const officer = await this.findProfileById(params.officerId);
    const nowIso = new Date().toISOString();

    grievance.status = params.newStatus;
    grievance.updatedAt = nowIso;
    grievance.slaStatus = computeSlaStatus(grievance.slaDueAt, params.newStatus);

    if (params.resolutionEvidenceUrl) {
      grievance.resolutionEvidenceUrl = params.resolutionEvidenceUrl;
    }
    if (params.resolutionNotes) {
      grievance.resolutionNotes = params.resolutionNotes;
    }
    if (params.newStatus === 'RESOLVED') {
      grievance.resolvedAt = nowIso;
    }

    this.memGrievances.set(params.grievanceId, grievance);

    await this.createStatusHistory({
      grievanceId: params.grievanceId,
      status: params.newStatus,
      changedById: params.officerId,
      remarks: params.remarks || params.resolutionNotes || `Status updated to ${params.newStatus}.`
    });

    if (params.remarks) {
      await this.addRemark({
        grievanceId: params.grievanceId,
        authorId: params.officerId,
        authorName: officer?.fullName || 'Officer',
        authorRole: 'OFFICER',
        remarkText: params.remarks
      });
    }

    await this.createNotification({
      userId: grievance.citizenId,
      grievanceId: params.grievanceId,
      title: `Grievance Status: ${params.newStatus}`,
      message: `Your grievance ${grievance.trackingId} is now ${params.newStatus}.${params.remarks ? ` Note: ${params.remarks}` : ''}`
    });

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const updatePayload: any = {
          status: params.newStatus,
          updated_at: nowIso
        };
        if (params.resolutionEvidenceUrl) updatePayload.resolution_evidence_url = params.resolutionEvidenceUrl;
        if (params.resolutionNotes) updatePayload.resolution_notes = params.resolutionNotes;
        if (params.newStatus === 'RESOLVED') updatePayload.resolved_at = nowIso;

        await this.supabase
          .from('grievances')
          .update(updatePayload)
          .eq('id', params.grievanceId);
      } catch {}
    }

    const citizen = await this.findProfileById(grievance.citizenId);
    if (citizen) {
      if (params.newStatus === 'RESOLVED') {
        sendGrievanceResolvedEmail({
          citizenEmail: citizen.email,
          citizenName: citizen.fullName,
          trackingId: grievance.trackingId,
          categoryName: grievance.categoryName,
          departmentName: grievance.departmentName,
          wardArea: grievance.wardArea,
          resolutionNotes: params.resolutionNotes || params.remarks || 'Grievance resolved successfully.',
          resolutionDate: nowIso
        }).catch(() => {});
      } else {
        sendGrievanceStatusEmail({
          citizenEmail: citizen.email,
          citizenName: citizen.fullName,
          trackingId: grievance.trackingId,
          categoryName: grievance.categoryName,
          departmentName: grievance.departmentName,
          wardArea: grievance.wardArea,
          status: params.newStatus,
          remarks: params.remarks,
          updatedDate: nowIso
        }).catch(() => {});
      }
    }

    return grievance;
  }

  public async updateGrievanceStatus(grievanceId: string, newStatus: GrievanceStatus, changedById: string, remarks?: string): Promise<Grievance | null> {
    const grievance = await this.findGrievanceById(grievanceId);
    if (!grievance) return null;

    const nowIso = new Date().toISOString();
    grievance.status = newStatus;
    grievance.updatedAt = nowIso;
    grievance.slaStatus = computeSlaStatus(grievance.slaDueAt, newStatus);
    if (newStatus === 'CLOSED') grievance.closedAt = nowIso;
    if (newStatus === 'RESOLVED' && !grievance.resolvedAt) grievance.resolvedAt = nowIso;

    this.memGrievances.set(grievanceId, grievance);

    await this.createStatusHistory({
      grievanceId,
      status: newStatus,
      changedById,
      remarks: remarks || `Status set to ${newStatus}.`
    });

    await this.createNotification({
      userId: grievance.citizenId,
      grievanceId,
      title: `Grievance Status: ${newStatus}`,
      message: `Your grievance ${grievance.trackingId} status has been updated to ${newStatus}.`
    });

    // Transactional email notification dispatched to the grievance citizen owner
    const citizen = await this.findProfileById(grievance.citizenId);
    if (citizen) {
      if (newStatus === 'RESOLVED') {
        sendGrievanceResolvedEmail({
          citizenEmail: citizen.email,
          citizenName: citizen.fullName,
          trackingId: grievance.trackingId,
          categoryName: grievance.categoryName,
          departmentName: grievance.departmentName,
          wardArea: grievance.wardArea,
          resolutionNotes: remarks || 'Grievance resolved successfully.',
          resolutionDate: nowIso
        }).catch(() => {});
      } else {
        sendGrievanceStatusEmail({
          citizenEmail: citizen.email,
          citizenName: citizen.fullName,
          trackingId: grievance.trackingId,
          categoryName: grievance.categoryName,
          departmentName: grievance.departmentName,
          wardArea: grievance.wardArea,
          status: newStatus,
          remarks,
          updatedDate: nowIso
        }).catch(() => {});
      }
    }

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const updatePayload: any = { status: newStatus, updated_at: nowIso };
        if (newStatus === 'CLOSED') updatePayload.closed_at = nowIso;
        if (newStatus === 'RESOLVED' && !grievance.resolvedAt) updatePayload.resolved_at = nowIso;
        await this.supabase.from('grievances').update(updatePayload).eq('id', grievanceId);
      } catch {}
    }

    return grievance;
  }

  // ==========================================
  // 5. STATUS HISTORY & REMARKS
  // ==========================================

  public async getStatusHistory(grievanceId: string): Promise<StatusHistoryItem[]> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('status_history')
          .select('*, changed_by:profiles(full_name, role)')
          .eq('grievance_id', grievanceId)
          .order('created_at', { ascending: true });

        if (!error && data && data.length > 0) {
          const list = data.map(mapStatusHistoryRow);
          this.memStatusHistory.set(grievanceId, list);
          return list;
        }
      } catch {}
    }

    return this.memStatusHistory.get(grievanceId) || [];
  }

  public async createStatusHistory(entry: {
    grievanceId: string;
    status: string;
    changedById?: string;
    remarks?: string;
  }): Promise<StatusHistoryItem> {
    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    let changedByName: string | undefined;
    let changedByRole: UserRole | undefined;

    if (entry.changedById) {
      const p = await this.findProfileById(entry.changedById);
      if (p) {
        changedByName = p.fullName;
        changedByRole = p.role;
      }
    }

    const item: StatusHistoryItem = {
      id,
      grievanceId: entry.grievanceId,
      status: entry.status as GrievanceStatus,
      changedById: entry.changedById,
      changedByName,
      changedByRole,
      remarks: entry.remarks,
      createdAt: nowIso,
      date: nowIso
    };

    const current = this.memStatusHistory.get(entry.grievanceId) || [];
    current.push(item);
    this.memStatusHistory.set(entry.grievanceId, current);

    if (this.supabase && this.isSupabaseConnected) {
      try {
        await this.supabase.from('status_history').insert({
          id,
          grievance_id: entry.grievanceId,
          status: entry.status,
          changed_by_id: entry.changedById || null,
          remarks: entry.remarks || null
        });
      } catch {}
    }

    return item;
  }

  public async getRemarks(grievanceId: string): Promise<RemarkItem[]> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('remarks')
          .select('*')
          .eq('grievance_id', grievanceId)
          .order('created_at', { ascending: true });

        if (!error && data && data.length > 0) {
          const list = data.map(mapRemarkRow);
          this.memRemarks.set(grievanceId, list);
          return list;
        }
      } catch {}
    }

    return this.memRemarks.get(grievanceId) || [];
  }

  public async addRemark(entry: {
    grievanceId: string;
    authorId: string;
    authorName: string;
    authorRole: string;
    remarkText: string;
  }): Promise<RemarkItem> {
    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();

    const item: RemarkItem = {
      id,
      grievanceId: entry.grievanceId,
      authorId: entry.authorId,
      authorName: entry.authorName,
      authorRole: entry.authorRole as UserRole,
      remarkText: entry.remarkText.trim(),
      createdAt: nowIso
    };

    const current = this.memRemarks.get(entry.grievanceId) || [];
    current.push(item);
    this.memRemarks.set(entry.grievanceId, current);

    if (this.supabase && this.isSupabaseConnected) {
      try {
        await this.supabase.from('remarks').insert({
          id,
          grievance_id: entry.grievanceId,
          author_id: entry.authorId,
          author_name: entry.authorName,
          author_role: entry.authorRole,
          remark_text: entry.remarkText.trim()
        });
      } catch {}
    }

    return item;
  }

  // ==========================================
  // 6. CITIZEN FEEDBACK
  // ==========================================

  public async submitFeedback(entry: {
    grievanceId: string;
    citizenId: string;
    rating: number;
    comment?: string;
  }): Promise<GrievanceFeedback> {
    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();

    const fb: GrievanceFeedback = {
      id,
      grievanceId: entry.grievanceId,
      citizenId: entry.citizenId,
      rating: entry.rating,
      comment: entry.comment?.trim(),
      createdAt: nowIso
    };

    this.memFeedback.set(entry.grievanceId, fb);

    if (this.supabase && this.isSupabaseConnected) {
      try {
        await this.supabase.from('feedback').insert({
          id,
          grievance_id: entry.grievanceId,
          citizen_id: entry.citizenId,
          rating: entry.rating,
          comment: entry.comment?.trim() || null
        });
      } catch {}
    }

    return fb;
  }

  public async getGrievanceFeedback(grievanceId: string): Promise<GrievanceFeedback | undefined> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('feedback')
          .select('*')
          .eq('grievance_id', grievanceId)
          .maybeSingle();

        if (!error && data) {
          const fb = mapFeedbackRow(data);
          this.memFeedback.set(grievanceId, fb);
          return fb;
        }
      } catch {}
    }

    return this.memFeedback.get(grievanceId);
  }

  // ==========================================
  // 7. NOTIFICATIONS
  // ==========================================

  public async createNotification(params: {
    userId: string;
    grievanceId?: string;
    title: string;
    message: string;
  }): Promise<NotificationItem> {
    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();

    let trackingId: string | undefined;
    if (params.grievanceId) {
      const g = this.memGrievances.get(params.grievanceId);
      if (g) trackingId = g.trackingId;
    }

    const item: NotificationItem = {
      id,
      userId: params.userId,
      grievanceId: params.grievanceId,
      trackingId,
      title: params.title,
      message: params.message,
      isRead: false,
      createdAt: nowIso
    };

    this.memNotifications.unshift(item);

    if (this.supabase && this.isSupabaseConnected) {
      try {
        await this.supabase.from('notifications').insert({
          id,
          user_id: params.userId,
          grievance_id: params.grievanceId || null,
          title: params.title,
          message: params.message,
          is_read: false
        });
      } catch {}
    }

    return item;
  }

  public async getUserNotifications(userId: string): Promise<NotificationItem[]> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('notifications')
          .select('*, grievance:grievances(tracking_id)')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
          return data.map(mapNotificationRow);
        }
      } catch {}
    }

    return this.memNotifications
      .filter(n => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public async markNotificationRead(notificationId: string, userId: string): Promise<boolean> {
    const item = this.memNotifications.find(n => n.id === notificationId && n.userId === userId);
    if (item) item.isRead = true;

    if (this.supabase && this.isSupabaseConnected) {
      try {
        await this.supabase
          .from('notifications')
          .update({ is_read: true })
          .eq('id', notificationId)
          .eq('user_id', userId);
      } catch {}
    }

    return true;
  }

  public async markAllNotificationsRead(userId: string): Promise<boolean> {
    this.memNotifications.forEach(n => {
      if (n.userId === userId) n.isRead = true;
    });

    if (this.supabase && this.isSupabaseConnected) {
      try {
        await this.supabase
          .from('notifications')
          .update({ is_read: true })
          .eq('user_id', userId);
      } catch {}
    }

    return true;
  }

  // ==========================================
  // 8. STATS & ANALYTICS
  // ==========================================

  public async getPublicStats(): Promise<PublicStats> {
    const all = await this.getAllGrievances();
    const totalGrievances = all.length;
    const grievancesResolved = all.filter(g => g.status === 'RESOLVED' || g.status === 'CLOSED').length;
    const grievancesUnderProcess = all.filter(g => ['ASSIGNED', 'IN PROGRESS', 'UNDER REVIEW'].includes(g.status)).length;
    const today = new Date().toISOString().split('T')[0];
    const registeredToday = all.filter(g => g.createdAt.startsWith(today)).length;

    return {
      registeredToday,
      totalGrievances,
      grievancesResolved,
      grievancesUnderProcess
    };
  }

  public async getCitizenStats(citizenId: string): Promise<CitizenStats> {
    const all = await this.getCitizenGrievances(citizenId);
    const myTotalGrievances = all.length;
    const pending = all.filter(g => g.status === 'SUBMITTED' || g.status === 'UNDER REVIEW').length;
    const inProgress = all.filter(g => g.status === 'ASSIGNED' || g.status === 'IN PROGRESS').length;
    const resolved = all.filter(g => ['RESOLVED', 'CLOSED'].includes(g.status)).length;

    return {
      myTotalGrievances,
      pending,
      inProgress,
      resolved
    };
  }

  public async getOfficerStats(officerId: string): Promise<OfficerStats> {
    const all = await this.getOfficerGrievances(officerId);
    const assigned = all.length;
    const pendingAction = all.filter(g => g.status === 'ASSIGNED').length;
    const inProgress = all.filter(g => g.status === 'IN PROGRESS').length;
    const resolved = all.filter(g => ['RESOLVED', 'CLOSED'].includes(g.status)).length;
    const overdue = all.filter(g => ['ASSIGNED', 'IN PROGRESS'].includes(g.status) && computeSlaStatus(g.slaDueAt, g.status) === 'OVERDUE').length;

    return {
      assigned,
      pendingAction,
      inProgress,
      resolved,
      overdue
    };
  }

  public async getAdminStats(): Promise<AdminStats> {
    const all = await this.getAllGrievances();
    const totalGrievances = all.length;
    const pending = all.filter(g => g.status === 'SUBMITTED').length;
    const underReview = all.filter(g => g.status === 'UNDER REVIEW').length;
    const assigned = all.filter(g => g.status === 'ASSIGNED').length;
    const inProgress = all.filter(g => g.status === 'IN PROGRESS').length;
    const resolved = all.filter(g => ['RESOLVED', 'CLOSED'].includes(g.status)).length;
    const overdue = all.filter(g => !['RESOLVED', 'CLOSED'].includes(g.status) && computeSlaStatus(g.slaDueAt, g.status) === 'OVERDUE').length;

    const officers = await this.getProfilesByRole('OFFICER');
    const citizens = await this.getProfilesByRole('CITIZEN');
    const departments = await this.getDepartments();

    return {
      totalGrievances,
      pending,
      underReview,
      assigned,
      inProgress,
      resolved,
      overdue,
      totalCitizens: citizens.length,
      totalOfficers: officers.length,
      totalDepartments: departments.length
    };
  }

  public async getOfficersWithWorkload(): Promise<(UserProfile & { assignedActiveCount: number; resolvedCount: number })[]> {
    const officers = await this.getProfilesByRole('OFFICER');
    const allGrievances = await this.getAllGrievances();

    return officers.map(o => {
      const assigned = allGrievances.filter(g => g.assignedOfficerId === o.id);
      const active = assigned.filter(g => ['ASSIGNED', 'IN PROGRESS'].includes(g.status)).length;
      const resolved = assigned.filter(g => ['RESOLVED', 'CLOSED'].includes(g.status)).length;
      return {
        ...o,
        assignedActiveCount: active,
        resolvedCount: resolved
      };
    });
  }

  public async getReports() {
    const all = await this.getAllGrievances();
    const departments = await this.getDepartments();
    const categories = await this.getCategories();

    const statusCounts: Record<string, number> = {
      SUBMITTED: 0,
      'UNDER REVIEW': 0,
      ASSIGNED: 0,
      'IN PROGRESS': 0,
      RESOLVED: 0,
      CLOSED: 0
    };

    all.forEach(g => {
      if (statusCounts[g.status] !== undefined) {
        statusCounts[g.status]++;
      }
    });

    const departmentReport = departments.map(d => {
      const deptGrievances = all.filter(g => g.departmentId === d.id);
      const resolved = deptGrievances.filter(g => ['RESOLVED', 'CLOSED'].includes(g.status)).length;
      return {
        departmentName: d.name,
        departmentCode: d.code,
        total: deptGrievances.length,
        resolved,
        pending: deptGrievances.length - resolved
      };
    });

    const categoryReport = categories.map(c => {
      const catGrievances = all.filter(g => g.categoryId === c.id);
      const resolved = catGrievances.filter(g => ['RESOLVED', 'CLOSED'].includes(g.status)).length;
      return {
        categoryName: c.name,
        slaDays: c.slaDays,
        total: catGrievances.length,
        resolved,
        pending: catGrievances.length - resolved
      };
    });

    const overdueActive = all.filter(g => !['RESOLVED', 'CLOSED'].includes(g.status) && computeSlaStatus(g.slaDueAt, g.status) === 'OVERDUE').length;
    const totalResolved = all.filter(g => ['RESOLVED', 'CLOSED'].includes(g.status)).length;
    const onTimeResolutions = totalResolved;
    const slaComplianceRate = all.length > 0 ? Math.round(((all.length - overdueActive) / all.length) * 100) : 100;

    return {
      totalGrievances: all.length,
      statusCounts,
      departmentReport,
      categoryReport,
      slaComplianceRate,
      onTimeResolutions,
      totalResolved,
      overdueActive
    };
  }

  // ==========================================
  // 9. EMAIL VERIFICATION TOKEN SECURE STORAGE
  // ==========================================

  public async storeVerificationToken(params: {
    userId: string;
    email: string;
    token: string;
    expiresAt: Date;
  }): Promise<void> {
    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const expiresIso = params.expiresAt.toISOString();
    const normalizedEmail = params.email.toLowerCase().trim();

    const record: EmailVerificationToken = {
      id,
      userId: params.userId,
      email: normalizedEmail,
      token: params.token,
      expiresAt: expiresIso,
      used: false,
      createdAt: nowIso
    };

    // Invalidate previous verification tokens for this user/email
    this.memVerificationTokens.forEach(t => {
      if (t.email === normalizedEmail || t.userId === params.userId) {
        t.used = true;
      }
    });
    this.memVerificationTokens.push(record);
  }

  public async findVerificationToken(token: string): Promise<EmailVerificationToken | null> {
    const cleanToken = token.trim();
    const found = this.memVerificationTokens.find(t => t.token === cleanToken);
    return found || null;
  }

  public async markVerificationTokenUsed(tokenId: string): Promise<void> {
    const item = this.memVerificationTokens.find(t => t.id === tokenId);
    if (item) item.used = true;
  }

  public async verifyUserProfileEmail(userId: string): Promise<StoredProfile | null> {
    const profile = this.memProfiles.get(userId);
    if (profile) {
      profile.isEmailVerified = true;
      profile.isActive = true;
      this.memProfiles.set(userId, profile);
    }

    if (this.supabase && this.isSupabaseConnected) {
      try {
        await this.supabase
          .from('profiles')
          .update({ is_active: true, is_email_verified: true })
          .eq('id', userId);
      } catch {}
    }

    return profile || null;
  }

  public async verifyUserProfileEmailByEmail(email: string): Promise<StoredProfile | null> {
    const cleanEmail = email.toLowerCase().trim();
    for (const [id, profile] of this.memProfiles.entries()) {
      if (profile.email.toLowerCase() === cleanEmail) {
        profile.isEmailVerified = true;
        profile.isActive = true;
        this.memProfiles.set(id, profile);
        if (this.supabase && this.isSupabaseConnected) {
          try {
            await this.supabase
              .from('profiles')
              .update({ is_active: true, is_email_verified: true })
              .eq('id', id);
          } catch {}
        }
        return profile;
      }
    }
    return null;
  }

  public async getLastVerificationEmailSentAt(email: string): Promise<Date | null> {
    const normalizedEmail = email.toLowerCase().trim();
    const matched = this.memVerificationTokens
      .filter(t => t.email === normalizedEmail)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    if (matched.length > 0) {
      return new Date(matched[0].createdAt);
    }

    return null;
  }

  public async storePendingRegistration(data: PendingRegistration): Promise<void> {
    const cleanEmail = data.email.toLowerCase().trim();
    for (const [key, reg] of this.memPendingRegistrations.entries()) {
      if (reg.email.toLowerCase() === cleanEmail) {
        this.memPendingRegistrations.delete(key);
      }
    }
    this.memPendingRegistrations.set(data.token, data);
  }

  public async findPendingRegistrationByToken(token: string): Promise<PendingRegistration | null> {
    const cleanToken = token.trim();
    return this.memPendingRegistrations.get(cleanToken) || null;
  }

  public async findPendingRegistrationByEmail(email: string): Promise<PendingRegistration | null> {
    const cleanEmail = email.toLowerCase().trim();
    for (const reg of this.memPendingRegistrations.values()) {
      if (reg.email.toLowerCase() === cleanEmail) {
        return reg;
      }
    }
    return null;
  }

  public async removePendingRegistration(tokenOrEmail: string): Promise<void> {
    const clean = tokenOrEmail.trim();
    this.memPendingRegistrations.delete(clean);
    for (const [key, reg] of this.memPendingRegistrations.entries()) {
      if (reg.email.toLowerCase() === clean.toLowerCase() || reg.token === clean) {
        this.memPendingRegistrations.delete(key);
      }
    }
  }

  // ==========================================
  // 10. PASSWORD MANAGEMENT & RESET TOKENS
  // ==========================================

  public async updateProfilePassword(emailOrId: string, newPasswordHash: string): Promise<StoredProfile | null> {
    const clean = emailOrId.toLowerCase().trim();
    let foundProfile: StoredProfile | null = null;

    for (const [id, profile] of this.memProfiles.entries()) {
      if (id === emailOrId || profile.email.toLowerCase() === clean) {
        profile.passwordHash = newPasswordHash;
        this.memProfiles.set(id, profile);
        foundProfile = profile;
        break;
      }
    }

    if (!foundProfile && this.supabase && this.isSupabaseConnected) {
      try {
        const { data } = await this.supabase
          .from('profiles')
          .select('*, department:departments(name, code)')
          .or(`id.eq.${emailOrId},email.ilike.${clean}`)
          .maybeSingle();
        if (data) {
          foundProfile = mapProfileRow(data);
          foundProfile.passwordHash = newPasswordHash;
          this.memProfiles.set(foundProfile.id, foundProfile);
        }
      } catch {}
    }

    if (foundProfile && this.supabase && this.isSupabaseConnected) {
      try {
        await this.supabase
          .from('profiles')
          .update({ password_hash: newPasswordHash })
          .eq('id', foundProfile.id);
      } catch (err: any) {
        console.warn('[DB] Supabase password update notice, preserved in memory:', err.message);
      }
    }

    return foundProfile;
  }

  public async storePasswordResetToken(params: {
    email: string;
    token: string;
    code: string;
    expiresAt: Date;
  }): Promise<PasswordResetTokenRecord> {
    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const expiresIso = params.expiresAt.toISOString();
    const normalizedEmail = params.email.toLowerCase().trim();

    const record: PasswordResetTokenRecord = {
      id,
      email: normalizedEmail,
      token: params.token,
      code: params.code,
      expiresAt: expiresIso,
      used: false,
      createdAt: nowIso
    };

    // Invalidate previous unused reset tokens for this email
    this.memPasswordResetTokens.forEach(t => {
      if (t.email === normalizedEmail) {
        t.used = true;
      }
    });

    this.memPasswordResetTokens.push(record);
    return record;
  }

  public async findValidPasswordResetToken(email: string, tokenOrCode: string): Promise<PasswordResetTokenRecord | null> {
    const cleanEmail = email.toLowerCase().trim();
    const cleanTokenOrCode = tokenOrCode.trim();
    const now = Date.now();

    const found = this.memPasswordResetTokens.find(t => 
      t.email === cleanEmail &&
      !t.used &&
      (t.code === cleanTokenOrCode || t.token === cleanTokenOrCode) &&
      new Date(t.expiresAt).getTime() > now
    );

    return found || null;
  }

  public async markPasswordResetTokenUsed(tokenOrCode: string): Promise<void> {
    const clean = tokenOrCode.trim();
    const found = this.memPasswordResetTokens.find(t => t.token === clean || t.code === clean);
    if (found) {
      found.used = true;
    }
  }

  // ==========================================
  // 11. CITIZEN REGISTRATION EMAIL VERIFICATION
  // ==========================================

  public async storeRegistrationVerification(email: string, token: string, expiresAt: Date): Promise<RegistrationVerificationRecord> {
    const cleanEmail = email.toLowerCase().trim();
    const cleanToken = token.trim();
    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const expiresIso = expiresAt.toISOString();

    // Invalidate previous verification tokens for this email
    for (const [key, reg] of this.memRegistrationVerifications.entries()) {
      if (reg.email.toLowerCase() === cleanEmail) {
        this.memRegistrationVerifications.delete(key);
      }
    }

    const record: RegistrationVerificationRecord = {
      id,
      email: cleanEmail,
      token: cleanToken,
      expiresAt: expiresIso,
      isVerified: false,
      used: false,
      createdAt: nowIso
    };

    this.memRegistrationVerifications.set(cleanToken, record);
    return record;
  }

  public async findRegistrationVerification(token: string): Promise<RegistrationVerificationRecord | null> {
    const cleanToken = token.trim();
    return this.memRegistrationVerifications.get(cleanToken) || null;
  }

  public async verifyRegistrationToken(token: string): Promise<{ success: boolean; email?: string; error?: string }> {
    const cleanToken = token.trim();
    const record = this.memRegistrationVerifications.get(cleanToken);

    if (!record) {
      return { success: false, error: 'Invalid or expired verification link.' };
    }

    if (record.used) {
      return { success: false, error: 'This verification link has already been used to create an account.' };
    }

    if (new Date(record.expiresAt).getTime() < Date.now()) {
      return { success: false, error: 'Verification link has expired. Please enter your email to request a new link.' };
    }

    record.isVerified = true;
    record.verifiedAt = new Date().toISOString();
    this.memRegistrationVerifications.set(cleanToken, record);

    return { success: true, email: record.email };
  }

  public async getRegistrationVerificationStatus(tokenOrEmail: string): Promise<{ isVerified: boolean; email: string; token: string } | null> {
    const clean = tokenOrEmail.trim().toLowerCase();
    const now = Date.now();

    for (const record of this.memRegistrationVerifications.values()) {
      if (
        (record.token === tokenOrEmail.trim() || record.email.toLowerCase() === clean) &&
        !record.used &&
        new Date(record.expiresAt).getTime() > now
      ) {
        return {
          isVerified: record.isVerified,
          email: record.email,
          token: record.token
        };
      }
    }
    return null;
  }

  public async validateAndConsumeRegistrationToken(token: string, email: string): Promise<boolean> {
    if (!token || !email) return false;
    const cleanToken = token.trim();
    const cleanEmail = email.toLowerCase().trim();
    const record = this.memRegistrationVerifications.get(cleanToken);

    if (!record) return false;
    if (record.email.toLowerCase() !== cleanEmail) return false;
    if (!record.isVerified) return false;
    if (record.used) return false;
    if (new Date(record.expiresAt).getTime() < Date.now()) return false;

    // Mark as used so it cannot be re-used
    record.used = true;
    this.memRegistrationVerifications.set(cleanToken, record);
    return true;
  }
}

export const db = new CentralizedDatabase();
