import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';

const password = 'Phase7Test@123';
const suffix = randomUUID().slice(0, 8);

let adminAgent: ReturnType<typeof request.agent>;
let leaderAgent: ReturnType<typeof request.agent>;
let otherLeaderAgent: ReturnType<typeof request.agent>;
let studentAgent: ReturnType<typeof request.agent>;

let leader: { id: string; email: string };
let otherLeader: { id: string; email: string };
let student: { id: string; email: string };
let club: { id: string; name: string };
let otherClub: { id: string; name: string };

const createdUserIds: string[] = [];
const createdClubIds: string[] = [];
const createdEventIds: string[] = [];

const loginAgent = async (email: string, userPassword: string) => {
  const agent = request.agent(app);
  const response = await agent
    .post('/api/v1/auth/login')
    .send({ email, password: userPassword });
  return { agent, response };
};

const createLeader = async (label: string, name: string) => {
  const email = `phase7.leader.${suffix}.${label}@campuspulse.local`;
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: await bcrypt.hash(password, 4),
      firstName: label,
      lastName: 'Leader',
      role: 'CLUB_ADMIN',
      status: 'ACTIVE',
    },
  });
  createdUserIds.push(user.id);
  const { agent } = await loginAgent(email, password);
  return { user, agent, email };
};

const createClub = async (overrides: {
  name: string;
  adminId: string;
  createdById: string;
}) => {
  const unique = randomUUID().slice(0, 8);
  const record = await prisma.club.create({
    data: {
      name: `${overrides.name} ${unique}`,
      slug: `${overrides.name.toLowerCase().replace(/\s+/g, '-')}-${unique}`,
      description:
        'A temporary club created by the Phase 7 integration tests for workflow verification.',
      category: 'TECHNOLOGY',
      status: 'ACTIVE',
      adminId: overrides.adminId,
      createdById: overrides.createdById,
    },
  });
  createdClubIds.push(record.id);
  return record;
};

const createPublishedEvent = async (clubId: string, createdById: string, capacity = 10) => {
  const unique = randomUUID().slice(0, 8);
  const start = new Date(Date.now() + 12 * 86_400_000);
  const event = await prisma.event.create({
    data: {
      title: `Phase 7 Published Event ${unique}`,
      slug: `phase7-published-event-${unique}`,
      description:
        'A temporary published event created by the Phase 7 integration tests.',
      category: 'WORKSHOP',
      status: 'PUBLISHED',
      startAt: start,
      endAt: new Date(start.getTime() + 2 * 3_600_000),
      registrationDeadline: new Date(start.getTime() - 3_600_000),
      location: 'Phase 7 Test Hall',
      capacity,
      clubId,
      createdById,
    },
  });
  createdEventIds.push(event.id);
  return event;
};

const registerStudent = async (label: string) => {
  const email = `phase7.student.${suffix}.${label}@campuspulse.local`;
  const agent = request.agent(app);
  const response = await agent.post('/api/v1/auth/register').send({
    firstName: label,
    lastName: 'Student',
    email,
    password,
    department: 'Computer Science',
    yearLevel: 2,
  });
  if (response.status !== 201) {
    const matches = await prisma.user.findMany({
      where: { email: { contains: 'phase7.' } },
      select: { email: true },
    });
    throw new Error(
      `Student registration failed (${response.status}) for ${email}: ${JSON.stringify(
        response.body,
      )}; existing=${JSON.stringify(matches)}`,
    );
  }
  createdUserIds.push(response.body.data.user.id);
  return { id: response.body.data.user.id as string, email, agent };
};

const eventPayload = (clubId: string, title: string) => {
  const start = new Date(Date.now() + 20 * 86_400_000);
  return {
    title,
    description:
      'A full event description used by the Phase 7 integration tests to validate the leader workflow.',
    category: 'WORKSHOP',
    startAt: start.toISOString(),
    endAt: new Date(start.getTime() + 2 * 3_600_000).toISOString(),
    registrationDeadline: new Date(start.getTime() - 86_400_000).toISOString(),
    location: 'Leader Workflow Hall',
    capacity: 50,
    requiresRegistration: true,
    clubId,
  };
};

