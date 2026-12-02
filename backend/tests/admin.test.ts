import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { monthsAgoStart } from '../src/utils/date.js';
import { REFRESH_COOKIE, signAccessToken } from '../src/utils/tokens.js';

const password = 'Phase6Test@123';
const suffix = randomUUID().slice(0, 8);

let superAdmin: { id: string; email: string };
let admin: { id: string; email: string };
let student: { id: string; email: string };
let clubAdmin: { id: string; email: string };

const createdUserIds: string[] = [];
const createdEventIds: string[] = [];
const createdClubIds: string[] = [];

const cookieValues = (response: request.Response): string[] => {
  const header = response.headers['set-cookie'];
  if (!header) return [];
  return Array.isArray(header) ? header : [String(header)];
};

const loginAgent = async (email: string, userPassword: string) => {
  const agent = request.agent(app);
  const response = await agent
    .post('/api/v1/auth/login')
    .send({ email, password: userPassword });
  return { agent, response };
};

const createTempUser = async (role: 'ADMIN' | 'SUPER_ADMIN' | 'CLUB_ADMIN' | 'STUDENT') => {
  const user = await prisma.user.create({
    data: {
      email: `phase6.test.${suffix}.${randomUUID().slice(0, 6)}@campuspulse.local`,
      passwordHash: await bcrypt.hash(password, 4),
      firstName: 'Phase',
      lastName: 'Tester',
      role,
      status: 'ACTIVE',
    },
  });
  createdUserIds.push(user.id);
  return user;
};

const createTempEvent = async (status: 'DRAFT' | 'REJECTED' = 'DRAFT') => {
  const unique = randomUUID().slice(0, 8);
  const start = new Date(Date.now() + 14 * 86_400_000);
  const event = await prisma.event.create({
    data: {
      title: `Phase 6 Test Event ${unique}`,
      slug: `phase6-test-event-${unique}`,
      description: 'A temporary event created by the Phase 6 integration tests.',
      category: 'WORKSHOP',
      status,
      startAt: start,
      endAt: new Date(start.getTime() + 2 * 3_600_000),
      location: 'Integration Test Hall',
      createdById: superAdmin.id,
      ...(status === 'REJECTED' ? { rejectionReason: 'Existing test rejection' } : {}),
    },
  });
  createdEventIds.push(event.id);
  return event;
};

const createTempClub = async (status: 'PENDING' | 'REJECTED' = 'PENDING') => {
  const unique = randomUUID().slice(0, 8);
  const club = await prisma.club.create({
    data: {
      name: `Phase 6 Test Club ${unique}`,
      slug: `phase6-test-club-${unique}`,
      description: 'A temporary club created by the Phase 6 integration tests.',
      category: 'TECHNOLOGY',
      status,
      createdById: superAdmin.id,
      ...(status === 'REJECTED' ? { rejectionReason: 'Existing test rejection' } : {}),
    },
  });
  createdClubIds.push(club.id);
  return club;
};

beforeAll(async () => {
  expect(env.NODE_ENV).toBe('test');
  expect(env.DATABASE_URL).toContain('campuspulse_test');

  const [superAdminRow, adminRow, studentRow, clubAdminRow] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { email: 'superadmin@campuspulse.local' },
      select: { id: true, email: true },
    }),
    prisma.user.findUniqueOrThrow({
      where: { email: 'admin@campuspulse.local' },
      select: { id: true, email: true },
    }),
    prisma.user.findUniqueOrThrow({
      where: { email: 'student@campuspulse.local' },
      select: { id: true, email: true },
    }),
    prisma.user.findUniqueOrThrow({
      where: { email: 'clubadmin@campuspulse.local' },
      select: { id: true, email: true },
    }),
  ]);

  superAdmin = superAdminRow;
  admin = adminRow;
  student = studentRow;
  clubAdmin = clubAdminRow;
});

