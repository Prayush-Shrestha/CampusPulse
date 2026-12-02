import { prisma } from '../config/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import type { AuthUser } from '../types/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta } from '../utils/pagination.js';
import {
  countByMonth,
  monthKeys,
  monthsAgoStart,
} from '../utils/date.js';
import { recordAudit } from './audit.service.js';
import {
  getUnreadCount,
  notifyUser,
  notifyUsers,
} from './notification.service.js';
import type {
  LeaderClubUpdateInput,
  LeaderEventCreateInput,
  LeaderEventListQuery,
  LeaderEventUpdateInput,
  LeaderMembershipListQuery,
  LeaderRegistrationListQuery,
} from '../validators/leader.validator.js';

const activeRegistrationStatuses = ['CONFIRMED', 'PENDING'] as const;
const registrantStatuses = ['CONFIRMED', 'PENDING', 'WAITLISTED'] as const;
const editableStatuses = ['DRAFT', 'REJECTED', 'PUBLISHED'] as const;

const leaderEventSelect = {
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
  publishedAt: true,
  submittedAt: true,
  rejectionReason: true,
  createdAt: true,
  updatedAt: true,
  club: {
    select: { id: true, name: true, slug: true, status: true, category: true },
  },
  createdBy: {
    select: { id: true, firstName: true, lastName: true },
  },
  _count: { select: { registrations: true, attendance: true } },
} satisfies Prisma.EventSelect;

const validateEventDates = (input: {
  startAt: Date;
  endAt: Date;
  registrationDeadline: Date | null;
}): void => {
  if (input.endAt <= input.startAt) {
    throw ApiError.badRequest('The event end time must be after the start time.');
  }

  if (input.registrationDeadline && input.registrationDeadline > input.startAt) {
    throw ApiError.badRequest(
      'The registration deadline must be on or before the event start.',
    );
  }
};

const slugify = (value: string): string =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160) || 'event';

const uniqueEventSlug = async (title: string): Promise<string> => {
  const base = slugify(title);
  let candidate = base;
  let suffix = 1;

  while (
    await prisma.event.findUnique({
      where: { slug: candidate },
      select: { id: true },
    })
  ) {
    suffix += 1;
    candidate = `${base}-${suffix}`;
  }

  return candidate;
};

const getLeaderClubIds = async (userId: string): Promise<string[]> => {
  const clubs = await prisma.club.findMany({
    where: { adminId: userId },
    select: { id: true },
  });

  return clubs.map((club) => club.id);
};

const requireOwnedClub = async (userId: string, clubId: string) => {
  const club = await prisma.club.findUnique({
    where: { id: clubId },
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      adminId: true,
      createdById: true,
    },
  });

  if (!club) {
    throw ApiError.notFound('Club not found.');
  }

  if (club.adminId !== userId) {
    throw ApiError.forbidden('You can only manage clubs you lead.');
  }

  return club;
};

const loadLeaderEvent = async (userId: string, eventId: string) => {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      title: true,
      status: true,
      createdById: true,
      clubId: true,
      startAt: true,
      endAt: true,
      registrationDeadline: true,
      capacity: true,
      requiresRegistration: true,
      submittedAt: true,
      club: { select: { id: true, name: true, adminId: true } },
    },
  });

  if (!event) {
    throw ApiError.notFound('Event not found.');
  }

  const ownsEvent =
    event.createdById === userId || event.club?.adminId === userId;

  if (!ownsEvent) {
    throw ApiError.forbidden('You can only manage events for clubs you lead.');
  }

  return event;
};

const registrationSummary = async (eventId: string) => {
  const [registrations, attendance] = await Promise.all([
    prisma.eventRegistration.groupBy({
      by: ['status'],
      where: { eventId },
      _count: { _all: true },
    }),
    prisma.attendance.groupBy({
      by: ['status'],
      where: { eventId },
      _count: { _all: true },
    }),
  ]);

  return {
    registrations: Object.fromEntries(
      registrations.map((row) => [row.status, row._count._all]),
    ),
    attendance: Object.fromEntries(
      attendance.map((row) => [row.status, row._count._all]),
    ),
  };
};

