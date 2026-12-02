import { Router } from 'express';
import { authenticate, requireStudent } from '../middleware/auth.js';
import {
  announcementsController,
  attendanceController,
  cancelEventRegistrationController,
  cancelMembershipController,
  clubDetailController,
  clubsController,
  dashboardController,
  eventDetailController,
  eventsController,
  registerEventController,
  registrationsController,
  requestMembershipController,
} from '../controllers/student.controller.js';

export const studentRouter = Router();

studentRouter.use(authenticate, requireStudent);

studentRouter.get('/dashboard', dashboardController);

studentRouter.get('/events', eventsController);
studentRouter.get('/events/:id', eventDetailController);
studentRouter.post('/events/:id/register', registerEventController);
studentRouter.delete('/events/:id/register', cancelEventRegistrationController);

studentRouter.get('/registrations', registrationsController);

studentRouter.get('/clubs', clubsController);
studentRouter.get('/clubs/:id', clubDetailController);
studentRouter.post('/clubs/:id/membership', requestMembershipController);
studentRouter.delete('/clubs/:id/membership', cancelMembershipController);

studentRouter.get('/announcements', announcementsController);
studentRouter.get('/attendance', attendanceController);
