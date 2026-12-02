import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  deleteNotificationController,
  markAllReadController,
  markReadController,
  notificationsController,
  unreadCountController,
} from '../controllers/notification.controller.js';

export const notificationRouter = Router();

notificationRouter.use(authenticate);

notificationRouter.get('/', notificationsController);
notificationRouter.get('/unread-count', unreadCountController);
notificationRouter.patch('/read-all', markAllReadController);
notificationRouter.patch('/:id/read', markReadController);
notificationRouter.delete('/:id', deleteNotificationController);
