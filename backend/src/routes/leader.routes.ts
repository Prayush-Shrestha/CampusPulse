import { Router } from 'express';
import { authenticate, requireClubLeader } from '../middleware/auth.js';
import {
  attendanceUpdateController,
  clubDetailController,
  clubsController,
  clubUpdateController,
  dashboardController,
  eventAttendanceController,
  eventCancelController,
  eventCreateController,
  eventDeleteController,
  eventDetailController,
  eventRegistrationsController,
  eventsController,
  eventSubmitController,
  eventUpdateController,
  membershipUpdateController,
  membershipsController,
  registrationUpdateController,
  statisticsController,
} from '../controllers/leader.controller.js';

export const leaderRouter = Router();

leaderRouter.use(authenticate, requireClubLeader);

leaderRouter.get('/dashboard', dashboardController);
leaderRouter.get('/statistics', statisticsController);

leaderRouter.get('/clubs', clubsController);
leaderRouter.get('/clubs/:id', clubDetailController);
leaderRouter.patch('/clubs/:id', clubUpdateController);

leaderRouter.get('/events', eventsController);
leaderRouter.post('/events', eventCreateController);
leaderRouter.get('/events/:id', eventDetailController);
leaderRouter.patch('/events/:id', eventUpdateController);
leaderRouter.post('/events/:id/submit', eventSubmitController);
leaderRouter.post('/events/:id/cancel', eventCancelController);
leaderRouter.delete('/events/:id', eventDeleteController);
leaderRouter.get('/events/:id/registrations', eventRegistrationsController);
leaderRouter.get('/events/:id/attendance', eventAttendanceController);

leaderRouter.patch('/registrations/:id', registrationUpdateController);
leaderRouter.patch('/registrations/:id/attendance', attendanceUpdateController);

leaderRouter.get('/memberships', membershipsController);
leaderRouter.patch('/memberships/:id', membershipUpdateController);