export const listLeaderClubs = async (userId: string) =>
  prisma.club.findMany({
    where: { adminId: userId },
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
      createdAt: true,
      _count: {
        select: {
          memberships: { where: { status: 'ACTIVE' } },
          events: true,
        },
      },
    },
  });

export const getLeaderDashboard = async (userId: string) => {
  const now = new Date();
  const clubIds = await getLeaderClubIds(userId);

  const [
    clubs,
    totalEvents,
    upcomingEvents,
    pendingApproval,
    totalRegistrations,
    pendingMemberships,
    unreadNotifications,
    notifications,
    upcomingEventList,
    pendingMembershipList,
    recentRegistrations,
    attendanceRows,
  ] = await Promise.all([
    listLeaderClubs(userId),
    prisma.event.count({ where: { clubId: { in: clubIds } } }),
    prisma.event.count({
      where: {
        clubId: { in: clubIds },
        status: { in: ['PUBLISHED', 'ONGOING'] },
        startAt: { gte: now },
      },
    }),
    prisma.event.count({
      where: {
        clubId: { in: clubIds },
        status: 'DRAFT',
        submittedAt: { not: null },
      },
    }),
    prisma.eventRegistration.count({
      where: {
        event: { clubId: { in: clubIds } },
        status: { in: [...activeRegistrationStatuses] },
      },
    }),
    prisma.clubMembership.count({
      where: { clubId: { in: clubIds }, status: 'PENDING' },
    }),
    getUnreadCount(userId),
    prisma.notification.findMany({
      where: { userId },
      take: 5,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.event.findMany({
      where: {
        clubId: { in: clubIds },
        status: { in: ['PUBLISHED', 'ONGOING'] },
        startAt: { gte: now },
      },
      orderBy: { startAt: 'asc' },
      take: 5,
      select: {
        ...leaderEventSelect,
        _count: {
          select: {
            registrations: {
              where: { status: { in: [...activeRegistrationStatuses] } },
            },
          },
        },
      },
    }),
    prisma.clubMembership.findMany({
      where: { clubId: { in: clubIds }, status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      take: 5,
      select: {
        id: true,
        status: true,
        role: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            avatarUrl: true,
            department: true,
          },
        },
        club: { select: { id: true, name: true } },
      },
    }),
    prisma.eventRegistration.findMany({
      where: { event: { clubId: { in: clubIds } } },
      orderBy: { registeredAt: 'desc' },
      take: 6,
      select: {
        id: true,
        status: true,
        registeredAt: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
        },
        event: {
          select: { id: true, title: true, startAt: true, status: true },
        },
      },
    }),
    prisma.attendance.groupBy({
      by: ['status'],
      where: { event: { clubId: { in: clubIds } } },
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

  return {
    generatedAt: now.toISOString(),
    stats: {
      clubs: clubs.length,
      totalEvents,
      upcomingEvents,
      pendingApproval,
      totalRegistrations,
      pendingMembershipRequests: pendingMemberships,
      unreadNotifications,
      attendanceRate:
        attendanceTotal > 0 ? (attended / attendanceTotal) * 100 : 0,
    },
    clubs,
    upcomingEvents: upcomingEventList,
    pendingMembershipRequests: pendingMembershipList,
    recentRegistrations,
    notifications,
  };
};

export const listLeaderEvents = async (
  userId: string,
  query: LeaderEventListQuery,
) => {
  const search = query.search?.trim();
  const where: Prisma.EventWhereInput = {
    OR: [{ createdById: userId }, { club: { adminId: userId } }],
    ...(query.status ? { status: query.status } : {}),
    ...(query.category ? { category: query.category } : {}),
    ...(query.clubId ? { clubId: query.clubId } : {}),
    ...(search
      ? {
          AND: [
            {
              OR: [
                { title: { contains: search, mode: 'insensitive' } },
                { location: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
              ],
            },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.event.findMany({
      where,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      orderBy: { startAt: 'desc' },
      select: leaderEventSelect,
    }),
    prisma.event.count({ where }),
  ]);

  return {
    items: rows,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
};

export const getLeaderEvent = async (userId: string, eventId: string) => {
  await loadLeaderEvent(userId, eventId);

  const [event, summaries] = await Promise.all([
    prisma.event.findUnique({
      where: { id: eventId },
      select: {
        ...leaderEventSelect,
        club: {
          select: {
            id: true,
            name: true,
            slug: true,
            status: true,
            category: true,
            email: true,
          },
        },
      },
    }),
    registrationSummary(eventId),
  ]);

  if (!event) {
    throw ApiError.notFound('Event not found.');
  }

  return {
    ...event,
    registrationSummary: summaries.registrations,
    attendanceSummary: summaries.attendance,
  };
};

export const createLeaderEvent = async (
  actor: AuthUser,
  input: LeaderEventCreateInput,
  ipAddress?: string,
) => {
  await requireOwnedClub(actor.id, input.clubId);

  validateEventDates({
    startAt: input.startAt,
    endAt: input.endAt,
    registrationDeadline: input.registrationDeadline ?? null,
  });

  const slug = await uniqueEventSlug(input.title);

  const event = await prisma.event.create({
    data: {
      title: input.title,
      slug,
      description: input.description,
      category: input.category,
      status: 'DRAFT',
      startAt: input.startAt,
      endAt: input.endAt,
      registrationDeadline: input.registrationDeadline ?? null,
      location: input.location,
      isOnline: input.isOnline,
      meetingUrl: input.meetingUrl ?? null,
      capacity: input.capacity ?? null,
      bannerUrl: input.bannerUrl ?? null,
      requiresRegistration: input.requiresRegistration,
      clubId: input.clubId,
      createdById: actor.id,
    },
    select: { id: true, title: true, status: true, clubId: true },
  });

  await recordAudit({
    userId: actor.id,
    action: 'EVENT_CREATED',
    entityType: 'Event',
    entityId: event.id,
    metadata: {
      title: event.title,
      clubId: event.clubId,
      status: event.status,
    },
    ipAddress,
  });

  return getLeaderEvent(actor.id, event.id);
};

export const updateLeaderEvent = async (
  actor: AuthUser,
  eventId: string,
  input: LeaderEventUpdateInput,
  ipAddress?: string,
) => {
  const existing = await loadLeaderEvent(actor.id, eventId);

  if (!(editableStatuses as readonly string[]).includes(existing.status)) {
    throw ApiError.conflict(
      'Only draft, rejected or published events that have not started can be edited.',
    );
  }

  if (input.clubId) {
    await requireOwnedClub(actor.id, input.clubId);
  }

  validateEventDates({
    startAt: input.startAt ?? existing.startAt,
    endAt: input.endAt ?? existing.endAt,
    registrationDeadline:
      input.registrationDeadline === undefined
        ? existing.registrationDeadline
        : input.registrationDeadline,
  });

  const data: Prisma.EventUncheckedUpdateInput = {};

  if (input.title !== undefined) data.title = input.title;
  if (input.description !== undefined) data.description = input.description;
  if (input.category !== undefined) data.category = input.category;
  if (input.startAt !== undefined) data.startAt = input.startAt;
  if (input.endAt !== undefined) data.endAt = input.endAt;
  if (input.registrationDeadline !== undefined) {
    data.registrationDeadline = input.registrationDeadline;
  }
  if (input.location !== undefined) data.location = input.location;
  if (input.isOnline !== undefined) data.isOnline = input.isOnline;
  if (input.meetingUrl !== undefined) data.meetingUrl = input.meetingUrl;
  if (input.capacity !== undefined) data.capacity = input.capacity;
  if (input.bannerUrl !== undefined) data.bannerUrl = input.bannerUrl;
  if (input.requiresRegistration !== undefined) {
    data.requiresRegistration = input.requiresRegistration;
  }
  if (input.clubId !== undefined) data.clubId = input.clubId;

  if (existing.status === 'REJECTED') {
    data.status = 'DRAFT';
    data.rejectionReason = null;
    data.submittedAt = null;
  } else if (existing.status === 'DRAFT' && existing.submittedAt) {
    // An edited submission must be reviewed again.
    data.submittedAt = null;
  }

  await prisma.event.update({ where: { id: eventId }, data });

  await recordAudit({
    userId: actor.id,
    action: 'EVENT_UPDATED',
    entityType: 'Event',
    entityId: eventId,
    metadata: { fields: Object.keys(input), title: existing.title },
    ipAddress,
  });

  return getLeaderEvent(actor.id, eventId);
};

export const submitLeaderEvent = async (
  actor: AuthUser,
  eventId: string,
  ipAddress?: string,
) => {
  const event = await loadLeaderEvent(actor.id, eventId);

  if (event.status !== 'DRAFT' && event.status !== 'REJECTED') {
    throw ApiError.conflict('Only draft or rejected events can be submitted.');
  }

  if (event.startAt <= new Date()) {
    throw ApiError.badRequest('Choose an event start time in the future.');
  }

  await prisma.event.update({
    where: { id: eventId },
    data: {
      status: 'DRAFT',
      submittedAt: new Date(),
      rejectionReason: null,
      publishedAt: null,
    },
  });

  await recordAudit({
    userId: actor.id,
    action: 'EVENT_SUBMITTED',
    entityType: 'Event',
    entityId: eventId,
    metadata: { title: event.title },
    ipAddress,
  });

  const admins = await prisma.user.findMany({
    where: { role: { in: ['ADMIN', 'SUPER_ADMIN'] }, status: 'ACTIVE' },
    select: { id: true },
  });

  await notifyUsers(
    admins.map((admin) => ({
      userId: admin.id,
      type: 'EVENT_SUBMISSION_RECEIVED',
      title: 'Event awaiting approval',
      message: `${actor.firstName} ${actor.lastName} submitted "${event.title}" for approval.`,
      link: '/admin/events',
    })),
  );

  return getLeaderEvent(actor.id, eventId);
};

export const cancelLeaderEvent = async (
  actor: AuthUser,
  eventId: string,
  reason: string | undefined,
  ipAddress?: string,
) => {
  const event = await loadLeaderEvent(actor.id, eventId);

  if (event.status !== 'PUBLISHED' && event.status !== 'ONGOING') {
    throw ApiError.conflict('Only published or ongoing events can be cancelled.');
  }

  await prisma.event.update({
    where: { id: eventId },
    data: { status: 'CANCELLED' },
  });

  await recordAudit({
    userId: actor.id,
    action: 'EVENT_CANCELLED',
    entityType: 'Event',
    entityId: eventId,
    metadata: { title: event.title, reason: reason ?? null },
    ipAddress,
  });

  const registrants = await prisma.eventRegistration.findMany({
    where: { eventId, status: { in: [...registrantStatuses] } },
    select: { userId: true },
  });

  await notifyUsers(
    registrants.map((registration) => ({
      userId: registration.userId,
      type: 'EVENT_CANCELLED',
      title: 'Event cancelled',
      message: `"${event.title}" has been cancelled by the organiser${
        reason ? `: ${reason}` : '.'
      }`,
      link: `/events/${eventId}`,
    })),
  );

  return getLeaderEvent(actor.id, eventId);
};

export const deleteLeaderEvent = async (
  actor: AuthUser,
  eventId: string,
  ipAddress?: string,
) => {
  const event = await loadLeaderEvent(actor.id, eventId);

  if (event.status !== 'DRAFT' && event.status !== 'REJECTED') {
    throw ApiError.conflict('Only draft or rejected events can be deleted.');
  }

  const registrations = await prisma.eventRegistration.count({
    where: { eventId },
  });

  if (registrations > 0) {
    throw ApiError.conflict(
      'This event already has registrations. Cancel it instead of deleting it.',
    );
  }

  await prisma.event.delete({ where: { id: eventId } });

  await recordAudit({
    userId: actor.id,
    action: 'EVENT_DELETED',
    entityType: 'Event',
    entityId: eventId,
    metadata: { title: event.title, status: event.status },
    ipAddress,
  });
};

export const listLeaderEventRegistrations = async (
  userId: string,
  eventId: string,
  query: LeaderRegistrationListQuery,
) => {
  await loadLeaderEvent(userId, eventId);

  const search = query.search?.trim();
  const where: Prisma.EventRegistrationWhereInput = {
    eventId,
    ...(query.status ? { status: query.status } : {}),
    ...(search
      ? {
          user: {
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { studentId: { contains: search, mode: 'insensitive' } },
            ],
          },
        }
      : {}),
  };

  const [event, rows, total] = await Promise.all([
    prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, title: true, capacity: true, status: true },
    }),
    prisma.eventRegistration.findMany({
      where,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      orderBy: { registeredAt: 'asc' },
      select: {
        id: true,
        status: true,
        registeredAt: true,
        cancelledAt: true,
        notes: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            studentId: true,
            department: true,
            yearLevel: true,
            avatarUrl: true,
          },
        },
        attendance: { select: { id: true, status: true, checkedInAt: true } },
      },
    }),
    prisma.eventRegistration.count({ where }),
  ]);

  return {
    event,
    items: rows,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
};

export const updateLeaderRegistration = async (
  actor: AuthUser,
  registrationId: string,
  status: 'CONFIRMED' | 'WAITLISTED' | 'CANCELLED' | 'REJECTED',
  ipAddress?: string,
) => {
  const registration = await prisma.eventRegistration.findUnique({
    where: { id: registrationId },
    include: {
      event: {
        select: {
          id: true,
          title: true,
          capacity: true,
          club: { select: { id: true, name: true, adminId: true } },
          createdById: true,
        },
      },
      user: {
        select: { id: true, firstName: true, lastName: true, email: true },
      },
    },
  });

  if (!registration) {
    throw ApiError.notFound('Registration not found.');
  }

  const ownsEvent =
    registration.event.createdById === actor.id ||
    registration.event.club?.adminId === actor.id;

  if (!ownsEvent) {
    throw ApiError.forbidden('You can only manage registrations for your events.');
  }

  if (status === 'CONFIRMED' && registration.event.capacity !== null) {
    const confirmed = await prisma.eventRegistration.count({
      where: {
        eventId: registration.eventId,
        status: 'CONFIRMED',
        id: { not: registration.id },
      },
    });

    if (confirmed >= registration.event.capacity) {
      throw ApiError.conflict(
        'The event is already at capacity. Cancel another registration before confirming this one.',
      );
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.eventRegistration.update({
      where: { id: registration.id },
      data: {
        status,
        ...(status === 'CANCELLED' || status === 'REJECTED'
          ? { cancelledAt: new Date() }
          : { cancelledAt: null }),
      },
      select: {
        id: true,
        status: true,
        registeredAt: true,
        cancelledAt: true,
      },
    });

    let promoted: { id: string; userId: string } | null = null;

    if (
      registration.status === 'CONFIRMED' &&
      (status === 'CANCELLED' || status === 'REJECTED')
    ) {
      const next = await tx.eventRegistration.findFirst({
        where: { eventId: registration.eventId, status: 'WAITLISTED' },
        orderBy: { registeredAt: 'asc' },
        select: { id: true, userId: true },
      });

      if (next) {
        await tx.eventRegistration.update({
          where: { id: next.id },
          data: { status: 'CONFIRMED' },
        });
        promoted = next;
      }
    }

    return { updated, promoted };
  });

  await recordAudit({
    userId: actor.id,
    action: 'EVENT_REGISTRATION_STATUS_CHANGED',
    entityType: 'EventRegistration',
    entityId: registration.id,
    metadata: {
      eventId: registration.eventId,
      from: registration.status,
      to: status,
    },
    ipAddress,
  });

  const statusCopy: Record<typeof status, string> = {
    CONFIRMED: 'confirmed',
    WAITLISTED: 'moved to the waitlist',
    CANCELLED: 'cancelled',
    REJECTED: 'declined',
  };

  await notifyUser({
    userId: registration.userId,
    type: 'EVENT_REGISTRATION_UPDATED',
    title: 'Registration updated',
    message: `Your registration for "${registration.event.title}" was ${statusCopy[status]}.`,
    link: `/registrations`,
  });

  if (result.promoted) {
    await notifyUser({
      userId: result.promoted.userId,
      type: 'EVENT_REGISTRATION_CONFIRMED',
      title: 'You have been confirmed from the waitlist',
      message: `A place opened up for "${registration.event.title}", and your registration is now confirmed.`,
      link: `/events/${registration.eventId}`,
    });
  }

  return result.updated;
};

export const listLeaderEventAttendance = async (
  userId: string,
  eventId: string,
) => {
  await loadLeaderEvent(userId, eventId);

  const [event, rows] = await Promise.all([
    prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        startAt: true,
        endAt: true,
        status: true,
        location: true,
      },
    }),
    prisma.eventRegistration.findMany({
      where: { eventId, status: { in: ['CONFIRMED', 'PENDING'] } },
      orderBy: [{ user: { lastName: 'asc' } }, { user: { firstName: 'asc' } }],
      select: {
        id: true,
        status: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            studentId: true,
            department: true,
            avatarUrl: true,
          },
        },
        attendance: {
          select: {
            id: true,
            status: true,
            checkedInAt: true,
            notes: true,
            markedById: true,
          },
        },
      },
    }),
  ]);

  return { event, items: rows };
};

