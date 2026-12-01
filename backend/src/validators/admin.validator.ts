import { z } from 'zod';
import { paginationQuery } from './common.js';

export const roleValues = ['SUPER_ADMIN', 'ADMIN', 'CLUB_ADMIN', 'STUDENT'] as const;
export const userStatusValues = ['ACTIVE', 'INACTIVE', 'SUSPENDED'] as const;
export const clubCategoryValues = [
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
] as const;
export const clubStatusValues = [
  'PENDING',
  'ACTIVE',
  'INACTIVE',
  'ARCHIVED',
  'REJECTED',
] as const;
export const eventCategoryValues = [
  'WORKSHOP',
  'SPORTS',
  'CAREER',
  'CULTURAL',
  'ACADEMIC',
  'SOCIAL',
  'SERVICE',
  'TECHNOLOGY',
  'OTHER',
] as const;
export const eventStatusValues = [
  'DRAFT',
  'PUBLISHED',
  'ONGOING',
  'COMPLETED',
  'CANCELLED',
  'REJECTED',
] as const;
export const registrationStatusValues = [
  'PENDING',
  'CONFIRMED',
  'WAITLISTED',
  'CANCELLED',
  'REJECTED',
] as const;
export const attendanceStatusValues = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] as const;
export const reportTypeValues = [
  'events',
  'users',
  'clubs',
  'attendance',
  'registrations',
] as const;

const optionalSearch = z.string().trim().max(120).optional();
const optionalFrom = z.coerce.date().optional();
const optionalTo = z.coerce.date().optional();
const dateRangeShape = {
  from: optionalFrom,
  to: optionalTo,
};

const ensureDateRange = <T extends { from?: Date; to?: Date }>(value: T) =>
  !value.from || !value.to || value.from <= value.to;

export const listUsersQuery = paginationQuery.extend({
  search: optionalSearch,
  role: z.enum(roleValues).optional(),
  status: z.enum(userStatusValues).optional(),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(userStatusValues),
});

export const updateUserRoleSchema = z.object({
  role: z.enum(['ADMIN', 'CLUB_ADMIN', 'STUDENT']),
});

export const listEventsQuery = paginationQuery
  .extend({
    ...dateRangeShape,
    search: optionalSearch,
    status: z.enum(eventStatusValues).optional(),
    category: z.enum(eventCategoryValues).optional(),
    clubId: z.string().uuid().optional(),
  })
  .refine(ensureDateRange, {
    message: 'The start date must be before the end date',
    path: ['from'],
  });

export const eventUpdateSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().min(10).max(10_000).optional(),
    category: z.enum(eventCategoryValues).optional(),
    startAt: z.coerce.date().optional(),
    endAt: z.coerce.date().optional(),
    registrationDeadline: z.coerce.date().nullable().optional(),
    location: z.string().trim().min(2).max(200).optional(),
    isOnline: z.boolean().optional(),
    meetingUrl: z.string().url().max(500).nullable().optional(),
    capacity: z.coerce.number().int().positive().max(100_000).nullable().optional(),
    bannerUrl: z.string().url().max(500).nullable().optional(),
    requiresRegistration: z.boolean().optional(),
    clubId: z.string().uuid().nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

export const eventStatusSchema = z.object({
  status: z.enum(['DRAFT', 'PUBLISHED', 'ONGOING', 'COMPLETED', 'CANCELLED']),
});

export const rejectionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'Provide a short reason (at least 5 characters)')
    .max(1_000),
});

export const eventRegistrationsQuery = paginationQuery.extend({
  search: optionalSearch,
  status: z.enum(registrationStatusValues).optional(),
});

export const listClubsQuery = paginationQuery
  .extend({
    ...dateRangeShape,
    search: optionalSearch,
    status: z.enum(clubStatusValues).optional(),
    category: z.enum(clubCategoryValues).optional(),
  })
  .refine(ensureDateRange, {
    message: 'The start date must be before the end date',
    path: ['from'],
  });

export const clubStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']),
});

export const analyticsQuery = z.object({
  months: z.coerce.number().int().min(3).max(36).default(12),
});

export const reportQuery = paginationQuery
  .extend({
    ...dateRangeShape,
    search: optionalSearch,
    category: z.string().trim().max(50).optional(),
    status: z.string().trim().max(50).optional(),
    format: z.enum(['json', 'csv']).default('json'),
  })
  .refine(ensureDateRange, {
    message: 'The start date must be before the end date',
    path: ['from'],
  });

export const reportTypeParam = z.enum(reportTypeValues);

export type ReportType = z.infer<typeof reportTypeParam>;
export type ReportQuery = z.infer<typeof reportQuery>;
