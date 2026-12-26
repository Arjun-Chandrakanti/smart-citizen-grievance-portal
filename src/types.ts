export type UserRole = 'CITIZEN' | 'OFFICER' | 'ADMIN';

export type AccountStatus =
  | 'PENDING_VERIFICATION'
  | 'EMAIL_VERIFIED'
  | 'ACTIVE'
  | 'REJECTED'
  | 'SUSPENDED';

export type GrievanceStatus = 
  | 'SUBMITTED' 
  | 'UNDER REVIEW' 
  | 'ASSIGNED' 
  | 'IN PROGRESS' 
  | 'RESOLVED' 
  | 'CLOSED';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  mobile?: string;
  address?: string;
  role: UserRole;
  departmentId?: string;
  departmentName?: string;
  isActive: boolean;
  isEmailVerified?: boolean;
  accountStatus?: AccountStatus;
  emailVerifiedAt?: string;
  statusUpdatedAt?: string;
  statusReason?: string;
  createdAt: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description?: string;
  createdAt?: string;
}

export interface PublicOfficer {
  id: string;
  fullName: string;
  departmentName: string;
  designation: string;
  mobile: string;
  email: string;
}

export interface Category {
  id: string;
  name: string;
  departmentId?: string;
  departmentName?: string;
  description?: string;
  slaDays: number;
  createdAt?: string;
}

export interface StatusHistoryItem {
  id: string;
  grievanceId: string;
  status: GrievanceStatus;
  changedById?: string;
  changedByName?: string;
  changedByRole?: UserRole;
  remarks?: string;
  createdAt: string;
  date?: string;
}

export interface RemarkItem {
  id: string;
  grievanceId: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  remarkText: string;
  createdAt: string;
}

export type FeedbackReviewStatus = 'PENDING' | 'VERIFIED' | 'REOPENED';

export interface GrievanceFeedback {
  id: string;
  grievanceId: string;
  citizenId: string;
  citizenName?: string;
  citizenMobile?: string;
  rating: number;
  comment?: string;
  reviewStatus?: FeedbackReviewStatus;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewRemarks?: string;
  createdAt: string;
  // Associated grievance details for Admin review
  trackingId?: string;
  categoryName?: string;
  departmentName?: string;
  description?: string;
  wardArea?: string;
  locationAddress?: string;
  currentStatus?: GrievanceStatus;
  assignedOfficerId?: string;
  assignedOfficerName?: string;
  resolutionEvidenceUrl?: string;
  resolutionNotes?: string;
  resolvedAt?: string;
}

export interface Grievance {
  id: string;
  trackingId: string;
  citizenId: string;
  citizenName?: string;
  citizenEmail?: string;
  citizenMobile?: string;
  categoryId: string;
  categoryName: string;
  departmentId?: string;
  departmentName?: string;
  description: string;
  locationAddress: string;
  wardArea: string;
  latitude?: number;
  longitude?: number;
  evidenceUrl?: string;
  status: GrievanceStatus;
  assignedOfficerId?: string;
  assignedOfficerName?: string;
  slaDueAt: string;
  slaStatus: 'ON_TIME' | 'DUE_SOON' | 'OVERDUE';
  resolvedAt?: string;
  closedAt?: string;
  resolutionEvidenceUrl?: string;
  resolutionNotes?: string;
  createdAt: string;
  updatedAt: string;
  statusHistory?: StatusHistoryItem[];
  remarks?: RemarkItem[];
  feedback?: GrievanceFeedback;
  feedbackRating?: number;
  feedbackComment?: string;
  // AI-Assisted Complaint Assignment
  predictedDepartmentId?: string;
  predictedDepartmentName?: string;
  predictedCategoryId?: string;
  predictedCategoryName?: string;
  recommendedOfficerId?: string;
  recommendedOfficerName?: string;
  aiReasoning?: string;
}

export interface AiAssignmentResult {
  predictedDepartmentId: string;
  predictedDepartmentName: string;
  predictedCategoryId: string;
  predictedCategoryName: string;
  recommendedOfficerId: string;
  recommendedOfficerName: string;
  recommendedOfficerEmail?: string;
  confidence: number;
  reasoning: string;
  source: 'knn' | 'gemini' | 'rules';
  isLowConfidence?: boolean;
  algorithm?: string;
  topNeighbors?: {
    department: string;
    category: string;
    similarity: number;
  }[];
}

export interface DuplicateGrievanceInfo {
  trackingId: string;
  currentStatus: GrievanceStatus;
  submissionDate: string;
  departmentName: string;
  categoryName: string;
  wardArea: string;
}

export interface DuplicateCheckResult {
  hasDuplicate: boolean;
  duplicate?: DuplicateGrievanceInfo;
  details?: {
    distanceMeters?: number;
    textSimilarity: number;
    matchedByCoords: boolean;
    proximityThresholdMeters: number;
  };
}

export interface PublicGrievanceTrackResult {
  trackingId: string;
  categoryName: string;
  departmentName?: string;
  wardArea: string;
  submissionDate: string;
  currentStatus: GrievanceStatus;
  slaDueAt: string;
  slaStatus: 'ON_TIME' | 'DUE_SOON' | 'OVERDUE';
  statusHistory: {
    status: GrievanceStatus;
    date: string;
    remarks?: string;
  }[];
}

export interface PublicStats {
  registeredToday: number;
  totalGrievances: number;
  grievancesResolved: number;
  grievancesUnderProcess: number;
}

export interface CitizenStats {
  myTotalGrievances: number;
  pending: number;
  inProgress: number;
  resolved: number;
}

export interface OfficerStats {
  assigned: number;
  pendingAction: number;
  inProgress: number;
  resolved: number;
  overdue: number;
}

export interface AdminStats {
  totalGrievances: number;
  pending: number;
  underReview: number;
  assigned: number;
  inProgress: number;
  resolved: number;
  overdue: number;
  totalCitizens: number;
  totalOfficers: number;
  totalDepartments: number;
  unreadContactMessages?: number;
}

export interface NotificationItem {
  id: string;
  userId: string;
  grievanceId?: string;
  trackingId?: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

// Contact Messages (Independent from Grievances)
export type ContactMessageStatus = 'UNREAD' | 'READ' | 'RESOLVED';

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  createdAt: string;
  updatedAt: string;
}
