import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  AnnouncementAudience,
  AnnouncementPriority,
  AnnouncementStatus,
  AttendanceStatus,
  ClubCategory,
  ClubMemberRole,
  ClubStatus,
  EventCategory,
  EventStatus,
  MembershipStatus,
  Prisma,
  PrismaClient,
  RegistrationStatus,
  Role,
  UserStatus,
} from '../src/generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is required to run the seed script');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const now = new Date();

const userId = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const clubId = (n: number) =>
  `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const eventId = (n: number) =>
  `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const announcementId = (n: number) =>
  `30000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const auditLogId = (n: number) =>
  `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const daysAgo = (days: number): Date =>
  new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

const at = (days: number, hours: number, minutes = 0): Date => {
  const date = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  date.setHours(hours, minutes, 0, 0);
  return date;
};

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

type SeedPasswordKey = 'superAdmin' | 'admin' | 'clubAdmin' | 'student';

interface SeedUser {
  key: number;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  department: string | null;
  yearLevel: number | null;
  studentId: string | null;
  bio: string | null;
  password: SeedPasswordKey;
  lastLoginDaysAgo: number | null;
}

const users: SeedUser[] = [
  {
    key: 1,
    email: 'superadmin@campuspulse.local',
    firstName: 'Prayush',
    lastName: 'Shrestha',
    role: Role.SUPER_ADMIN,
    department: 'Computer Science',
    yearLevel: 4,
    studentId: 'CP-2022-001',
    bio: 'CampusPulse platform owner and student experience lead.',
    password: 'superAdmin',
    lastLoginDaysAgo: 0,
  },
  {
    key: 2,
    email: 'admin@campuspulse.local',
    firstName: 'Anisha',
    lastName: 'Karki',
    role: Role.ADMIN,
    department: 'Student Affairs',
    yearLevel: null,
    studentId: null,
    bio: 'Coordinates campus events, student services and club approvals.',
    password: 'admin',
    lastLoginDaysAgo: 0,
  },
  {
    key: 3,
    email: 'clubadmin@campuspulse.local',
    firstName: 'Aarav',
    lastName: 'Patel',
    role: Role.CLUB_ADMIN,
    department: 'Computer Science',
    yearLevel: 3,
    studentId: 'CP-2023-014',
    bio: 'Developer Society lead, full-stack builder and hack night organizer.',
    password: 'clubAdmin',
    lastLoginDaysAgo: 1,
  },
  {
    key: 4,
    email: 'student@campuspulse.local',
    firstName: 'Maya',
    lastName: 'Gurung',
    role: Role.STUDENT,
    department: 'Computer Science',
    yearLevel: 2,
    studentId: 'CP-2024-021',
    bio: 'Computer science student exploring product design and open-source.',
    password: 'student',
    lastLoginDaysAgo: 1,
  },
  {
    key: 5,
    email: 'nisha.rai@campuspulse.local',
    firstName: 'Nisha',
    lastName: 'Rai',
    role: Role.CLUB_ADMIN,
    department: 'Music',
    yearLevel: 3,
    studentId: 'CP-2023-027',
    bio: 'Vocalist and Music Collective president.',
    password: 'clubAdmin',
    lastLoginDaysAgo: 2,
  },
  {
    key: 6,
    email: 'rohan.thapa@campuspulse.local',
    firstName: 'Rohan',
    lastName: 'Thapa',
    role: Role.CLUB_ADMIN,
    department: 'Business Administration',
    yearLevel: 4,
    studentId: 'CP-2022-033',
    bio: 'Entrepreneurship Club president and student founder.',
    password: 'clubAdmin',
    lastLoginDaysAgo: 2,
  },
  {
    key: 7,
    email: 'sita.sharma@campuspulse.local',
    firstName: 'Sita',
    lastName: 'Sharma',
    role: Role.CLUB_ADMIN,
    department: 'Media Studies',
    yearLevel: 2,
    studentId: 'CP-2024-045',
    bio: 'Photographer and Photography Circle president.',
    password: 'clubAdmin',
    lastLoginDaysAgo: 3,
  },
  {
    key: 8,
    email: 'bikash.tamang@campuspulse.local',
    firstName: 'Bikash',
    lastName: 'Tamang',
    role: Role.CLUB_ADMIN,
    department: 'Sports Science',
    yearLevel: 3,
    studentId: 'CP-2023-052',
    bio: 'Campus Basketball captain and tournament organizer.',
    password: 'clubAdmin',
    lastLoginDaysAgo: 3,
  },
  {
    key: 9,
    email: 'sabin.shrestha@campuspulse.local',
    firstName: 'Sabin',
    lastName: 'Shrestha',
    role: Role.STUDENT,
    department: 'Computer Science',
    yearLevel: 2,
    studentId: 'CP-2024-061',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 4,
  },
  {
    key: 10,
    email: 'priya.adhikari@campuspulse.local',
    firstName: 'Priya',
    lastName: 'Adhikari',
    role: Role.STUDENT,
    department: 'Design',
    yearLevel: 2,
    studentId: 'CP-2024-062',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 5,
  },
  {
    key: 11,
    email: 'kunal.joshi@campuspulse.local',
    firstName: 'Kunal',
    lastName: 'Joshi',
    role: Role.STUDENT,
    department: 'Computer Engineering',
    yearLevel: 3,
    studentId: 'CP-2023-063',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 5,
  },
  {
    key: 12,
    email: 'diya.maharjan@campuspulse.local',
    firstName: 'Diya',
    lastName: 'Maharjan',
    role: Role.STUDENT,
    department: 'Business Administration',
    yearLevel: 2,
    studentId: 'CP-2024-064',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 6,
  },
  {
    key: 13,
    email: 'aayush.bhattarai@campuspulse.local',
    firstName: 'Aayush',
    lastName: 'Bhattarai',
    role: Role.STUDENT,
    department: 'Computer Science',
    yearLevel: 3,
    studentId: 'CP-2023-065',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 6,
  },
  {
    key: 14,
    email: 'ritika.poudel@campuspulse.local',
    firstName: 'Ritika',
    lastName: 'Poudel',
    role: Role.STUDENT,
    department: 'Mass Communication',
    yearLevel: 1,
    studentId: 'CP-2025-066',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 7,
  },
  {
    key: 15,
    email: 'manish.chaudhary@campuspulse.local',
    firstName: 'Manish',
    lastName: 'Chaudhary',
    role: Role.STUDENT,
    department: 'Civil Engineering',
    yearLevel: 4,
    studentId: 'CP-2022-067',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 7,
  },
  {
    key: 16,
    email: 'simran.kaur@campuspulse.local',
    firstName: 'Simran',
    lastName: 'Kaur',
    role: Role.STUDENT,
    department: 'Music',
    yearLevel: 2,
    studentId: 'CP-2024-068',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 8,
  },
  {
    key: 17,
    email: 'nabin.lama@campuspulse.local',
    firstName: 'Nabin',
    lastName: 'Lama',
    role: Role.STUDENT,
    department: 'Media Studies',
    yearLevel: 3,
    studentId: 'CP-2023-069',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 8,
  },
  {
    key: 18,
    email: 'prakriti.kc@campuspulse.local',
    firstName: 'Prakriti',
    lastName: 'KC',
    role: Role.STUDENT,
    department: 'Fine Arts',
    yearLevel: 1,
    studentId: 'CP-2025-070',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 9,
  },
  {
    key: 19,
    email: 'arjun.basnet@campuspulse.local',
    firstName: 'Arjun',
    lastName: 'Basnet',
    role: Role.STUDENT,
    department: 'Sports Science',
    yearLevel: 2,
    studentId: 'CP-2024-071',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 9,
  },
  {
    key: 20,
    email: 'sneha.bhandari@campuspulse.local',
    firstName: 'Sneha',
    lastName: 'Bhandari',
    role: Role.STUDENT,
    department: 'Business Administration',
    yearLevel: 3,
    studentId: 'CP-2023-072',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 10,
  },
  {
    key: 21,
    email: 'kiran.magar@campuspulse.local',
    firstName: 'Kiran',
    lastName: 'Magar',
    role: Role.STUDENT,
    department: 'Computer Science',
    yearLevel: 1,
    studentId: 'CP-2025-073',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 10,
  },
  {
    key: 22,
    email: 'ishita.dahal@campuspulse.local',
    firstName: 'Ishita',
    lastName: 'Dahal',
    role: Role.STUDENT,
    department: 'Economics',
    yearLevel: 2,
    studentId: 'CP-2024-074',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 11,
  },
  {
    key: 23,
    email: 'rishav.karki@campuspulse.local',
    firstName: 'Rishav',
    lastName: 'Karki',
    role: Role.STUDENT,
    department: 'Electrical Engineering',
    yearLevel: 3,
    studentId: 'CP-2023-075',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 11,
  },
  {
    key: 24,
    email: 'anjali.subedi@campuspulse.local',
    firstName: 'Anjali',
    lastName: 'Subedi',
    role: Role.STUDENT,
    department: 'Psychology',
    yearLevel: 1,
    studentId: 'CP-2025-076',
    bio: null,
    password: 'student',
    lastLoginDaysAgo: 12,
  },
];

