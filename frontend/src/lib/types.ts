export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'CLUB_ADMIN' | 'STUDENT';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';

export type EventCategory =
  | 'WORKSHOP'
  | 'SPORTS'
  | 'CAREER'
  | 'CULTURAL'
  | 'ACADEMIC'
  | 'SOCIAL'
  | 'SERVICE'
  | 'TECHNOLOGY'
  | 'OTHER';

export type EventStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'ONGOING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED';

export type ClubCategory =
  | 'TECHNOLOGY'
  | 'ARTS'
  | 'SPORTS'
  | 'ACADEMIC'
  | 'ENTREPRENEURSHIP'
  | 'CULTURAL'
  | 'SERVICE'
  | 'MEDIA'
  | 'SOCIAL'
  | 'OTHER';

export type ClubStatus = 'PENDING' | 'ACTIVE' | 'INACTIVE' | 'ARCHIVED' | 'REJECTED';
export type RegistrationStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'WAITLISTED'
  | 'CANCELLED'
  | 'REJECTED';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  status: UserStatus;
  studentId?: string | null;
  department?: string | null;
  yearLevel?: number | null;
  phone?: string | null;
  avatarUrl: string | null;
  bio?: string | null;
  lastLoginAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  status: UserStatus;
  studentId: string | null;
  department: string | null;
  yearLevel: number | null;
  phone: string | null;
  avatarUrl: string | null;
  bio: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  _count: {
    registrations: number;
    memberships: number;
    createdEvents: number;
    attendance: number;
  };
}

export interface UserDetail extends UserSummary {
  memberships: Array<{
    role: string;
    status: string;
    joinedAt: string | null;
    club: { id: string; name: string; category: ClubCategory; status: ClubStatus };
  }>;
  registrations: Array<{
    status: RegistrationStatus;
    registeredAt: string;
    event: { id: string; title: string; status: EventStatus; startAt: string };
  }>;
}

export interface EventSummary {
  id: string;
  title: string;
  slug: string;
  category: EventCategory;
  status: EventStatus;
  startAt: string;
  endAt: string;
  registrationDeadline: string | null;
  location: string;
  capacity: number | null;
  publishedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  club: { id: string; name: string } | null;
  createdBy: { id: string; firstName: string; lastName: string };
  _count: { registrations: number; attendance: number };
}

export interface EventDetail extends EventSummary {
  description: string;
  isOnline: boolean;
  meetingUrl: string | null;
  bannerUrl: string | null;
  requiresRegistration: boolean;
  updatedAt: string;
  createdBy: { id: string; firstName: string; lastName: string; email: string };
  registrationSummary: Record<string, number>;
  attendanceSummary: Record<string, number>;
}

export interface EventRegistration {
  id: string;
  status: RegistrationStatus;
  registeredAt: string;
  cancelledAt: string | null;
  notes: string | null;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    studentId: string | null;
    department: string | null;
  };
  attendance: { status: AttendanceStatus; checkedInAt: string | null } | null;
}

export interface ClubSummary {
  id: string;
  name: string;
  slug: string;
  category: ClubCategory;
  status: ClubStatus;
  description: string;
  email: string | null;
  logoUrl: string | null;
  rejectionReason: string | null;
  createdAt: string;
  admin: { id: string; firstName: string; lastName: string; email: string } | null;
  createdBy: { id: string; firstName: string; lastName: string };
  _count: { memberships: number; events: number };
}

export interface ClubMembership {
  id: string;
  role: string;
  status: string;
  joinedAt: string | null;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    studentId: string | null;
    department: string | null;
  };
}

export interface ClubDetail extends ClubSummary {
  coverImageUrl: string | null;
  meetingSchedule: string | null;
  meetingLocation: string | null;
  foundedAt: string | null;
  updatedAt: string;
  memberships: ClubMembership[];
  events: Array<{
    id: string;
    title: string;
    status: EventStatus;
    startAt: string;
    _count: { registrations: number };
  }>;
}

export interface DashboardData {
  generatedAt: string;
  stats: {
    totalUsers: number;
    totalStudents: number;
    totalClubs: number;
    totalEvents: number;
    upcomingEvents: number;
    pendingEventApprovals: number;
    pendingClubApprovals: number;
    pendingApprovals: number;
    totalRegistrations: number;
    attendanceRecords: number;
    attendanceRate: number;
  };
  trends: Array<{
    month: string;
    users: number;
    events: number;
    registrations: number;
  }>;
  attendance: Record<string, number>;
  recentActivities: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string | null;
    metadata: Record<string, unknown> | null;
    createdAt: string;
    user: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      role: Role;
    } | null;
  }>;
  upcomingEvents: Array<{
    id: string;
    title: string;
    category: EventCategory;
    status: EventStatus;
    startAt: string;
    endAt: string;
    location: string;
    capacity: number | null;
    club: { name: string } | null;
    _count: { registrations: number };
  }>;
  pendingEvents: Array<{
    id: string;
    title: string;
    category: EventCategory;
    status: EventStatus;
    startAt: string;
    createdAt: string;
    club: { name: string } | null;
    createdBy: { firstName: string; lastName: string };
  }>;
  pendingClubs: Array<{
    id: string;
    name: string;
    category: ClubCategory;
    status: ClubStatus;
    createdAt: string;
    createdBy: { firstName: string; lastName: string };
    _count: { memberships: number };
  }>;
}

export interface AnalyticsData {
  range: { from: string; to: string; months: number };
  summary: {
    totalUsers: number;
    totalStudents: number;
    totalClubs: number;
    totalEvents: number;
    totalRegistrations: number;
    attendanceRate: number;
  };
  monthlyEvents: Array<{ month: string; count: number }>;
  monthlyUsers: Array<{ month: string; count: number }>;
  monthlyRegistrations: Array<{ month: string; count: number }>;
  userGrowth: Array<{ month: string; total: number }>;
  registrationStatus: Array<{ status: RegistrationStatus; count: number }>;
  eventStatus: Array<{ status: EventStatus; count: number }>;
  attendance: {
    counts: Record<string, number>;
    total: number;
    attended: number;
    priorAttended: number;
    rate: number;
  };
  popularEvents: Array<{
    id: string;
    title: string;
    category: EventCategory;
    status: EventStatus;
    startAt: string;
    capacity: number | null;
    club: { name: string } | null;
    registrations: number;
    capacityUsed: number | null;
  }>;
  activeClubs: Array<{
    id: string;
    name: string;
    category: ClubCategory;
    activeMembers: number;
    events: number;
  }>;
}

export interface ReportColumn {
  key: string;
  label: string;
}

export interface ReportData {
  type: string;
  columns: ReportColumn[];
  rows: Array<Record<string, unknown>>;
}
