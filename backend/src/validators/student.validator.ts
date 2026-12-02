import { z } from 'zod';
import { paginationQuery } from './common.js';
import {
  eventCategoryValues,
  registrationStatusValues,
} from './admin.validator.js';

const optionalSearch = z.string().trim().max(120).optional();

export const studentEventListQuery = paginationQuery.extend({
  search: optionalSearch,
  category: z.enum(eventCategoryValues).optional(),
  when: z.enum(['upcoming', 'past', 'all']).default('upcoming'),
  sort: z.enum(['soonest', 'latest']).default('soonest'),
});

export const studentClubListQuery = paginationQuery.extend({
  search: optionalSearch,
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
});

export const studentRegistrationListQuery = paginationQuery.extend({
  status: z.enum(registrationStatusValues).optional(),
  when: z.enum(['upcoming', 'past', 'all']).default('all'),
});

export const studentAnnouncementQuery = paginationQuery.extend({
  search: optionalSearch,
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).optional(),
});

export const studentAttendanceQuery = paginationQuery;

export type StudentEventListQuery = z.infer<typeof studentEventListQuery>;
export type StudentClubListQuery = z.infer<typeof studentClubListQuery>;
export type StudentRegistrationListQuery = z.infer<typeof studentRegistrationListQuery>;
export type StudentAnnouncementQuery = z.infer<typeof studentAnnouncementQuery>;
export type StudentAttendanceQuery = z.infer<typeof studentAttendanceQuery>;