const demoPasswords: Record<SeedPasswordKey, string> = {
  superAdmin: 'SuperAdmin@123',
  admin: 'Admin@12345',
  clubAdmin: 'ClubAdmin@123',
  student: 'Student@12345',
};

// ---------------------------------------------------------------------------
// Clubs and memberships
// ---------------------------------------------------------------------------

interface SeedClub {
  key: number;
  name: string;
  slug: string;
  description: string;
  category: ClubCategory;
  status: ClubStatus;
  email: string;
  meetingSchedule: string;
  meetingLocation: string;
  foundedAt: Date;
  adminKey: number | null;
  createdByKey: number;
}

const clubs: SeedClub[] = [
  {
    key: 1,
    name: 'Developer Society',
    slug: 'developer-society',
    description:
      'A community of student developers, designers and builders running workshops, hack nights and open-source projects across campus.',
    category: ClubCategory.TECHNOLOGY,
    status: ClubStatus.ACTIVE,
    email: 'devsociety@campuspulse.local',
    meetingSchedule: 'Wednesdays · 5:00 PM',
    meetingLocation: 'Innovation Hub, Block B',
    foundedAt: new Date('2021-08-15T00:00:00.000Z'),
    adminKey: 3,
    createdByKey: 1,
  },
  {
    key: 2,
    name: 'Music Collective',
    slug: 'music-collective',
    description:
      'Campus musicians, vocalists and producers collaborating on performances, jam sessions and the annual open mic series.',
    category: ClubCategory.ARTS,
    status: ClubStatus.ACTIVE,
    email: 'music@campuspulse.local',
    meetingSchedule: 'Fridays · 4:00 PM',
    meetingLocation: 'Music Room B',
    foundedAt: new Date('2020-02-10T00:00:00.000Z'),
    adminKey: 5,
    createdByKey: 1,
  },
  {
    key: 3,
    name: 'Entrepreneurship Club',
    slug: 'entrepreneurship-club',
    description:
      'Student founders and aspiring entrepreneurs building ventures through pitch nights, mentorship and startup workshops.',
    category: ClubCategory.ENTREPRENEURSHIP,
    status: ClubStatus.ACTIVE,
    email: 'entrepreneurship@campuspulse.local',
    meetingSchedule: 'Tuesdays · 6:00 PM',
    meetingLocation: 'Startup Lab, Block C',
    foundedAt: new Date('2022-01-20T00:00:00.000Z'),
    adminKey: 6,
    createdByKey: 2,
  },
  {
    key: 4,
    name: 'Photography Circle',
    slug: 'photography-circle',
    description:
      'Photographers of every level sharing skills through photo walks, exhibitions and campus event coverage.',
    category: ClubCategory.MEDIA,
    status: ClubStatus.ACTIVE,
    email: 'photography@campuspulse.local',
    meetingSchedule: 'Saturdays · 10:00 AM',
    meetingLocation: 'Media Studio',
    foundedAt: new Date('2019-09-05T00:00:00.000Z'),
    adminKey: 7,
    createdByKey: 2,
  },
  {
    key: 5,
    name: 'Campus Basketball',
    slug: 'campus-basketball',
    description:
      'The official campus basketball community organizing inter-college tournaments, training sessions and friendly matches.',
    category: ClubCategory.SPORTS,
    status: ClubStatus.ACTIVE,
    email: 'basketball@campuspulse.local',
    meetingSchedule: 'Monday & Thursday · 4:00 PM',
    meetingLocation: 'Main Arena',
    foundedAt: new Date('2018-03-12T00:00:00.000Z'),
    adminKey: 8,
    createdByKey: 2,
  },
  {
    key: 6,
    name: 'Robotics Society',
    slug: 'robotics-society',
    description:
      'A proposed community for robotics, embedded systems and automation enthusiasts. Awaiting club approval.',
    category: ClubCategory.TECHNOLOGY,
    status: ClubStatus.PENDING,
    email: 'robotics@campuspulse.local',
    meetingSchedule: 'TBD',
    meetingLocation: 'Engineering Lab 2',
    foundedAt: new Date('2026-10-01T00:00:00.000Z'),
    adminKey: null,
    createdByKey: 4,
  },
];

