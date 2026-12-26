import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseServerConfig, isProductionEnv } from './config.ts';
import type { 
  UserProfile, 
  Department, 
  Category, 
  Grievance, 
  StatusHistoryItem, 
  RemarkItem, 
  GrievanceFeedback, 
  FeedbackReviewStatus,
  NotificationItem, 
  GrievanceStatus,
  UserRole,
  AccountStatus,
  PublicStats,
  CitizenStats,
  OfficerStats,
  AdminStats,
  AiAssignmentResult,
  ContactMessage,
  ContactMessageStatus
} from '../src/types.ts';

const VALID_ACCOUNT_STATUSES: ReadonlySet<string> = new Set([
  'PENDING_VERIFICATION',
  'EMAIL_VERIFIED',
  'ACTIVE',
  'REJECTED',
  'SUSPENDED'
]);

/**
 * Derive a consistent AccountStatus while keeping email verification separate
 * from account activation/suspension/rejection.
 */
export function resolveAccountStatus(profile: {
  accountStatus?: AccountStatus;
  isActive?: boolean;
  isEmailVerified?: boolean;
}): AccountStatus {
  if (profile.accountStatus && VALID_ACCOUNT_STATUSES.has(profile.accountStatus)) {
    // Safety: never report ACTIVE if explicitly inactive
    if (profile.accountStatus === 'ACTIVE' && profile.isActive === false) {
      return 'SUSPENDED';
    }
    return profile.accountStatus;
  }
  if (profile.isEmailVerified === false) {
    return 'PENDING_VERIFICATION';
  }
  if (profile.isActive === false) {
    return 'SUSPENDED';
  }
  return 'ACTIVE';
}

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

// Concurrency-Safe Sequential Counter Mutex Lock
export class AsyncLock {
  private queues = new Map<string, Promise<void>>();
  async acquire<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const current = this.queues.get(key) || Promise.resolve();
    let release: () => void;
    const next = new Promise<void>(res => { release = res; });
    this.queues.set(key, current.then(() => next));
    try {
      await current;
      return await fn();
    } finally {
      release!();
    }
  }
}

