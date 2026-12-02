import { prisma } from '../config/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import type { AuthUser } from '../types/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta } from '../utils/pagination.js';
import { recordAudit } from './audit.service.js';
import { notifyUsers } from './notification.service.js';
import type {
  eventUpdateSchema,
  eventStatusSchema,
  listEventsQuery,
  rejectionSchema,
} from '../validators/admin.validator.js';
import type { z } from 'zod';

type ListEventsQuery = z.infer<typeof listEventsQuery>;
type EventUpdateInput = z.infer<typeof eventUpdateSchema>;
type EventStatusInput = z.infer<typeof eventStatusSchema>;
type RejectionInput = z.infer<typeof rejectionSchema>;

const eventListSelect = {
  id: true,
  title: true,
  slug: true,
  category: true,
  status: true,
  startAt: true,
  endAt: true,
  registrationDeadline: true,
  location: true,
  capacity: true,
  publishedAt: true,
  submittedAt: true,
  rejectionReason: true,
  createdAt: true,
  club: { select: { id: true, name: true } },
  createdBy: { select: { id: true, firstName: true, lastName: true } },
  _count: { select: { registrations: true, attendance: true } },
} as const;

const statusCounts = (rows: { status: string; _count: { _all: number } }[]) =>
  Object.fromEntries(rows.map((row) => [row.status, row._count._all]));

const notifyEventStakeholders = async (
  event: {
    id: string;
    title: string;
    createdById: string;
    club: { adminId: string | null } | null;
  },
  title: string,
  message: string,
  type: string,
) => {
  const recipients = [
    ...new Set([event.createdById, event.club?.adminId]),
  ].filter((id): id is string => Boolean(id));

  await notifyUsers(
    recipients.map((userId) => ({
      userId,
      type,
      title,
      message,
      link: '/leader/events',
    })),
  );
};

export const listEvents = async (query: ListEventsQuery) => {
  const search = query.search?.trim();
  const where: Prisma.EventWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.category ? { category: query.category } : {}),
    ...(query.clubId ? { clubId: query.clubId } : {}),
    ...(query.from || query.to
      ? {
          startAt: {
            ...(query.from ? { gte: query.from } : {}),
            ...(query.to ? { lte: query.to } : {}),
          },
        }
      : {}),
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

  const [rows, total] = await Promise.all([
    prisma.event.findMany({
      where,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      orderBy: { createdAt: 'desc' },
      select: eventListSelect,
    }),
    prisma.event.count({ where }),
  ]);

  return {
    items: rows,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
};

export const getEventDetail = async (id: string) => {
  const event = await prisma.event.findUnique({
    where: { id },
    select: {
      ...eventListSelect,
      description: true,
      isOnline: true,
      meetingUrl: true,
      bannerUrl: true,
      requiresRegistration: true,
      updatedAt: true,
      club: { select: { id: true, name: true, category: true, status: true } },
      createdBy: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      },
    },
  });

  if (!event) {
    throw ApiError.notFound('Event not found.');
  }

  const [registrationRows, attendanceRows] = await Promise.all([
    prisma.eventRegistration.groupBy({
      by: ['status'],
      where: { eventId: id },
      _count: { _all: true },
    }),
    prisma.attendance.groupBy({
      by: ['status'],
      where: { eventId: id },
      _count: { _all: true },
    }),
  ]);

  return {
    ...event,
    registrationSummary: statusCounts(registrationRows),
    attendanceSummary: statusCounts(attendanceRows),
  };
};

export const getEventRegistrations = async (
  eventId: string,
  query: z.infer<typeof import('../validators/admin.validator.js').eventRegistrationsQuery>,
) => {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, title: true, capacity: true },
  });

  if (!event) {
    throw ApiError.notFound('Event not found.');
  }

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
            ],
          },
        }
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
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            studentId: true,
            department: true,
          },
        },
        attendance: { select: { status: true, checkedInAt: true } },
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

