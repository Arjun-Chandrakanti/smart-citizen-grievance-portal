import fs from 'fs';
import path from 'path';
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
}

export interface EmailOtpRecord {
  id: string;
  email: string;
  otpHash: string;
  expiresAt: string;
  attempts: number;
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

/**
 * CentralizedDatabase
 * Supabase PostgreSQL is the SINGLE SOURCE OF TRUTH for all business data:
 * - profiles
 * - departments
 * - categories
 * - grievances
 * - status_history
 * - remarks
 * - feedback
 * - notifications
 *
 * Local JSON persistence for business data has been completely removed.
 * Protected server-side operations use the Supabase service-role key exclusively.
 */
class CentralizedDatabase {
  private supabase: SupabaseClient;
  public isSupabaseConnected = false;
  private otpMemoryFallback: Map<string, EmailOtpRecord[]> = new Map();

  constructor() {
    const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

    if (!supabaseUrl || !supabaseKey) {
      console.error('❌ Supabase credentials missing from environment!');
      throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables are required.');
    }

    this.supabase = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
    this.isSupabaseConnected = true;
    console.log('✅ Supabase PostgreSQL initialized as Single Source of Truth.');

    // Execute one-time safe migration check from db.json if previous data exists
    this.migrateFromLocalJsonOnce().catch(err => {
      console.warn('⚠️ Note during initial json migration check:', err.message);
    });
  }

  public getSupabaseClient(): SupabaseClient {
    return this.supabase;
  }

  /**
   * One-time safe migration check
   * If db.json contains any existing real profiles or grievances (e.g. GRV-2026-52051),
   * migrate them into Supabase PostgreSQL so no historical data is lost.
   */
  private async migrateFromLocalJsonOnce(): Promise<void> {
    const dataDir = path.join(process.cwd(), 'server', 'data');
    const dbFile = path.join(dataDir, 'db.json');

    if (!fs.existsSync(dbFile)) return;

    try {
      const raw = fs.readFileSync(dbFile, 'utf-8');
      const parsed = JSON.parse(raw);

      let migratedGrievancesCount = 0;
      let migratedProfilesCount = 0;

      // 1. Migrate Profiles
      if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
        for (const p of parsed.profiles) {
          if (!p.email) continue;
          const { data: existing } = await this.supabase
            .from('profiles')
            .select('id')
            .ilike('email', p.email)
            .maybeSingle();

          if (!existing) {
            await this.supabase.from('profiles').insert({
              id: p.id || crypto.randomUUID(),
              email: p.email.toLowerCase(),
              password_hash: p.passwordHash || p.password_hash || '',
              full_name: p.fullName || p.full_name || 'User',
              mobile: p.mobile || null,
              address: p.address || null,
              role: p.role || 'CITIZEN',
              department_id: p.departmentId || p.department_id || null,
              is_active: p.isActive ?? true
            });
            migratedProfilesCount++;
          }
        }
      }

      // 2. Migrate Grievances (e.g. GRV-2026-52051 if present in db.json)
      if (Array.isArray(parsed.grievances) && parsed.grievances.length > 0) {
        // Fetch categories to map category IDs
        const { data: allCats } = await this.supabase.from('categories').select('id, name, department_id');
        const defaultCatId = allCats?.[0]?.id;

        for (const g of parsed.grievances) {
          const trackingId = g.trackingId || g.tracking_id;
          if (!trackingId) continue;

          const { data: existing } = await this.supabase
            .from('grievances')
            .select('id')
            .eq('tracking_id', trackingId)
            .maybeSingle();

          if (!existing) {
            // Find category
            const matchedCat = allCats?.find(c => 
              c.id === g.categoryId || 
              c.name.toLowerCase() === (g.categoryName || '').toLowerCase()
            ) || allCats?.[0];

            await this.supabase.from('grievances').insert({
              id: g.id || crypto.randomUUID(),
              tracking_id: trackingId,
              citizen_id: g.citizenId || g.citizen_id,
              category_id: matchedCat?.id || defaultCatId,
              department_id: g.departmentId || g.department_id || matchedCat?.department_id || null,
              description: g.description,
              location_address: g.locationAddress || g.location_address || 'Address',
              ward_area: g.wardArea || g.ward_area || 'Ward 1',
              latitude: g.latitude || null,
              longitude: g.longitude || null,
              evidence_url: g.evidenceUrl || g.evidence_url || null,
              status: g.status || 'SUBMITTED',
              assigned_officer_id: g.assignedOfficerId || g.assigned_officer_id || null,
              sla_due_at: g.slaDueAt || g.sla_due_at || new Date().toISOString(),
              resolved_at: g.resolvedAt || g.resolved_at || null,
              closed_at: g.closedAt || g.closed_at || null,
              resolution_evidence_url: g.resolutionEvidenceUrl || g.resolution_evidence_url || null,
              resolution_notes: g.resolutionNotes || g.resolution_notes || null
            });
            migratedGrievancesCount++;
          }
        }
      }

      if (migratedProfilesCount > 0 || migratedGrievancesCount > 0) {
        console.log(`📦 Migrated from db.json into Supabase: ${migratedProfilesCount} profiles, ${migratedGrievancesCount} grievances.`);
      }

      // Empty the local file so no business data is stored locally
      fs.writeFileSync(dbFile, JSON.stringify({
        _notice: "Supabase PostgreSQL is the single source of truth. Local JSON business data has been removed.",
        migratedAt: new Date().toISOString()
      }, null, 2), 'utf-8');
    } catch (err: any) {
      console.warn('⚠️ db.json migration check warning:', err.message);
    }
  }

