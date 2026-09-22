import type { 
  UserProfile, 
  UserRole, 
  Grievance, 
  PublicStats, 
  CitizenStats, 
  OfficerStats, 
  AdminStats, 
  Category, 
  Department, 
  NotificationItem, 
  PublicGrievanceTrackResult,
  GrievanceStatus 
} from '../types.ts';

const TOKEN_KEY = 'scgp_auth_token';
const USER_KEY = 'scgp_auth_user';

export const apiClient = {
  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
  },

  setAuth(token: string, user: UserProfile, remember = true) {
    if (remember) {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } else {
      sessionStorage.setItem(TOKEN_KEY, token);
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    }
  },

  getStoredUser(): UserProfile | null {
    const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  clearAuth() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  },

  async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> || {})
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(endpoint, {
      ...options,
      headers
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errorMsg = data.error || data.message || `Request failed with status ${response.status}`;
      throw new Error(errorMsg);
    }

    return data as T;
  },

  // Auth endpoints
  async login(email: string, password: string, requestedRole: UserRole) {
    return this.request<{ 
      requiresOtp?: boolean;
      message: string; 
      notice?: string;
      email?: string;
      token?: string; 
      user?: UserProfile;
      cooldownSeconds?: number;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, requestedRole })
    });
  },

  async requestOtp(email: string, requestedRole: UserRole) {
    return this.request<{
      success: boolean;
      requiresOtp: boolean;
      email: string;
      notice?: string;
      message: string;
      cooldownSeconds: number;
    }>('/api/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ email, requestedRole })
    });
  },

  async verifyOtp(email: string, otp: string, requestedRole?: UserRole) {
    return this.request<{ message: string; token: string; user: UserProfile }>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp, requestedRole })
    });
  },

  async resendOtp(email: string) {
    return this.request<{ 
      message: string; 
      notice?: string;
      deliveredTo?: string;
      isTestingRedirect?: boolean;
      cooldownSeconds: number;
    }>('/api/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  },

  async registerCitizen(data: {
    fullName: string;
    email: string;
    mobile?: string;
    password: string;
    confirmPassword: string;
    address?: string;
  }) {
    return this.request<{ message: string; token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async getMe() {
    return this.request<{ user: UserProfile }>('/api/auth/me');
  },

  async checkAdminExists() {
    return this.request<{ hasAdmin: boolean }>('/api/auth/admin-exists');
  },

  async initAdmin(data: { fullName: string; email: string; password: string; mobile?: string }) {
    return this.request<{ message: string; token: string; user: UserProfile }>('/api/auth/init-admin', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  // Public endpoints
  async getPublicStats(): Promise<PublicStats> {
    return this.request<PublicStats>('/api/public/stats');
  },

  async trackPublicGrievance(trackingId: string): Promise<PublicGrievanceTrackResult> {
    return this.request<PublicGrievanceTrackResult>(`/api/public/track/${encodeURIComponent(trackingId)}`);
  },

  async getPublicCategories(): Promise<Category[]> {
    return this.request<Category[]>('/api/public/categories');
  },

  async getPublicDepartments(): Promise<Department[]> {
    return this.request<Department[]>('/api/public/departments');
  },

  // Citizen endpoints
  async getCitizenStats(): Promise<CitizenStats> {
    return this.request<CitizenStats>('/api/citizen/stats');
  },

  async getCitizenGrievances(): Promise<Grievance[]> {
    return this.request<Grievance[]>('/api/citizen/grievances');
  },

  async getCitizenGrievanceDetail(id: string): Promise<Grievance> {
    return this.request<Grievance>(`/api/citizen/grievances/${id}`);
  },

  async lodgeGrievance(data: {
    categoryId: string;
    description: string;
    locationAddress: string;
    wardArea: string;
    latitude?: number;
    longitude?: number;
    evidenceUrl?: string;
  }): Promise<{ message: string; grievance: Grievance }> {
    return this.request<{ message: string; grievance: Grievance }>('/api/citizen/grievances', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async submitFeedback(data: { grievanceId: string; rating: number; comment?: string }) {
    return this.request<{ message: string }>('/api/citizen/feedback', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  // Officer endpoints
  async getOfficerStats(): Promise<OfficerStats> {
    return this.request<OfficerStats>('/api/officer/stats');
  },

  async getOfficerGrievances(): Promise<Grievance[]> {
    return this.request<Grievance[]>('/api/officer/grievances');
  },

  async getOfficerGrievanceDetail(id: string): Promise<Grievance> {
    return this.request<Grievance>(`/api/officer/grievances/${id}`);
  },

  async updateOfficerStatus(id: string, data: {
    newStatus: GrievanceStatus;
    remarks?: string;
    resolutionEvidenceUrl?: string;
    resolutionNotes?: string;
  }): Promise<{ message: string; grievance: Grievance }> {
    return this.request<{ message: string; grievance: Grievance }>(`/api/officer/grievances/${id}/status`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async addOfficerRemark(id: string, remarkText: string) {
    return this.request<{ message: string }>(`/api/officer/grievances/${id}/remarks`, {
      method: 'POST',
      body: JSON.stringify({ remarkText })
    });
  },

  // Admin endpoints
  async getAdminStats(): Promise<AdminStats> {
    return this.request<AdminStats>('/api/admin/stats');
  },

  async getAdminGrievances(params?: { status?: string; categoryId?: string; departmentId?: string; search?: string }): Promise<Grievance[]> {
    const searchParams = new URLSearchParams();
    if (params?.status) searchParams.set('status', params.status);
    if (params?.categoryId) searchParams.set('categoryId', params.categoryId);
    if (params?.departmentId) searchParams.set('departmentId', params.departmentId);
    if (params?.search) searchParams.set('search', params.search);
    const qs = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return this.request<Grievance[]>(`/api/admin/grievances${qs}`);
  },

  async getAdminGrievanceDetail(id: string): Promise<Grievance> {
    return this.request<Grievance>(`/api/admin/grievances/${id}`);
  },

  async assignOfficer(id: string, officerId: string, remarks?: string) {
    return this.request<{ message: string; grievance: Grievance }>(`/api/admin/grievances/${id}/assign`, {
      method: 'POST',
      body: JSON.stringify({ officerId, remarks })
    });
  },

  async updateGrievanceStatusAdmin(id: string, status: GrievanceStatus, remarks?: string) {
    return this.request<{ message: string; grievance: Grievance }>(`/api/admin/grievances/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, remarks })
    });
  },

  async getOfficersList(): Promise<(UserProfile & { assignedActiveCount: number; resolvedCount: number })[]> {
    return this.request<(UserProfile & { assignedActiveCount: number; resolvedCount: number })[]>('/api/admin/officers');
  },

  async createOfficer(data: { fullName: string; email: string; mobile?: string; password: string; departmentId?: string }) {
    return this.request<{ message: string; officer: UserProfile }>('/api/admin/officers', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async getAdminDepartments(): Promise<Department[]> {
    return this.request<Department[]>('/api/admin/departments');
  },

  async createDepartment(data: { name: string; code: string; description?: string }) {
    return this.request<{ message: string; department: Department }>('/api/admin/departments', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async getAdminCategories(): Promise<Category[]> {
    return this.request<Category[]>('/api/admin/categories');
  },

  async createCategory(data: { name: string; departmentId?: string; slaDays: number; description?: string }) {
    return this.request<{ message: string; category: Category }>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async updateCategorySla(id: string, slaDays: number) {
    return this.request<{ message: string; category: Category }>(`/api/admin/categories/${id}/sla`, {
      method: 'PATCH',
      body: JSON.stringify({ slaDays })
    });
  },

  async getAdminReports() {
    return this.request<{
      totalGrievances: number;
      statusCounts: Record<string, number>;
      departmentReport: any[];
      categoryReport: any[];
      slaComplianceRate: number;
      onTimeResolutions: number;
      totalResolved: number;
      overdueActive: number;
    }>('/api/admin/reports');
  },

  // Notifications
  async getNotifications(): Promise<NotificationItem[]> {
    return this.request<NotificationItem[]>('/api/notifications');
  },

  async markNotificationRead(id: string) {
    return this.request<{ success: boolean }>(`/api/notifications/${id}/read`, { method: 'PATCH' });
  },

  async markAllNotificationsRead() {
    return this.request<{ success: boolean }>('/api/notifications/read-all', { method: 'POST' });
  },

  // Evidence upload
  async uploadEvidence(base64Data: string, fileName?: string): Promise<{ url: string; fileName: string; storageType: string }> {
    return this.request<{ url: string; fileName: string; storageType: string }>('/api/upload', {
      method: 'POST',
      body: JSON.stringify({ base64Data, fileName })
    });
  },

  // System status
  async getSystemStatus() {
    return this.request<{
      isSupabaseConnected: boolean;
      supabaseUrl: string | null;
      totalGrievances: number;
      hasAdmin: boolean;
    }>('/api/system/status');
  }
};
