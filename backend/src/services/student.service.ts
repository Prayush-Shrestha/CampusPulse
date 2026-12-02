import { prisma } from '../config/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import type { AuthUser } from '../types/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta } from '../utils/pagination.js';
import { recordAudit } from './audit.service.js';
import {
  getUnreadCount,
  notifyUser,
} from './notification.service.js';
import type {
  StudentAnnouncementQuery,
  StudentClubListQuery,
  StudentEventListQuery,
  StudentRegistrationListQuery,
} from '../validators/student.validator.js';

const publicEventStatuses = ['PUBLISHED', 'ONGOING', 'COMPLETED'] as const;
const activeRegistrationStatuses = ['CONFIRMED', 'PENDING'] as const;
const registrantStatuses = ['CONFIRMED', 'PENDING', 'WAITLISTED'] as const;

const currentRegistrationSelect = {
  id: true,
  status: true,
  registeredAt: true,
  cancelledAt: true,
} as const;

const eventCardSelect = {
  id: true,
  title: true,
  slug: true,
  description: true,
  category: true,
  status: true,
  startAt: true,
  endAt: true,
  registrationDeadline: true,
  location: true,
  isOnline: true,
  meetingUrl: true,
  bannerUrl: true,
  capacity: true,
  requiresRegistration: true,
  club: {
    select: { id: true, name: true, slug: true, category: true },
  },
  _count: {
    select: {
      registrations: {
        where: { status: { in: [...activeRegistrationStatuses] } },
      },
    },
  },
} satisfies Prisma.EventSelect;

const shapeEvent = <
  T extends {
    capacity: number | null;
    _count: { registrations: number };
    registrations?: Array<{
      id: string;
      status: string;
      registeredAt: Date;
      cancelledAt: Date | null;
    }>;
  },
>(
  event: T,
) => {
  const registrationCount = event._count.registrations;
  const myRegistration = event.registrations?.[0] ?? null;
  const spotsRemaining =
    event.capacity === null ? null : Math.max(event.capacity - registrationCount, 0);

  return {
    ...event,
    registrationCount,
    spotsRemaining,
    isFull: spotsRemaining === 0,
    myRegistration,
  };
};

const eventWhenFilter = (when: 'upcoming' | 'past' | 'all') => {
  const now = new Date();

  if (when === 'upcoming') {
    return {
      OR: [{ startAt: { gte: now } }, { status: 'ONGOING' as const }],
    };
  }

  if (when === 'past') {
    return { startAt: { lt: now } };
  }

  return {};
};