export const updateEvent = async (
  actor: AuthUser,
  id: string,
  input: EventUpdateInput,
  ipAddress?: string,
) => {
  const existing = await prisma.event.findUnique({ where: { id } });

  if (!existing) {
    throw ApiError.notFound('Event not found.');
  }

  validateEventDates({
    startAt: input.startAt ?? existing.startAt,
    endAt: input.endAt ?? existing.endAt,
    registrationDeadline:
      input.registrationDeadline === undefined
        ? existing.registrationDeadline
        : input.registrationDeadline,
  });

  if (input.clubId) {
    const club = await prisma.club.findUnique({
      where: { id: input.clubId },
      select: { id: true },
    });

    if (!club) {
      throw ApiError.badRequest('The selected club does not exist.');
    }
  }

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

  await prisma.event.update({ where: { id }, data });

  await recordAudit({
    userId: actor.id,
    action: 'EVENT_UPDATED',
    entityType: 'Event',
    entityId: id,
    metadata: { fields: Object.keys(input) },
    ipAddress,
  });

  return getEventDetail(id);
};

export const approveEvent = async (
  actor: AuthUser,
  id: string,
  ipAddress?: string,
) => {
  const event = await prisma.event.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      title: true,
      createdById: true,
      club: { select: { adminId: true } },
    },
  });

  if (!event) {
    throw ApiError.notFound('Event not found.');
  }

  if (event.status !== 'DRAFT' && event.status !== 'REJECTED') {
    throw ApiError.conflict('Only draft or rejected events can be approved.');
  }

  await prisma.event.update({
    where: { id },
    data: {
      status: 'PUBLISHED',
      publishedAt: new Date(),
      rejectionReason: null,
    },
  });

  await recordAudit({
    userId: actor.id,
    action: 'EVENT_APPROVED',
    entityType: 'Event',
    entityId: id,
    metadata: { title: event.title, previousStatus: event.status },
    ipAddress,
  });

  await notifyEventStakeholders(
    event,
    'Event approved',
    `"${event.title}" has been approved and published.`,
    'EVENT_APPROVED',
  );

  return getEventDetail(id);
};

export const rejectEvent = async (
  actor: AuthUser,
  id: string,
  input: RejectionInput,
  ipAddress?: string,
) => {
  const event = await prisma.event.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      title: true,
      createdById: true,
      club: { select: { adminId: true } },
    },
  });

  if (!event) {
    throw ApiError.notFound('Event not found.');
  }

  if (event.status !== 'DRAFT' && event.status !== 'REJECTED') {
    throw ApiError.conflict('Only draft or rejected events can be rejected.');
  }

  await prisma.event.update({
    where: { id },
    data: { status: 'REJECTED', rejectionReason: input.reason },
  });

  await recordAudit({
    userId: actor.id,
    action: 'EVENT_REJECTED',
    entityType: 'Event',
    entityId: id,
    metadata: { title: event.title, reason: input.reason },
    ipAddress,
  });

  await notifyEventStakeholders(
    event,
    'Event submission needs changes',
    `"${event.title}" was not approved: ${input.reason}`,
    'EVENT_REJECTED',
  );

  return getEventDetail(id);
};

export const updateEventStatus = async (
  actor: AuthUser,
  id: string,
  input: EventStatusInput,
  ipAddress?: string,
) => {
  const event = await prisma.event.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      title: true,
      publishedAt: true,
      createdById: true,
      club: { select: { adminId: true } },
    },
  });

  if (!event) {
    throw ApiError.notFound('Event not found.');
  }

  await prisma.event.update({
    where: { id },
    data: {
      status: input.status,
      rejectionReason: null,
      ...(input.status === 'PUBLISHED' && !event.publishedAt
        ? { publishedAt: new Date() }
        : {}),
      ...(input.status === 'DRAFT' ? { publishedAt: null } : {}),
    },
  });

  await recordAudit({
    userId: actor.id,
    action: 'EVENT_STATUS_CHANGED',
    entityType: 'Event',
    entityId: id,
    metadata: {
      title: event.title,
      from: event.status,
      to: input.status,
    },
    ipAddress,
  });

  await notifyEventStakeholders(
    event,
    'Event status updated',
    `"${event.title}" is now marked as ${input.status.toLowerCase()}.`,
    'EVENT_STATUS_CHANGED',
  );

  return getEventDetail(id);
};

export const deleteEvent = async (
  actor: AuthUser,
  id: string,
  ipAddress?: string,
) => {
  const event = await prisma.event.findUnique({
    where: { id },
    select: { id: true, title: true, status: true },
  });

  if (!event) {
    throw ApiError.notFound('Event not found.');
  }

  await prisma.event.delete({ where: { id } });

  await recordAudit({
    userId: actor.id,
    action: 'EVENT_DELETED',
    entityType: 'Event',
    entityId: id,
    metadata: { title: event.title, status: event.status },
    ipAddress,
  });
};
