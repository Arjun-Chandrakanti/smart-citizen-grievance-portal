import type { 
  UserProfile, 
  UserRole, 
  Grievance, 
  GrievanceFeedback,
  FeedbackReviewStatus,
  PublicStats, 
  CitizenStats, 
  OfficerStats, 
  AdminStats, 
  Category, 
  Department, 
  PublicOfficer,
  NotificationItem, 
  PublicGrievanceTrackResult,
  GrievanceStatus,
  AiAssignmentResult,
  ContactMessage,
  ContactMessageStatus,
  AccountStatus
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
      const errorMsg = data.details 
        ? `${data.error || 'Request failed'}: ${data.details}`
        : (data.error || data.message || `Request failed with status ${response.status}`);
      const err: any = new Error(errorMsg);
      err.status = response.status;
      err.details = data.details;
      err.isUnverified = data.isUnverified;
      err.accountStatus = data.accountStatus;
      err.email = data.email;
      err.code = data.code;
      err.error = data.error;
      err.isDuplicate = data.isDuplicate;
      err.duplicate = data.duplicate;
      err.isInvalid = data.isInvalid;
      throw err;
    }

    return data as T;
  },

  // Auth endpoints
  async login(email: string, password: string, requestedRole?: UserRole) {
    return this.request<{ 
      message: string; 
      token: string; 
      user: UserProfile;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, requestedRole })
    });
  },

  // Citizen Email-First Verification Step 1 & 2
  async sendRegistrationEmail(email: string) {
    return this.request<{
      success: boolean;
      message: string;
      email: string;
      token: string;
      verificationUrl?: string;
    }>('/api/auth/register-email', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  },

  // Citizen Email Verification Step 3
  async verifyRegistrationToken(token: string) {
    return this.request<{
      success: boolean;
      message: string;
      email: string;
      token: string;
    }>('/api/auth/verify-registration-token', {
      method: 'POST',
      body: JSON.stringify({ token })
    });
  },

  // Polling verification status
  async checkRegistrationStatus(token: string, email?: string) {
    const params = new URLSearchParams();
    if (token) params.set('token', token);
    if (email) params.set('email', email);
    return this.request<{
      isVerified: boolean;
      email: string;
      token: string;
    }>(`/api/auth/registration-status?${params.toString()}`);
  },

  async registerCitizen(data: {
    fullName: string;
    email: string;
    confirmEmail?: string;
    mobile: string;
    confirmMobile?: string;
    password: string;
    confirmPassword?: string;
    address?: string;
    registrationToken?: string;
  }) {
    return this.request<{
      success: boolean;
      message: string;
      email: string;
      token?: string;
      accountStatus?: AccountStatus;
      isEmailVerified?: boolean;
      isActive?: boolean;
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async verifyEmail(token: string, supabaseAccessToken?: string) {
    const headers: Record<string, string> = {};
    if (supabaseAccessToken) {
      headers['Authorization'] = `Bearer ${supabaseAccessToken}`;
    }
    return this.request<{
      success: boolean;
      message: string;
      email: string;
      accountStatus?: AccountStatus;
      isEmailVerified?: boolean;
    }>('/api/auth/verify-email', {
      method: 'POST',
      headers,
      body: JSON.stringify({ token })
    });
  },

  async resendVerificationEmail(email: string) {
    return this.request<{
      success: boolean;
      message: string;
      email: string;
      verificationUrl?: string;
      cooldownSeconds?: number;
    }>('/api/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  },

  async requestPasswordReset(email: string) {
    return this.request<{
      success: boolean;
      message: string;
      email?: string;
    }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  },

  async forgotPassword(email: string) {
    return this.request<{
      success: boolean;
      message: string;
      email?: string;
    }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  },

  async resetPassword(
    data: {
      email: string;
      code?: string;
      token?: string;
      newPassword: string;
      confirmPassword?: string;
    },
    supabaseAccessToken?: string
  ) {
    const headers: Record<string, string> = {};
    if (supabaseAccessToken) {
      headers['Authorization'] = `Bearer ${supabaseAccessToken}`;
    }
    return this.request<{
      success: boolean;
      message: string;
    }>('/api/auth/reset-password', {
      method: 'POST',
      headers,
      body: JSON.stringify(data)
    });
  },

  async changePassword(data: {
    currentPassword: string;
    newPassword: string;
    confirmPassword?: string;
  }) {
    return this.request<{
      success: boolean;
      message: string;
    }>('/api/auth/change-password', {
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

  async getPublicOfficers(): Promise<PublicOfficer[]> {
    const res = await this.request<any>('/api/public/officers').catch(() => []);
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.officers)) return res.officers;
    if (res && Array.isArray(res.data)) return res.data;
    return [];
  },

  async trackPublicGrievance(trackingId: string): Promise<PublicGrievanceTrackResult> {
    return this.request<PublicGrievanceTrackResult>(`/api/public/track/${encodeURIComponent(trackingId)}`);
  },

  async getPublicCategories(): Promise<Category[]> {
    const res = await this.request<any>('/api/public/categories').catch(() => []);
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.categories)) return res.categories;
    if (res && Array.isArray(res.data)) return res.data;
    return [];
  },

  async getPublicDepartments(): Promise<Department[]> {
    const res = await this.request<any>('/api/public/departments').catch(() => []);
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.departments)) return res.departments;
    if (res && Array.isArray(res.data)) return res.data;
    return [];
  },

  // Citizen endpoints
  async getCitizenStats(): Promise<CitizenStats> {
    return this.request<CitizenStats>('/api/citizen/stats');
  },

  async getCitizenGrievances(): Promise<Grievance[]> {
    const res = await this.request<any>('/api/citizen/grievances').catch(() => []);
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.grievances)) return res.grievances;
    if (res && Array.isArray(res.data)) return res.data;
    return [];
  },

  async getCitizenGrievanceDetail(id: string): Promise<Grievance> {
    return this.request<Grievance>(`/api/citizen/grievances/${id}`);
  },

  async lodgeGrievance(data: {
    departmentId?: string;
    categoryId?: string;
    description: string;
    locationAddress: string;
    wardArea: string;
    latitude?: number;
    longitude?: number;
    evidenceUrl?: string;
    locationAccuracy?: number;
    bypassDuplicateCheck?: boolean;
  }): Promise<{ message: string; grievance: Grievance }> {
    return this.request<{ message: string; grievance: Grievance }>('/api/citizen/grievances', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async checkDuplicateGrievance(data: {
    description: string;
    departmentId?: string;
    categoryId?: string;
    locationAddress?: string;
    wardArea?: string;
    latitude?: number;
    longitude?: number;
    locationAccuracy?: number;
  }): Promise<{
    hasDuplicate: boolean;
    duplicate?: {
      trackingId: string;
      currentStatus: GrievanceStatus;
      submissionDate: string;
      departmentName: string;
      categoryName: string;
      wardArea: string;
    };
    details?: {
      distanceMeters?: number;
      textSimilarity: number;
      matchedByCoords: boolean;
      proximityThresholdMeters: number;
    };
  }> {
    return this.request('/api/citizen/check-duplicate', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async classifyGrievance(description: string): Promise<{
    success: boolean;
    departmentId?: string;
    departmentName?: string;
    categoryId?: string;
    categoryName?: string;
    error?: string;
    isUncertain?: boolean;
    isCategoryAmbiguous?: boolean;
    message?: string;
  }> {
    return this.request('/api/citizen/classify', {
      method: 'POST',
      body: JSON.stringify({ description })
    });
  },

  async predictComplaintAssignment(data: {
    description: string;
    locationAddress?: string;
    wardArea?: string;
    departmentId?: string;
    categoryId?: string;
  }): Promise<AiAssignmentResult> {
    return this.request<AiAssignmentResult>('/api/citizen/ai-classify', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async getGrievanceAiRecommendation(grievanceId: string): Promise<AiAssignmentResult> {
    return this.request<AiAssignmentResult>(`/api/admin/grievances/${grievanceId}/ai-recommend`);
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
    const res = await this.request<any>('/api/officer/grievances').catch(() => []);
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.grievances)) return res.grievances;
    if (res && Array.isArray(res.data)) return res.data;
    return [];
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
    const res = await this.request<any>(`/api/admin/grievances${qs}`).catch(() => []);
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.grievances)) return res.grievances;
    if (res && Array.isArray(res.data)) return res.data;
    return [];
  },

  async getAdminGrievanceDetail(id: string): Promise<Grievance> {
    return this.request<Grievance>(`/api/admin/grievances/${id}`);
  },

  async getAdminGrievanceById(id: string): Promise<Grievance> {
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

  async reassignGrievanceDepartmentAdmin(id: string, departmentId: string, remarks?: string) {
    return this.request<{ message: string; grievance: Grievance }>(`/api/admin/grievances/${id}/department`, {
      method: 'PATCH',
      body: JSON.stringify({ departmentId, remarks })
    });
  },

  async getOfficersList(): Promise<(UserProfile & { assignedActiveCount: number; resolvedCount: number })[]> {
    const res = await this.request<any>('/api/admin/officers').catch(() => []);
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.officers)) return res.officers;
    if (res && Array.isArray(res.data)) return res.data;
    return [];
  },

  async createOfficer(data: { fullName: string; email: string; mobile?: string; password: string; departmentId?: string }) {
    return this.request<{ message: string; officer: UserProfile }>('/api/admin/officers', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async getAdminUsers(params?: { role?: string; status?: string }): Promise<UserProfile[]> {
    const searchParams = new URLSearchParams();
    if (params?.role && params.role !== 'ALL') searchParams.set('role', params.role);
    if (params?.status && params.status !== 'ALL') searchParams.set('status', params.status);
    const qs = searchParams.toString() ? `?${searchParams.toString()}` : '';
    const res = await this.request<any>(`/api/admin/users${qs}`).catch(() => []);
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.users)) return res.users;
    if (res && Array.isArray(res.data)) return res.data;
    return [];
  },

  async updateUserAccountStatus(
    id: string,
    status: 'ACTIVE' | 'SUSPENDED' | 'REJECTED',
    reason?: string
  ): Promise<{ message: string; user: UserProfile }> {
    return this.request<{ message: string; user: UserProfile }>(`/api/admin/users/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason })
    });
  },

  async getAdminDepartments(): Promise<Department[]> {
    const res = await this.request<any>('/api/admin/departments').catch(() => []);
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.departments)) return res.departments;
    if (res && Array.isArray(res.data)) return res.data;
    return [];
  },

  async createDepartment(data: { name: string; code: string; description?: string }) {
    return this.request<{ message: string; department: Department }>('/api/admin/departments', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async getAdminCategories(): Promise<Category[]> {
    const res = await this.request<any>('/api/admin/categories').catch(() => []);
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.categories)) return res.categories;
    if (res && Array.isArray(res.data)) return res.data;
    return [];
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

  async getFeedbackReviews(reviewStatus?: FeedbackReviewStatus): Promise<GrievanceFeedback[]> {
    const query = reviewStatus ? `?reviewStatus=${encodeURIComponent(reviewStatus)}` : '';
    const res = await this.request<any>(`/api/admin/feedback-reviews${query}`).catch(() => []);
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.data)) return res.data;
    return [];
  },

  async verifyResolution(grievanceId: string, remarks?: string): Promise<{ message: string; feedback: GrievanceFeedback; grievance: Grievance }> {
    return this.request<{ message: string; feedback: GrievanceFeedback; grievance: Grievance }>(`/api/admin/feedback-reviews/${grievanceId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ remarks })
    });
  },

  async reopenGrievance(grievanceId: string, reason: string): Promise<{ message: string; feedback: GrievanceFeedback; grievance: Grievance }> {
    return this.request<{ message: string; feedback: GrievanceFeedback; grievance: Grievance }>(`/api/admin/feedback-reviews/${grievanceId}/reopen`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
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
  },

  // AI Chatbot
  async sendChatMessage(message: string, language?: string, conversationHistory?: { role: 'user' | 'assistant'; text: string }[]): Promise<{ reply: string; role?: string; language?: string }> {
    return this.request<{ reply: string; role?: string; language?: string }>('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ message, language, conversationHistory })
    });
  },

  // Contact Messages (Independent from Grievances)
  async submitContactMessage(data: { name: string; email: string; subject: string; message: string }) {
    return this.request<{
      success: boolean;
      message: string;
      id: string;
    }>('/api/contact', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async getContactMessages(status?: ContactMessageStatus): Promise<ContactMessage[]> {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request<ContactMessage[]>(`/api/contact${query}`);
  },

  async updateContactMessageStatus(id: string, status: 'READ' | 'RESOLVED'): Promise<{ success: boolean; message: ContactMessage }> {
    return this.request<{ success: boolean; message: ContactMessage }>(`/api/contact/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
  }
};
