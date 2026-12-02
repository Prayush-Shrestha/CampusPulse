import { prisma } from '../config/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta } from '../utils/pagination.js';

export interface NotificationInput {
  userId: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
}

export interface NotificationQuery {
  page: number;
  limit: number;
  unreadOnly?: boolean;
}

export const createNotification = async (input: NotificationInput) => {
  return prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type.slice(0, 60),
      title: input.title.slice(0, 200),
      message: input.message,
      link: input.link?.slice(0, 300) ?? null,
    },
  });
};

/**
 * Notifications are secondary to the business action they describe. A failure
 * to persist one must never make a successful event registration or approval
 * appear to have failed, so errors are logged and swallowed outside tests.
 */
export const notifyUser = async (input: NotificationInput): Promise<void> => {
  try {
    await createNotification(input);
  } catch (error) {
    if (env.NODE_ENV !== 'test') {
      console.error('Failed to create notification', error);
    }
  }
};

export const notifyUsers = async (inputs: NotificationInput[]): Promise<void> => {
  if (inputs.length === 0) return;

  try {
    await prisma.notification.createMany({
      data: inputs.map((input) => ({
        userId: input.userId,
        type: input.type.slice(0, 60),
        title: input.title.slice(0, 200),
        message: input.message,
        link: input.link?.slice(0, 300) ?? null,
      })),
    });
  } catch (error) {
    if (env.NODE_ENV !== 'test') {
      console.error('Failed to create notifications', error);
    }
  }
};

export const listNotifications = async (
  userId: string,
  query: NotificationQuery,
) => {
  const where: Prisma.NotificationWhereInput = {
    userId,
    ...(query.unreadOnly ? { isRead: false } : {}),
  };

  const [items, total, unread] = await Promise.all([
    prisma.notification.findMany({
      where,
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);

  return {
    items,
    unread,
    meta: buildPaginationMeta(query.page, query.limit, total),
  };
};

export const getUnreadCount = async (userId: string): Promise<number> =>
  prisma.notification.count({ where: { userId, isRead: false } });

export const markNotificationRead = async (userId: string, id: string) => {
  const notification = await prisma.notification.findFirst({
    where: { id, userId },
  });

  if (!notification) {
    throw ApiError.notFound('Notification not found.');
  }

  if (notification.isRead) {
    return notification;
  }

  return prisma.notification.update({
    where: { id },
    data: { isRead: true, readAt: new Date() },
  });
};

export const markAllNotificationsRead = async (userId: string): Promise<number> => {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });

  return result.count;
};

export const deleteNotification = async (userId: string, id: string) => {
  const notification = await prisma.notification.findFirst({
    where: { id, userId },
    select: { id: true },
  });

  if (!notification) {
    throw ApiError.notFound('Notification not found.');
  }

  await prisma.notification.delete({ where: { id } });
};