export const listEventsForStudent = async (
  userId: string,
  query: StudentEventListQuery,
) => {
  const search = query.search?.trim();
  const where: Prisma.EventWhereInput = {
    status: { in: [...publicEventStatuses] },
    ...eventWhenFilter(query.when),
    ...(query.category ? { category: query.category } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
            { location: { contains: search, mode: 'insensitive' } },
            { club: { name: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const orderBy: Prisma.EventOrderByWithRelationInput =
    query.sort === 'latest' ? { startAt: 'desc' } : { startAt: 'asc' };

  const [rows, total] = await Promise.all([
    prisma.event.findMany({
      where,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      orderBy,
      select: {
        ...eventCardSelect,
        registrations: {
          where: { userId },
          orderBy: { registeredAt: 'desc' },
          take: 1,
          select: currentRegistrationSelect,
        },
      },
    }),
    prisma.event.count({ where }),
  ]);

  return {
    items: rows.map((event) => shapeEvent(event)),
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
};

export const getEventForStudent = async (userId: string, id: string) => {
  const event = await prisma.event.findFirst({
    where: {
      id,
      status: { notIn: ['DRAFT', 'REJECTED'] },
    },
    select: {
      ...eventCardSelect,
      requiresRegistration: true,
      isOnline: true,
      meetingUrl: true,
      bannerUrl: true,
      publishedAt: true,
      createdAt: true,
      club: {
        select: {
          id: true,
          name: true,
          slug: true,
          category: true,
          description: true,
          email: true,
          meetingSchedule: true,
          meetingLocation: true,
        },
      },
      createdBy: {
        select: { id: true, firstName: true, lastName: true },
      },
      registrations: {
        where: { userId },
        orderBy: { registeredAt: 'desc' },
        take: 1,
        select: currentRegistrationSelect,
      },
    },
  });

  if (!event) {
    throw ApiError.notFound('Event not found.');
  }

  return shapeEvent(event);
};

const isRegistrationOpen = (event: {
  status: string;
  startAt: Date;
  registrationDeadline: Date | null;
  requiresRegistration: boolean;
}): string | null => {
  if (!event.requiresRegistration) {
    return 'This event does not require registration.';
  }

  if (event.status !== 'PUBLISHED' && event.status !== 'ONGOING') {
    return 'Registration is not open for this event.';
  }

  if (event.registrationDeadline && event.registrationDeadline <= new Date()) {
    return 'The registration deadline has passed.';
  }

  if (event.startAt <= new Date()) {
    return 'This event has already started.';
  }

  return null;
};

const retrySerializable = async <T>(operation: () => Promise<T>): Promise<T> => {
  let attempt = 0;

  while (true) {
    try {
      return await operation();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034' &&
        attempt < 2
      ) {
        attempt += 1;
        continue;
      }
      throw error;
    }
  }
};

export const registerForEvent = async (
  actor: AuthUser,
  eventId: string,
  ipAddress?: string,
) => {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      title: true,
      status: true,
      startAt: true,
      endAt: true,
      registrationDeadline: true,
      capacity: true,
      requiresRegistration: true,
    },
  });

  if (!event) {
    throw ApiError.notFound('Event not found.');
  }

  const closedReason = isRegistrationOpen(event);

  if (closedReason) {
    throw ApiError.badRequest(closedReason);
  }

  const existing = await prisma.eventRegistration.findUnique({
    where: { eventId_userId: { eventId, userId: actor.id } },
    select: { id: true, status: true },
  });

  if (
    existing &&
    (registrantStatuses as readonly string[]).includes(existing.status)
  ) {
    throw ApiError.conflict('You already have an active registration for this event.');
  }

  let registration: { id: string; status: string } | null = null;

  try {
    registration = await retrySerializable(() =>
      prisma.$transaction(
        async (tx) => {
          const taken = await tx.eventRegistration.count({
            where: {
              eventId,
              status: { in: [...activeRegistrationStatuses] },
            },
          });

          const status =
            event.capacity !== null && taken >= event.capacity
              ? 'WAITLISTED'
              : 'CONFIRMED';

          if (existing) {
            return tx.eventRegistration.update({
              where: { id: existing.id },
              data: {
                status,
                registeredAt: new Date(),
                cancelledAt: null,
              },
              select: { id: true, status: true },
            });
          }

          return tx.eventRegistration.create({
            data: { eventId, userId: actor.id, status },
            select: { id: true, status: true },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      ),
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw ApiError.conflict('You already have a registration for this event.');
    }
    throw error;
  }

  if (!registration) {
    throw ApiError.internal('The registration could not be created.');
  }

  await recordAudit({
    userId: actor.id,
    action: 'EVENT_REGISTRATION_CREATED',
    entityType: 'EventRegistration',
    entityId: registration.id,
    metadata: { eventId, status: registration.status },
    ipAddress,
  });

  await notifyUser({
    userId: actor.id,
    type:
      registration.status === 'WAITLISTED'
        ? 'EVENT_REGISTRATION_WAITLISTED'
        : 'EVENT_REGISTRATION_CONFIRMED',
    title:
      registration.status === 'WAITLISTED'
        ? 'Added to the event waitlist'
        : 'Event registration confirmed',
    message:
      registration.status === 'WAITLISTED'
        ? `The event "${event.title}" is full, so you were added to the waitlist. You will be confirmed automatically if a place opens.`
        : `You are registered for "${event.title}" on ${event.startAt.toLocaleDateString('en-GB')}.`,
    link: `/events/${event.id}`,
  });

  return registration;
};

export const cancelEventRegistration = async (
  actor: AuthUser,
  eventId: string,
  ipAddress?: string,
) => {
  const registration = await prisma.eventRegistration.findUnique({
    where: { eventId_userId: { eventId, userId: actor.id } },
    include: {
      event: {
        select: {
          id: true,
          title: true,
          startAt: true,
          status: true,
        },
      },
    },
  });

  if (!registration) {
    throw ApiError.notFound('Registration not found.');
  }

  if (
    !(registrantStatuses as readonly string[]).includes(registration.status)
  ) {
    throw ApiError.conflict('This registration is not active.');
  }

  if (registration.event.startAt <= new Date()) {
    throw ApiError.badRequest('Registrations cannot be cancelled after an event starts.');
  }

  const result = await prisma.$transaction(async (tx) => {
    const cancelled = await tx.eventRegistration.update({
      where: { id: registration.id },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
      select: { id: true, status: true, cancelledAt: true },
    });

    let promoted: { userId: string; registrationId: string } | null = null;

    if (registration.status === 'CONFIRMED') {
      const next = await tx.eventRegistration.findFirst({
        where: { eventId, status: 'WAITLISTED' },
        orderBy: { registeredAt: 'asc' },
        select: { id: true, userId: true },
      });

      if (next) {
        await tx.eventRegistration.update({
          where: { id: next.id },
          data: { status: 'CONFIRMED' },
        });
        promoted = { userId: next.userId, registrationId: next.id };
      }
    }

    return { cancelled, promoted };
  });

  await recordAudit({
    userId: actor.id,
    action: 'EVENT_REGISTRATION_CANCELLED',
    entityType: 'EventRegistration',
    entityId: registration.id,
    metadata: { eventId, previousStatus: registration.status },
    ipAddress,
  });

  await notifyUser({
    userId: actor.id,
    type: 'EVENT_REGISTRATION_CANCELLED',
    title: 'Event registration cancelled',
    message: `Your registration for "${registration.event.title}" was cancelled.`,
    link: `/events/${eventId}`,
  });

  if (result.promoted) {
    await notifyUser({
      userId: result.promoted.userId,
      type: 'EVENT_REGISTRATION_CONFIRMED',
      title: 'You have been confirmed from the waitlist',
      message: `A place opened up for "${registration.event.title}", and your registration is now confirmed.`,
      link: `/events/${eventId}`,
    });
  }

  return result.cancelled;
};

export const listMyRegistrations = async (
  userId: string,
  query: StudentRegistrationListQuery,
) => {
  const now = new Date();
  const where: Prisma.EventRegistrationWhereInput = {
    userId,
    ...(query.status ? { status: query.status } : {}),
    ...(query.when === 'upcoming'
      ? { event: { startAt: { gte: now } } }
      : query.when === 'past'
        ? { event: { startAt: { lt: now } } }
        : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.eventRegistration.findMany({
      where,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      orderBy: { registeredAt: 'desc' },
      select: {
        id: true,
        status: true,
        registeredAt: true,
        cancelledAt: true,
        notes: true,
        event: {
          select: {
            id: true,
            title: true,
            slug: true,
            category: true,
            status: true,
            startAt: true,
            endAt: true,
            location: true,
            isOnline: true,
            meetingUrl: true,
            capacity: true,
            club: { select: { id: true, name: true } },
          },
        },
        attendance: { select: { status: true, checkedInAt: true } },
      },
    }),
    prisma.eventRegistration.count({ where }),
  ]);

  return {
    items: rows,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
};

export const listClubsForStudent = async (
  userId: string,
  query: StudentClubListQuery,
) => {
  const search = query.search?.trim();
  const where: Prisma.ClubWhereInput = {
    status: 'ACTIVE',
    ...(query.category ? { category: query.category } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.club.findMany({
      where,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        category: true,
        status: true,
        logoUrl: true,
        coverImageUrl: true,
        email: true,
        meetingSchedule: true,
        meetingLocation: true,
        foundedAt: true,
        admin: {
          select: { id: true, firstName: true, lastName: true },
        },
        _count: {
          select: {
            memberships: { where: { status: 'ACTIVE' } },
            events: { where: { status: { in: [...publicEventStatuses] } } },
          },
        },
        memberships: {
          where: { userId },
          take: 1,
          select: { id: true, role: true, status: true, joinedAt: true },
        },
      },
    }),
    prisma.club.count({ where }),
  ]);

  return {
    items: rows.map((club) => ({
      ...club,
      myMembership: club.memberships[0] ?? null,
    })),
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
};

export const getClubForStudent = async (userId: string, id: string) => {
  const club = await prisma.club.findFirst({
    where: { id, status: 'ACTIVE' },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      category: true,
      status: true,
      logoUrl: true,
      coverImageUrl: true,
      email: true,
      meetingSchedule: true,
      meetingLocation: true,
      foundedAt: true,
      createdAt: true,
      admin: {
        select: { id: true, firstName: true, lastName: true, email: true },
      },
      memberships: {
        where: { status: 'ACTIVE' },
        orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
        select: {
          id: true,
          role: true,
          status: true,
          joinedAt: true,
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
              department: true,
            },
          },
        },
      },
      events: {
        where: { status: { in: [...publicEventStatuses] } },
        orderBy: { startAt: 'asc' },
        take: 8,
        select: {
          id: true,
          title: true,
          category: true,
          status: true,
          startAt: true,
          endAt: true,
          location: true,
          capacity: true,
          _count: {
            select: {
              registrations: {
                where: { status: { in: [...activeRegistrationStatuses] } },
              },
            },
          },
        },
      },
      _count: {
        select: {
          memberships: { where: { status: 'ACTIVE' } },
          events: { where: { status: { in: [...publicEventStatuses] } } },
        },
      },
    },
  });

  if (!club) {
    throw ApiError.notFound('Club not found.');
  }

  const membership = await prisma.clubMembership.findUnique({
    where: { clubId_userId: { clubId: id, userId } },
    select: { id: true, role: true, status: true, joinedAt: true },
  });

  return { ...club, myMembership: membership };
};

export const requestClubMembership = async (
  actor: AuthUser,
  clubId: string,
  ipAddress?: string,
) => {
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: {
      id: true,
      name: true,
      status: true,
      adminId: true,
      createdById: true,
    },
  });

  if (!club) {
    throw ApiError.notFound('Club not found.');
  }

  if (club.status !== 'ACTIVE') {
    throw ApiError.badRequest('This club is not currently accepting members.');
  }

  if (club.adminId === actor.id) {
    throw ApiError.conflict('You already lead this club.');
  }

  const existing = await prisma.clubMembership.findUnique({
    where: { clubId_userId: { clubId, userId: actor.id } },
    select: { id: true, status: true },
  });

  if (existing && (existing.status === 'ACTIVE' || existing.status === 'PENDING')) {
    throw ApiError.conflict(
      existing.status === 'ACTIVE'
        ? 'You are already a member of this club.'
        : 'Your membership request is already pending.',
    );
  }

  const membership = existing
    ? await prisma.clubMembership.update({
        where: { id: existing.id },
        data: { status: 'PENDING', role: 'MEMBER', joinedAt: null },
        select: { id: true, status: true, role: true, joinedAt: true },
      })
    : await prisma.clubMembership.create({
        data: { clubId, userId: actor.id, status: 'PENDING' },
        select: { id: true, status: true, role: true, joinedAt: true },
      });

  await recordAudit({
    userId: actor.id,
    action: 'CLUB_MEMBERSHIP_REQUESTED',
    entityType: 'ClubMembership',
    entityId: membership.id,
    metadata: { clubId, clubName: club.name },
    ipAddress,
  });

  if (club.adminId) {
    await notifyUser({
      userId: club.adminId,
      type: 'MEMBERSHIP_REQUESTED',
      title: 'New club membership request',
      message: `${actor.firstName} ${actor.lastName} requested to join ${club.name}.`,
      link: '/leader/memberships',
    });
  }

  return membership;
};