// Fallback Tracking ID Generator (format: <DEPT>-<YEAR>-<00001>)
export function generateTrackingId(deptCode = 'MUN', seq = 1, year = new Date().getFullYear()): string {
  return `${deptCode.toUpperCase()}-${year}-${String(seq).padStart(5, '0')}`;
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
  const isActive = row.is_active ?? true;
  const isEmailVerified = row.is_email_verified ?? isActive;
  const rawStatus = typeof row.account_status === 'string' ? row.account_status.toUpperCase() : undefined;
  const accountStatus = resolveAccountStatus({
    accountStatus: VALID_ACCOUNT_STATUSES.has(rawStatus || '') ? (rawStatus as AccountStatus) : undefined,
    isActive,
    isEmailVerified
  });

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
    isActive,
    isEmailVerified,
    accountStatus,
    emailVerifiedAt: row.email_verified_at || undefined,
    statusUpdatedAt: row.status_updated_at || undefined,
    statusReason: row.status_reason || undefined,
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
    citizenName: row.citizen?.full_name || undefined,
    citizenMobile: row.citizen?.mobile || undefined,
    rating: row.rating,
    comment: row.comment || undefined,
    reviewStatus: (row.review_status as any) || 'PENDING',
    reviewedBy: row.reviewed_by || undefined,
    reviewedByName: row.reviewer?.full_name || undefined,
    reviewedAt: row.reviewed_at || undefined,
    reviewRemarks: row.review_remarks || undefined,
    createdAt: row.created_at,
    trackingId: row.grievance?.tracking_id,
    categoryName: row.grievance?.category?.name,
    departmentName: row.grievance?.department?.name,
    description: row.grievance?.description,
    wardArea: row.grievance?.ward_area,
    locationAddress: row.grievance?.location_address,
    currentStatus: row.grievance?.status,
    assignedOfficerId: row.grievance?.assigned_officer_id,
    assignedOfficerName: row.grievance?.officer?.full_name,
    resolutionEvidenceUrl: row.grievance?.resolution_evidence_url,
    resolutionNotes: row.grievance?.resolution_notes,
    resolvedAt: row.grievance?.resolved_at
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

function mapContactMessageRow(row: any): ContactMessage {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    subject: row.subject,
    message: row.message,
    status: (row.status as ContactMessageStatus) || 'UNREAD',
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString()
  };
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
  private memContactMessages = new Map<string, ContactMessage>();
  private memVerificationTokens: EmailVerificationToken[] = [];
  private memPasswordResetTokens: PasswordResetTokenRecord[] = [];
  private memRegistrationVerifications = new Map<string, RegistrationVerificationRecord>();
  public memAiAssignments = new Map<string, AiAssignmentResult>();

  public setAiAssignment(grievanceId: string, result: AiAssignmentResult): void {
    this.memAiAssignments.set(grievanceId, result);
    const mem = this.memGrievances.get(grievanceId);
    if (mem) {
      mem.predictedDepartmentId = result.predictedDepartmentId;
      mem.predictedDepartmentName = result.predictedDepartmentName;
      mem.predictedCategoryId = result.predictedCategoryId;
      mem.predictedCategoryName = result.predictedCategoryName;
      mem.recommendedOfficerId = result.recommendedOfficerId;
      mem.recommendedOfficerName = result.recommendedOfficerName;
      mem.aiReasoning = result.reasoning;
    }
  }

  public getAiAssignment(grievanceId: string): AiAssignmentResult | undefined {
    return this.memAiAssignments.get(grievanceId);
  }

  public enrichGrievanceWithAi(g: Grievance): Grievance {
    const ai = this.memAiAssignments.get(g.id);
    if (ai) {
      g.predictedDepartmentId = ai.predictedDepartmentId;
      g.predictedDepartmentName = ai.predictedDepartmentName;
      g.predictedCategoryId = ai.predictedCategoryId;
      g.predictedCategoryName = ai.predictedCategoryName;
      g.recommendedOfficerId = ai.recommendedOfficerId;
      g.recommendedOfficerName = ai.recommendedOfficerName;
      g.aiReasoning = ai.reasoning;
    }
    return g;
  }

  // Concurrency-Safe Sequential Counter Mutex Lock and State
  private seqLock = new AsyncLock();
  private memCounters = new Map<string, number>();

  constructor() {
    const { url: supabaseUrl, anonKey: supabaseAnonKey, serviceRoleKey: supabaseServiceKey } = getSupabaseServerConfig();
    const supabaseKey = supabaseServiceKey || supabaseAnonKey;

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

    // Always seed in-memory store so default accounts and fallback data are instantly available
    this.seedInMemoryStore();
    this.loadContactMessagesBackup();
  }

  public handleSupabaseError(err: any): void {
    if (!err) return;
    const msg = (err?.message || '') + ' ' + (err?.details || '');
    if (msg.includes('fetch failed') || msg.includes('ENOTFOUND') || msg.includes('getaddrinfo') || msg.includes('ECONNREFUSED')) {
      if (this.isSupabaseConnected) {
        console.warn('⚠️ Supabase network unavailable; operating with resilient in-memory database store.');
        this.isSupabaseConnected = false;
      }
    }
  }

  private loadContactMessagesBackup(): void {
    // In production, Supabase PostgreSQL is the sole persistence layer (no ephemeral local JSON)
    if (isProductionEnv()) return;
    try {
      const filePath = path.join(process.cwd(), 'contact_messages.json');
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const list = JSON.parse(raw);
        if (Array.isArray(list)) {
          for (const item of list) {
            if (item && item.id) {
              this.memContactMessages.set(item.id, item);
            }
          }
        }
      }
    } catch {}
  }

  private saveContactMessagesBackup(): void {
    // In production, Supabase PostgreSQL is the sole persistence layer (no ephemeral local JSON)
    if (isProductionEnv()) return;
    try {
      const filePath = path.join(process.cwd(), 'contact_messages.json');
      const list = Array.from(this.memContactMessages.values());
      fs.writeFileSync(filePath, JSON.stringify(list, null, 2), 'utf-8');
    } catch {}
  }

  // Atomic & Concurrency-Safe Sequential Grievance ID Generator
  // Formats: MUN-YYYY-00001, EDU-YYYY-00001, ELE-YYYY-00001, WAT-YYYY-00001, PWD-YYYY-00001
  public async generateDepartmentTrackingId(deptCode: string, year: number = new Date().getFullYear()): Promise<string> {
    const cleanCode = (deptCode || 'MUN').trim().toUpperCase();
    const lockKey = `${cleanCode}-${year}`;

    return this.seqLock.acquire(lockKey, async () => {
      let maxVal = this.memCounters.get(lockKey) || 0;

      // 1. Check Supabase for latest sequential ID with this department prefix and year
      if (this.supabase && this.isSupabaseConnected) {
        try {
          const { data } = await this.supabase
            .from('grievances')
            .select('tracking_id')
            .like('tracking_id', `${cleanCode}-${year}-%`)
            .order('tracking_id', { ascending: false })
            .limit(1);

          if (data && data.length > 0 && data[0].tracking_id) {
            const parts = data[0].tracking_id.split('-');
            const num = parseInt(parts[parts.length - 1], 10);
            if (!isNaN(num) && num > maxVal) {
              maxVal = num;
            }
          }
        } catch {}
      }

      // 2. Also check in-memory store
      for (const g of this.memGrievances.values()) {
        if (g.trackingId && g.trackingId.startsWith(`${cleanCode}-${year}-`)) {
          const parts = g.trackingId.split('-');
          const num = parseInt(parts[parts.length - 1], 10);
          if (!isNaN(num) && num > maxVal) {
            maxVal = num;
          }
        }
      }

      const nextVal = maxVal + 1;
      this.memCounters.set(lockKey, nextVal);
      return `${cleanCode}-${year}-${String(nextVal).padStart(5, '0')}`;
    });
  }

  private seedInMemoryStore() {
    // 1. Canonical Five Departments
    const deptMun: Department = {
      id: 'e29a0e87-41c6-4bab-ad6f-8c5ee629ac77',
      name: 'Municipality',
      code: 'MUN',
      description: 'Garbage collection, public bins, street sweeping, dump clearing, and civic sanitation.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const deptPwd: Department = {
      id: 'cebc60c3-29ac-4efb-997f-ce4c58b810ec',
      name: 'Public Works',
      code: 'PWD',
      description: 'Road construction, government buildings, bridges, and public infrastructure works.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const deptWat: Department = {
      id: '05c77502-3f3d-4cdd-9c80-4617add7021c',
      name: 'Water Supply',
      code: 'WAT',
      description: 'Drinking water pipelines, leakage, supply shortages, and water purification.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const deptEle: Department = {
      id: '6b314b18-851c-4cd0-8254-78d61c60a0ab',
      name: 'Electricity',
      code: 'ELE',
      description: 'Power outages, street light failures, electrical transformers, and line hazards.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const deptEdu: Department = {
      id: 'b0a4213a-7034-41c1-8939-0df867d586c6',
      name: 'Education',
      code: 'EDU',
      description: 'Government schools, educational institutions, admissions, and student welfare facilities.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };

    [deptMun, deptPwd, deptWat, deptEle, deptEdu].forEach(d => this.memDepartments.set(d.id, d));

    // 2. Categories with Department Associations & SLA Turnarounds
    const catRoads: Category = {
      id: 'e80c247b-fd31-4a78-85a4-d4c8c5d8594d',
      name: 'Roads & Potholes',
      departmentId: deptPwd.id,
      departmentName: deptPwd.name,
      slaDays: 7,
      description: 'Damaged road surfaces, dangerous potholes, uneven road tarring.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const catSan: Category = {
      id: '786b09fc-2376-4881-b4bf-963f37c6d0e1',
      name: 'Sanitation & Garbage',
      departmentId: deptMun.id,
      departmentName: deptMun.name,
      slaDays: 3,
      description: 'Accumulated waste, overflowing dumpsters, uncollected garbage.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const catWater: Category = {
      id: '7ccddb40-017d-425d-a0f0-54b75e423c84',
      name: 'Water Supply',
      departmentId: deptWat.id,
      departmentName: deptWat.name,
      slaDays: 2,
      description: 'Contaminated water, low pressure, broken supply pipelines.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const catDrain: Category = {
      id: '3cdba29f-c284-49ad-bdbe-abe3babe7eee',
      name: 'Drainage',
      departmentId: deptMun.id,
      departmentName: deptMun.name,
      slaDays: 5,
      description: 'Clogged stormwater drains, stagnant sewage water, flooded streets.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const catElec: Category = {
      id: '16d97a56-1b14-41fd-83f7-e831d523de0e',
      name: 'Street Lights',
      departmentId: deptEle.id,
      departmentName: deptEle.name,
      slaDays: 4,
      description: 'Non-functioning street lamps, dark neighborhood lanes, pole faults.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const catSchool: Category = {
      id: '2a111abe-efba-4506-ae82-7abc39664b1b',
      name: 'School Infrastructure & Facilities',
      departmentId: deptEdu.id,
      departmentName: deptEdu.name,
      slaDays: 5,
      description: 'Damaged classrooms, benches, blackboard, or boundary walls.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };
    const catMeal: Category = {
      id: 'b48d75ac-58fe-4361-932c-716fe7f0f2ed',
      name: 'Midday Meal & Drinking Water in Schools',
      departmentId: deptEdu.id,
      departmentName: deptEdu.name,
      slaDays: 3,
      description: 'Quality of food, kitchen hygiene, and drinking water availability in schools.',
      createdAt: '2026-01-01T00:00:00.000Z'
    };

    [catRoads, catSan, catWater, catDrain, catElec, catSchool, catMeal].forEach(c => this.memCategories.set(c.id, c));
  }

  public getSupabaseClient(): SupabaseClient | null {
    return this.supabase;
  }

  private saveToDisk(): void {
    // No-op: Supabase database is single source of truth. No business data stored locally.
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

        if (error) {
          this.handleSupabaseError(error);
        } else if (data) {
          return mapProfileRow(data);
        }
      } catch (err: any) {
        this.handleSupabaseError(err);
      }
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

        if (error) {
          this.handleSupabaseError(error);
        } else if (data) {
          return mapProfileRow(data);
        }
      } catch (err: any) {
        this.handleSupabaseError(err);
      }
    }

    return this.memProfiles.get(id) || null;
  }

  public async getProfilesByRole(role: UserRole): Promise<StoredProfile[]> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const query = this.supabase
          .from('profiles')
          .select('*, department:departments(name, code)')
          .eq('role', role);

        const { data, error } = await query.order('created_at', { ascending: false });

        if (error) {
          this.handleSupabaseError(error);
        } else if (data && data.length > 0) {
          return data.map(mapProfileRow);
        }
      } catch (err: any) {
        this.handleSupabaseError(err);
      }
    }

    return Array.from(this.memProfiles.values())
      .filter(p => p.role === role)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public async getAllProfiles(): Promise<StoredProfile[]> {
    const merged = new Map<string, StoredProfile>();

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('profiles')
          .select('*, department:departments(name, code)')
          .order('created_at', { ascending: false });

        if (error) {
          this.handleSupabaseError(error);
        } else if (data) {
          for (const row of data) {
            const mapped = mapProfileRow(row);
            merged.set(mapped.id, mapped);
          }
        }
      } catch (err: any) {
        this.handleSupabaseError(err);
      }
    }

    for (const [id, memP] of this.memProfiles.entries()) {
      const existing = merged.get(id);
      if (!existing) {
        merged.set(id, memP);
      } else if (memP.statusUpdatedAt && (!existing.statusUpdatedAt || memP.statusUpdatedAt > existing.statusUpdatedAt)) {
        merged.set(id, {
          ...existing,
          isActive: memP.isActive,
          isEmailVerified: memP.isEmailVerified,
          accountStatus: memP.accountStatus,
          emailVerifiedAt: memP.emailVerifiedAt || existing.emailVerifiedAt,
          statusUpdatedAt: memP.statusUpdatedAt,
          statusReason: memP.statusReason
        });
      }
    }

    return Array.from(merged.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  /**
   * Admin-only account status update (ACTIVE / SUSPENDED / REJECTED).
   * Intentionally cannot set isEmailVerified or EMAIL_VERIFIED — email verification
   * must be confirmed by Supabase Auth only.
   */
  public async updateUserAccountStatus(
    userId: string,
    targetStatus: 'ACTIVE' | 'SUSPENDED' | 'REJECTED',
    reason?: string
  ): Promise<StoredProfile | null> {
    const existing = await this.findProfileById(userId);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const nextIsActive = targetStatus === 'ACTIVE';
    const cleanReason = reason?.trim() || undefined;

    const updated: StoredProfile = {
      ...existing,
      isActive: nextIsActive,
      accountStatus: targetStatus,
      statusUpdatedAt: nowIso,
      statusReason: targetStatus === 'ACTIVE' ? cleanReason : (cleanReason || existing.statusReason)
    };

    this.memProfiles.set(userId, updated);

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const fullPayload: Record<string, any> = {
          is_active: nextIsActive,
          account_status: targetStatus,
          status_updated_at: nowIso,
          status_reason: updated.statusReason || null
        };
        const { error } = await this.supabase.from('profiles').update(fullPayload).eq('id', userId);
        if (error) {
          // Graceful fallback if additive columns haven't been added via SQL migration yet
          await this.supabase.from('profiles').update({ is_active: nextIsActive }).eq('id', userId);
        }
      } catch (err: any) {
        this.handleSupabaseError(err);
      }
    }

    return updated;
  }

  public async createProfile(profile: Omit<StoredProfile, 'id'> & { id?: string }): Promise<StoredProfile> {
    const id = profile.id || crypto.randomUUID();
    const resolvedStatus = resolveAccountStatus(profile);
    const created: StoredProfile = {
      ...profile,
      id,
      email: profile.email.toLowerCase().trim(),
      fullName: profile.fullName.trim(),
      isActive: profile.isActive ?? false,
      isEmailVerified: profile.isEmailVerified ?? false,
      accountStatus: resolvedStatus,
      createdAt: profile.createdAt || new Date().toISOString()
    };

    if (created.departmentId && !created.departmentName) {
      const dept = this.memDepartments.get(created.departmentId);
      if (dept) created.departmentName = dept.name;
    }

    this.memProfiles.set(created.id, created);

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const baseInsert = {
          id: created.id,
          email: created.email,
          password_hash: created.passwordHash,
          full_name: created.fullName,
          mobile: created.mobile || null,
          address: created.address || null,
          role: created.role,
          department_id: created.departmentId || null,
          is_active: created.isActive
        };

        let { data, error } = await this.supabase
          .from('profiles')
          .insert({
            ...baseInsert,
            is_email_verified: created.isEmailVerified,
            account_status: created.accountStatus,
            email_verified_at: created.emailVerifiedAt || null,
            status_updated_at: created.statusUpdatedAt || new Date().toISOString(),
            status_reason: created.statusReason || null
          })
          .select('*, department:departments(name, code)')
          .single();

        if (error) {
          // Graceful fallback if additive status columns are not yet present in schema
          const retry = await this.supabase
            .from('profiles')
            .insert(baseInsert)
            .select('*, department:departments(name, code)')
            .single();
          data = retry.data;
          error = retry.error;
        }

        if (!error && data) {
          const mapped = mapProfileRow(data);
          mapped.isEmailVerified = created.isEmailVerified;
          mapped.isActive = created.isActive;
          mapped.accountStatus = created.accountStatus;
          mapped.emailVerifiedAt = created.emailVerifiedAt || mapped.emailVerifiedAt;
          this.memProfiles.set(mapped.id, mapped);
          this.saveToDisk();
          return mapped;
        }
      } catch (err: any) {
        console.warn('[DB] Supabase profile insert notice, using in-memory store:', err.message);
      }
    }

    this.saveToDisk();
    return created;
  }

  public async updateProfile(id: string, updates: Partial<StoredProfile>): Promise<StoredProfile | null> {
    const existing = await this.findProfileById(id);
    if (!existing) return null;

    const updated: StoredProfile = {
      ...existing,
      ...updates,
      id: existing.id
    };

    if (updates.departmentId && !updates.departmentName) {
      const dept = this.memDepartments.get(updates.departmentId);
      if (dept) updated.departmentName = dept.name;
    }

    this.memProfiles.set(updated.id, updated);

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const payload: any = {};
        if (updates.fullName) payload.full_name = updates.fullName;
        if (updates.mobile !== undefined) payload.mobile = updates.mobile;
        if (updates.address !== undefined) payload.address = updates.address;
        if (updates.role) payload.role = updates.role;
        if (updates.departmentId !== undefined) payload.department_id = updates.departmentId;
        if (updates.isActive !== undefined) payload.is_active = updates.isActive;
        if (updates.passwordHash) payload.password_hash = updates.passwordHash;

        await this.supabase.from('profiles').update(payload).eq('id', updated.id);
      } catch (err: any) {
        console.warn('[DB] Supabase profile update notice, kept in memory:', err.message);
      }
    }

    this.saveToDisk();
    return updated;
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

        if (error) {
          this.handleSupabaseError(error);
        } else if (data && data.length > 0) {
          return data.map(mapDepartmentRow);
        }
      } catch (err: any) {
        this.handleSupabaseError(err);
      }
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

        if (error) {
          this.handleSupabaseError(error);
        } else if (data) {
          return mapDepartmentRow(data);
        }
      } catch (err: any) {
        this.handleSupabaseError(err);
      }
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

        if (error) {
          this.handleSupabaseError(error);
        } else if (data) {
          const mapped = mapDepartmentRow(data);
          this.memDepartments.set(mapped.id, mapped);
          return mapped;
        }
      } catch (err: any) {
        this.handleSupabaseError(err);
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

        if (error) {
          this.handleSupabaseError(error);
        } else if (data && data.length > 0) {
          return data.map(mapCategoryRow);
        }
      } catch (err: any) {
        this.handleSupabaseError(err);
      }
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
          return mapCategoryRow(data);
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
        if (error) {
          this.handleSupabaseError(error);
        } else if (data) {
          let list = data.map(mapGrievanceRow);
          for (const memG of this.memGrievances.values()) {
            if (filters?.departmentId && memG.departmentId !== filters.departmentId) continue;
            if (filters?.status && filters.status !== 'ALL' && memG.status !== filters.status) continue;
            if (filters?.categoryId && memG.categoryId !== filters.categoryId) continue;
            if (!list.some(g => g.id === memG.id || g.trackingId === memG.trackingId)) {
              list.push(memG);
            }
          }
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
          return list.map(g => this.enrichGrievanceWithAi(g));
        }
      } catch (err: any) {
        this.handleSupabaseError(err);
      }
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

    return result
      .map(g => this.enrichGrievanceWithAi(g))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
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
      this.enrichGrievanceWithAi(grievance);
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
      this.enrichGrievanceWithAi(grievance);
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

        if (!error && data) {
          const list = data.map(mapGrievanceRow);
          for (const memG of this.memGrievances.values()) {
            if (memG.citizenId === citizenId && !list.some(g => g.id === memG.id || g.trackingId === memG.trackingId)) {
              list.push(memG);
            }
          }
          return list.map(g => this.enrichGrievanceWithAi(g));
        }
      } catch {}
    }

    return Array.from(this.memGrievances.values())
      .filter(g => g.citizenId === citizenId)
      .map(g => this.enrichGrievanceWithAi(g))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public async getOfficerGrievances(officerId: string, departmentId?: string): Promise<Grievance[]> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        let query = this.supabase
          .from('grievances')
          .select(GRIEVANCE_SELECT)
          .order('created_at', { ascending: false });

        if (departmentId) {
          query = query.or(`department_id.eq.${departmentId},assigned_officer_id.eq.${officerId}`);
        } else {
          query = query.eq('assigned_officer_id', officerId);
        }

        const { data, error } = await query;

        if (!error && data) {
          const list = data.map(mapGrievanceRow);
          for (const memG of this.memGrievances.values()) {
            const inScope = (departmentId && memG.departmentId === departmentId) || memG.assignedOfficerId === officerId;
            if (inScope && !list.some(g => g.id === memG.id || g.trackingId === memG.trackingId)) {
              list.push(memG);
            }
          }
          return list.map(g => this.enrichGrievanceWithAi(g));
        }
      } catch {}
    }

    return Array.from(this.memGrievances.values())
      .filter(g => (departmentId && g.departmentId === departmentId) || g.assignedOfficerId === officerId)
      .map(g => this.enrichGrievanceWithAi(g))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public async createGrievance(params: {
    citizenId: string;
    departmentId?: string;
    categoryId: string;
    description: string;
    locationAddress: string;
    wardArea: string;
    latitude?: number;
    longitude?: number;
    evidenceUrl?: string;
    aiAssignment?: AiAssignmentResult;
  }): Promise<Grievance> {
    const category = await this.findCategoryById(params.categoryId);
    if (!category) throw new Error('Selected category not found.');

    const citizen = await this.findProfileById(params.citizenId);
    if (!citizen) throw new Error('Citizen user not found.');

    const departmentId = params.departmentId || category.departmentId;
    if (!departmentId) throw new Error('Please select a department for this grievance.');

    const department = await this.findDepartmentById(departmentId);
    if (!department) throw new Error('Selected department not found.');

    // Validate category-department relationship
    if (category.departmentId && category.departmentId !== department.id) {
      throw new Error('Selected category does not belong to the selected department.');
    }

    const departmentName = department.name;
    const deptCode = department.code || 'MUN';
    const submissionYear = new Date().getFullYear();

    // Atomic, concurrency-safe, department-specific tracking ID (e.g. MUN-2026-00007, PWD-2026-00002)
    const trackingId = await this.generateDepartmentTrackingId(deptCode, submissionYear);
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
      departmentId: department.id,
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
      updatedAt: nowIso,
      predictedDepartmentId: params.aiAssignment?.predictedDepartmentId,
      predictedDepartmentName: params.aiAssignment?.predictedDepartmentName,
      predictedCategoryId: params.aiAssignment?.predictedCategoryId,
      predictedCategoryName: params.aiAssignment?.predictedCategoryName,
      recommendedOfficerId: params.aiAssignment?.recommendedOfficerId,
      recommendedOfficerName: params.aiAssignment?.recommendedOfficerName,
      aiReasoning: params.aiAssignment?.reasoning
    };

    if (params.aiAssignment) {
      this.memAiAssignments.set(id, params.aiAssignment);
    }

    this.memGrievances.set(id, created);

    // Add initial status history
    await this.createStatusHistory({
      grievanceId: id,
      status: 'SUBMITTED',
      changedById: citizen.id,
      remarks: `Grievance lodged by citizen in ${departmentName} (${category.name}).`
    });

    if (params.aiAssignment?.recommendedOfficerName) {
      await this.createStatusHistory({
        grievanceId: id,
        status: 'SUBMITTED',
        changedById: citizen.id,
        remarks: `AI Recommended Officer: ${params.aiAssignment.recommendedOfficerName} (${params.aiAssignment.predictedDepartmentName || departmentName}). ${params.aiAssignment.reasoning || ''}`
      });
    }

    // Notify citizen
    await this.createNotification({
      userId: citizen.id,
      grievanceId: id,
      title: 'Grievance Lodged Successfully',
      message: `Your complaint ${trackingId} has been registered with ${departmentName} (SLA target: ${new Date(slaDueAt).toLocaleDateString()}).`
    });

    // Notify administrators
    const admins = await this.getProfilesByRole('ADMIN');
    for (const admin of admins) {
      await this.createNotification({
        userId: admin.id,
        grievanceId: id,
        title: 'New Civic Grievance Submitted',
        message: `Grievance ${trackingId} in ${departmentName} / ${category.name} (${params.wardArea}) requires officer assignment.`
      });
    }

    // Attempt Supabase insert with database uniqueness protection
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('grievances')
          .insert({
            id,
            tracking_id: trackingId,
            citizen_id: citizen.id,
            category_id: category.id,
            department_id: department.id,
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
        } else if (error) {
          console.warn('[DB] Supabase grievance insert warning:', error.message);
        }
      } catch (err: any) {
        console.warn('[DB] Supabase grievance insert warning:', err.message);
      }
    }

    this.saveToDisk();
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

    this.saveToDisk();
    return grievance;
  }

  // Reassign Department: Preserves original public tracking ID and records change in history
  public async reassignGrievanceDepartment(
    grievanceId: string,
    newDepartmentId: string,
    adminId: string,
    remarks?: string
  ): Promise<Grievance | null> {
    const grievance = await this.findGrievanceById(grievanceId);
    if (!grievance) throw new Error('Grievance not found');

    const newDept = await this.findDepartmentById(newDepartmentId);
    if (!newDept) throw new Error('Target department not found');

    const oldDeptName = grievance.departmentName || 'Previous Department';
    const originalTrackingId = grievance.trackingId; // PRESERVE ORIGINAL ID

    const nowIso = new Date().toISOString();
    grievance.departmentId = newDept.id;
    grievance.departmentName = newDept.name;
    grievance.updatedAt = nowIso;

    this.memGrievances.set(grievanceId, grievance);

    const historyRemarks = remarks
      ? `${remarks} (Department transferred from ${oldDeptName} to ${newDept.name}. Original tracking ID ${originalTrackingId} preserved).`
      : `Department transferred from ${oldDeptName} to ${newDept.name}. Original tracking ID ${originalTrackingId} preserved.`;

    await this.createStatusHistory({
      grievanceId,
      status: grievance.status,
      changedById: adminId,
      remarks: historyRemarks
    });

    await this.createNotification({
      userId: grievance.citizenId,
      grievanceId,
      title: 'Grievance Department Transferred',
      message: `Your grievance ${originalTrackingId} has been transferred to ${newDept.name}. Your tracking ID remains ${originalTrackingId}.`
    });

    if (this.supabase && this.isSupabaseConnected) {
      try {
        await this.supabase
          .from('grievances')
          .update({
            department_id: newDept.id,
            updated_at: nowIso
          })
          .eq('id', grievanceId);
      } catch (err: any) {
        console.warn('[DB] Supabase department transfer notice:', err.message);
      }
    }

    this.saveToDisk();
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

    this.saveToDisk();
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

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const updatePayload: any = { status: newStatus, updated_at: nowIso };
        if (newStatus === 'CLOSED') updatePayload.closed_at = nowIso;
        if (newStatus === 'RESOLVED' && !grievance.resolvedAt) updatePayload.resolved_at = nowIso;
        await this.supabase.from('grievances').update(updatePayload).eq('id', grievanceId);
      } catch {}
    }

    this.saveToDisk();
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
          return data.map(mapStatusHistoryRow);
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
          return data.map(mapRemarkRow);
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

    this.saveToDisk();
    return item;
  }

  // ==========================================
  // 6. CITIZEN FEEDBACK & ADMIN REVIEW
  // ==========================================

  public async submitFeedback(entry: {
    grievanceId: string;
    citizenId: string;
    rating: number;
    comment?: string;
  }): Promise<GrievanceFeedback> {
    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();

    const grievance = await this.findGrievanceById(entry.grievanceId);
    const citizen = await this.findProfileById(entry.citizenId);

    const fb: GrievanceFeedback = {
      id,
      grievanceId: entry.grievanceId,
      citizenId: entry.citizenId,
      citizenName: citizen?.fullName || 'Citizen',
      citizenMobile: citizen?.mobile,
      rating: entry.rating,
      comment: entry.comment?.trim(),
      reviewStatus: 'PENDING',
      trackingId: grievance?.trackingId,
      categoryName: grievance?.categoryName,
      departmentName: grievance?.departmentName,
      description: grievance?.description,
      wardArea: grievance?.wardArea,
      locationAddress: grievance?.locationAddress,
      currentStatus: grievance?.status || 'RESOLVED',
      assignedOfficerId: grievance?.assignedOfficerId,
      assignedOfficerName: grievance?.assignedOfficerName,
      resolutionEvidenceUrl: grievance?.resolutionEvidenceUrl,
      resolutionNotes: grievance?.resolutionNotes,
      resolvedAt: grievance?.resolvedAt,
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
          comment: entry.comment?.trim() || null,
          review_status: 'PENDING'
        });
      } catch (err: any) {
        console.warn('[DB] Supabase feedback insert notice:', err.message);
      }
    }

    this.saveToDisk();
    return fb;
  }

  public async getGrievanceFeedback(grievanceId: string): Promise<GrievanceFeedback | undefined> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('feedback')
          .select(`
            *,
            citizen:profiles!feedback_citizen_id_fkey(full_name, mobile),
            reviewer:profiles!feedback_reviewed_by_fkey(full_name)
          `)
          .eq('grievance_id', grievanceId)
          .maybeSingle();

        if (!error && data) {
          const fb = mapFeedbackRow(data);
          this.memFeedback.set(grievanceId, fb);
          return fb;
        }

        const fallback = await this.supabase
          .from('feedback')
          .select('*')
          .eq('grievance_id', grievanceId)
          .maybeSingle();

        if (!fallback.error && fallback.data) {
          const fb = mapFeedbackRow(fallback.data);
          this.memFeedback.set(grievanceId, fb);
          return fb;
        }
      } catch {}
    }

    return this.memFeedback.get(grievanceId);
  }

  public async getAllFeedbackReviews(statusFilter?: FeedbackReviewStatus): Promise<GrievanceFeedback[]> {
    const resultsMap = new Map<string, GrievanceFeedback>();

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('feedback')
          .select(`
            *,
            citizen:profiles!feedback_citizen_id_fkey(full_name, mobile),
            reviewer:profiles!feedback_reviewed_by_fkey(full_name),
            grievance:grievances(
              id, tracking_id, description, status, location_address, ward_area, evidence_url,
              assigned_officer_id, sla_due_at, resolved_at, closed_at,
              resolution_evidence_url, resolution_notes,
              category:categories(name),
              department:departments(name),
              officer:profiles!grievances_assigned_officer_id_fkey(full_name)
            )
          `)
          .order('created_at', { ascending: false });

        if (!error && data) {
          for (const row of data) {
            const fb = mapFeedbackRow(row);
            resultsMap.set(fb.grievanceId, fb);
            this.memFeedback.set(fb.grievanceId, fb);
          }
        } else {
          const fallback = await this.supabase
            .from('feedback')
            .select('*')
            .order('created_at', { ascending: false });

          if (!fallback.error && fallback.data) {
            for (const row of fallback.data) {
              const fb = mapFeedbackRow(row);
              resultsMap.set(fb.grievanceId, fb);
              this.memFeedback.set(fb.grievanceId, fb);
            }
          }
        }
      } catch (err: any) {
        console.warn('[DB] Supabase feedback review query notice:', err.message);
      }
    }

    for (const [gId, fb] of this.memFeedback.entries()) {
      if (!resultsMap.has(gId)) {
        resultsMap.set(gId, { ...fb });
      }
    }

    const enrichedList: GrievanceFeedback[] = [];
    for (const fb of resultsMap.values()) {
      // Check memory store first for immediate response
      const memG = this.memGrievances.get(fb.grievanceId);
      const memCitizen = this.memProfiles.get(fb.citizenId);
      const memReviewer = fb.reviewedBy ? this.memProfiles.get(fb.reviewedBy) : undefined;

      const enriched: GrievanceFeedback = {
        ...fb,
        citizenName: fb.citizenName || memCitizen?.fullName || 'Citizen',
        citizenMobile: fb.citizenMobile || memCitizen?.mobile,
        reviewedByName: fb.reviewedByName || memReviewer?.fullName,
        trackingId: fb.trackingId || memG?.trackingId || 'UNKNOWN',
        categoryName: fb.categoryName || memG?.categoryName || 'General',
        departmentName: fb.departmentName || memG?.departmentName,
        description: fb.description || memG?.description || '',
        wardArea: fb.wardArea || memG?.wardArea || '',
        locationAddress: fb.locationAddress || memG?.locationAddress || '',
        currentStatus: fb.currentStatus || memG?.status || 'RESOLVED',
        assignedOfficerId: fb.assignedOfficerId || memG?.assignedOfficerId,
        assignedOfficerName: fb.assignedOfficerName || memG?.assignedOfficerName || 'Not Assigned',
        resolutionEvidenceUrl: fb.resolutionEvidenceUrl || memG?.resolutionEvidenceUrl,
        resolutionNotes: fb.resolutionNotes || memG?.resolutionNotes,
        resolvedAt: fb.resolvedAt || memG?.resolvedAt
      };

      if (!statusFilter || enriched.reviewStatus === statusFilter) {
        enrichedList.push(enriched);
      }
    }

    return enrichedList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public async verifyGrievanceResolution(
    grievanceId: string,
    adminId: string,
    remarks?: string
  ): Promise<{ feedback: GrievanceFeedback; grievance: Grievance }> {
    const grievance = await this.findGrievanceById(grievanceId);
    if (!grievance) throw new Error('Grievance not found');

    const admin = await this.findProfileById(adminId);
    if (!admin || admin.role !== 'ADMIN') {
      throw new Error('Unauthorized: only administrators can verify resolutions.');
    }

    const nowIso = new Date().toISOString();

    grievance.status = 'CLOSED';
    grievance.closedAt = nowIso;
    grievance.updatedAt = nowIso;
    grievance.slaStatus = computeSlaStatus(grievance.slaDueAt, 'CLOSED');
    this.memGrievances.set(grievanceId, grievance);

    let fb = await this.getGrievanceFeedback(grievanceId);
    if (!fb) {
      fb = {
        id: crypto.randomUUID(),
        grievanceId,
        citizenId: grievance.citizenId,
        rating: 5,
        reviewStatus: 'VERIFIED',
        reviewedBy: adminId,
        reviewedByName: admin.fullName,
        reviewedAt: nowIso,
        reviewRemarks: remarks?.trim() || 'Resolution verified by administrator.',
        createdAt: nowIso
      };
    } else {
      fb.reviewStatus = 'VERIFIED';
      fb.reviewedBy = adminId;
      fb.reviewedByName = admin.fullName;
      fb.reviewedAt = nowIso;
      fb.reviewRemarks = remarks?.trim() || 'Resolution verified by administrator.';
    }
    this.memFeedback.set(grievanceId, fb);

    await this.createStatusHistory({
      grievanceId,
      status: 'CLOSED',
      changedById: adminId,
      remarks: remarks?.trim()
        ? `Resolution verified by Administrator: ${remarks.trim()}`
        : 'Resolution verified and closed by Administrator.'
    });

    await this.addRemark({
      grievanceId,
      authorId: adminId,
      authorName: admin.fullName,
      authorRole: 'ADMIN',
      remarkText: remarks?.trim()
        ? `[Resolution Verified] ${remarks.trim()}`
        : '[Resolution Verified] Satisfactory resolution verified by administrator.'
    });

    await this.createNotification({
      userId: grievance.citizenId,
      grievanceId,
      title: 'Resolution Verified & Closed',
      message: `Your grievance ${grievance.trackingId} resolution has been verified by the administrator. The issue is officially closed.${remarks?.trim() ? ` Notes: ${remarks.trim()}` : ''}`
    });

    if (this.supabase && this.isSupabaseConnected) {
      try {
        await this.supabase.from('grievances').update({
          status: 'CLOSED',
          closed_at: nowIso,
          updated_at: nowIso
        }).eq('id', grievanceId);

        await this.supabase.from('feedback').upsert({
          id: fb.id,
          grievance_id: grievanceId,
          citizen_id: grievance.citizenId,
          rating: fb.rating,
          comment: fb.comment || null,
          review_status: 'VERIFIED',
          reviewed_by: adminId,
          reviewed_at: nowIso,
          review_remarks: remarks?.trim() || 'Resolution verified by administrator.'
        }, { onConflict: 'grievance_id' });
      } catch (err: any) {
        console.warn('[DB] Supabase resolution verify notice:', err.message);
      }
    }

    this.saveToDisk();
    return { feedback: fb, grievance };
  }

  public async reopenGrievance(
    grievanceId: string,
    adminId: string,
    reason: string
  ): Promise<{ feedback: GrievanceFeedback; grievance: Grievance }> {
    if (!reason || !reason.trim()) {
      throw new Error('A reason is required to reopen this grievance.');
    }

    const grievance = await this.findGrievanceById(grievanceId);
    if (!grievance) throw new Error('Grievance not found');

    const admin = await this.findProfileById(adminId);
    if (!admin || admin.role !== 'ADMIN') {
      throw new Error('Unauthorized: only administrators can reopen grievances.');
    }

    const nowIso = new Date().toISOString();
    const newStatus: GrievanceStatus = grievance.assignedOfficerId ? 'IN PROGRESS' : 'UNDER REVIEW';

    grievance.status = newStatus;
    grievance.resolvedAt = undefined;
    grievance.closedAt = undefined;
    grievance.updatedAt = nowIso;
    grievance.slaStatus = computeSlaStatus(grievance.slaDueAt, newStatus);
    this.memGrievances.set(grievanceId, grievance);

    let fb = await this.getGrievanceFeedback(grievanceId);
    if (!fb) {
      fb = {
        id: crypto.randomUUID(),
        grievanceId,
        citizenId: grievance.citizenId,
        rating: 1,
        reviewStatus: 'REOPENED',
        reviewedBy: adminId,
        reviewedByName: admin.fullName,
        reviewedAt: nowIso,
        reviewRemarks: reason.trim(),
        createdAt: nowIso
      };
    } else {
      fb.reviewStatus = 'REOPENED';
      fb.reviewedBy = adminId;
      fb.reviewedByName = admin.fullName;
      fb.reviewedAt = nowIso;
      fb.reviewRemarks = reason.trim();
    }
    this.memFeedback.set(grievanceId, fb);

    await this.createStatusHistory({
      grievanceId,
      status: newStatus,
      changedById: adminId,
      remarks: `Grievance reopened by Administrator: ${reason.trim()}`
    });

    await this.addRemark({
      grievanceId,
      authorId: adminId,
      authorName: admin.fullName,
      authorRole: 'ADMIN',
      remarkText: `[Grievance Reopened] Reason: ${reason.trim()}`
    });

    await this.createNotification({
      userId: grievance.citizenId,
      grievanceId,
      title: 'Grievance Reopened for Further Action',
      message: `Your grievance ${grievance.trackingId} has been reopened for further action following administrative review. Reason: ${reason.trim()}`
    });

    if (grievance.assignedOfficerId) {
      await this.createNotification({
        userId: grievance.assignedOfficerId,
        grievanceId,
        title: 'Grievance Reopened by Administrator',
        message: `Grievance ${grievance.trackingId} has been reopened for additional resolution. Citizen feedback requires review. Reason: ${reason.trim()}`
      });
    }

    if (this.supabase && this.isSupabaseConnected) {
      try {
        await this.supabase.from('grievances').update({
          status: newStatus,
          resolved_at: null,
          closed_at: null,
          updated_at: nowIso
        }).eq('id', grievanceId);

        await this.supabase.from('feedback').upsert({
          id: fb.id,
          grievance_id: grievanceId,
          citizen_id: grievance.citizenId,
          rating: fb.rating,
          comment: fb.comment || null,
          review_status: 'REOPENED',
          reviewed_by: adminId,
          reviewed_at: nowIso,
          review_remarks: reason.trim()
        }, { onConflict: 'grievance_id' });
      } catch (err: any) {
        console.warn('[DB] Supabase reopen notice:', err.message);
      }
    }

    this.saveToDisk();
    return { feedback: fb, grievance };
  }

  public async notifyAdmins(params: { grievanceId?: string; title: string; message: string }): Promise<void> {
    const adminIds = new Set<string>();
    for (const p of this.memProfiles.values()) {
      if (p.role === 'ADMIN') {
        adminIds.add(p.id);
      }
    }
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data } = await this.supabase.from('profiles').select('id').eq('role', 'ADMIN');
        if (data) {
          data.forEach(d => adminIds.add(d.id));
        }
      } catch {}
    }
    for (const adminId of adminIds) {
      await this.createNotification({
        userId: adminId,
        grievanceId: params.grievanceId,
        title: params.title,
        message: params.message
      });
    }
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

        if (!error && data) {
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

  public async getOfficerStats(officerId: string, departmentId?: string): Promise<OfficerStats> {
    const all = await this.getOfficerGrievances(officerId, departmentId);
    const assigned = all.length;
    const pendingAction = all.filter(g => g.status === 'ASSIGNED' || g.status === 'SUBMITTED' || g.status === 'UNDER REVIEW').length;
    const inProgress = all.filter(g => g.status === 'IN PROGRESS').length;
    const resolved = all.filter(g => ['RESOLVED', 'CLOSED'].includes(g.status)).length;
    const overdue = all.filter(g => !['RESOLVED', 'CLOSED'].includes(g.status) && computeSlaStatus(g.slaDueAt, g.status) === 'OVERDUE').length;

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
    const unreadContactMessages = await this.getUnreadContactMessageCount();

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
      totalDepartments: departments.length,
      unreadContactMessages
    };
  }

  public async getOfficersWithWorkload(): Promise<(UserProfile & { assignedActiveCount: number; resolvedCount: number })[]> {
    const rawOfficers = await this.getProfilesByRole('OFFICER');
    const officers = Array.isArray(rawOfficers) ? rawOfficers : [];
    const rawGrievances = await this.getAllGrievances();
    const allGrievances = Array.isArray(rawGrievances) ? rawGrievances : [];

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
      const overdue = deptGrievances.filter(g => !['RESOLVED', 'CLOSED'].includes(g.status) && computeSlaStatus(g.slaDueAt, g.status) === 'OVERDUE').length;
      return {
        departmentId: d.id,
        departmentName: d.name,
        departmentCode: d.code,
        total: deptGrievances.length,
        resolved,
        overdue,
        pending: deptGrievances.length - resolved
      };
    });

    const categoryReport = categories.map(c => {
      const catGrievances = all.filter(g => g.categoryId === c.id);
      const resolved = catGrievances.filter(g => ['RESOLVED', 'CLOSED'].includes(g.status)).length;
      return {
        categoryId: c.id,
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
    const existing = await this.findProfileById(userId);
    const nowIso = new Date().toISOString();

    // Never auto-activate accounts that an Admin has SUSPENDED or REJECTED
    const isRestricted =
      existing?.accountStatus === 'SUSPENDED' || existing?.accountStatus === 'REJECTED';
    const nextStatus: AccountStatus = isRestricted
      ? existing!.accountStatus!
      : 'ACTIVE';
    const nextIsActive = isRestricted ? false : true;

    if (existing) {
      existing.isEmailVerified = true;
      existing.emailVerifiedAt = existing.emailVerifiedAt || nowIso;
      existing.isActive = nextIsActive;
      existing.accountStatus = nextStatus;
      existing.statusUpdatedAt = nowIso;
      this.memProfiles.set(userId, existing);
    }

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { error } = await this.supabase
          .from('profiles')
          .update({
            is_active: nextIsActive,
            is_email_verified: true,
            account_status: nextStatus,
            email_verified_at: nowIso,
            status_updated_at: nowIso
          })
          .eq('id', userId);
        if (error && !isRestricted) {
          await this.supabase
            .from('profiles')
            .update({ is_active: true })
            .eq('id', userId);
        }
      } catch {}
    }

    return existing || null;
  }

  public async verifyUserProfileEmailByEmail(email: string): Promise<StoredProfile | null> {
    const cleanEmail = email.toLowerCase().trim();
    const existing = await this.findProfileByEmail(cleanEmail);
    if (!existing) return null;
    return this.verifyUserProfileEmail(existing.id);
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

    if (foundProfile) {
      this.saveToDisk();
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
    if (cleanToken === 'supabase-verified') {
      return { success: true };
    }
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

    if (cleanToken === 'supabase-verified') {
      for (const [key, rec] of this.memRegistrationVerifications.entries()) {
        if (rec.email.toLowerCase() === cleanEmail && !rec.used) {
          rec.used = true;
          this.memRegistrationVerifications.set(key, rec);
          return true;
        }
      }
      return true;
    }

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

  // ==========================================
  // CONTACT MESSAGES (SEPARATE FROM GRIEVANCES)
  // ==========================================

  public async createContactMessage(params: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }): Promise<ContactMessage> {
    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();

    const record: ContactMessage = {
      id,
      name: params.name.trim(),
      email: params.email.trim().toLowerCase(),
      subject: params.subject.trim(),
      message: params.message.trim(),
      status: 'UNREAD',
      createdAt: nowIso,
      updatedAt: nowIso
    };

    this.memContactMessages.set(id, record);
    this.saveContactMessagesBackup();

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('contact_messages')
          .insert({
            id,
            name: record.name,
            email: record.email,
            subject: record.subject,
            message: record.message,
            status: record.status,
            created_at: nowIso,
            updated_at: nowIso
          })
          .select()
          .single();

        if (!error && data) {
          const mapped = mapContactMessageRow(data);
          this.memContactMessages.set(id, mapped);
          this.saveContactMessagesBackup();
          return mapped;
        }
      } catch (err) {
        console.warn('[Supabase contact_messages insert notice]:', err);
      }
    }

    return record;
  }

  public async getContactMessages(status?: ContactMessageStatus): Promise<ContactMessage[]> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        let query = this.supabase
          .from('contact_messages')
          .select('*')
          .order('created_at', { ascending: false });

        if (status) {
          query = query.eq('status', status);
        }

        const { data, error } = await query;
        if (!error && data) {
          const list = data.map(mapContactMessageRow);
          list.forEach(m => this.memContactMessages.set(m.id, m));
          this.saveContactMessagesBackup();
          return list;
        }
      } catch (err) {
        console.warn('[Supabase getContactMessages notice]:', err);
      }
    }

    let all = Array.from(this.memContactMessages.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    if (status) {
      all = all.filter(m => m.status === status);
    }

    return all;
  }

  public async getContactMessageById(id: string): Promise<ContactMessage | null> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('contact_messages')
          .select('*')
          .eq('id', id)
          .single();

        if (!error && data) {
          const mapped = mapContactMessageRow(data);
          this.memContactMessages.set(id, mapped);
          return mapped;
        }
      } catch {}
    }

    return this.memContactMessages.get(id) || null;
  }

  public async updateContactMessageStatus(id: string, status: 'READ' | 'RESOLVED'): Promise<ContactMessage | null> {
    const existing = await this.getContactMessageById(id);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const updated: ContactMessage = {
      ...existing,
      status,
      updatedAt: nowIso
    };

    this.memContactMessages.set(id, updated);
    this.saveContactMessagesBackup();

    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { data, error } = await this.supabase
          .from('contact_messages')
          .update({
            status,
            updated_at: nowIso
          })
          .eq('id', id)
          .select()
          .single();

        if (!error && data) {
          const mapped = mapContactMessageRow(data);
          this.memContactMessages.set(id, mapped);
          this.saveContactMessagesBackup();
          return mapped;
        }
      } catch (err) {
        console.warn('[Supabase updateContactMessageStatus notice]:', err);
      }
    }

    return updated;
  }

  public async getUnreadContactMessageCount(): Promise<number> {
    if (this.supabase && this.isSupabaseConnected) {
      try {
        const { count, error } = await this.supabase
          .from('contact_messages')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'UNREAD');

        if (!error && typeof count === 'number') {
          return count;
        }
      } catch {}
    }

    return Array.from(this.memContactMessages.values()).filter(m => m.status === 'UNREAD').length;
  }
}

export const db = new CentralizedDatabase();
