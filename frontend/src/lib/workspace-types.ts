import type {
  AttendanceStatus,
  ClubCategory,
  ClubStatus,
  EventCategory,
  EventStatus,
  PaginationMeta,
  RegistrationStatus,
} from './types';

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationListData {
  items: NotificationItem[];
  unread: number;
}

export interface StudentRegistrationLink {
  id: string;
  status: RegistrationStatus;
  registeredAt: string;
  cancelledAt: string | null;
  notes?: string | null;
}

export interface StudentEvent {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: EventCategory;
  status: EventStatus;
  startAt: string;
  endAt: string;
  registrationDeadline: string | null;
  location: string;
  isOnline: boolean;
  meetingUrl: string | null;
  bannerUrl: string | null;
  capacity: number | null;
  requiresRegistration: boolean;
  registrationCount: number;
  spotsRemaining: number | null;
  isFull: boolean;
  myRegistration: StudentRegistrationLink | null;
  club: {
    id: string;
    name: string;
    slug: string;
    category: ClubCategory;
    description?: string;
    email?: string | null;
    meetingSchedule?: string | null;
    meetingLocation?: string | null;
  } | null;
  createdBy?: { id: string; firstName: string; lastName: string };
  publishedAt?: string | null;
  createdAt?: string;
  _count: { registrations: number };
}

export interface StudentDashboardData {
  generatedAt: string;
  stats: {
    upcomingEvents: number;
    myRegistrations: number;
    activeClubMemberships: number;
    pendingMembershipRequests: number;
    unreadNotifications: number;
    attendanceRate: number;
    attendanceRecords: number;
  };
  upcomingEvents: StudentEvent[];
  myUpcomingRegistrations: Array<{
    id: string;
    status: RegistrationStatus;
    registeredAt: string;
    event: {
      id: string;
      title: string;
      category: EventCategory;
      status: EventStatus;
      startAt: string;
      endAt: string;
      location: string;
      isOnline: boolean;
      meetingUrl: string | null;
      club: { id: string; name: string } | null;
    };
  }>;
  myClubs: Array<{
    id: string;
    role: string;
    status: string;
    joinedAt: string | null;
    club: {
      id: string;
      name: string;
      category: ClubCategory;
      logoUrl: string | null;
      meetingSchedule: string | null;
      _count: { memberships: number };
    };
  }>;
  announcements: AnnouncementItem[];
  notifications: NotificationItem[];
}

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  audience: string;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  isPinned: boolean;
  publishedAt: string | null;
  expiresAt: string | null;
  author: { firstName: string; lastName: string };
  club: { id: string; name: string } | null;
  event: { id: string; title: string } | null;
}

export interface StudentClub {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: ClubCategory;
  status: ClubStatus;
  logoUrl: string | null;
  coverImageUrl: string | null;
  email: string | null;
  meetingSchedule: string | null;
  meetingLocation: string | null;
  foundedAt: string | null;
  createdAt?: string;
  admin: {
    id: string;
    firstName: string;
    lastName: string;
    email?: string;
  } | null;
  _count: { memberships: number; events: number };
  myMembership: {
    id: string;
    role: string;
    status: string;
    joinedAt: string | null;
  } | null;
}

export interface StudentClubDetail extends StudentClub {
  memberships: Array<{
    id: string;
    role: string;
    status: string;
    joinedAt: string | null;
    user: {
      id: string;
      firstName: string;
      lastName: string;
      avatarUrl: string | null;
      department: string | null;
    };
  }>;
  events: Array<{
    id: string;
    title: string;
    category: EventCategory;
    status: EventStatus;
    startAt: string;
    endAt: string;
    location: string;
    capacity: number | null;
    _count: { registrations: number };
  }>;
}

export interface StudentRegistration {
  id: string;
  status: RegistrationStatus;
  registeredAt: string;
  cancelledAt: string | null;
  notes: string | null;
  event: {
    id: string;
    title: string;
    slug: string;
    category: EventCategory;
    status: EventStatus;
    startAt: string;
    endAt: string;
    location: string;
    isOnline: boolean;
    meetingUrl: string | null;
    capacity: number | null;
    club: { id: string; name: string } | null;
  };
  attendance: { status: AttendanceStatus; checkedInAt: string | null } | null;
}

export interface StudentAttendanceData {
  items: Array<{
    id: string;
    status: AttendanceStatus;
    checkedInAt: string | null;
    notes: string | null;
    createdAt: string;
    event: {
      id: string;
      title: string;
      category: EventCategory;
      status: EventStatus;
      startAt: string;
      endAt: string;
      location: string;
      club: { id: string; name: string } | null;
    };
  }>;
  summary: {
    counts: Record<string, number>;
    total: number;
    attended: number;
    rate: number;
  };
}