export const cancelClubMembership = async (
  actor: AuthUser,
  clubId: string,
  ipAddress?: string,
) => {
  const membership = await prisma.clubMembership.findUnique({
    where: { clubId_userId: { clubId, userId: actor.id } },
    include: {
      club: { select: { id: true, name: true, adminId: true } },
    },
  });

  if (!membership || membership.status === 'LEFT') {
    throw ApiError.notFound('Membership not found.');
  }

  if (membership.club.adminId === actor.id) {
    throw ApiError.conflict(
      'Club leaders cannot leave their own club. Ask an administrator to reassign leadership first.',
    );
  }

  const wasPending = membership.status === 'PENDING';

  await prisma.clubMembership.update({
    where: { id: membership.id },
    data: { status: 'LEFT', joinedAt: null },
  });

  await recordAudit({
    userId: actor.id,
    action: wasPending ? 'CLUB_MEMBERSHIP_WITHDRAWN' : 'CLUB_MEMBERSHIP_LEFT',
    entityType: 'ClubMembership',
    entityId: membership.id,
    metadata: { clubId },
    ipAddress,
  });

  if (membership.club.adminId) {
    await notifyUser({
      userId: membership.club.adminId,
      type: wasPending ? 'MEMBERSHIP_WITHDRAWN' : 'MEMBERSHIP_LEFT',
      title: wasPending ? 'Membership request withdrawn' : 'Member left the club',
      message: wasPending
        ? `${actor.firstName} ${actor.lastName} withdrew their request to join ${membership.club.name}.`
        : `${actor.firstName} ${actor.lastName} left ${membership.club.name}.`,
      link: '/leader/memberships',
    });
  }

  return { status: 'LEFT' as const };
};