afterAll(async () => {
  await prisma.event.deleteMany({ where: { id: { in: createdEventIds } } });
  await prisma.club.deleteMany({ where: { id: { in: createdClubIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.$disconnect();
});

describe('Phase 6 authentication', () => {
  it('signs an administrator in with httpOnly session cookies', async () => {
    const { response } = await loginAgent(superAdmin.email, 'SuperAdmin@123');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.user.email).toBe(superAdmin.email);
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');

    const cookies = cookieValues(response);
    expect(cookies.some((cookie) => cookie.startsWith('campuspulse_access='))).toBe(true);
    expect(cookies.some((cookie) => cookie.startsWith('campuspulse_refresh='))).toBe(true);
    expect(cookies.every((cookie) => cookie.includes('HttpOnly'))).toBe(true);
  });

  it('rejects invalid credentials but allows every active role to sign in', async () => {
    const wrongPassword = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: superAdmin.email, password: 'WrongPassword@1' });
    expect(wrongPassword.status).toBe(401);

    const studentLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: student.email, password: 'Student@12345' });
    expect(studentLogin.status).toBe(200);
    expect(studentLogin.body.data.user.role).toBe('STUDENT');

    const clubAdminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: clubAdmin.email, password: 'ClubAdmin@123' });
    expect(clubAdminLogin.status).toBe(200);
    expect(clubAdminLogin.body.data.user.role).toBe('CLUB_ADMIN');

    const invalidEmail = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'not-an-email', password: 'whatever' });
    expect(invalidEmail.status).toBe(400);
  });

  it('returns the current administrator and hides password hashes', async () => {
    const { agent } = await loginAgent(admin.email, 'Admin@12345');
    const response = await agent.get('/api/v1/auth/me');

    expect(response.status).toBe(200);
    expect(response.body.data.user.role).toBe('ADMIN');
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
  });

  it('rotates refresh tokens and rejects the revoked token', async () => {
    const { response } = await loginAgent(superAdmin.email, 'SuperAdmin@123');
    const refreshCookie = cookieValues(response)
      .find((cookie) => cookie.startsWith(`${REFRESH_COOKIE}=`))
      ?.split(';')[0];

    expect(refreshCookie).toBeTruthy();

    const rotated = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie!);
    expect(rotated.status).toBe(200);
    expect(cookieValues(rotated).length).toBeGreaterThan(0);

    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshCookie!);
    expect(replay.status).toBe(401);
  });

  it('clears the session on logout', async () => {
    const { agent } = await loginAgent(superAdmin.email, 'SuperAdmin@123');

    const logout = await agent.post('/api/v1/auth/logout');
    expect(logout.status).toBe(200);

    const me = await agent.get('/api/v1/auth/me');
    expect(me.status).toBe(401);
  });
});

