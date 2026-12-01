import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import {
  analyticsController,
  clubApproveController,
  clubDeleteController,
  clubDetailController,
  clubRejectController,
  clubStatusController,
  clubsController,
  dashboardController,
  eventApproveController,
  eventDeleteController,
  eventDetailController,
  eventRegistrationsController,
  eventRejectController,
  eventStatusController,
  eventUpdateController,
  eventsController,
  reportController,
  userDetailController,
  userRoleController,
  usersController,
  userStatusController,
} from '../controllers/admin.controller.js';

export const adminRouter = Router();

adminRouter.use(authenticate, requireAdmin);

adminRouter.get('/dashboard', dashboardController);

adminRouter.get('/users', usersController);
adminRouter.get('/users/:id', userDetailController);
adminRouter.patch('/users/:id/status', userStatusController);
adminRouter.patch('/users/:id/role', userRoleController);

adminRouter.get('/events', eventsController);
adminRouter.get('/events/:id', eventDetailController);
adminRouter.patch('/events/:id', eventUpdateController);
adminRouter.patch('/events/:id/approve', eventApproveController);
adminRouter.patch('/events/:id/reject', eventRejectController);
adminRouter.patch('/events/:id/status', eventStatusController);
adminRouter.delete('/events/:id', eventDeleteController);
adminRouter.get('/events/:id/registrations', eventRegistrationsController);

adminRouter.get('/clubs', clubsController);
adminRouter.get('/clubs/:id', clubDetailController);
adminRouter.patch('/clubs/:id/approve', clubApproveController);
adminRouter.patch('/clubs/:id/reject', clubRejectController);
adminRouter.patch('/clubs/:id/status', clubStatusController);
adminRouter.delete('/clubs/:id', clubDeleteController);

adminRouter.get('/analytics', analyticsController);
adminRouter.get('/reports/:type', reportController);
