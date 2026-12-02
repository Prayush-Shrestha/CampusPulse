import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { uuidParam } from '../validators/common.js';
import { notificationListQuery } from '../validators/notification.validator.js';
import {
  deleteNotification,
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service.js';

export const notificationsController = asyncHandler(async (req, res) => {
  const query = notificationListQuery.parse(req.query);
  const result = await listNotifications(req.user!.id, query);
  return sendSuccess(
    res,
    { items: result.items, unread: result.unread },
    'Notifications retrieved',
    200,
    result.meta,
  );
});

export const unreadCountController = asyncHandler(async (req, res) => {
  const count = await getUnreadCount(req.user!.id);
  return sendSuccess(res, { unread: count }, 'Unread notification count');
});

export const markReadController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await markNotificationRead(req.user!.id, id);
  return sendSuccess(res, data, 'Notification marked as read');
});

export const markAllReadController = asyncHandler(async (req, res) => {
  const count = await markAllNotificationsRead(req.user!.id);
  return sendSuccess(res, { updated: count }, 'Notifications marked as read');
});

export const deleteNotificationController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  await deleteNotification(req.user!.id, id);
  return sendSuccess(res, null, 'Notification deleted');
});
