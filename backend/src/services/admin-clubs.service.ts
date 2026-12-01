import { prisma } from '../config/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import type { AuthUser } from '../types/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta } from '../utils/pagination.js';
import { recordAudit } from './audit.service.js';
import type {
  clubStatusSchema,
  listClubsQuery,
  rejectionSchema,
} from '../validators/admin.validator.js';
import type { z } from 'zod';

type ListClubsQuery = z.infer<typeof listClubsQuery>;
type ClubStatusInput = z.infer<typeof clubStatusSchema>;
type RejectionInput = z.infer<typeof rejectionSchema>;

const clubRoleOrder: Record<string, number> = {
  PRESIDENT: 0,
  VICE_PRESIDENT: 1,
  SECRETARY: 2,
  TREASURER: 3,
  OFFICER: 4,
  MEMBER: 5,
};

export const listClubs = async (query: ListClubsQuery) => {
  const search = query.search?.trim();
  const where: Prisma.ClubWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.category ? { category: query.category } : {}),
    ...(query.from || query.to
      ? {
          createdAt: {
            ...(query.from ? { gte: query.from } : {}),
            ...(query.to ? { lte: query.to } : {}),
          },
        }
      : {}),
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
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        slug: true,
        category: true,
        status: true,
        description: true,
        email: true,
        logoUrl: true,
        rejectionReason: true,
        createdAt: true,
        admin: { select: { id: true, firstName: true, lastName: true, email: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        _count: { select: { memberships: true, events: true } },
      },
    }),
    prisma.club.count({ where }),
  ]);

  return {
    items: rows,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
};

export const getClubDetail = async (id: string) => {
  const club = await prisma.club.findUnique({
    where: { id },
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
      admin: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          studentId: true,
          department: true,
        },
      },
      createdBy: {
        select: { id: true, firstName: true, lastName: true, email: true },
      },
      memberships: {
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
              studentId: true,
              department: true,
            },
          },
        },
      },
      events: {
        take: 8,
        orderBy: { startAt: 'desc' },
        select: {
          id: true,
          title: true,
          status: true,
          startAt: true,
          _count: { select: { registrations: true } },
        },
      },
      _count: { select: { memberships: true, events: true } },
    },
  });

  if (!club) {
    throw ApiError.notFound('Club not found.');
  }

  return {
    ...club,
    memberships: [...club.memberships].sort(
      (a, b) =>
        (clubRoleOrder[a.role] ?? 99) - (clubRoleOrder[b.role] ?? 99) ||
        a.user.firstName.localeCompare(b.user.firstName),
    ),
  };
};

export const approveClub = async (
  actor: AuthUser,
  id: string,
  ipAddress?: string,
) => {
  const club = await prisma.club.findUnique({
    where: { id },
    select: { id: true, status: true, name: true },
  });

  if (!club) {
    throw ApiError.notFound('Club not found.');
  }

  if (club.status !== 'PENDING' && club.status !== 'REJECTED') {
    throw ApiError.conflict('Only pending or rejected clubs can be approved.');
  }

  await prisma.club.update({
    where: { id },
    data: { status: 'ACTIVE', rejectionReason: null },
  });

  await recordAudit({
    userId: actor.id,
    action: 'CLUB_APPROVED',
    entityType: 'Club',
    entityId: id,
    metadata: { name: club.name, previousStatus: club.status },
    ipAddress,
  });

  return getClubDetail(id);
};

export const rejectClub = async (
  actor: AuthUser,
  id: string,
  input: RejectionInput,
  ipAddress?: string,
) => {
  const club = await prisma.club.findUnique({
    where: { id },
    select: { id: true, status: true, name: true },
  });

  if (!club) {
    throw ApiError.notFound('Club not found.');
  }

  if (club.status !== 'PENDING' && club.status !== 'REJECTED') {
    throw ApiError.conflict('Only pending or rejected clubs can be rejected.');
  }

  await prisma.club.update({
    where: { id },
    data: { status: 'REJECTED', rejectionReason: input.reason },
  });

  await recordAudit({
    userId: actor.id,
    action: 'CLUB_REJECTED',
    entityType: 'Club',
    entityId: id,
    metadata: { name: club.name, reason: input.reason },
    ipAddress,
  });

  return getClubDetail(id);
};

export const updateClubStatus = async (
  actor: AuthUser,
  id: string,
  input: ClubStatusInput,
  ipAddress?: string,
) => {
  const club = await prisma.club.findUnique({
    where: { id },
    select: { id: true, status: true, name: true },
  });

  if (!club) {
    throw ApiError.notFound('Club not found.');
  }

  await prisma.club.update({
    where: { id },
    data: {
      status: input.status,
      ...(input.status === 'ACTIVE' ? { rejectionReason: null } : {}),
    },
  });

  await recordAudit({
    userId: actor.id,
    action: 'CLUB_STATUS_CHANGED',
    entityType: 'Club',
    entityId: id,
    metadata: { name: club.name, from: club.status, to: input.status },
    ipAddress,
  });

  return getClubDetail(id);
};

export const deleteClub = async (
  actor: AuthUser,
  id: string,
  ipAddress?: string,
) => {
  const club = await prisma.club.findUnique({
    where: { id },
    select: { id: true, name: true, status: true },
  });

  if (!club) {
    throw ApiError.notFound('Club not found.');
  }

  await prisma.club.delete({ where: { id } });

  await recordAudit({
    userId: actor.id,
    action: 'CLUB_DELETED',
    entityType: 'Club',
    entityId: id,
    metadata: { name: club.name, status: club.status },
    ipAddress,
  });
};