beforeAll(async () => {
  expect(env.NODE_ENV).toBe('test');
  expect(env.DATABASE_URL).toContain('campuspulse_test');

  const adminRow = await prisma.user.findUniqueOrThrow({
    where: { email: 'admin@campuspulse.local' },
    select: { id: true, email: true },
  });
  adminAgent = (await loginAgent(adminRow.email, 'Admin@12345')).agent;

  const leaderRecord = await createLeader('primary', 'Primary');
  const otherLeaderRecord = await createLeader('secondary', 'Secondary');
  leader = { id: leaderRecord.user.id, email: leaderRecord.email };
  otherLeader = {
    id: otherLeaderRecord.user.id,
    email: otherLeaderRecord.email,
  };
  leaderAgent = leaderRecord.agent;
  otherLeaderAgent = otherLeaderRecord.agent;

  club = await createClub({
    name: 'Phase Seven Club',
    adminId: leader.id,
    createdById: leader.id,
  });
  otherClub = await createClub({
    name: 'Phase Seven Other Club',
    adminId: otherLeader.id,
    createdById: otherLeader.id,
  });

  const studentRecord = await registerStudent('primary');
  student = { id: studentRecord.id, email: studentRecord.email };
  studentAgent = studentRecord.agent;
});

afterAll(async () => {
  await prisma.event.deleteMany({ where: { id: { in: createdEventIds } } });
  await prisma.club.deleteMany({ where: { id: { in: createdClubIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.$disconnect();
});

describe('Phase 7 authentication and profiles', () => {
  it('registers students and returns an authenticated profile', async () => {
    const response = await studentAgent.get('/api/v1/auth/me');
    expect(response.status).toBe(200);
    expect(response.body.data.user.email).toBe(student.email);
    expect(response.body.data.user.role).toBe('STUDENT');
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
  });

  it('updates a profile and changes a password safely', async () => {
    const profile = await studentAgent.patch('/api/v1/auth/me').send({
      bio: 'Phase 7 integration test student profile.',
      department: 'Software Engineering',
    });
    expect(profile.status).toBe(200);
    expect(profile.body.data.user.department).toBe('Software Engineering');

    const wrongPassword = await studentAgent
      .post('/api/v1/auth/change-password')
      .send({
        currentPassword: 'NotThePassword@1',
        newPassword: 'Phase7Changed@1',
      });
    expect(wrongPassword.status).toBe(400);

    const changed = await studentAgent
      .post('/api/v1/auth/change-password')
      .send({
        currentPassword: password,
        newPassword: 'Phase7Changed@1',
      });
    expect(changed.status).toBe(200);

    const oldLogin = await request(app).post('/api/v1/auth/login').send({
      email: student.email,
      password,
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/v1/auth/login').send({
      email: student.email,
      password: 'Phase7Changed@1',
    });
    expect(newLogin.status).toBe(200);
  });
});

describe('Phase 7 student workflows', () => {
  it('browses events, registers, enforces capacity and manages notifications', async () => {
    const event = await createPublishedEvent(club.id, leader.id, 1);

    const list = await studentAgent.get(
      `/api/v1/student/events?search=${encodeURIComponent(event.title)}`,
    );
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].spotsRemaining).toBe(1);

    const detail = await studentAgent.get(`/api/v1/student/events/${event.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.myRegistration).toBeNull();

    const registration = await studentAgent.post(
      `/api/v1/student/events/${event.id}/register`,
    );
    expect(registration.status).toBe(201);
    expect(registration.body.data.status).toBe('CONFIRMED');

    const duplicate = await studentAgent.post(
      `/api/v1/student/events/${event.id}/register`,
    );
    expect(duplicate.status).toBe(409);

    const waitlistedRecord = await registerStudent('waitlist');
    const waitlisted = await waitlistedRecord.agent.post(
      `/api/v1/student/events/${event.id}/register`,
    );
    expect(waitlisted.status).toBe(201);
    expect(waitlisted.body.data.status).toBe('WAITLISTED');

    const notifications = await studentAgent.get('/api/v1/notifications');
    expect(notifications.status).toBe(200);
    expect(
      notifications.body.data.items.some(
        (item: { type: string }) =>
          item.type === 'EVENT_REGISTRATION_CONFIRMED',
      ),
    ).toBe(true);

    const unread = await studentAgent.get('/api/v1/notifications/unread-count');
    expect(unread.body.data.unread).toBeGreaterThan(0);

    const readAll = await studentAgent.patch('/api/v1/notifications/read-all');
    expect(readAll.status).toBe(200);

    const cleared = await studentAgent.get('/api/v1/notifications/unread-count');
    expect(cleared.body.data.unread).toBe(0);

    const cancelled = await studentAgent.delete(
      `/api/v1/student/events/${event.id}/register`,
    );
    expect(cancelled.status).toBe(200);

    const promoted = await waitlistedRecord.agent.get(
      '/api/v1/student/registrations?when=upcoming',
    );
    expect(promoted.status).toBe(200);
    const promotedRegistration = promoted.body.data.find(
      (row: { event: { id: string } }) => row.event.id === event.id,
    );
    expect(promotedRegistration.status).toBe('CONFIRMED');

    const mine = await studentAgent.get('/api/v1/student/registrations');
    expect(
      mine.body.data.find(
        (row: { event: { id: string } }) => row.event.id === event.id,
      ).status,
    ).toBe('CANCELLED');
  });

  it('requests, lists and leaves club memberships', async () => {
    const requested = await studentAgent.post(
      `/api/v1/student/clubs/${club.id}/membership`,
    );
    expect(requested.status).toBe(201);
    expect(requested.body.data.status).toBe('PENDING');

    const pending = await leaderAgent.get(
      `/api/v1/leader/memberships?status=PENDING&search=${encodeURIComponent(
        student.email,
      )}`,
    );
    expect(pending.status).toBe(200);
    expect(pending.body.data).toHaveLength(1);
    const membershipId = pending.body.data[0].id as string;

    const approved = await leaderAgent
      .patch(`/api/v1/leader/memberships/${membershipId}`)
      .send({ status: 'ACTIVE' });
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('ACTIVE');

    const clubDetail = await studentAgent.get(
      `/api/v1/student/clubs/${club.id}`,
    );
    expect(clubDetail.body.data.myMembership.status).toBe('ACTIVE');

    const otherMembership = await prisma.clubMembership.create({
      data: {
        clubId: otherClub.id,
        userId: student.id,
        status: 'PENDING',
      },
    });

    const crossClubAttempt = await leaderAgent
      .patch(`/api/v1/leader/memberships/${otherMembership.id}`)
      .send({ status: 'ACTIVE' });
    expect(crossClubAttempt.status).toBe(403);

    const left = await studentAgent.delete(
      `/api/v1/student/clubs/${club.id}/membership`,
    );
    expect(left.status).toBe(200);
    expect(left.body.data.status).toBe('LEFT');
  });

  it('lists attendance history after a leader records attendance', async () => {
    const event = await createPublishedEvent(club.id, leader.id, 5);
    const registered = await studentAgent.post(
      `/api/v1/student/events/${event.id}/register`,
    );
    expect(registered.status).toBe(201);

    const registrations = await leaderAgent.get(
      `/api/v1/leader/events/${event.id}/registrations`,
    );
    expect(registrations.status).toBe(200);
    const registrationId = registrations.body.data.items[0].id as string;

    const attendance = await leaderAgent
      .patch(`/api/v1/leader/registrations/${registrationId}/attendance`)
      .send({ status: 'PRESENT' });
    expect(attendance.status).toBe(200);
    expect(attendance.body.data.status).toBe('PRESENT');

    const history = await studentAgent.get('/api/v1/student/attendance');
    expect(history.status).toBe(200);
    expect(history.body.data.summary.counts.PRESENT).toBeGreaterThan(0);
    expect(
      history.body.data.items.some(
        (item: { event: { id: string } }) => item.event.id === event.id,
      ),
    ).toBe(true);
  });
});

describe('Phase 7 club leader workflows', () => {
  it('creates, submits and edits events with ownership checks', async () => {
    const created = await leaderAgent
      .post('/api/v1/leader/events')
      .send(eventPayload(club.id, 'Phase 7 Leader Created Event'));
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('DRAFT');
    expect(created.body.data.submittedAt).toBeNull();
    const eventId = created.body.data.id as string;
    createdEventIds.push(eventId);

    const forbiddenEdit = await otherLeaderAgent
      .patch(`/api/v1/leader/events/${eventId}`)
      .send({ title: 'Hijacked event title' });
    expect(forbiddenEdit.status).toBe(403);

    const updated = await leaderAgent
      .patch(`/api/v1/leader/events/${eventId}`)
      .send({ location: 'Updated Leader Hall' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.location).toBe('Updated Leader Hall');

    const submitted = await leaderAgent.post(
      `/api/v1/leader/events/${eventId}/submit`,
    );
    expect(submitted.status).toBe(200);
    expect(submitted.body.data.submittedAt).toBeTruthy();

    const dashboard = await adminAgent.get('/api/v1/admin/dashboard');
    expect(dashboard.status).toBe(200);
    expect(dashboard.body.data.stats.pendingEventApprovals).toBeGreaterThan(0);
    expect(
      dashboard.body.data.pendingEvents.some(
        (row: { id: string }) => row.id === eventId,
      ),
    ).toBe(true);

    const approved = await adminAgent.patch(
      `/api/v1/admin/events/${eventId}/approve`,
    );
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('PUBLISHED');

    const notifications = await leaderAgent.get('/api/v1/notifications');
    expect(
      notifications.body.data.items.some(
        (item: { type: string }) => item.type === 'EVENT_APPROVED',
      ),
    ).toBe(true);
  });

  it('handles rejection, resubmission and event cancellation', async () => {
    const created = await leaderAgent
      .post('/api/v1/leader/events')
      .send(eventPayload(club.id, 'Phase 7 Rejected Event'));
    const eventId = created.body.data.id as string;
    createdEventIds.push(eventId);

    await leaderAgent.post(`/api/v1/leader/events/${eventId}/submit`);
    const rejected = await adminAgent
      .patch(`/api/v1/admin/events/${eventId}/reject`)
      .send({ reason: 'Please add a clearer agenda.' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.status).toBe('REJECTED');

    const updated = await leaderAgent
      .patch(`/api/v1/leader/events/${eventId}`)
      .send({ description: 'An updated agenda is now included for reviewers.' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.status).toBe('DRAFT');
    expect(updated.body.data.rejectionReason).toBeNull();

    await leaderAgent.post(`/api/v1/leader/events/${eventId}/submit`);
    const approved = await adminAgent.patch(
      `/api/v1/admin/events/${eventId}/approve`,
    );
    expect(approved.body.data.status).toBe('PUBLISHED');

    const cancelled = await leaderAgent
      .post(`/api/v1/leader/events/${eventId}/cancel`)
      .send({ reason: 'Venue unavailable.' });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe('CANCELLED');
  });

  it('updates club settings and reports statistics for owned clubs only', async () => {
    const updated = await leaderAgent
      .patch(`/api/v1/leader/clubs/${club.id}`)
      .send({
        meetingSchedule: 'Wednesdays at 17:00',
        meetingLocation: 'Innovation Hub Room 4',
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data.meetingSchedule).toBe('Wednesdays at 17:00');

    const crossClub = await leaderAgent
      .patch(`/api/v1/leader/clubs/${otherClub.id}`)
      .send({ meetingSchedule: 'Should not be allowed' });
    expect(crossClub.status).toBe(403);

    const statistics = await leaderAgent.get('/api/v1/leader/statistics');
    expect(statistics.status).toBe(200);
    expect(statistics.body.data.totals.clubs).toBe(1);
    expect(statistics.body.data.clubs[0].id).toBe(club.id);
  });
});

describe('Phase 7 authorization boundaries', () => {
  it('blocks students from leadership endpoints and admins from student endpoints', async () => {
    const studentLeader = await studentAgent.get('/api/v1/leader/dashboard');
    expect(studentLeader.status).toBe(403);

    const leaderAdmin = await leaderAgent.get('/api/v1/admin/dashboard');
    expect(leaderAdmin.status).toBe(403);

    const adminStudent = await adminAgent.get('/api/v1/student/dashboard');
    expect(adminStudent.status).toBe(403);
  });

  it('prevents students from changing registrations or other notifications', async () => {
    const event = await createPublishedEvent(club.id, leader.id, 5);
    const registered = await studentAgent.post(
      `/api/v1/student/events/${event.id}/register`,
    );

    const registrationId = registered.body.data.id as string;
    const attempt = await studentAgent
      .patch(`/api/v1/leader/registrations/${registrationId}`)
      .send({ status: 'CONFIRMED' });
    expect(attempt.status).toBe(403);

    const leaderNotification = await prisma.notification.findFirstOrThrow({
      where: { userId: leader.id },
    });
    const crossRead = await studentAgent.patch(
      `/api/v1/notifications/${leaderNotification.id}/read`,
    );
    expect(crossRead.status).toBe(404);
  });
});