export const markLeaderAttendance = async (
  actor: AuthUser,
  registrationId: string,
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED',
  notes: string | null | undefined,
  ipAddress?: string,
) => {
  const registration = await prisma.eventRegistration.findUnique({
    where: { id: registrationId },
    include: {
      event: {
        select: {
          id: true,
          title: true,
          createdById: true,
          club: { select: { id: true, name: true, adminId: true } },
        },
      },
    },
  });

  if (!registration) {
    throw ApiError.notFound('Registration not found.');
  }

  const ownsEvent =
    registration.event.createdById === actor.id ||
    registration.event.club?.adminId === actor.id;

  if (!ownsEvent) {
    throw ApiError.forbidden('You can only manage attendance for your events.');
  }

  if (registration.status !== 'CONFIRMED' && registration.status !== 'PENDING') {
    throw ApiError.conflict(
      'Attendance can only be recorded for active registrations.',
    );
  }

  const checkedInAt =
    status === 'PRESENT' || status === 'LATE' ? new Date() : null;

  const attendance = await prisma.attendance.upsert({
    where: { registrationId: registration.id },
    create: {
      eventId: registration.eventId,
      userId: registration.userId,
      registrationId: registration.id,
      status,
      notes: notes ?? null,
      markedById: actor.id,
      checkedInAt,
    },
    update: {
      status,
      notes: notes ?? null,
      markedById: actor.id,
      checkedInAt,
    },
    select: {
      id: true,
      status: true,
      checkedInAt: true,
      notes: true,
      markedById: true,
    },
  });

  await recordAudit({
    userId: actor.id,
    action: 'ATTENDANCE_RECORDED',
    entityType: 'Attendance',
    entityId: attendance.id,
    metadata: {
      eventId: registration.eventId,
      registrationId: registration.id,
      status,
    },
    ipAddress,
  });

  return attendance;
};