describe('Phase 6 authorization', () => {
  it('denies unauthenticated access to admin APIs', async () => {
    const dashboard = await request(app).get('/api/v1/admin/dashboard');
    expect(dashboard.status).toBe(401);

    const users = await request(app).get('/api/v1/admin/users');
    expect(users.status).toBe(401);
  });

  it('denies students and club leaders even with a valid token', async () => {
    const studentToken = signAccessToken({ id: student.id, role: 'STUDENT' });
    const clubAdminToken = signAccessToken({ id: clubAdmin.id, role: 'CLUB_ADMIN' });

    const studentAttempt = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentAttempt.status).toBe(403);

    const clubAdminAttempt = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${clubAdminToken}`);
    expect(clubAdminAttempt.status).toBe(403);

    const reportAttempt = await request(app)
      .get('/api/v1/admin/reports/events')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(reportAttempt.status).toBe(403);
  });

  it('rejects invalid resource identifiers and filter values', async () => {
    const { agent } = await loginAgent(admin.email, 'Admin@12345');

    const invalidId = await agent.get('/api/v1/admin/users/not-a-uuid');
    expect(invalidId.status).toBe(400);

    const invalidRole = await agent.get('/api/v1/admin/users?role=WIZARD');
    expect(invalidRole.status).toBe(400);

    const invalidRange = await agent.get(
      '/api/v1/admin/events?from=2026-12-31&to=2026-01-01',
    );
    expect(invalidRange.status).toBe(400);
  });
});

describe('Phase 6 dashboard', () => {
  it('returns statistics calculated from PostgreSQL records', async () => {
    const { agent } = await loginAgent(superAdmin.email, 'SuperAdmin@123');
    const response = await agent.get('/api/v1/admin/dashboard');

    expect(response.status).toBe(200);
    const { stats, trends, recentActivities, attendance } = response.body.data;

    const [
      totalUsers,
      totalStudents,
      totalClubs,
      totalEvents,
      upcomingEvents,
      pendingEvents,
      pendingClubs,
      totalRegistrations,
      attendanceRows,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: 'STUDENT' } }),
      prisma.club.count(),
      prisma.event.count(),
      prisma.event.count({
        where: { startAt: { gte: new Date() }, status: { in: ['PUBLISHED', 'ONGOING'] } },
      }),
      prisma.event.count({
        where: { status: 'DRAFT', submittedAt: { not: null } },
      }),
      prisma.club.count({ where: { status: 'PENDING' } }),
      prisma.eventRegistration.count(),
      prisma.attendance.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);

    expect(stats.totalUsers).toBe(totalUsers);
    expect(stats.totalStudents).toBe(totalStudents);
    expect(stats.totalClubs).toBe(totalClubs);
    expect(stats.totalEvents).toBe(totalEvents);
    expect(stats.upcomingEvents).toBe(upcomingEvents);
    expect(stats.pendingEventApprovals).toBe(pendingEvents);
    expect(stats.pendingClubApprovals).toBe(pendingClubs);
    expect(stats.pendingApprovals).toBe(pendingEvents + pendingClubs);
    expect(stats.totalRegistrations).toBe(totalRegistrations);

    const attendanceTotal = attendanceRows.reduce(
      (sum, row) => sum + row._count._all,
      0,
    );
    const attended =
      (attendance.PRESENT ?? 0) + (attendance.LATE ?? 0);
    expect(stats.attendanceRecords).toBe(attendanceTotal);
    expect(stats.attendanceRate).toBeCloseTo(
      attendanceTotal > 0 ? (attended / attendanceTotal) * 100 : 0,
      5,
    );

    expect(trends).toHaveLength(6);
    expect(Array.isArray(recentActivities)).toBe(true);
    expect(recentActivities.length).toBeLessThanOrEqual(8);
  });
});

describe('Phase 6 user management', () => {
  it('searches, filters and paginates users', async () => {
    const { agent } = await loginAgent(admin.email, 'Admin@12345');

    const search = await agent.get('/api/v1/admin/users?search=superadmin&limit=5');
    expect(search.status).toBe(200);
    expect(search.body.meta.total).toBe(1);
    expect(search.body.data[0].email).toBe(superAdmin.email);

    const filtered = await agent.get('/api/v1/admin/users?role=STUDENT&limit=5');
    expect(filtered.status).toBe(200);
    expect(filtered.body.data).toHaveLength(5);
    expect(filtered.body.data.every((user: { role: string }) => user.role === 'STUDENT')).toBe(
      true,
    );

    const secondPage = await agent.get('/api/v1/admin/users?limit=5&page=2');
    expect(secondPage.status).toBe(200);
    expect(secondPage.body.meta.page).toBe(2);
    expect(secondPage.body.meta.hasPrev).toBe(true);
  });

  it('returns a full profile without sensitive fields', async () => {
    const { agent } = await loginAgent(admin.email, 'Admin@12345');
    const response = await agent.get(`/api/v1/admin/users/${student.id}`);

    expect(response.status).toBe(200);
    expect(response.body.data.email).toBe(student.email);
    expect(response.body.data.memberships).toBeDefined();
    expect(response.body.data.registrations).toBeDefined();
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
  });

  it('activates and deactivates accounts and enforces status login rules', async () => {
    const target = await createTempUser('ADMIN');
    const superAgent = (await loginAgent(superAdmin.email, 'SuperAdmin@123')).agent;

    const deactivate = await superAgent
      .patch(`/api/v1/admin/users/${target.id}/status`)
      .send({ status: 'INACTIVE' });
    expect(deactivate.status).toBe(200);
    expect(deactivate.body.data.status).toBe('INACTIVE');

    const blockedLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: target.email, password });
    expect(blockedLogin.status).toBe(403);

    const reactivate = await superAgent
      .patch(`/api/v1/admin/users/${target.id}/status`)
      .send({ status: 'ACTIVE' });
    expect(reactivate.status).toBe(200);
    expect(reactivate.body.data.status).toBe('ACTIVE');
  });

  it('restricts role changes to super administrators and protects privileged accounts', async () => {
    const target = await createTempUser('STUDENT');
    const superAgent = (await loginAgent(superAdmin.email, 'SuperAdmin@123')).agent;
    const adminAgent = (await loginAgent(admin.email, 'Admin@12345')).agent;

    const promote = await superAgent
      .patch(`/api/v1/admin/users/${target.id}/role`)
      .send({ role: 'CLUB_ADMIN' });
    expect(promote.status).toBe(200);
    expect(promote.body.data.role).toBe('CLUB_ADMIN');

    const adminAttempt = await adminAgent
      .patch(`/api/v1/admin/users/${target.id}/role`)
      .send({ role: 'STUDENT' });
    expect(adminAttempt.status).toBe(403);

    const selfChange = await superAgent
      .patch(`/api/v1/admin/users/${superAdmin.id}/role`)
      .send({ role: 'STUDENT' });
    expect(selfChange.status).toBe(403);

    const otherSuperAdmin = await createTempUser('SUPER_ADMIN');
    const protectedAttempt = await superAgent
      .patch(`/api/v1/admin/users/${otherSuperAdmin.id}/role`)
      .send({ role: 'ADMIN' });
    expect(protectedAttempt.status).toBe(403);

    const adminModifyAdmin = await adminAgent
      .patch(`/api/v1/admin/users/${otherSuperAdmin.id}/status`)
      .send({ status: 'INACTIVE' });
    expect(adminModifyAdmin.status).toBe(403);
  });
});

describe('Phase 6 event management', () => {
  it('filters and searches the event catalogue', async () => {
    const { agent } = await loginAgent(admin.email, 'Admin@12345');

    const drafts = await agent.get('/api/v1/admin/events?status=DRAFT');
    expect(drafts.status).toBe(200);
    expect(
      drafts.body.data.every((event: { status: string }) => event.status === 'DRAFT'),
    ).toBe(true);

    const search = await agent.get('/api/v1/admin/events?search=AI%20Research');
    expect(search.status).toBe(200);
    expect(search.body.meta.total).toBeGreaterThan(0);
  });

  it('approves, edits, tracks and deletes a pending event', async () => {
    const event = await createTempEvent('DRAFT');
    const { agent } = await loginAgent(admin.email, 'Admin@12345');

    const approve = await agent.patch(`/api/v1/admin/events/${event.id}/approve`);
    expect(approve.status).toBe(200);
    expect(approve.body.data.status).toBe('PUBLISHED');
    expect(approve.body.data.publishedAt).toBeTruthy();
    expect(approve.body.data.rejectionReason).toBeNull();

    const edit = await agent.patch(`/api/v1/admin/events/${event.id}`).send({
      title: 'Updated Phase 6 Test Event',
      location: 'Updated Test Hall',
      capacity: 75,
    });
    expect(edit.status).toBe(200);
    expect(edit.body.data.title).toBe('Updated Phase 6 Test Event');
    expect(edit.body.data.capacity).toBe(75);

    const statusUpdate = await agent
      .patch(`/api/v1/admin/events/${event.id}/status`)
      .send({ status: 'ONGOING' });
    expect(statusUpdate.status).toBe(200);
    expect(statusUpdate.body.data.status).toBe('ONGOING');

    const remove = await agent.delete(`/api/v1/admin/events/${event.id}`);
    expect(remove.status).toBe(200);

    const missing = await agent.get(`/api/v1/admin/events/${event.id}`);
    expect(missing.status).toBe(404);
  });

  it('rejects an event with a reason and can approve it later', async () => {
    const event = await createTempEvent('DRAFT');
    const { agent } = await loginAgent(superAdmin.email, 'SuperAdmin@123');

    const shortReason = await agent
      .patch(`/api/v1/admin/events/${event.id}/reject`)
      .send({ reason: 'no' });
    expect(shortReason.status).toBe(400);

    const reject = await agent
      .patch(`/api/v1/admin/events/${event.id}/reject`)
      .send({ reason: 'The venue and safety plan must be confirmed first.' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.status).toBe('REJECTED');
    expect(reject.body.data.rejectionReason).toContain('safety plan');

    const reopen = await agent
      .patch(`/api/v1/admin/events/${event.id}/status`)
      .send({ status: 'DRAFT' });
    expect(reopen.status).toBe(200);
    expect(reopen.body.data.status).toBe('DRAFT');
    expect(reopen.body.data.rejectionReason).toBeNull();

    const approve = await agent.patch(`/api/v1/admin/events/${event.id}/approve`);
    expect(approve.status).toBe(200);
    expect(approve.body.data.status).toBe('PUBLISHED');
    expect(approve.body.data.rejectionReason).toBeNull();
  });

  it('prevents a student from approving events', async () => {
    const event = await createTempEvent('DRAFT');
    const studentToken = signAccessToken({ id: student.id, role: 'STUDENT' });

    const attempt = await request(app)
      .patch(`/api/v1/admin/events/${event.id}/approve`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(attempt.status).toBe(403);
  });

  it('lists event registrations with pagination', async () => {
    const { agent } = await loginAgent(admin.email, 'Admin@12345');
    const event = await prisma.event.findFirstOrThrow({
      where: { registrations: { some: {} } },
      select: { id: true },
    });

    const response = await agent.get(
      `/api/v1/admin/events/${event.id}/registrations?limit=3&page=1`,
    );

    expect(response.status).toBe(200);
    expect(response.body.data.items.length).toBeLessThanOrEqual(3);
    expect(response.body.meta.total).toBeGreaterThan(0);
    expect(response.body.data.items[0].user.email).toBeTruthy();
  });
});

describe('Phase 6 club management', () => {
  it('filters clubs by status and category', async () => {
    const { agent } = await loginAgent(admin.email, 'Admin@12345');

    const pending = await agent.get('/api/v1/admin/clubs?status=PENDING');
    expect(pending.status).toBe(200);
    expect(
      pending.body.data.every((club: { status: string }) => club.status === 'PENDING'),
    ).toBe(true);

    const category = await agent.get('/api/v1/admin/clubs?category=TECHNOLOGY');
    expect(category.status).toBe(200);
    expect(
      category.body.data.every(
        (club: { category: string }) => club.category === 'TECHNOLOGY',
      ),
    ).toBe(true);
  });

  it('approves a pending club request', async () => {
    const club = await createTempClub('PENDING');
    const { agent } = await loginAgent(admin.email, 'Admin@12345');

    const approve = await agent.patch(`/api/v1/admin/clubs/${club.id}/approve`);
    expect(approve.status).toBe(200);
    expect(approve.body.data.status).toBe('ACTIVE');
    expect(approve.body.data.rejectionReason).toBeNull();
  });

  it('rejects a club request with a reason and updates its status later', async () => {
    const club = await createTempClub('PENDING');
    const { agent } = await loginAgent(superAdmin.email, 'SuperAdmin@123');

    const reject = await agent
      .patch(`/api/v1/admin/clubs/${club.id}/reject`)
      .send({ reason: 'A faculty advisor must be named in the charter.' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.status).toBe('REJECTED');
    expect(reject.body.data.rejectionReason).toContain('faculty advisor');

    const status = await agent
      .patch(`/api/v1/admin/clubs/${club.id}/status`)
      .send({ status: 'INACTIVE' });
    expect(status.status).toBe(200);
    expect(status.body.data.status).toBe('INACTIVE');

    const details = await agent.get(`/api/v1/admin/clubs/${club.id}`);
    expect(details.status).toBe(200);
    expect(details.body.data.memberships).toBeDefined();
    expect(details.body.data.events).toBeDefined();
  });

  it('removes a temporary club and rejects invalid payloads', async () => {
    const club = await createTempClub('PENDING');
    const { agent } = await loginAgent(admin.email, 'Admin@12345');

    const invalid = await agent
      .patch(`/api/v1/admin/clubs/${club.id}/status`)
      .send({ status: 'PENDING' });
    expect(invalid.status).toBe(400);

    const remove = await agent.delete(`/api/v1/admin/clubs/${club.id}`);
    expect(remove.status).toBe(200);

    const missing = await agent.get(`/api/v1/admin/clubs/${club.id}`);
    expect(missing.status).toBe(404);
  });
});

describe('Phase 6 analytics', () => {
  it('calculates monthly series and growth from database records', async () => {
    const { agent } = await loginAgent(superAdmin.email, 'SuperAdmin@123');
    const response = await agent.get('/api/v1/admin/analytics?months=6');

    expect(response.status).toBe(200);
    const data = response.body.data;

    expect(data.monthlyEvents).toHaveLength(6);
    expect(data.monthlyUsers).toHaveLength(6);
    expect(data.monthlyRegistrations).toHaveLength(6);
    expect(data.userGrowth).toHaveLength(6);

    const from = monthsAgoStart(6);
    const [usersInRange, eventsInRange, registrationsInRange, totalUsers] =
      await Promise.all([
        prisma.user.count({ where: { createdAt: { gte: from } } }),
        prisma.event.count({ where: { createdAt: { gte: from } } }),
        prisma.eventRegistration.count({ where: { registeredAt: { gte: from } } }),
        prisma.user.count(),
      ]);

    expect(
      data.monthlyUsers.reduce(
        (sum: number, row: { count: number }) => sum + row.count,
        0,
      ),
    ).toBe(usersInRange);
    expect(
      data.monthlyEvents.reduce(
        (sum: number, row: { count: number }) => sum + row.count,
        0,
      ),
    ).toBe(eventsInRange);
    expect(
      data.monthlyRegistrations.reduce(
        (sum: number, row: { count: number }) => sum + row.count,
        0,
      ),
    ).toBe(registrationsInRange);
    expect(data.userGrowth[data.userGrowth.length - 1].total).toBe(totalUsers);

    const popular = data.popularEvents.map(
      (event: { registrations: number }) => event.registrations,
    );
    expect(popular).toEqual([...popular].sort((a, b) => b - a));

    const clubMembers = data.activeClubs.map(
      (club: { activeMembers: number }) => club.activeMembers,
    );
    expect(clubMembers).toEqual([...clubMembers].sort((a, b) => b - a));
    expect(data.attendance.rate).toBeGreaterThanOrEqual(0);
    expect(data.attendance.rate).toBeLessThanOrEqual(100);
  });
});

describe('Phase 6 reports', () => {
  it('generates every report type from live data', async () => {
    const { agent } = await loginAgent(admin.email, 'Admin@12345');

    for (const type of ['events', 'users', 'clubs', 'attendance', 'registrations']) {
      const response = await agent.get(`/api/v1/admin/reports/${type}?limit=2`);
      expect(response.status, `${type} report should succeed`).toBe(200);
      expect(response.body.data.type).toBe(type);
      expect(response.body.data.columns.length).toBeGreaterThan(0);
      expect(response.body.data.rows.length).toBeLessThanOrEqual(2);
      expect(response.body.meta.total).toBeGreaterThanOrEqual(
        response.body.data.rows.length,
      );
    }
  });

  it('applies report filters and returns empty ranges correctly', async () => {
    const { agent } = await loginAgent(admin.email, 'Admin@12345');

    const published = await agent.get(
      '/api/v1/admin/reports/events?status=PUBLISHED&limit=5',
    );
    expect(published.status).toBe(200);
    expect(
      published.body.data.rows.every(
        (row: { status: string }) => row.status === 'PUBLISHED',
      ),
    ).toBe(true);

    const studentUsers = await agent.get(
      '/api/v1/admin/reports/users?category=STUDENT&limit=5',
    );
    expect(studentUsers.status).toBe(200);
    expect(
      studentUsers.body.data.rows.every((row: { role: string }) => row.role === 'STUDENT'),
    ).toBe(true);

    const future = await agent.get('/api/v1/admin/reports/events?from=2099-01-01');
    expect(future.status).toBe(200);
    expect(future.body.meta.total).toBe(0);

    const invalidType = await agent.get('/api/v1/admin/reports/unknown');
    expect(invalidType.status).toBe(400);
  });

  it('exports CSV with headers and attachment metadata', async () => {
    const { agent } = await loginAgent(admin.email, 'Admin@12345');

    const response = await agent
      .get('/api/v1/admin/reports/events?format=csv')
      .buffer(true)
      .parse((res, callback) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => callback(null, body));
      });

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('text/csv');
    expect(response.headers['content-disposition']).toContain('attachment');
    expect(response.body).toContain('"Event","Category","Status"');
    expect(response.body.split('\r\n').length).toBeGreaterThan(1);
  });
});
