import { prisma } from '../config/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import type { PaginationQuery } from '../validators/common.js';
import type {
  AttendanceStatus,
  EventCategory,
  EventStatus,
  Prisma as PrismaTypes,
  RegistrationStatus,
  Role,
  UserStatus,
} from '../generated/prisma/client.js';
import type { ReportQuery, ReportType } from '../validators/admin.validator.js';

export interface ReportColumn {
  key: string;
  label: string;
}

export interface ReportResult {
  type: ReportType;
  columns: ReportColumn[];
  rows: Record<string, unknown>[];
  total: number;
  page: number;
  limit: number;
}

const dayStart = (value: Date): Date => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

const dayEnd = (value: Date): Date => {
  const date = new Date(value);
  date.setHours(23, 59, 59, 999);
  return date;
};

const dateFilter = (from?: Date, to?: Date): PrismaTypes.DateTimeFilter | undefined => {
  if (!from && !to) return undefined;

  return {
    ...(from ? { gte: dayStart(from) } : {}),
    ...(to ? { lte: dayEnd(to) } : {}),
  };
};

const textFilter = (value: string): PrismaTypes.StringFilter => ({
  contains: value,
  mode: 'insensitive',
});

const includes = <T extends string>(
  values: readonly T[],
  value: string | undefined,
): T | undefined =>
  value && (values as readonly string[]).includes(value)
    ? (value as T)
    : undefined;

const columnsByType: Record<ReportType, ReportColumn[]> = {
  events: [
    { key: 'title', label: 'Event' },
    { key: 'category', label: 'Category' },
    { key: 'status', label: 'Status' },
    { key: 'club', label: 'Club' },
    { key: 'startAt', label: 'Starts' },
    { key: 'endAt', label: 'Ends' },
    { key: 'location', label: 'Location' },
    { key: 'capacity', label: 'Capacity' },
    { key: 'registrations', label: 'Registrations' },
    { key: 'createdAt', label: 'Created' },
  ],
  users: [
    { key: 'name', label: 'Name' },
    { key: 'email', label: 'Email' },
    { key: 'role', label: 'Role' },
    { key: 'status', label: 'Status' },
    { key: 'department', label: 'Department' },
    { key: 'yearLevel', label: 'Year' },
    { key: 'createdAt', label: 'Registered' },
    { key: 'lastLoginAt', label: 'Last login' },
  ],
  clubs: [
    { key: 'name', label: 'Club' },
    { key: 'category', label: 'Category' },
    { key: 'status', label: 'Status' },
    { key: 'admin', label: 'Lead' },
    { key: 'members', label: 'Members' },
    { key: 'events', label: 'Events' },
    { key: 'createdAt', label: 'Created' },
  ],
  attendance: [
    { key: 'event', label: 'Event' },
    { key: 'student', label: 'Student' },
    { key: 'email', label: 'Email' },
    { key: 'status', label: 'Attendance' },
    { key: 'checkedInAt', label: 'Checked in' },
    { key: 'createdAt', label: 'Recorded' },
  ],
  registrations: [
    { key: 'event', label: 'Event' },
    { key: 'student', label: 'Student' },
    { key: 'email', label: 'Email' },
    { key: 'status', label: 'Status' },
    { key: 'registeredAt', label: 'Registered' },
    { key: 'cancelledAt', label: 'Cancelled' },
  ],
};

const eventStatuses: readonly EventStatus[] = [
  'DRAFT',
  'PUBLISHED',
  'ONGOING',
  'COMPLETED',
  'CANCELLED',
  'REJECTED',
];
const eventCategories: readonly EventCategory[] = [
  'WORKSHOP',
  'SPORTS',
  'CAREER',
  'CULTURAL',
  'ACADEMIC',
  'SOCIAL',
  'SERVICE',
  'TECHNOLOGY',
  'OTHER',
];
const registrationStatuses: readonly RegistrationStatus[] = [
  'PENDING',
  'CONFIRMED',
  'WAITLISTED',
  'CANCELLED',
  'REJECTED',
];
const attendanceStatuses: readonly AttendanceStatus[] = [
  'PRESENT',
  'ABSENT',
  'LATE',
  'EXCUSED',
];
const roles: readonly Role[] = ['SUPER_ADMIN', 'ADMIN', 'CLUB_ADMIN', 'STUDENT'];
const userStatuses: readonly UserStatus[] = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];