export const listLeaderMemberships = async (
  userId: string,
  query: LeaderMembershipListQuery,
) => {
  const clubIds = await getLeaderClubIds(userId);

  if (query.clubId) {
    await requireOwnedClub(userId, query.clubId);
  }

  const search = query.search?.trim();
  const where: Prisma.ClubMembershipWhereInput = {
    clubId: query.clubId ? query.clubId : { in: clubIds },
    ...(query.status ? { status: query.status } : {}),
    ...(search
      ? {
          user: {
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { studentId: { contains: search, mode: 'insensitive' } },
            ],
          },
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.clubMembership.findMany({
      where,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        role: true,
        status: true,
        joinedAt: true,
        createdAt: true,
        updatedAt: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            studentId: true,
            department: true,
            yearLevel: true,
            avatarUrl: true,
          },
        },
        club: { select: { id: true, name: true } },
      },
    }),
    prisma.clubMembership.count({ where }),
  ]);

  return {
    items: rows,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
};

export const updateLeaderMembership = async (
  actor: AuthUser,
  membershipId: string,
  status: 'ACTIVE' | 'REJECTED' | 'LEFT',
  ipAddress?: string,
) => {
  const membership = await prisma.clubMembership.findUnique({
    where: { id: membershipId },
    include: {
      club: { select: { id: true, name: true, adminId: true } },
      user: {
        select: { id: true, firstName: true, lastName: true, email: true },
      },
    },
  });

  if (!membership) {
    throw ApiError.notFound('Membership not found.');
  }

  if (membership.club.adminId !== actor.id) {
    throw ApiError.forbidden('You can only manage memberships for clubs you lead.');
  }

  const updated = await prisma.clubMembership.update({
    where: { id: membership.id },
    data: {
      status,
      ...(status === 'ACTIVE'
        ? { joinedAt: membership.joinedAt ?? new Date() }
        : {}),
      ...(status === 'REJECTED' ? { joinedAt: null } : {}),
    },
    select: {
      id: true,
      role: true,
      status: true,
      joinedAt: true,
      updatedAt: true,
    },
  });

  await recordAudit({
    userId: actor.id,
    action: 'CLUB_MEMBERSHIP_STATUS_CHANGED',
    entityType: 'ClubMembership',
    entityId: membership.id,
    metadata: {
      clubId: membership.club.id,
      from: membership.status,
      to: status,
    },
    ipAddress,
  });

  const messages: Record<typeof status, string> = {
    ACTIVE: `You are now a member of ${membership.club.name}.`,
    REJECTED: `Your request to join ${membership.club.name} was declined.`,
    LEFT: `Your membership in ${membership.club.name} has been ended.`,
  };

  await notifyUser({
    userId: membership.userId,
    type: 'CLUB_MEMBERSHIP_UPDATED',
    title: 'Club membership updated',
    message: messages[status],
    link: `/clubs/${membership.club.id}`,
  });

  return updated;
};