  // ==========================================
  // 1. PROFILES (Citizen, Officer, Admin)
  // ==========================================

  public async findProfileByEmail(email: string): Promise<StoredProfile | null> {
    const { data, error } = await this.supabase
      .from('profiles')
      .select('*, department:departments(name, code)')
      .ilike('email', email.trim())
      .maybeSingle();

    if (error || !data) return null;
    return mapProfileRow(data);
  }

  public async findProfileById(id: string): Promise<StoredProfile | null> {
    const { data, error } = await this.supabase
      .from('profiles')
      .select('*, department:departments(name, code)')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) return null;
    return mapProfileRow(data);
  }

  public async getProfilesByRole(role: UserRole): Promise<StoredProfile[]> {
    const { data, error } = await this.supabase
      .from('profiles')
      .select('*, department:departments(name, code)')
      .eq('role', role)
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data.map(mapProfileRow);
  }

  public async createProfile(profile: StoredProfile): Promise<StoredProfile> {
    const { data, error } = await this.supabase
      .from('profiles')
      .insert({
        id: profile.id || crypto.randomUUID(),
        email: profile.email.toLowerCase().trim(),
        password_hash: profile.passwordHash,
        full_name: profile.fullName.trim(),
        mobile: profile.mobile?.trim() || null,
        address: profile.address?.trim() || null,
        role: profile.role,
        department_id: profile.departmentId || null,
        is_active: profile.isActive ?? true
      })
      .select('*, department:departments(name, code)')
      .single();

    if (error) {
      console.error('Error inserting profile in Supabase:', error);
      throw new Error(`Failed to create user profile: ${error.message}`);
    }

    return mapProfileRow(data);
  }

  public async countProfiles(role?: UserRole): Promise<number> {
    let query = this.supabase.from('profiles').select('*', { count: 'exact', head: true });
    if (role) {
      query = query.eq('role', role);
    }
    const { count, error } = await query;
    if (error) return 0;
    return count || 0;
  }

  // ==========================================
  // 2. DEPARTMENTS
  // ==========================================

  public async getDepartments(): Promise<Department[]> {
    const { data, error } = await this.supabase
      .from('departments')
      .select('*')
      .order('name', { ascending: true });

    if (error || !data) return [];
    return data.map(mapDepartmentRow);
  }

  public async findDepartmentById(id: string): Promise<Department | null> {
    const { data, error } = await this.supabase
      .from('departments')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) return null;
    return mapDepartmentRow(data);
  }

  public async createDepartment(dept: Omit<Department, 'id'>): Promise<Department> {
    const { data, error } = await this.supabase
      .from('departments')
      .insert({
        name: dept.name.trim(),
        code: dept.code.trim().toUpperCase(),
        description: dept.description?.trim() || null
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create department: ${error.message}`);
    }
    return mapDepartmentRow(data);
  }

  // ==========================================
  // 3. CATEGORIES & SLA
  // ==========================================

  public async getCategories(): Promise<Category[]> {
    const { data, error } = await this.supabase
      .from('categories')
      .select('*, department:departments(name, code)')
      .order('name', { ascending: true });

    if (error || !data) return [];
    return data.map(mapCategoryRow);
  }

  public async findCategoryById(id: string): Promise<Category | null> {
    const { data, error } = await this.supabase
      .from('categories')
      .select('*, department:departments(name, code)')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) return null;
    return mapCategoryRow(data);
  }

  public async createCategory(cat: Omit<Category, 'id'>): Promise<Category> {
    const { data, error } = await this.supabase
      .from('categories')
      .insert({
        name: cat.name.trim(),
        department_id: cat.departmentId || null,
        sla_days: cat.slaDays || 5,
        description: cat.description?.trim() || null
      })
      .select('*, department:departments(name, code)')
      .single();

    if (error) {
      throw new Error(`Failed to create category: ${error.message}`);
    }
    return mapCategoryRow(data);
  }

  public async updateCategorySla(id: string, slaDays: number): Promise<Category | null> {
    const { data, error } = await this.supabase
      .from('categories')
      .update({ sla_days: slaDays })
      .eq('id', id)
      .select('*, department:departments(name, code)')
      .maybeSingle();

    if (error || !data) return null;
    return mapCategoryRow(data);
  }

  // ==========================================
  // 4. GRIEVANCES (CRUD, Filtering, Details)
  // ==========================================

  public async getAllGrievances(filters?: {
    status?: string;
    categoryId?: string;
    departmentId?: string;
    search?: string;
  }): Promise<Grievance[]> {
    let query = this.supabase
      .from('grievances')
      .select(GRIEVANCE_SELECT)
      .order('created_at', { ascending: false });

    if (filters?.status && filters.status !== 'ALL') {
      query = query.eq('status', filters.status);
    }
    if (filters?.categoryId && filters.categoryId !== 'ALL') {
      query = query.eq('category_id', filters.categoryId);
    }
    if (filters?.departmentId && filters.departmentId !== 'ALL') {
      query = query.eq('department_id', filters.departmentId);
    }

    const { data, error } = await query;
    if (error || !data) return [];

    let list = data.map(mapGrievanceRow);

    if (filters?.search && filters.search.trim()) {
      const q = filters.search.toLowerCase().trim();
      list = list.filter(g =>
        g.trackingId.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.wardArea.toLowerCase().includes(q) ||
        g.locationAddress.toLowerCase().includes(q) ||
        (g.citizenName && g.citizenName.toLowerCase().includes(q))
      );
    }

    return list;
  }

  public async findGrievanceById(idOrTrackingId: string): Promise<Grievance | null> {
    const queryTerm = idOrTrackingId.trim();

    // Check if it's a tracking ID or UUID
    let query = this.supabase.from('grievances').select(GRIEVANCE_SELECT);
    if (queryTerm.toUpperCase().startsWith('GRV-')) {
      query = query.ilike('tracking_id', queryTerm);
    } else {
      query = query.eq('id', queryTerm);
    }

    const { data, error } = await query.maybeSingle();
    if (error || !data) {
      // Fallback: try by tracking ID if UUID check returned nothing
      const { data: fallbackData } = await this.supabase
        .from('grievances')
        .select(GRIEVANCE_SELECT)
        .ilike('tracking_id', queryTerm)
        .maybeSingle();

      if (!fallbackData) return null;
      return this.enrichGrievanceDetails(mapGrievanceRow(fallbackData));
    }

    return this.enrichGrievanceDetails(mapGrievanceRow(data));
  }

  public async findGrievanceByTrackingId(trackingId: string): Promise<Grievance | null> {
    return this.findGrievanceById(trackingId);
  }

  private async enrichGrievanceDetails(grievance: Grievance): Promise<Grievance> {
    const [historyRes, remarksRes, feedbackRes] = await Promise.all([
      this.supabase
        .from('status_history')
        .select('*, changed_by:profiles(full_name, role)')
        .eq('grievance_id', grievance.id)
        .order('created_at', { ascending: true }),
      this.supabase
        .from('remarks')
        .select('*')
        .eq('grievance_id', grievance.id)
        .order('created_at', { ascending: true }),
      this.supabase
        .from('feedback')
        .select('*')
        .eq('grievance_id', grievance.id)
        .maybeSingle()
    ]);

    grievance.statusHistory = (historyRes.data || []).map(mapStatusHistoryRow);
    grievance.remarks = (remarksRes.data || []).map(mapRemarkRow);
    if (feedbackRes.data) {
      grievance.feedback = mapFeedbackRow(feedbackRes.data);
      grievance.feedbackRating = feedbackRes.data.rating;
      grievance.feedbackComment = feedbackRes.data.comment;
    }

    return grievance;
  }

  public async getCitizenGrievances(citizenId: string): Promise<Grievance[]> {
    const { data, error } = await this.supabase
      .from('grievances')
      .select(GRIEVANCE_SELECT)
      .eq('citizen_id', citizenId)
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data.map(mapGrievanceRow);
  }

  public async getOfficerGrievances(officerId: string): Promise<Grievance[]> {
    const { data, error } = await this.supabase
      .from('grievances')
      .select(GRIEVANCE_SELECT)
      .eq('assigned_officer_id', officerId)
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data.map(mapGrievanceRow);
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
    if (!category) throw new Error('Invalid grievance category.');

    const citizen = await this.findProfileById(params.citizenId);
    const trackingId = generateTrackingId();
    const id = crypto.randomUUID();

    const slaDays = category.slaDays || 5;
    const slaDueAt = new Date(Date.now() + slaDays * 24 * 60 * 60 * 1000).toISOString();

    const { data, error } = await this.supabase
      .from('grievances')
      .insert({
        id,
        tracking_id: trackingId,
        citizen_id: params.citizenId,
        category_id: category.id,
        department_id: category.departmentId || null,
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

    if (error || !data) {
      console.error('Error creating grievance in Supabase:', error);
      throw new Error(`Failed to create grievance: ${error?.message || 'Database error'}`);
    }

    const createdGrievance = mapGrievanceRow(data);

    // 1. Record initial Status History in Supabase
    await this.createStatusHistory({
      grievanceId: id,
      status: 'SUBMITTED',
      changedById: params.citizenId,
      remarks: 'Grievance submitted by citizen'
    });

    // 2. Notify Submitting Citizen (In-app)
    await this.createNotification({
      userId: params.citizenId,
      grievanceId: id,
      title: 'Grievance Registered Successfully',
      message: `Your grievance #${trackingId} has been submitted with an estimated SLA of ${slaDays} days.`
    });

    // 2b. Dispatch Grievance Submitted Email (Non-blocking)
    try {
      if (citizen?.email) {
        sendGrievanceSubmittedEmail({
          citizenEmail: citizen.email,
          citizenName: citizen.fullName,
          trackingId,
          categoryName: category.name,
          departmentName: category.departmentName || undefined,
          wardArea: params.wardArea,
          submissionDate: data.created_at,
          status: 'SUBMITTED'
        }).catch(err => {
          console.warn('[EmailService] Grievance submission email error:', err);
        });
      }
    } catch (emailErr) {
      console.warn('[EmailService] Failed to dispatch submission email:', emailErr);
    }

    // 3. Notify Admins
    const admins = await this.getProfilesByRole('ADMIN');
    for (const admin of admins) {
      await this.createNotification({
        userId: admin.id,
        grievanceId: id,
        title: 'New Grievance Submitted',
        message: `Grievance #${trackingId} in "${category.name}" requires administrative review.`
      });
    }

    return createdGrievance;
  }

  public async assignOfficer(
    grievanceId: string, 
    officerId: string, 
    adminId: string, 
    remarks?: string
  ): Promise<Grievance | null> {
    const grievance = await this.findGrievanceById(grievanceId);
    if (!grievance) return null;

    const officer = await this.findProfileById(officerId);
    if (!officer || officer.role !== 'OFFICER') {
      throw new Error('Assigned user must be a registered Officer.');
    }

    const now = new Date().toISOString();

    const { data, error } = await this.supabase
      .from('grievances')
      .update({
        assigned_officer_id: officer.id,
        status: 'ASSIGNED',
        updated_at: now
      })
      .eq('id', grievance.id)
      .select(GRIEVANCE_SELECT)
      .single();

    if (error || !data) {
      throw new Error(`Failed to assign officer: ${error?.message}`);
    }

    const updated = mapGrievanceRow(data);

    // Record Status History
    await this.createStatusHistory({
      grievanceId: grievance.id,
      status: 'ASSIGNED',
      changedById: adminId,
      remarks: remarks || `Assigned to Officer ${officer.fullName}`
    });

    // Notify Officer
    await this.createNotification({
      userId: officer.id,
      grievanceId: grievance.id,
      title: 'New Grievance Assigned to You',
      message: `You have been assigned grievance #${grievance.trackingId} in ${grievance.wardArea}.`
    });

    // Notify Citizen (In-app)
    await this.createNotification({
      userId: grievance.citizenId,
      grievanceId: grievance.id,
      title: 'Officer Assigned to Your Grievance',
      message: `Grievance #${grievance.trackingId} has been assigned to Officer ${officer.fullName} for inspection.`
    });

    // Dispatch Grievance Assigned Email (Non-blocking)
    try {
      const citizen = await this.findProfileById(grievance.citizenId);
      if (citizen?.email) {
        sendGrievanceAssignedEmail({
          citizenEmail: citizen.email,
          citizenName: citizen.fullName,
          trackingId: grievance.trackingId,
          categoryName: grievance.categoryName,
          departmentName: grievance.departmentName || undefined,
          wardArea: grievance.wardArea || undefined,
          officerName: officer.fullName,
          assignmentDate: now,
          status: 'ASSIGNED'
        }).catch(err => {
          console.warn('[EmailService] Grievance assigned email error:', err);
        });
      }
    } catch (emailErr) {
      console.warn('[EmailService] Failed to dispatch assignment email:', emailErr);
    }

    return updated;
  }

  public async updateOfficerStatus(params: {
    grievanceId: string;
    officerId: string;
    newStatus: GrievanceStatus;
    remarks?: string;
    resolutionEvidenceUrl?: string;
    resolutionNotes?: string;
  }): Promise<Grievance | null> {
    const grievance = await this.findGrievanceById(params.grievanceId);
    if (!grievance) return null;

    const officer = await this.findProfileById(params.officerId);
    const now = new Date().toISOString();

    const updatePayload: Record<string, any> = {
      status: params.newStatus,
      updated_at: now
    };

    if (params.resolutionEvidenceUrl) {
      updatePayload.resolution_evidence_url = params.resolutionEvidenceUrl;
    }
    if (params.resolutionNotes) {
      updatePayload.resolution_notes = params.resolutionNotes;
    }
    if (params.newStatus === 'RESOLVED') {
      updatePayload.resolved_at = now;
    } else if (params.newStatus === 'CLOSED') {
      updatePayload.closed_at = now;
    }

    const { data, error } = await this.supabase
      .from('grievances')
      .update(updatePayload)
      .eq('id', grievance.id)
      .select(GRIEVANCE_SELECT)
      .single();

    if (error || !data) {
      throw new Error(`Failed to update grievance status: ${error?.message}`);
    }

    const updated = mapGrievanceRow(data);

    // Record Status History
    await this.createStatusHistory({
      grievanceId: grievance.id,
      status: params.newStatus,
      changedById: params.officerId,
      remarks: params.remarks || params.resolutionNotes || `Status updated to ${params.newStatus}`
    });

    // Notify Citizen (In-app)
    await this.createNotification({
      userId: grievance.citizenId,
      grievanceId: grievance.id,
      title: `Grievance Status: ${params.newStatus}`,
      message: params.newStatus === 'RESOLVED'
        ? `Your grievance #${grievance.trackingId} has been resolved! Please submit your feedback.`
        : `Grievance #${grievance.trackingId} is now ${params.newStatus}. Officer note: ${params.remarks || 'In progress'}.`
    });

    // Dispatch Status / Resolved Email (Non-blocking)
    try {
      const citizen = await this.findProfileById(grievance.citizenId);
      if (citizen?.email) {
        if (params.newStatus === 'RESOLVED') {
          sendGrievanceResolvedEmail({
            citizenEmail: citizen.email,
            citizenName: citizen.fullName,
            trackingId: grievance.trackingId,
            categoryName: grievance.categoryName,
            departmentName: grievance.departmentName || undefined,
            wardArea: grievance.wardArea || undefined,
            resolutionNotes: params.resolutionNotes || params.remarks || undefined,
            resolutionDate: now,
            status: 'RESOLVED'
          }).catch(err => {
            console.warn('[EmailService] Grievance resolved email error:', err);
          });
        } else {
          sendGrievanceStatusEmail({
            citizenEmail: citizen.email,
            citizenName: citizen.fullName,
            trackingId: grievance.trackingId,
            categoryName: grievance.categoryName,
            departmentName: grievance.departmentName || undefined,
            wardArea: grievance.wardArea || undefined,
            status: params.newStatus,
            remarks: params.remarks || params.resolutionNotes || undefined,
            updatedDate: now
          }).catch(err => {
            console.warn('[EmailService] Grievance status email error:', err);
          });
        }
      }
    } catch (emailErr) {
      console.warn('[EmailService] Failed to dispatch status email:', emailErr);
    }

    return updated;
  }

  public async updateGrievanceStatus(
    grievanceId: string, 
    status: GrievanceStatus, 
    changedById: string, 
    remarks?: string
  ): Promise<Grievance | null> {
    const grievance = await this.findGrievanceById(grievanceId);
    if (!grievance) return null;

    const now = new Date().toISOString();
    const updatePayload: Record<string, any> = {
      status,
      updated_at: now
    };
    if (status === 'CLOSED') updatePayload.closed_at = now;
    if (status === 'RESOLVED') updatePayload.resolved_at = now;

    const { data, error } = await this.supabase
      .from('grievances')
      .update(updatePayload)
      .eq('id', grievance.id)
      .select(GRIEVANCE_SELECT)
      .single();

    if (error || !data) {
      throw new Error(`Failed to update status: ${error?.message}`);
    }

    // Status History
    await this.createStatusHistory({
      grievanceId: grievance.id,
      status,
      changedById,
      remarks: remarks || `Status set to ${status} by administrator`
    });

    // Notify Citizen (In-app)
    await this.createNotification({
      userId: grievance.citizenId,
      grievanceId: grievance.id,
      title: `Grievance Update: ${status}`,
      message: `Your grievance #${grievance.trackingId} status has been updated to "${status}".`
    });

    // Dispatch Status / Resolved Email (Non-blocking)
    try {
      const citizen = await this.findProfileById(grievance.citizenId);
      if (citizen?.email) {
        if (status === 'RESOLVED') {
          sendGrievanceResolvedEmail({
            citizenEmail: citizen.email,
            citizenName: citizen.fullName,
            trackingId: grievance.trackingId,
            categoryName: grievance.categoryName,
            departmentName: grievance.departmentName || undefined,
            wardArea: grievance.wardArea || undefined,
            resolutionNotes: remarks || undefined,
            resolutionDate: now,
            status: 'RESOLVED'
          }).catch(err => {
            console.warn('[EmailService] Grievance resolved email error:', err);
          });
        } else {
          sendGrievanceStatusEmail({
            citizenEmail: citizen.email,
            citizenName: citizen.fullName,
            trackingId: grievance.trackingId,
            categoryName: grievance.categoryName,
            departmentName: grievance.departmentName || undefined,
            wardArea: grievance.wardArea || undefined,
            status,
            remarks: remarks || undefined,
            updatedDate: now
          }).catch(err => {
            console.warn('[EmailService] Grievance status email error:', err);
          });
        }
      }
    } catch (emailErr) {
      console.warn('[EmailService] Failed to dispatch status email:', emailErr);
    }

    return mapGrievanceRow(data);
  }

  // ==========================================
  // 5. STATUS HISTORY
  // ==========================================

  public async createStatusHistory(item: {
    grievanceId: string;
    status: GrievanceStatus;
    changedById: string;
    remarks?: string;
  }): Promise<StatusHistoryItem> {
    const { data, error } = await this.supabase
      .from('status_history')
      .insert({
        grievance_id: item.grievanceId,
        status: item.status,
        changed_by_id: item.changedById,
        remarks: item.remarks || null
      })
      .select('*, changed_by:profiles(full_name, role)')
      .single();

    if (error) {
      console.warn('Warning inserting status history:', error.message);
      return {
        id: crypto.randomUUID(),
        grievanceId: item.grievanceId,
        status: item.status,
        changedById: item.changedById,
        remarks: item.remarks,
        createdAt: new Date().toISOString(),
        date: new Date().toISOString()
      };
    }

    return mapStatusHistoryRow(data);
  }

  // ==========================================
  // 6. REMARKS
  // ==========================================

  public async addRemark(item: {
    grievanceId: string;
    authorId: string;
    authorName: string;
    authorRole: UserRole;
    remarkText: string;
  }): Promise<RemarkItem> {
    const { data, error } = await this.supabase
      .from('remarks')
      .insert({
        grievance_id: item.grievanceId,
        author_id: item.authorId,
        author_name: item.authorName,
        author_role: item.authorRole,
        remark_text: item.remarkText
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to add remark: ${error.message}`);
    }

    return mapRemarkRow(data);
  }

  // ==========================================
  // 7. FEEDBACK
  // ==========================================

  public async submitFeedback(item: {
    grievanceId: string;
    citizenId: string;
    rating: number;
    comment?: string;
  }): Promise<GrievanceFeedback> {
    const { data, error } = await this.supabase
      .from('feedback')
      .upsert({
        grievance_id: item.grievanceId,
        citizen_id: item.citizenId,
        rating: item.rating,
        comment: item.comment?.trim() || null
      }, { onConflict: 'grievance_id' })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to submit feedback: ${error.message}`);
    }

    return mapFeedbackRow(data);
  }

  public async getGrievanceFeedback(grievanceId: string): Promise<GrievanceFeedback | null> {
    const { data, error } = await this.supabase
      .from('feedback')
      .select('*')
      .eq('grievance_id', grievanceId)
      .maybeSingle();

    if (error || !data) return null;
    return mapFeedbackRow(data);
  }

  // ==========================================
  // 8. NOTIFICATIONS
  // ==========================================

  public async createNotification(item: {
    userId: string;
    grievanceId?: string;
    title: string;
    message: string;
  }): Promise<NotificationItem> {
    const { data, error } = await this.supabase
      .from('notifications')
      .insert({
        user_id: item.userId,
        grievance_id: item.grievanceId || null,
        title: item.title,
        message: item.message,
        is_read: false
      })
      .select('*, grievance:grievances(tracking_id)')
      .single();

    if (error) {
      console.warn('Warning creating notification:', error.message);
      return {
        id: crypto.randomUUID(),
        userId: item.userId,
        grievanceId: item.grievanceId,
        title: item.title,
        message: item.message,
        isRead: false,
        createdAt: new Date().toISOString()
      };
    }

    return mapNotificationRow(data);
  }

  public async getUserNotifications(userId: string): Promise<NotificationItem[]> {
    const { data, error } = await this.supabase
      .from('notifications')
      .select('*, grievance:grievances(tracking_id)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data.map(mapNotificationRow);
  }

  public async markNotificationRead(id: string, userId: string): Promise<boolean> {
    const { error } = await this.supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id)
      .eq('user_id', userId);

    return !error;
  }

  public async markAllNotificationsRead(userId: string): Promise<void> {
    await this.supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', userId);
  }

  // ==========================================
  // 9. AGGREGATE STATISTICS (Direct Supabase Queries)
  // ==========================================

  public async getPublicStats(): Promise<PublicStats> {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [allRes, todayRes, resolvedRes, underProcessRes] = await Promise.all([
      this.supabase.from('grievances').select('*', { count: 'exact', head: true }),
      this.supabase.from('grievances').select('*', { count: 'exact', head: true }).gte('created_at', startOfToday.toISOString()),
      this.supabase.from('grievances').select('*', { count: 'exact', head: true }).in('status', ['RESOLVED', 'CLOSED']),
      this.supabase.from('grievances').select('*', { count: 'exact', head: true }).in('status', ['UNDER REVIEW', 'ASSIGNED', 'IN PROGRESS'])
    ]);

    return {
      totalGrievances: allRes.count || 0,
      registeredToday: todayRes.count || 0,
      grievancesResolved: resolvedRes.count || 0,
      grievancesUnderProcess: underProcessRes.count || 0
    };
  }

  public async getCitizenStats(citizenId: string): Promise<CitizenStats> {
    const list = await this.getCitizenGrievances(citizenId);
    return {
      myTotalGrievances: list.length,
      pending: list.filter(g => g.status === 'SUBMITTED' || g.status === 'UNDER REVIEW').length,
      inProgress: list.filter(g => g.status === 'ASSIGNED' || g.status === 'IN PROGRESS').length,
      resolved: list.filter(g => g.status === 'RESOLVED' || g.status === 'CLOSED').length
    };
  }

  public async getOfficerStats(officerId: string): Promise<OfficerStats> {
    const list = await this.getOfficerGrievances(officerId);
    return {
      assigned: list.length,
      pendingAction: list.filter(g => g.status === 'ASSIGNED').length,
      inProgress: list.filter(g => g.status === 'IN PROGRESS').length,
      resolved: list.filter(g => g.status === 'RESOLVED' || g.status === 'CLOSED').length,
      overdue: list.filter(g => g.slaStatus === 'OVERDUE').length
    };
  }

  public async getAdminStats(): Promise<AdminStats> {
    const all = await this.getAllGrievances();
    const [citizensCount, officersCount, deptsCount] = await Promise.all([
      this.countProfiles('CITIZEN'),
      this.countProfiles('OFFICER'),
      this.supabase.from('departments').select('*', { count: 'exact', head: true }).then(r => r.count || 0)
    ]);

    return {
      totalGrievances: all.length,
      pending: all.filter(g => g.status === 'SUBMITTED').length,
      underReview: all.filter(g => g.status === 'UNDER REVIEW').length,
      assigned: all.filter(g => g.status === 'ASSIGNED').length,
      inProgress: all.filter(g => g.status === 'IN PROGRESS').length,
      resolved: all.filter(g => g.status === 'RESOLVED' || g.status === 'CLOSED').length,
      overdue: all.filter(g => g.slaStatus === 'OVERDUE').length,
      totalCitizens: citizensCount,
      totalOfficers: officersCount,
      totalDepartments: deptsCount
    };
  }

  public async getOfficersWithWorkload(): Promise<any[]> {
    const officers = await this.getProfilesByRole('OFFICER');
    const all = await this.getAllGrievances();

    return officers.map(o => {
      const officerGrievances = all.filter(g => g.assignedOfficerId === o.id);
      const assignedCount = officerGrievances.filter(g => g.status !== 'RESOLVED' && g.status !== 'CLOSED').length;
      const resolvedCount = officerGrievances.filter(g => g.status === 'RESOLVED' || g.status === 'CLOSED').length;
      return {
        id: o.id,
        email: o.email,
        fullName: o.fullName,
        mobile: o.mobile,
        departmentId: o.departmentId,
        departmentName: o.departmentName,
        isActive: o.isActive,
        assignedActiveCount: assignedCount,
        resolvedCount,
        createdAt: o.createdAt
      };
    });
  }

  public async getReports(): Promise<any> {
    const [all, categories, departments] = await Promise.all([
      this.getAllGrievances(),
      this.getCategories(),
      this.getDepartments()
    ]);

    // Group by status
    const statusCounts: Record<string, number> = {};
    for (const g of all) {
      statusCounts[g.status] = (statusCounts[g.status] || 0) + 1;
    }

    // Group by department
    const departmentReport = departments.map(d => {
      const deptGrievances = all.filter(g => g.departmentId === d.id);
      return {
        id: d.id,
        name: d.name,
        code: d.code,
        total: deptGrievances.length,
        resolved: deptGrievances.filter(g => g.status === 'RESOLVED' || g.status === 'CLOSED').length,
        pending: deptGrievances.filter(g => g.status !== 'RESOLVED' && g.status !== 'CLOSED').length,
        overdue: deptGrievances.filter(g => g.slaStatus === 'OVERDUE').length
      };
    });

    // Group by category
    const categoryReport = categories.map(c => {
      const catGrievances = all.filter(g => g.categoryId === c.id);
      return {
        id: c.id,
        name: c.name,
        slaDays: c.slaDays,
        total: catGrievances.length,
        resolved: catGrievances.filter(g => g.status === 'RESOLVED' || g.status === 'CLOSED').length,
        pending: catGrievances.filter(g => g.status !== 'RESOLVED' && g.status !== 'CLOSED').length
      };
    });

    // SLA compliance
    const resolvedItems = all.filter(g => g.status === 'RESOLVED' || g.status === 'CLOSED');
    const onTimeResolutions = resolvedItems.filter(g => {
      if (!g.resolvedAt) return false;
      return new Date(g.resolvedAt).getTime() <= new Date(g.slaDueAt).getTime();
    }).length;

    const slaComplianceRate = resolvedItems.length > 0 
      ? Math.round((onTimeResolutions / resolvedItems.length) * 100) 
      : 100;

    return {
      totalGrievances: all.length,
      statusCounts,
      departmentReport,
      categoryReport,
      slaComplianceRate,
      onTimeResolutions,
      totalResolved: resolvedItems.length,
      overdueActive: all.filter(g => g.slaStatus === 'OVERDUE').length
    };
  }

  // ==========================================
  // 10. EMAIL OTP MANAGEMENT
  // ==========================================

  public async storeOtp(params: {
    email: string;
    otpHash: string;
    expiresAt: Date;
  }): Promise<void> {
    const normalizedEmail = params.email.toLowerCase().trim();
    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const expiresIso = params.expiresAt.toISOString();

    const newRecord: EmailOtpRecord = {
      id,
      email: normalizedEmail,
      otpHash: params.otpHash,
      expiresAt: expiresIso,
      attempts: 0,
      used: false,
      createdAt: nowIso
    };

    // Keep memory fallback in sync
    const list = this.otpMemoryFallback.get(normalizedEmail) || [];
    list.forEach(item => { item.used = true; });
    list.push(newRecord);
    this.otpMemoryFallback.set(normalizedEmail, list);

    // Try Supabase email_otps table
    try {
      // Invalidate existing active OTPs for this email
      await this.supabase
        .from('email_otps')
        .update({ used: true })
        .ilike('email', normalizedEmail)
        .eq('used', false);

      // Insert new hashed OTP record
      const { error } = await this.supabase
        .from('email_otps')
        .insert({
          id,
          email: normalizedEmail,
          otp_hash: params.otpHash,
          expires_at: expiresIso,
          attempts: 0,
          used: false,
          created_at: nowIso
        });

      if (error && error.code !== 'PGRST205') {
        console.warn('[DB] Notice on email_otps insert:', error.message);
      }
    } catch {
      // Memory fallback handles the state safely
    }
  }

  public async getLatestActiveOtp(email: string): Promise<EmailOtpRecord | null> {
    const normalizedEmail = email.toLowerCase().trim();

    try {
      const { data, error } = await this.supabase
        .from('email_otps')
        .select('*')
        .ilike('email', normalizedEmail)
        .eq('used', false)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && data) {
        return {
          id: data.id,
          email: data.email,
          otpHash: data.otp_hash,
          expiresAt: data.expires_at,
          attempts: data.attempts || 0,
          used: data.used || false,
          createdAt: data.created_at
        };
      }
    } catch {
      // Fallback below
    }

    // Fallback to memory store
    const list = this.otpMemoryFallback.get(normalizedEmail) || [];
    const active = list.slice().reverse().find(o => !o.used);
    return active || null;
  }

  public async incrementOtpAttempts(id: string, email: string): Promise<number> {
    const normalizedEmail = email.toLowerCase().trim();
    let newAttempts = 1;

    // Memory store update
    const list = this.otpMemoryFallback.get(normalizedEmail) || [];
    const item = list.find(o => o.id === id);
    if (item) {
      item.attempts += 1;
      newAttempts = item.attempts;
    }

    // Supabase update
    try {
      const { data } = await this.supabase
        .from('email_otps')
        .select('attempts')
        .eq('id', id)
        .maybeSingle();

      if (data) {
        newAttempts = (data.attempts || 0) + 1;
        await this.supabase
          .from('email_otps')
          .update({ attempts: newAttempts })
          .eq('id', id);
      }
    } catch {}

    return newAttempts;
  }

  public async markOtpUsed(id: string, email: string): Promise<void> {
    const normalizedEmail = email.toLowerCase().trim();

    // Memory store update
    const list = this.otpMemoryFallback.get(normalizedEmail) || [];
    const item = list.find(o => o.id === id);
    if (item) {
      item.used = true;
    }

    // Supabase update
    try {
      await this.supabase
        .from('email_otps')
        .update({ used: true })
        .eq('id', id);
    } catch {}
  }

  public async getLastOtpSentAt(email: string): Promise<Date | null> {
    const normalizedEmail = email.toLowerCase().trim();

    try {
      const { data, error } = await this.supabase
        .from('email_otps')
        .select('created_at')
        .ilike('email', normalizedEmail)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && data?.created_at) {
        return new Date(data.created_at);
      }
    } catch {}

    // Fallback to memory store
    const list = this.otpMemoryFallback.get(normalizedEmail) || [];
    if (list.length > 0) {
      const last = list[list.length - 1];
      return new Date(last.createdAt);
    }

    return null;
  }
}

export const db = new CentralizedDatabase();
