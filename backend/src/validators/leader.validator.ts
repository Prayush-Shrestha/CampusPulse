import { z } from 'zod';
import { paginationQuery } from './common.js';
import {
  eventCategoryValues,
  eventStatusValues,
  registrationStatusValues,
} from './admin.validator.js';

const optionalSearch = z.string().trim().max(120).optional();
const optionalUrl = z.preprocess(
  (value) => (value === '' ? null : value),
  z.string().trim().url('Enter a valid URL').max(500).nullable().optional(),
);

export const leaderEventListQuery = paginationQuery.extend({
  search: optionalSearch,
  status: z.enum(eventStatusValues).optional(),
  category: z.enum(eventCategoryValues).optional(),
  clubId: z.string().uuid().optional(),
});

const eventShape = {
  title: z.string().trim().min(3, 'Use at least 3 characters').max(200),
  description: z
    .string()
    .trim()
    .min(10, 'Describe the event in at least 10 characters')
    .max(10_000),
  category: z.enum(eventCategoryValues),
  startAt: z.coerce.date(),
  endAt: z.coerce.date(),
  registrationDeadline: z.coerce.date().nullable().optional(),
  location: z.string().trim().min(2, 'Enter the event location').max(200),
  isOnline: z.boolean().default(false),
  meetingUrl: optionalUrl,
  capacity: z.coerce.number().int().positive().max(100_000).nullable().optional(),
  bannerUrl: optionalUrl,
  requiresRegistration: z.boolean().default(true),
  clubId: z.string().uuid('Select one of your clubs'),
};

const ensureEventTiming = (value: {
  startAt: Date;
  endAt: Date;
  registrationDeadline?: Date | null;
}) =>
  value.endAt > value.startAt &&
  (!value.registrationDeadline || value.registrationDeadline <= value.startAt);

export const leaderEventCreateSchema = z
  .object(eventShape)
  .refine(ensureEventTiming, {
    message:
      'The event must end after it starts and the registration deadline must be on or before the start.',
    path: ['endAt'],
  });

export const leaderEventUpdateSchema = z
  .object({
    title: eventShape.title.optional(),
    description: eventShape.description.optional(),
    category: eventShape.category.optional(),
    startAt: z.coerce.date().optional(),
    endAt: z.coerce.date().optional(),
    registrationDeadline: z.coerce.date().nullable().optional(),
    location: eventShape.location.optional(),
    isOnline: z.boolean().optional(),
    meetingUrl: optionalUrl,
    capacity: z.coerce.number().int().positive().max(100_000).nullable().optional(),
    bannerUrl: optionalUrl,
    requiresRegistration: z.boolean().optional(),
    clubId: z.string().uuid().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

export const leaderEventCancelSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export const leaderClubUpdateSchema = z
  .object({
    description: z.string().trim().min(20).max(5_000).optional(),
    category: z.enum([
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
    ]).optional(),
    email: z
      .string()
      .trim()
      .email('Enter a valid contact email')
      .max(255)
      .nullable()
      .optional(),
    meetingSchedule: z.string().trim().max(200).nullable().optional(),
    meetingLocation: z.string().trim().max(200).nullable().optional(),
    logoUrl: optionalUrl,
    coverImageUrl: optionalUrl,
    foundedAt: z.coerce.date().nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

export const leaderMembershipListQuery = paginationQuery.extend({
  search: optionalSearch,
  status: z.enum(['PENDING', 'ACTIVE', 'REJECTED', 'LEFT']).optional(),
  clubId: z.string().uuid().optional(),
});

export const leaderMembershipUpdateSchema = z.object({
  status: z.enum(['ACTIVE', 'REJECTED', 'LEFT']),
});

export const leaderRegistrationListQuery = paginationQuery.extend({
  search: optionalSearch,
  status: z.enum(registrationStatusValues).optional(),
});

export const leaderRegistrationUpdateSchema = z.object({
  status: z.enum(['CONFIRMED', 'WAITLISTED', 'CANCELLED', 'REJECTED']),
});

export const leaderAttendanceUpdateSchema = z.object({
  status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']),
  notes: z.string().trim().max(1_000).nullable().optional(),
});

export type LeaderEventCreateInput = z.infer<typeof leaderEventCreateSchema>;
export type LeaderEventUpdateInput = z.infer<typeof leaderEventUpdateSchema>;
export type LeaderClubUpdateInput = z.infer<typeof leaderClubUpdateSchema>;
export type LeaderEventListQuery = z.infer<typeof leaderEventListQuery>;
export type LeaderMembershipListQuery = z.infer<typeof leaderMembershipListQuery>;
export type LeaderRegistrationListQuery = z.infer<typeof leaderRegistrationListQuery>;