interface SeedMembership {
  clubKey: number;
  userKey: number;
  role: ClubMemberRole;
  status: MembershipStatus;
}

const memberships: SeedMembership[] = [
  // Developer Society
  { clubKey: 1, userKey: 3, role: ClubMemberRole.PRESIDENT, status: MembershipStatus.ACTIVE },
  { clubKey: 1, userKey: 9, role: ClubMemberRole.VICE_PRESIDENT, status: MembershipStatus.ACTIVE },
  { clubKey: 1, userKey: 10, role: ClubMemberRole.SECRETARY, status: MembershipStatus.ACTIVE },
  { clubKey: 1, userKey: 11, role: ClubMemberRole.TREASURER, status: MembershipStatus.ACTIVE },
  { clubKey: 1, userKey: 12, role: ClubMemberRole.OFFICER, status: MembershipStatus.ACTIVE },
  { clubKey: 1, userKey: 13, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 1, userKey: 14, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 1, userKey: 15, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 1, userKey: 4, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 1, userKey: 20, role: ClubMemberRole.MEMBER, status: MembershipStatus.PENDING },
  // Music Collective
  { clubKey: 2, userKey: 5, role: ClubMemberRole.PRESIDENT, status: MembershipStatus.ACTIVE },
  { clubKey: 2, userKey: 16, role: ClubMemberRole.VICE_PRESIDENT, status: MembershipStatus.ACTIVE },
  { clubKey: 2, userKey: 17, role: ClubMemberRole.SECRETARY, status: MembershipStatus.ACTIVE },
  { clubKey: 2, userKey: 18, role: ClubMemberRole.TREASURER, status: MembershipStatus.ACTIVE },
  { clubKey: 2, userKey: 19, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 2, userKey: 20, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 2, userKey: 4, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 2, userKey: 21, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  // Entrepreneurship Club
  { clubKey: 3, userKey: 6, role: ClubMemberRole.PRESIDENT, status: MembershipStatus.ACTIVE },
  { clubKey: 3, userKey: 22, role: ClubMemberRole.VICE_PRESIDENT, status: MembershipStatus.ACTIVE },
  { clubKey: 3, userKey: 23, role: ClubMemberRole.SECRETARY, status: MembershipStatus.ACTIVE },
  { clubKey: 3, userKey: 24, role: ClubMemberRole.TREASURER, status: MembershipStatus.ACTIVE },
  { clubKey: 3, userKey: 13, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 3, userKey: 14, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 3, userKey: 15, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 3, userKey: 9, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 3, userKey: 21, role: ClubMemberRole.MEMBER, status: MembershipStatus.PENDING },
  // Photography Circle
  { clubKey: 4, userKey: 7, role: ClubMemberRole.PRESIDENT, status: MembershipStatus.ACTIVE },
  { clubKey: 4, userKey: 10, role: ClubMemberRole.VICE_PRESIDENT, status: MembershipStatus.ACTIVE },
  { clubKey: 4, userKey: 18, role: ClubMemberRole.SECRETARY, status: MembershipStatus.ACTIVE },
  { clubKey: 4, userKey: 20, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 4, userKey: 21, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 4, userKey: 12, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 4, userKey: 11, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 4, userKey: 24, role: ClubMemberRole.MEMBER, status: MembershipStatus.REJECTED },
  // Campus Basketball
  { clubKey: 5, userKey: 8, role: ClubMemberRole.PRESIDENT, status: MembershipStatus.ACTIVE },
  { clubKey: 5, userKey: 19, role: ClubMemberRole.VICE_PRESIDENT, status: MembershipStatus.ACTIVE },
  { clubKey: 5, userKey: 24, role: ClubMemberRole.SECRETARY, status: MembershipStatus.ACTIVE },
  { clubKey: 5, userKey: 22, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 5, userKey: 23, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 5, userKey: 17, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 5, userKey: 16, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  { clubKey: 5, userKey: 13, role: ClubMemberRole.MEMBER, status: MembershipStatus.ACTIVE },
  // Robotics Society (proposed club)
  { clubKey: 6, userKey: 4, role: ClubMemberRole.MEMBER, status: MembershipStatus.PENDING },
  { clubKey: 6, userKey: 9, role: ClubMemberRole.MEMBER, status: MembershipStatus.PENDING },
  { clubKey: 6, userKey: 11, role: ClubMemberRole.MEMBER, status: MembershipStatus.PENDING },
];

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

interface SeedEvent {
  key: number;
  title: string;
  slug: string;
  description: string;
  category: EventCategory;
  status: EventStatus;
  startAt: Date;
  endAt: Date;
  registrationDeadline: Date | null;
  location: string;
  capacity: number | null;
  clubKey: number | null;
  createdByKey: number;
  publishedAt: Date | null;
  submittedAt?: Date | null;
  requiresRegistration: boolean;
}

const events: SeedEvent[] = [
  {
    key: 1,
    title: 'Design Thinking Workshop',
    slug: 'design-thinking-workshop',
    description:
      'A hands-on workshop where student teams apply the design thinking process to real campus problems. Bring a laptop and a willingness to prototype.',
    category: EventCategory.WORKSHOP,
    status: EventStatus.PUBLISHED,
    startAt: at(2, 10),
    endAt: at(2, 13),
    registrationDeadline: at(1, 23, 59),
    location: 'Innovation Hub, Block B',
    capacity: 100,
    clubKey: 3,
    createdByKey: 6,
    publishedAt: daysAgo(3),
    requiresRegistration: true,
  },
  {
    key: 2,
    title: 'Inter-college Basketball',
    slug: 'inter-college-basketball',
    description:
      'The annual inter-college basketball tournament returns to the Main Arena. Come support the campus team or register to play in the opening exhibition match.',
    category: EventCategory.SPORTS,
    status: EventStatus.PUBLISHED,
    startAt: at(4, 15, 30),
    endAt: at(4, 18),
    registrationDeadline: at(3, 23, 59),
    location: 'Main Arena',
    capacity: 150,
    clubKey: 5,
    createdByKey: 8,
    publishedAt: daysAgo(5),
    requiresRegistration: true,
  },
  {
    key: 3,
    title: 'Tech Career Connect',
    slug: 'tech-career-connect',
    description:
      'Meet recruiters and engineers from leading technology companies. The session includes resume reviews, mock interviews and a networking hour.',
    category: EventCategory.CAREER,
    status: EventStatus.PUBLISHED,
    startAt: at(6, 11),
    endAt: at(6, 14),
    registrationDeadline: at(5, 23, 59),
    location: 'Auditorium A',
    capacity: 250,
    clubKey: 1,
    createdByKey: 3,
    publishedAt: daysAgo(2),
    requiresRegistration: true,
  },
  {
    key: 4,
    title: 'Creative Showcase',
    slug: 'creative-showcase',
    description:
      'An evening of photography, live music and visual art presented by campus creative communities. Open to all students, staff and families.',
    category: EventCategory.CULTURAL,
    status: EventStatus.PUBLISHED,
    startAt: at(9, 17),
    endAt: at(9, 20),
    registrationDeadline: at(7, 23, 59),
    location: 'Campus Amphitheatre',
    capacity: 200,
    clubKey: 4,
    createdByKey: 7,
    publishedAt: daysAgo(4),
    requiresRegistration: true,
  },
  {
    key: 5,
    title: 'Campus Hack Night',
    slug: 'campus-hack-night',
    description:
      'A twelve-hour build sprint for student teams. Mentors will be available throughout the night, and the best prototypes will be showcased the following week.',
    category: EventCategory.TECHNOLOGY,
    status: EventStatus.PUBLISHED,
    startAt: at(12, 18),
    endAt: at(13, 8),
    registrationDeadline: at(10, 23, 59),
    location: 'Innovation Lab',
    capacity: 80,
    clubKey: 1,
    createdByKey: 3,
    publishedAt: daysAgo(1),
    requiresRegistration: true,
  },
  {
    key: 6,
    title: 'Library Orientation',
    slug: 'library-orientation',
    description:
      'A guided tour of library services, research databases and study spaces for new students.',
    category: EventCategory.ACADEMIC,
    status: EventStatus.COMPLETED,
    startAt: at(-8, 10),
    endAt: at(-8, 11, 30),
    registrationDeadline: at(-9, 23, 59),
    location: 'Library Hall',
    capacity: 60,
    clubKey: null,
    createdByKey: 2,
    publishedAt: daysAgo(20),
    requiresRegistration: true,
  },
  {
    key: 7,
    title: 'Blood Donation Drive',
    slug: 'blood-donation-drive',
    description:
      'A campus blood donation drive in partnership with the regional blood bank. Donors receive refreshments and a participation certificate.',
    category: EventCategory.SERVICE,
    status: EventStatus.COMPLETED,
    startAt: at(-15, 9),
    endAt: at(-15, 15),
    registrationDeadline: at(-16, 23, 59),
    location: 'Student Center',
    capacity: 120,
    clubKey: null,
    createdByKey: 2,
    publishedAt: daysAgo(30),
    requiresRegistration: true,
  },
  {
    key: 8,
    title: 'Open Mic Night',
    slug: 'open-mic-night',
    description:
      'An acoustic evening featuring student singers, poets and bands from the Music Collective. Sign-ups close one day before the show.',
    category: EventCategory.CULTURAL,
    status: EventStatus.COMPLETED,
    startAt: at(-22, 18),
    endAt: at(-22, 21),
    registrationDeadline: at(-23, 23, 59),
    location: 'Music Room B',
    capacity: 90,
    clubKey: 2,
    createdByKey: 5,
    publishedAt: daysAgo(35),
    requiresRegistration: true,
  },
  {
    key: 9,
    title: 'AI Research Seminar',
    slug: 'ai-research-seminar',
    description:
      'A faculty-led seminar on current artificial intelligence research, with a panel discussion on responsible deployment.',
    category: EventCategory.TECHNOLOGY,
    status: EventStatus.DRAFT,
    startAt: at(20, 14),
    endAt: at(20, 16),
    registrationDeadline: at(18, 23, 59),
    location: 'Auditorium B',
    capacity: 120,
    clubKey: 1,
    createdByKey: 2,
    publishedAt: null,
    submittedAt: daysAgo(1),
    requiresRegistration: true,
  },
  {
    key: 10,
    title: 'Startup Pitch Night',
    slug: 'startup-pitch-night',
    description:
      'Student founders pitch early-stage ventures to a panel of alumni investors and mentors. This edition has been cancelled and will be rescheduled.',
    category: EventCategory.CAREER,
    status: EventStatus.CANCELLED,
    startAt: at(14, 18),
    endAt: at(14, 21),
    registrationDeadline: at(12, 23, 59),
    location: 'Startup Lab, Block C',
    capacity: 100,
    clubKey: 3,
    createdByKey: 6,
    publishedAt: daysAgo(10),
    requiresRegistration: true,
  },
  {
    key: 11,
    title: 'Alumni Networking Mixer',
    slug: 'alumni-networking-mixer',
    description:
      'Connect with alumni working across technology, business, media and public service. Light refreshments will be served.',
    category: EventCategory.SOCIAL,
    status: EventStatus.PUBLISHED,
    startAt: at(16, 17),
    endAt: at(16, 20),
    registrationDeadline: at(14, 23, 59),
    location: 'Alumni Hall',
    capacity: 180,
    clubKey: null,
    createdByKey: 2,
    publishedAt: daysAgo(6),
    requiresRegistration: true,
  },
];

interface RegistrationGroup {
  eventKey: number;
  status: RegistrationStatus;
  userKeys: number[];
  registeredDaysAgo: number;
}

const registrationGroups: RegistrationGroup[] = [
  {
    eventKey: 1,
    status: RegistrationStatus.CONFIRMED,
    userKeys: [4, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
    registeredDaysAgo: 2,
  },
  {
    eventKey: 1,
    status: RegistrationStatus.PENDING,
    userKeys: [20],
    registeredDaysAgo: 1,
  },
  {
    eventKey: 1,
    status: RegistrationStatus.WAITLISTED,
    userKeys: [21],
    registeredDaysAgo: 1,
  },
  {
    eventKey: 2,
    status: RegistrationStatus.CONFIRMED,
    userKeys: [4, 9, 10, 11, 13, 16, 17, 19, 22, 23, 24],
    registeredDaysAgo: 4,
  },
  {
    eventKey: 2,
    status: RegistrationStatus.CANCELLED,
    userKeys: [12],
    registeredDaysAgo: 3,
  },
  {
    eventKey: 3,
    status: RegistrationStatus.CONFIRMED,
    userKeys: [4, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22],
    registeredDaysAgo: 3,
  },
  {
    eventKey: 3,
    status: RegistrationStatus.PENDING,
    userKeys: [23],
    registeredDaysAgo: 1,
  },
  {
    eventKey: 4,
    status: RegistrationStatus.CONFIRMED,
    userKeys: [4, 5, 10, 11, 12, 16, 17, 18, 19, 20, 21],
    registeredDaysAgo: 4,
  },
  {
    eventKey: 4,
    status: RegistrationStatus.WAITLISTED,
    userKeys: [9],
    registeredDaysAgo: 2,
  },
  {
    eventKey: 5,
    status: RegistrationStatus.CONFIRMED,
    userKeys: [4, 9, 10, 11, 12, 13, 14, 15],
    registeredDaysAgo: 1,
  },
  {
    eventKey: 5,
    status: RegistrationStatus.WAITLISTED,
    userKeys: [16],
    registeredDaysAgo: 1,
  },
  {
    eventKey: 5,
    status: RegistrationStatus.PENDING,
    userKeys: [17],
    registeredDaysAgo: 1,
  },
  {
    eventKey: 6,
    status: RegistrationStatus.CONFIRMED,
    userKeys: [4, 9, 10, 11, 12, 13, 14, 15, 16, 17],
    registeredDaysAgo: 18,
  },
  {
    eventKey: 7,
    status: RegistrationStatus.CONFIRMED,
    userKeys: [4, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    registeredDaysAgo: 25,
  },
  {
    eventKey: 8,
    status: RegistrationStatus.CONFIRMED,
    userKeys: [4, 5, 16, 17, 18, 19, 20, 21],
    registeredDaysAgo: 30,
  },
  {
    eventKey: 10,
    status: RegistrationStatus.CANCELLED,
    userKeys: [4, 9, 12],
    registeredDaysAgo: 12,
  },
  {
    eventKey: 11,
    status: RegistrationStatus.CONFIRMED,
    userKeys: [4, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24],
    registeredDaysAgo: 5,
  },
];

// ---------------------------------------------------------------------------
// Announcements
// ---------------------------------------------------------------------------

interface SeedAnnouncement {
  key: number;
  title: string;
  content: string;
  audience: AnnouncementAudience;
  priority: AnnouncementPriority;
  status: AnnouncementStatus;
  isPinned: boolean;
  authorKey: number;
  clubKey: number | null;
  eventKey: number | null;
  publishedAt: Date | null;
  expiresAt: Date | null;
}

const announcements: SeedAnnouncement[] = [
  {
    key: 1,
    title: 'Registration deadline reminder',
    content:
      'Registration for Tech Career Connect closes in five days. Confirmed attendees will receive a personalised interview schedule by email.\n\nPlease update your resume before the session and arrive at Auditorium A at least fifteen minutes early.',
    audience: AnnouncementAudience.ALL,
    priority: AnnouncementPriority.HIGH,
    status: AnnouncementStatus.PUBLISHED,
    isPinned: true,
    authorKey: 2,
    clubKey: 1,
    eventKey: 3,
    publishedAt: daysAgo(0.2),
    expiresAt: at(5, 23, 59),
  },
  {
    key: 2,
    title: 'Campus maintenance notice',
    content:
      'The Student Center and surrounding walkways will be closed for scheduled maintenance this Saturday from 7:00 AM to 2:00 PM.\n\nAccess to the library and the main academic block will remain open. Please plan your weekend accordingly.',
    audience: AnnouncementAudience.ALL,
    priority: AnnouncementPriority.URGENT,
    status: AnnouncementStatus.PUBLISHED,
    isPinned: true,
    authorKey: 2,
    clubKey: null,
    eventKey: null,
    publishedAt: daysAgo(0.3),
    expiresAt: at(3, 23, 59),
  },
  {
    key: 3,
    title: 'Library schedule update',
    content:
      'The library will extend its opening hours to 10:00 PM on weekdays during the end-of-semester examination period.\n\nThe quiet study floor on level three is now open for group bookings through the student portal.',
    audience: AnnouncementAudience.ALL,
    priority: AnnouncementPriority.NORMAL,
    status: AnnouncementStatus.PUBLISHED,
    isPinned: false,
    authorKey: 2,
    clubKey: null,
    eventKey: null,
    publishedAt: daysAgo(1),
    expiresAt: at(30, 23, 59),
  },
  {
    key: 4,
    title: 'Volunteer applications are open',
    content:
      'Applications for the campus volunteer programme are now open. Volunteers support events, orientation activities and community service initiatives throughout the semester.\n\nSubmit your application through the student portal by the end of next week.',
    audience: AnnouncementAudience.STUDENTS,
    priority: AnnouncementPriority.NORMAL,
    status: AnnouncementStatus.PUBLISHED,
    isPinned: false,
    authorKey: 2,
    clubKey: null,
    eventKey: null,
    publishedAt: daysAgo(2),
    expiresAt: at(14, 23, 59),
  },
  {
    key: 5,
    title: 'Club leadership summit',
    content:
      'All club presidents and officers are invited to the semester leadership summit. The agenda covers event approvals, budgeting, membership management and the new CampusPulse workspace.\n\nPlease confirm your attendance with Student Affairs.',
    audience: AnnouncementAudience.CLUB_ADMINS,
    priority: AnnouncementPriority.HIGH,
    status: AnnouncementStatus.PUBLISHED,
    isPinned: false,
    authorKey: 1,
    clubKey: null,
    eventKey: null,
    publishedAt: daysAgo(0.4),
    expiresAt: at(10, 23, 59),
  },
  {
    key: 6,
    title: 'Hack Night team registrations are open',
    content:
      'Developer Society teams can now register for Campus Hack Night. Teams of two to four students are eligible, and beginners are welcome.\n\nTheme announcements and mentor allocations will be shared with confirmed teams next week.',
    audience: AnnouncementAudience.ALL,
    priority: AnnouncementPriority.NORMAL,
    status: AnnouncementStatus.PUBLISHED,
    isPinned: false,
    authorKey: 3,
    clubKey: 1,
    eventKey: 5,
    publishedAt: daysAgo(1),
    expiresAt: at(10, 23, 59),
  },
  {
    key: 7,
    title: 'Music Collective auditions',
    content:
      'Vocalists, instrumentalists and producers are invited to audition for the Music Collective performance ensemble.\n\nAuditions take place in Music Room B this Friday. Bring a short piece prepared and arrive ten minutes early.',
    audience: AnnouncementAudience.STUDENTS,
    priority: AnnouncementPriority.NORMAL,
    status: AnnouncementStatus.PUBLISHED,
    isPinned: false,
    authorKey: 5,
    clubKey: 2,
    eventKey: null,
    publishedAt: daysAgo(3),
    expiresAt: at(7, 23, 59),
  },
  {
    key: 8,
    title: 'End-of-semester event calendar',
    content:
      'A consolidated calendar of the remaining academic and campus events is being prepared. This draft will be published after the final event dates are confirmed.',
    audience: AnnouncementAudience.ALL,
    priority: AnnouncementPriority.LOW,
    status: AnnouncementStatus.DRAFT,
    isPinned: false,
    authorKey: 2,
    clubKey: null,
    eventKey: null,
    publishedAt: null,
    expiresAt: null,
  },
  {
    key: 9,
    title: 'Orientation week recap',
    content:
      'Thank you to every student, volunteer and staff member who made orientation week a success. Photos from the week are available in the campus gallery.',
    audience: AnnouncementAudience.ALL,
    priority: AnnouncementPriority.LOW,
    status: AnnouncementStatus.ARCHIVED,
    isPinned: false,
    authorKey: 2,
    clubKey: null,
    eventKey: null,
    publishedAt: daysAgo(90),
    expiresAt: daysAgo(60),
  },
];

// ---------------------------------------------------------------------------
// Audit log and settings
// ---------------------------------------------------------------------------

interface SeedAuditLog {
  key: number;
  userKey: number | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Prisma.InputJsonValue;
  createdAt: Date;
}

const auditLogs: SeedAuditLog[] = [
  {
    key: 1,
    userKey: 1,
    action: 'EVENT_PUBLISHED',
    entityType: 'Event',
    entityId: eventId(3),
    metadata: { source: 'seed', status: EventStatus.PUBLISHED },
    createdAt: daysAgo(2),
  },
  {
    key: 2,
    userKey: 2,
    action: 'CLUB_APPROVED',
    entityType: 'Club',
    entityId: clubId(1),
    metadata: { source: 'seed', clubName: 'Developer Society' },
    createdAt: daysAgo(40),
  },
  {
    key: 3,
    userKey: 1,
    action: 'USER_ROLE_CHANGED',
    entityType: 'User',
    entityId: userId(3),
    metadata: { from: Role.STUDENT, to: Role.CLUB_ADMIN },
    createdAt: daysAgo(45),
  },
  {
    key: 4,
    userKey: 2,
    action: 'ANNOUNCEMENT_PUBLISHED',
    entityType: 'Announcement',
    entityId: announcementId(2),
    metadata: { source: 'seed', priority: AnnouncementPriority.URGENT },
    createdAt: daysAgo(0.3),
  },
];

interface SeedSetting {
  key: string;
  value: Prisma.InputJsonValue;
  description: string;
}

const settings: SeedSetting[] = [
  {
    key: 'campus.name',
    value: 'CampusPulse University',
    description: 'Public campus name used across the workspace.',
  },
  {
    key: 'campus.email',
    value: 'events@campuspulse.local',
    description: 'Primary contact address for campus events.',
  },
  {
    key: 'campus.timezone',
    value: 'Asia/Kathmandu',
    description: 'Default timezone for event scheduling.',
  },
  {
    key: 'campus.academicYear',
    value: '2026/2027',
    description: 'Current academic year label.',
  },
  {
    key: 'features.allowClubRequests',
    value: true,
    description: 'Allow students to submit new club requests.',
  },
  {
    key: 'events.defaultCapacity',
    value: 100,
    description: 'Fallback capacity when creating an event.',
  },
  {
    key: 'events.reminderHours',
    value: 24,
    description: 'Hours before an event to send a reminder.',
  },
  {
    key: 'announcements.autoExpireDays',
    value: 30,
    description: 'Default lifetime for published announcements.',
  },
];

// ---------------------------------------------------------------------------
// Seed runner
// ---------------------------------------------------------------------------

const seed = async (): Promise<void> => {
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.ALLOW_DEMO_SEED !== 'true'
  ) {
    throw new Error(
      'Refusing to seed demo data in production. Set ALLOW_DEMO_SEED=true to override.',
    );
  }

  const configuredSaltRounds = Number(process.env.BCRYPT_SALT_ROUNDS);
  const saltRounds =
    Number.isInteger(configuredSaltRounds) &&
    configuredSaltRounds >= 10 &&
    configuredSaltRounds <= 15
      ? configuredSaltRounds
      : 12;

  const passwordHashes = {} as Record<SeedPasswordKey, string>;

  for (const [key, plainPassword] of Object.entries(demoPasswords) as [
    SeedPasswordKey,
    string,
  ][]) {
    passwordHashes[key] = await bcrypt.hash(plainPassword, saltRounds);
  }

  const userByKey = new Map<number, { id: string }>();
  const eventByKey = new Map<number, { id: string }>();

  for (const user of users) {
    const record = await prisma.user.upsert({
      where: { id: userId(user.key) },
      update: {
        email: user.email,
        passwordHash: passwordHashes[user.password],
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        status: UserStatus.ACTIVE,
        department: user.department,
        yearLevel: user.yearLevel,
        studentId: user.studentId,
        bio: user.bio,
        lastLoginAt:
          user.lastLoginDaysAgo === null ? null : daysAgo(user.lastLoginDaysAgo),
      },
      create: {
        id: userId(user.key),
        email: user.email,
        passwordHash: passwordHashes[user.password],
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        status: UserStatus.ACTIVE,
        department: user.department,
        yearLevel: user.yearLevel,
        studentId: user.studentId,
        bio: user.bio,
        lastLoginAt:
          user.lastLoginDaysAgo === null ? null : daysAgo(user.lastLoginDaysAgo),
      },
    });

    userByKey.set(user.key, record);
  }

  for (const club of clubs) {
    await prisma.club.upsert({
      where: { id: clubId(club.key) },
      update: {
        name: club.name,
        slug: club.slug,
        description: club.description,
        category: club.category,
        status: club.status,
        email: club.email,
        meetingSchedule: club.meetingSchedule,
        meetingLocation: club.meetingLocation,
        foundedAt: club.foundedAt,
        adminId: club.adminKey === null ? null : userId(club.adminKey),
        createdById: userId(club.createdByKey),
      },
      create: {
        id: clubId(club.key),
        name: club.name,
        slug: club.slug,
        description: club.description,
        category: club.category,
        status: club.status,
        email: club.email,
        meetingSchedule: club.meetingSchedule,
        meetingLocation: club.meetingLocation,
        foundedAt: club.foundedAt,
        adminId: club.adminKey === null ? null : userId(club.adminKey),
        createdById: userId(club.createdByKey),
      },
    });
  }

  for (const membership of memberships) {
    const active = membership.status === MembershipStatus.ACTIVE;

    await prisma.clubMembership.upsert({
      where: {
        clubId_userId: {
          clubId: clubId(membership.clubKey),
          userId: userId(membership.userKey),
        },
      },
      update: {
        role: membership.role,
        status: membership.status,
        joinedAt: active ? daysAgo(120 + membership.clubKey * 10) : null,
      },
      create: {
        clubId: clubId(membership.clubKey),
        userId: userId(membership.userKey),
        role: membership.role,
        status: membership.status,
        joinedAt: active ? daysAgo(120 + membership.clubKey * 10) : null,
      },
    });
  }

  for (const event of events) {
    const record = await prisma.event.upsert({
      where: { id: eventId(event.key) },
      update: {
        title: event.title,
        slug: event.slug,
        description: event.description,
        category: event.category,
        status: event.status,
        startAt: event.startAt,
        endAt: event.endAt,
        registrationDeadline: event.registrationDeadline,
        location: event.location,
        capacity: event.capacity,
        clubId: event.clubKey === null ? null : clubId(event.clubKey),
        createdById: userId(event.createdByKey),
        publishedAt: event.publishedAt,
        submittedAt: event.submittedAt ?? null,
        requiresRegistration: event.requiresRegistration,
      },
      create: {
        id: eventId(event.key),
        title: event.title,
        slug: event.slug,
        description: event.description,
        category: event.category,
        status: event.status,
        startAt: event.startAt,
        endAt: event.endAt,
        registrationDeadline: event.registrationDeadline,
        location: event.location,
        capacity: event.capacity,
        clubId: event.clubKey === null ? null : clubId(event.clubKey),
        createdById: userId(event.createdByKey),
        publishedAt: event.publishedAt,
        submittedAt: event.submittedAt ?? null,
        requiresRegistration: event.requiresRegistration,
      },
    });

    eventByKey.set(event.key, record);
  }

  const registrationsByEvent = new Map<
    number,
    { registrationId: string; userId: string; userKey: number }[]
  >();

  for (const group of registrationGroups) {
    const event = eventByKey.get(group.eventKey);

    if (!event) {
      throw new Error(`Unknown event key ${group.eventKey}`);
    }

    const records = registrationsByEvent.get(group.eventKey) ?? [];

    for (const userKey of group.userKeys) {
      const registration = await prisma.eventRegistration.upsert({
        where: {
          eventId_userId: {
            eventId: event.id,
            userId: userId(userKey),
          },
        },
        update: {
          status: group.status,
          registeredAt: daysAgo(group.registeredDaysAgo),
          cancelledAt:
            group.status === RegistrationStatus.CANCELLED
              ? daysAgo(Math.max(group.registeredDaysAgo - 1, 0))
              : null,
        },
        create: {
          eventId: event.id,
          userId: userId(userKey),
          status: group.status,
          registeredAt: daysAgo(group.registeredDaysAgo),
          cancelledAt:
            group.status === RegistrationStatus.CANCELLED
              ? daysAgo(Math.max(group.registeredDaysAgo - 1, 0))
              : null,
        },
      });

      records.push({
        registrationId: registration.id,
        userId: registration.userId,
        userKey,
      });
    }

    registrationsByEvent.set(group.eventKey, records);
  }

  // Attendance for completed events, derived from confirmed registrations.
  for (const event of events) {
    if (event.status !== EventStatus.COMPLETED) {
      continue;
    }

    const records = registrationsByEvent.get(event.key) ?? [];

    for (const [index, registration] of records.entries()) {
      let status: AttendanceStatus = AttendanceStatus.PRESENT;
      let checkedInAt: Date | null = new Date(event.startAt.getTime() - 10 * 60 * 1000);
      let notes: string | null = null;

      if (index % 9 === 0) {
        status = AttendanceStatus.ABSENT;
        checkedInAt = null;
      } else if (index % 7 === 0) {
        status = AttendanceStatus.EXCUSED;
        checkedInAt = null;
        notes = 'Excused absence — class conflict.';
      } else if (index % 5 === 0) {
        status = AttendanceStatus.LATE;
        checkedInAt = new Date(event.startAt.getTime() + 25 * 60 * 1000);
        notes = 'Arrived after the opening session.';
      }

      await prisma.attendance.upsert({
        where: {
          eventId_userId: {
            eventId: eventByKey.get(event.key)!.id,
            userId: registration.userId,
          },
        },
        update: {
          registrationId: registration.registrationId,
          status,
          checkedInAt,
          markedById: userId(event.createdByKey),
          notes,
        },
        create: {
          eventId: eventByKey.get(event.key)!.id,
          userId: registration.userId,
          registrationId: registration.registrationId,
          status,
          checkedInAt,
          markedById: userId(event.createdByKey),
          notes,
        },
      });
    }
  }

  for (const announcement of announcements) {
    await prisma.announcement.upsert({
      where: { id: announcementId(announcement.key) },
      update: {
        title: announcement.title,
        content: announcement.content,
        audience: announcement.audience,
        priority: announcement.priority,
        status: announcement.status,
        isPinned: announcement.isPinned,
        authorId: userId(announcement.authorKey),
        clubId:
          announcement.clubKey === null ? null : clubId(announcement.clubKey),
        eventId:
          announcement.eventKey === null ? null : eventId(announcement.eventKey),
        publishedAt: announcement.publishedAt,
        expiresAt: announcement.expiresAt,
      },
      create: {
        id: announcementId(announcement.key),
        title: announcement.title,
        content: announcement.content,
        audience: announcement.audience,
        priority: announcement.priority,
        status: announcement.status,
        isPinned: announcement.isPinned,
        authorId: userId(announcement.authorKey),
        clubId:
          announcement.clubKey === null ? null : clubId(announcement.clubKey),
        eventId:
          announcement.eventKey === null ? null : eventId(announcement.eventKey),
        publishedAt: announcement.publishedAt,
        expiresAt: announcement.expiresAt,
      },
    });
  }

  for (const log of auditLogs) {
    await prisma.auditLog.upsert({
      where: { id: auditLogId(log.key) },
      update: {
        userId: log.userKey === null ? null : userId(log.userKey),
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        metadata: log.metadata,
        createdAt: log.createdAt,
      },
      create: {
        id: auditLogId(log.key),
        userId: log.userKey === null ? null : userId(log.userKey),
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        metadata: log.metadata,
        createdAt: log.createdAt,
      },
    });
  }

  for (const setting of settings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: {
        value: setting.value,
        description: setting.description,
        updatedById: userId(1),
      },
      create: {
        key: setting.key,
        value: setting.value,
        description: setting.description,
        updatedById: userId(1),
      },
    });
  }

  const [
    userCount,
    clubCount,
    membershipCount,
    eventCount,
    registrationCount,
    attendanceCount,
    announcementCount,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.club.count(),
    prisma.clubMembership.count(),
    prisma.event.count(),
    prisma.eventRegistration.count(),
    prisma.attendance.count(),
    prisma.announcement.count(),
  ]);

  console.log('Seed complete.\n');
  console.log(
    [
      `Users: ${userCount}`,
      `Clubs: ${clubCount}`,
      `Memberships: ${membershipCount}`,
      `Events: ${eventCount}`,
      `Registrations: ${registrationCount}`,
      `Attendance records: ${attendanceCount}`,
      `Announcements: ${announcementCount}`,
    ].join('\n'),
  );
  console.log('\nDemo accounts:');
  console.log(`  SUPER_ADMIN  superadmin@campuspulse.local  ${demoPasswords.superAdmin}`);
  console.log(`  ADMIN        admin@campuspulse.local       ${demoPasswords.admin}`);
  console.log(`  CLUB_ADMIN   clubadmin@campuspulse.local   ${demoPasswords.clubAdmin}`);
  console.log(`  STUDENT      student@campuspulse.local     ${demoPasswords.student}`);
};

seed()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