export const listAnnouncementsForStudent = async (
  userId: string,
  query: StudentAnnouncementQuery,
) => {
  const now = new Date();
  const memberships = await prisma.clubMembership.findMany({
    where: { userId, status: 'ACTIVE' },
    select: { clubId: true },
  });
  const clubIds = memberships.map((membership) => membership.clubId);
  const search = query.search?.trim();
  const studentAudiences = ['ALL', 'STUDENTS'] as const;

  const where: Prisma.AnnouncementWhereInput = {
    status: 'PUBLISHED',
    publishedAt: { lte: now },
    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    AND: [
      {
        OR: [
          { clubId: null, audience: { in: [...studentAudiences] } },
          ...(clubIds.length > 0
            ? [
                {
                  clubId: { in: clubIds },
                  audience: { in: [...studentAudiences] },
                },
              ]
            : []),
        ],
      },
      ...(query.priority ? [{ priority: query.priority }] : []),
      ...(search
        ? [
            {
              OR: [
                { title: { contains: search, mode: 'insensitive' as const } },
                { content: { contains: search, mode: 'insensitive' as const } },
              ],
            },
          ]
        : []),
    ],
  };

  const [rows, total] = await Promise.all([
    prisma.announcement.findMany({
      where,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
      select: {
        id: true,
        title: true,
        content: true,
        audience: true,
        priority: true,
        isPinned: true,
        publishedAt: true,
        expiresAt: true,
        author: { select: { firstName: true, lastName: true } },
        club: { select: { id: true, name: true } },
        event: { select: { id: true, title: true } },
      },
    }),
    prisma.announcement.count({ where }),
  ]);

  return {
    items: rows,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
};

export const listMyAttendance = async (userId: string, page: number, limit: number) => {
  const [rows, total, summaryRows] = await Promise.all([
    prisma.attendance.findMany({
      where: { userId },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { event: { startAt: 'desc' } },
      select: {
        id: true,
        status: true,
        checkedInAt: true,
        notes: true,
        createdAt: true,
        event: {
          select: {
            id: true,
            title: true,
            category: true,
            status: true,
            startAt: true,
            endAt: true,
            location: true,
            club: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.attendance.count({ where: { userId } }),
    prisma.attendance.groupBy({
      by: ['status'],
      where: { userId },
      _count: { _all: true },
    }),
  ]);

  const summary = Object.fromEntries(
    summaryRows.map((row) => [row.status, row._count._all]),
  );
  const totalRecords = summaryRows.reduce((sum, row) => sum + row._count._all, 0);
  const attended = (summary.PRESENT ?? 0) + (summary.LATE ?? 0);

  return {
    items: rows,
    summary: {
      counts: summary,
      total: totalRecords,
      attended,
      rate: totalRecords > 0 ? (attended / totalRecords) * 100 : 0,
    },
    meta: buildPaginationMeta(page, limit, total),
  };
};

export const getStudentDashboard = async (userId: string) => {
  const now = new Date();
  const publicWhere: Prisma.EventWhereInput = {
    status: { in: [...publicEventStatuses] },
    OR: [{ startAt: { gte: now } }, { status: 'ONGOING' }],
  };

  const [
    upcomingEvents,
    upcomingEventsTotal,
    myUpcomingRegistrations,
    registrationCount,
    activeMemberships,
    activeMembershipCount,
    pendingMemberships,
    unreadNotifications,
    notifications,
    attendanceRows,
  ] = await Promise.all([
    prisma.event.findMany({
      where: publicWhere,
      take: 4,
      orderBy: { startAt: 'asc' },
      select: {
        ...eventCardSelect,
        registrations: {
          where: { userId },
          orderBy: { registeredAt: 'desc' },
          take: 1,
          select: currentRegistrationSelect,
        },
      },
    }),
    prisma.event.count({ where: publicWhere }),
    prisma.eventRegistration.findMany({
      where: {
        userId,
        status: { in: [...registrantStatuses] },
        event: { startAt: { gte: now } },
      },
      take: 4,
      orderBy: { event: { startAt: 'asc' } },
      select: {
        id: true,
        status: true,
        registeredAt: true,
        event: {
          select: {
            id: true,
            title: true,
            category: true,
            status: true,
            startAt: true,
            endAt: true,
            location: true,
            isOnline: true,
            meetingUrl: true,
            club: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.eventRegistration.count({
      where: { userId, status: { in: [...registrantStatuses] } },
    }),
    prisma.clubMembership.findMany({
      where: { userId, status: 'ACTIVE' },
      take: 4,
      orderBy: { joinedAt: 'desc' },
      select: {
        id: true,
        role: true,
        status: true,
        joinedAt: true,
        club: {
          select: {
            id: true,
            name: true,
            category: true,
            logoUrl: true,
            meetingSchedule: true,
            _count: { select: { memberships: { where: { status: 'ACTIVE' } } } },
          },
        },
      },
    }),
    prisma.clubMembership.count({ where: { userId, status: 'ACTIVE' } }),
    prisma.clubMembership.count({ where: { userId, status: 'PENDING' } }),
    getUnreadCount(userId),
    prisma.notification.findMany({
      where: { userId },
      take: 5,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.attendance.groupBy({
      by: ['status'],
      where: { userId },
      _count: { _all: true },
    }),
  ]);

  const attendance = Object.fromEntries(
    attendanceRows.map((row) => [row.status, row._count._all]),
  );
  const attendanceTotal = attendanceRows.reduce(
    (sum, row) => sum + row._count._all,
    0,
  );
  const attended = (attendance.PRESENT ?? 0) + (attendance.LATE ?? 0);

  const announcements = await listAnnouncementsForStudent(userId, {
    page: 1,
    limit: 3,
  });

  return {
    generatedAt: now.toISOString(),
    stats: {
      upcomingEvents: upcomingEventsTotal,
      myRegistrations: registrationCount,
      activeClubMemberships: activeMembershipCount,
      pendingMembershipRequests: pendingMemberships,
      unreadNotifications,
      attendanceRate: attendanceTotal > 0 ? (attended / attendanceTotal) * 100 : 0,
      attendanceRecords: attendanceTotal,
    },
    upcomingEvents: upcomingEvents.map((event) => shapeEvent(event)),
    myUpcomingRegistrations,
    myClubs: activeMemberships,
    announcements: announcements.items,
    notifications,
  };
};