export const getLeaderClub = async (userId: string, clubId: string) => {
  await requireOwnedClub(userId, clubId);

  const [club, memberships, events, attendanceRows] = await Promise.all([
    prisma.club.findUnique({
      where: { id: clubId },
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
        rejectionReason: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            memberships: { where: { status: 'ACTIVE' } },
            events: true,
          },
        },
      },
    }),
    prisma.clubMembership.findMany({
      where: { clubId, status: { in: ['ACTIVE', 'PENDING'] } },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      take: 12,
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
            email: true,
            avatarUrl: true,
            department: true,
          },
        },
      },
    }),
    prisma.event.findMany({
      where: { clubId },
      orderBy: { startAt: 'desc' },
      take: 5,
      select: {
        id: true,
        title: true,
        status: true,
        startAt: true,
        endAt: true,
        location: true,
        _count: { select: { registrations: true } },
      },
    }),
    prisma.attendance.groupBy({
      by: ['status'],
      where: { event: { clubId } },
      _count: { _all: true },
    }),
  ]);

  if (!club) {
    throw ApiError.notFound('Club not found.');
  }

  const attendance = Object.fromEntries(
    attendanceRows.map((row) => [row.status, row._count._all]),
  );
  const attendanceTotal = attendanceRows.reduce(
    (sum, row) => sum + row._count._all,
    0,
  );
  const attended = (attendance.PRESENT ?? 0) + (attendance.LATE ?? 0);

  return {
    ...club,
    memberships,
    recentEvents: events,
    attendance: {
      counts: attendance,
      total: attendanceTotal,
      rate: attendanceTotal > 0 ? (attended / attendanceTotal) * 100 : 0,
    },
  };
};