export interface LeaderEvent {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: EventCategory;
  status: EventStatus;
  startAt: string;
  endAt: string;
  registrationDeadline: string | null;
  location: string;
  isOnline: boolean;
  meetingUrl: string | null;
  bannerUrl: string | null;
  capacity: number | null;
  requiresRegistration: boolean;
  publishedAt: string | null;
  submittedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  club: {
    id: string;
    name: string;
    slug: string;
    status: ClubStatus;
    category: ClubCategory;
    email?: string | null;
  } | null;
  createdBy: { id: string; firstName: string; lastName: string };
  _count: { registrations: number; attendance: number };
  registrationSummary?: Record<string, number>;
  attendanceSummary?: Record<string, number>;
}

export interface LeaderClub {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: ClubCategory;
  status: ClubStatus;
  logoUrl: string | null;
  coverImageUrl: string | null;
  email: string | null;
  meetingSchedule: string | null;
  meetingLocation: string | null;
  foundedAt: string | null;
  createdAt: string;
  rejectionReason?: string | null;
  _count: { memberships: number; events: number };
}

export interface LeaderClubDetail extends LeaderClub {
  updatedAt: string;
  memberships: Array<{
    id: string;
    role: string;
    status: string;
    joinedAt: string | null;
    user: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      avatarUrl: string | null;
      department: string | null;
    };
  }>;
  recentEvents: Array<{
    id: string;
    title: string;
    status: EventStatus;
    startAt: string;
    endAt: string;
    location: string;
    _count: { registrations: number };
  }>;
  attendance: {
    counts: Record<string, number>;
    total: number;
    rate: number;
  };
}

export interface LeaderMembership {
  id: string;
  role: string;
  status: string;
  joinedAt: string | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    studentId: string | null;
    department: string | null;
    yearLevel: number | null;
    avatarUrl: string | null;
  };
  club: { id: string; name: string };
}

export interface LeaderEventRegistration {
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
    yearLevel: number | null;
    avatarUrl: string | null;
  };
  attendance: {
    id: string;
    status: AttendanceStatus;
    checkedInAt: string | null;
  } | null;
}

export interface LeaderDashboardData {
  generatedAt: string;
  stats: {
    clubs: number;
    totalEvents: number;
    upcomingEvents: number;
    pendingApproval: number;
    totalRegistrations: number;
    pendingMembershipRequests: number;
    unreadNotifications: number;
    attendanceRate: number;
  };
  clubs: LeaderClub[];
  upcomingEvents: LeaderEvent[];
  pendingMembershipRequests: Array<{
    id: string;
    status: string;
    role: string;
    createdAt: string;
    user: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      avatarUrl: string | null;
      department: string | null;
    };
    club: { id: string; name: string };
  }>;
  recentRegistrations: Array<{
    id: string;
    status: RegistrationStatus;
    registeredAt: string;
    user: {
      id: string;
      firstName: string;
      lastName: string;
      avatarUrl: string | null;
    };
    event: {
      id: string;
      title: string;
      startAt: string;
      status: EventStatus;
    };
  }>;
  notifications: NotificationItem[];
}

export interface LeaderStatisticsData {
  generatedAt: string;
  totals: {
    clubs: number;
    members: number;
    events: number;
    registrations: number;
    attendanceRate: number;
  };
  eventStatus: Record<string, number>;
  attendance: Record<string, number>;
  trend: Record<string, number>;
  clubs: Array<{
    id: string;
    name: string;
    category: ClubCategory;
    status: ClubStatus;
    logoUrl: string | null;
    _count: { memberships: number; events: number };
    events: number;
    registrations: number;
    attendanceRecords: number;
  }>;
  topEvents: Array<{
    id: string;
    title: string;
    status: EventStatus;
    startAt: string;
    capacity: number | null;
    club: { id: string; name: string } | null;
    _count: { registrations: number; attendance: number };
  }>;
}

export interface AttendanceListData {
  event: {
    id: string;
    title: string;
    startAt: string;
    endAt: string;
    status: EventStatus;
    location: string;
  } | null;
  items: Array<{
    id: string;
    status: RegistrationStatus;
    user: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      studentId: string | null;
      department: string | null;
      avatarUrl: string | null;
    };
    attendance: {
      id: string;
      status: AttendanceStatus;
      checkedInAt: string | null;
      notes: string | null;
      markedById: string | null;
    } | null;
  }>;
}

export type Paginated<T> = {
  items: T[];
  meta: PaginationMeta;
};
