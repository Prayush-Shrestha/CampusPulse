import { prisma } from '../config/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import type { AuthUser } from '../types/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta } from '../utils/pagination.js';
import { recordAudit } from './audit.service.js';
import type {
  listUsersQuery,
  updateUserRoleSchema,
  updateUserStatusSchema,
} from '../validators/admin.validator.js';
import type { z } from 'zod';

type ListUsersQuery = z.infer<typeof listUsersQuery>;
type StatusInput = z.infer<typeof updateUserStatusSchema>;
type RoleInput = z.infer<typeof updateUserRoleSchema>;

const safeUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  status: true,
  studentId: true,
  department: true,
  yearLevel: true,
  phone: true,
  avatarUrl: true,
  bio: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      registrations: true,
      memberships: true,
      createdEvents: true,
      attendance: true,
    },
  },
} as const;

export const listUsers = async (query: ListUsersQuery) => {
  const search = query.search?.trim();
  const where: Prisma.UserWhereInput = {
    ...(query.role ? { role: query.role } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(search
      ? {
          OR: [
            { firstName: { contains: search, mode: 'insensitive' } },
            { lastName: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { studentId: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      orderBy: { createdAt: 'desc' },
      select: safeUserSelect,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items: rows,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
};

export const getUserDetail = async (id: string) => {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      ...safeUserSelect,
      memberships: {
        select: {
          role: true,
          status: true,
          joinedAt: true,
          club: { select: { id: true, name: true, category: true, status: true } },
        },
        orderBy: { createdAt: 'desc' },
      },
      registrations: {
        take: 10,
        orderBy: { registeredAt: 'desc' },
        select: {
          status: true,
          registeredAt: true,
          event: {
            select: { id: true, title: true, status: true, startAt: true },
          },
        },
      },
    },
  });

  if (!user) {
    throw ApiError.notFound('User not found.');
  }

  return user;
};

const assertCanManageUser = (
  actor: AuthUser,
  target: { id: string; role: string; email: string },
): void => {
  if (target.id === actor.id) {
    throw ApiError.forbidden('You cannot change your own account from this panel.');
  }

  if (target.role === 'SUPER_ADMIN') {
    throw ApiError.forbidden('The super administrator account cannot be modified.');
  }

  if (actor.role === 'ADMIN' && target.role === 'ADMIN') {
    throw ApiError.forbidden('Only a super administrator can modify another administrator.');
  }
};

export const updateUserStatus = async (
  actor: AuthUser,
  id: string,
  input: StatusInput,
  ipAddress?: string,
) => {
  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true, email: true, status: true, firstName: true, lastName: true },
  });

  if (!target) {
    throw ApiError.notFound('User not found.');
  }

  assertCanManageUser(actor, target);

  if (target.status === input.status) {
    return prisma.user.findUniqueOrThrow({
      where: { id },
      select: safeUserSelect,
    });
  }

  const user = await prisma.user.update({
    where: { id },
    data: { status: input.status },
    select: safeUserSelect,
  });

  await recordAudit({
    userId: actor.id,
    action: 'USER_STATUS_CHANGED',
    entityType: 'User',
    entityId: id,
    metadata: {
      from: target.status,
      to: input.status,
      email: target.email,
    },
    ipAddress,
  });

  return user;
};

export const updateUserRole = async (
  actor: AuthUser,
  id: string,
  input: RoleInput,
  ipAddress?: string,
) => {
  if (actor.role !== 'SUPER_ADMIN') {
    throw ApiError.forbidden('Only a super administrator can change user roles.');
  }

  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true, email: true, firstName: true, lastName: true },
  });

  if (!target) {
    throw ApiError.notFound('User not found.');
  }

  if (target.id === actor.id) {
    throw ApiError.forbidden('You cannot change your own role.');
  }

  if (target.role === 'SUPER_ADMIN') {
    throw ApiError.forbidden('The super administrator role cannot be changed.');
  }

  const user = await prisma.user.update({
    where: { id },
    data: { role: input.role },
    select: safeUserSelect,
  });

  await recordAudit({
    userId: actor.id,
    action: 'USER_ROLE_CHANGED',
    entityType: 'User',
    entityId: id,
    metadata: {
      from: target.role,
      to: input.role,
      email: target.email,
    },
    ipAddress,
  });

  return user;
};