export const updateLeaderClub = async (
  actor: AuthUser,
  clubId: string,
  input: LeaderClubUpdateInput,
  ipAddress?: string,
) => {
  await requireOwnedClub(actor.id, clubId);

  const data: Prisma.ClubUncheckedUpdateInput = {};

  if (input.description !== undefined) data.description = input.description;
  if (input.category !== undefined) data.category = input.category;
  if (input.email !== undefined) data.email = input.email;
  if (input.meetingSchedule !== undefined) {
    data.meetingSchedule = input.meetingSchedule;
  }
  if (input.meetingLocation !== undefined) {
    data.meetingLocation = input.meetingLocation;
  }
  if (input.logoUrl !== undefined) data.logoUrl = input.logoUrl;
  if (input.coverImageUrl !== undefined) data.coverImageUrl = input.coverImageUrl;
  if (input.foundedAt !== undefined) data.foundedAt = input.foundedAt;

  await prisma.club.update({ where: { id: clubId }, data });

  await recordAudit({
    userId: actor.id,
    action: 'CLUB_UPDATED',
    entityType: 'Club',
    entityId: clubId,
    metadata: { fields: Object.keys(input) },
    ipAddress,
  });

  return getLeaderClub(actor.id, clubId);
};

export const getLeaderStatistics = async (userId: string) => {
  const now = new Date();
  const trendStart = monthsAgoStart(6, now);
  const trendKeys = monthKeys(6, now);
  const clubIds = await getLeaderClubIds(userId);

  const [clubs, eventRows, eventStatusRows, registrations, attendanceRows, topEvents] =
    await Promise.all([
      prisma.club.findMany({
        where: { adminId: userId },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          category: true,
          status: true,
          logoUrl: true,
          _count: {
            select: {
              memberships: { where: { status: 'ACTIVE' } },
              events: true,
            },
          },
        },
      }),
      prisma.event.findMany({
        where: { clubId: { in: clubIds } },
        select: {
          id: true,
          clubId: true,
          capacity: true,
          _count: { select: { registrations: true, attendance: true } },
        },
      }),
      prisma.event.groupBy({
        by: ['status'],
        where: { clubId: { in: clubIds } },
        _count: { _all: true },
      }),
      prisma.eventRegistration.findMany({
        where: {
          event: { clubId: { in: clubIds } },
          registeredAt: { gte: trendStart },
        },
        select: { registeredAt: true },
      }),
      prisma.attendance.groupBy({
        by: ['status'],
        where: { event: { clubId: { in: clubIds } } },
        _count: { _all: true },
      }),
      prisma.event.findMany({
        where: { clubId: { in: clubIds } },
        orderBy: { registrations: { _count: 'desc' } },
        take: 5,
        select: {
          id: true,
          title: true,
          status: true,
          startAt: true,
          capacity: true,
          club: { select: { id: true, name: true } },
          _count: { select: { registrations: true, attendance: true } },
        },
      }),
    ]);

  const eventStatus = Object.fromEntries(
    eventStatusRows.map((row) => [row.status, row._count._all]),
  );
  const attendance = Object.fromEntries(
    attendanceRows.map((row) => [row.status, row._count._all]),
  );
  const attendanceTotal = attendanceRows.reduce(
    (sum, row) => sum + row._count._all,
    0,
  );
  const attended = (attendance.PRESENT ?? 0) + (attendance.LATE ?? 0);

  const clubBreakdown = clubs.map((club) => {
    const clubEvents = eventRows.filter((event) => event.clubId === club.id);
    return {
      ...club,
      events: clubEvents.length,
      registrations: clubEvents.reduce(
        (sum, event) => sum + event._count.registrations,
        0,
      ),
      attendanceRecords: clubEvents.reduce(
        (sum, event) => sum + event._count.attendance,
        0,
      ),
    };
  });

  return {
    generatedAt: now.toISOString(),
    totals: {
      clubs: clubs.length,
      members: clubBreakdown.reduce(
        (sum, club) => sum + club._count.memberships,
        0,
      ),
      events: eventRows.length,
      registrations: eventRows.reduce(
        (sum, event) => sum + event._count.registrations,
        0,
      ),
      attendanceRate:
        attendanceTotal > 0 ? (attended / attendanceTotal) * 100 : 0,
    },
    eventStatus,
    attendance,
    trend: countByMonth(
      registrations.map((registration) => registration.registeredAt),
      trendKeys,
    ),
    clubs: clubBreakdown,
    topEvents,
  };
};