const reportRows = async (
  type: ReportType,
  query: ReportQuery,
  pagination: PaginationQuery,
): Promise<ReportResult> => {
  const range = dateFilter(query.from, query.to);
  const search = query.search?.trim();
  const applyPagination = query.format === 'json';
  const skip = applyPagination ? (pagination.page - 1) * pagination.limit : 0;
  const take = applyPagination ? pagination.limit : 10_000;

  if (type === 'events') {
    const where: Prisma.EventWhereInput = {
      ...(range ? { createdAt: range } : {}),
      ...(includes(eventStatuses, query.status)
        ? { status: includes(eventStatuses, query.status) }
        : {}),
      ...(includes(eventCategories, query.category)
        ? { category: includes(eventCategories, query.category) }
        : {}),
      ...(search
        ? {
            OR: [
              { title: textFilter(search) },
              { location: textFilter(search) },
              { club: { name: textFilter(search) } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.event.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          category: true,
          status: true,
          startAt: true,
          endAt: true,
          location: true,
          capacity: true,
          createdAt: true,
          club: { select: { name: true } },
          _count: { select: { registrations: true } },
        },
      }),
      prisma.event.count({ where }),
    ]);

    return {
      type,
      columns: columnsByType[type]!,
      rows: rows.map((row) => ({
        id: row.id,
        title: row.title,
        category: row.category,
        status: row.status,
        club: row.club?.name ?? '—',
        startAt: row.startAt.toISOString(),
        endAt: row.endAt.toISOString(),
        location: row.location,
        capacity: row.capacity,
        registrations: row._count.registrations,
        createdAt: row.createdAt.toISOString(),
      })),
      total,
      page: pagination.page,
      limit: pagination.limit,
    };
  }

  if (type === 'users') {
    const where: Prisma.UserWhereInput = {
      ...(range ? { createdAt: range } : {}),
      ...(includes(userStatuses, query.status) ? { status: includes(userStatuses, query.status) } : {}),
      ...(includes(roles, query.category) ? { role: includes(roles, query.category) } : {}),
      ...(search
        ? {
            OR: [
              { firstName: textFilter(search) },
              { lastName: textFilter(search) },
              { email: textFilter(search) },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          status: true,
          department: true,
          yearLevel: true,
          createdAt: true,
          lastLoginAt: true,
        },
      }),
      prisma.user.count({ where }),
    ]);

    return {
      type,
      columns: columnsByType[type]!,
      rows: rows.map((row) => ({
        id: row.id,
        name: `${row.firstName} ${row.lastName}`,
        email: row.email,
        role: row.role,
        status: row.status,
        department: row.department,
        yearLevel: row.yearLevel,
        createdAt: row.createdAt.toISOString(),
        lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
      })),
      total,
      page: pagination.page,
      limit: pagination.limit,
    };
  }

  if (type === 'clubs') {
    const where: Prisma.ClubWhereInput = {
      ...(range ? { createdAt: range } : {}),
      ...(includes(['PENDING', 'ACTIVE', 'INACTIVE', 'ARCHIVED', 'REJECTED'] as const, query.status)
        ? { status: includes(['PENDING', 'ACTIVE', 'INACTIVE', 'ARCHIVED', 'REJECTED'] as const, query.status) }
        : {}),
      ...(includes(
        [
          'TECHNOLOGY',
          'ARTS',
          'SPORTS',
          'ACADEMIC',
          'ENTREPRENEURSHIP',
          'CULTURAL',
          'SERVICE',
          'MEDIA',
          'SOCIAL',
          'OTHER',
        ] as const,
        query.category,
      )
        ? {
            category: includes(
              [
                'TECHNOLOGY',
                'ARTS',
                'SPORTS',
                'ACADEMIC',
                'ENTREPRENEURSHIP',
                'CULTURAL',
                'SERVICE',
                'MEDIA',
                'SOCIAL',
                'OTHER',
              ] as const,
              query.category,
            ),
          }
        : {}),
      ...(search
        ? {
            OR: [
              { name: textFilter(search) },
              { description: textFilter(search) },
              { admin: { firstName: textFilter(search) } },
              { admin: { lastName: textFilter(search) } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.club.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          category: true,
          status: true,
          createdAt: true,
          admin: { select: { firstName: true, lastName: true } },
          _count: { select: { memberships: true, events: true } },
        },
      }),
      prisma.club.count({ where }),
    ]);

    return {
      type,
      columns: columnsByType[type]!,
      rows: rows.map((row) => ({
        id: row.id,
        name: row.name,
        category: row.category,
        status: row.status,
        admin: row.admin ? `${row.admin.firstName} ${row.admin.lastName}` : '—',
        members: row._count.memberships,
        events: row._count.events,
        createdAt: row.createdAt.toISOString(),
      })),
      total,
      page: pagination.page,
      limit: pagination.limit,
    };
  }

  if (type === 'attendance') {
    const where: Prisma.AttendanceWhereInput = {
      ...(range ? { createdAt: range } : {}),
      ...(includes(attendanceStatuses, query.status)
        ? { status: includes(attendanceStatuses, query.status) }
        : {}),
      ...(includes(eventCategories, query.category)
        ? { event: { category: includes(eventCategories, query.category) } }
        : {}),
      ...(search
        ? {
            OR: [
              { event: { title: textFilter(search) } },
              { user: { firstName: textFilter(search) } },
              { user: { lastName: textFilter(search) } },
              { user: { email: textFilter(search) } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma.attendance.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          status: true,
          checkedInAt: true,
          createdAt: true,
          event: { select: { title: true } },
          user: { select: { firstName: true, lastName: true, email: true } },
        },
      }),
      prisma.attendance.count({ where }),
    ]);

    return {
      type,
      columns: columnsByType[type]!,
      rows: rows.map((row) => ({
        id: row.id,
        event: row.event.title,
        student: `${row.user.firstName} ${row.user.lastName}`,
        email: row.user.email,
        status: row.status,
        checkedInAt: row.checkedInAt?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
      })),
      total,
      page: pagination.page,
      limit: pagination.limit,
    };
  }

  const where: Prisma.EventRegistrationWhereInput = {
    ...(range ? { registeredAt: range } : {}),
    ...(includes(registrationStatuses, query.status)
      ? { status: includes(registrationStatuses, query.status) }
      : {}),
    ...(includes(eventCategories, query.category)
      ? { event: { category: includes(eventCategories, query.category) } }
      : {}),
    ...(search
      ? {
          OR: [
            { event: { title: textFilter(search) } },
            { user: { firstName: textFilter(search) } },
            { user: { lastName: textFilter(search) } },
            { user: { email: textFilter(search) } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.eventRegistration.findMany({
      where,
      skip,
      take,
      orderBy: { registeredAt: 'desc' },
      select: {
        id: true,
        status: true,
        registeredAt: true,
        cancelledAt: true,
        event: { select: { title: true } },
        user: { select: { firstName: true, lastName: true, email: true } },
      },
    }),
    prisma.eventRegistration.count({ where }),
  ]);

  return {
    type,
    columns: columnsByType[type]!,
    rows: rows.map((row) => ({
      id: row.id,
      event: row.event.title,
      student: `${row.user.firstName} ${row.user.lastName}`,
      email: row.user.email,
      status: row.status,
      registeredAt: row.registeredAt.toISOString(),
      cancelledAt: row.cancelledAt?.toISOString() ?? null,
    })),
    total,
    page: pagination.page,
    limit: pagination.limit,
  };
};

export const generateReport = async (
  type: ReportType,
  query: ReportQuery,
  pagination: PaginationQuery,
): Promise<ReportResult> => {
  try {
    return await reportRows(type, query, pagination);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      throw ApiError.badRequest('The report filters contain an unsupported value.');
    }
    throw error;
  }
};

export const reportToCsv = (report: ReportResult): string => {
  const escape = (value: unknown): string => {
    if (value === null || value === undefined) return '';
    const text = String(value).replace(/"/g, '""');
    return `"${text}"`;
  };

  const header = report.columns.map((column) => escape(column.label)).join(',');
  const body = report.rows.map((row) =>
    report.columns.map((column) => escape(row[column.key])).join(','),
  );

  return [header, ...body].join('\r\n');
};
