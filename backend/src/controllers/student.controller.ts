import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { uuidParam } from '../validators/common.js';
import {
  studentAnnouncementQuery,
  studentAttendanceQuery,
  studentClubListQuery,
  studentEventListQuery,
  studentRegistrationListQuery,
} from '../validators/student.validator.js';
import {
  cancelClubMembership,
  cancelEventRegistration,
  getClubForStudent,
  getEventForStudent,
  getStudentDashboard,
  listAnnouncementsForStudent,
  listClubsForStudent,
  listEventsForStudent,
  listMyAttendance,
  listMyRegistrations,
  registerForEvent,
  requestClubMembership,
} from '../services/student.service.js';

export const dashboardController = asyncHandler(async (req, res) => {
  const data = await getStudentDashboard(req.user!.id);
  return sendSuccess(res, data, 'Student dashboard');
});

export const eventsController = asyncHandler(async (req, res) => {
  const query = studentEventListQuery.parse(req.query);
  const result = await listEventsForStudent(req.user!.id, query);
  return sendSuccess(res, result.items, 'Events retrieved', 200, result.meta);
});

export const eventDetailController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await getEventForStudent(req.user!.id, id);
  return sendSuccess(res, data, 'Event retrieved');
});

export const registerEventController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await registerForEvent(req.user!, id, req.ip);
  return sendSuccess(res, data, 'Event registration submitted', 201);
});

export const cancelEventRegistrationController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await cancelEventRegistration(req.user!, id, req.ip);
  return sendSuccess(res, data, 'Event registration cancelled');
});

export const registrationsController = asyncHandler(async (req, res) => {
  const query = studentRegistrationListQuery.parse(req.query);
  const result = await listMyRegistrations(req.user!.id, query);
  return sendSuccess(res, result.items, 'Registrations retrieved', 200, result.meta);
});

export const clubsController = asyncHandler(async (req, res) => {
  const query = studentClubListQuery.parse(req.query);
  const result = await listClubsForStudent(req.user!.id, query);
  return sendSuccess(res, result.items, 'Clubs retrieved', 200, result.meta);
});

export const clubDetailController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await getClubForStudent(req.user!.id, id);
  return sendSuccess(res, data, 'Club retrieved');
});

export const requestMembershipController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await requestClubMembership(req.user!, id, req.ip);
  return sendSuccess(res, data, 'Membership request submitted', 201);
});

export const cancelMembershipController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await cancelClubMembership(req.user!, id, req.ip);
  return sendSuccess(res, data, 'Membership updated');
});

export const announcementsController = asyncHandler(async (req, res) => {
  const query = studentAnnouncementQuery.parse(req.query);
  const result = await listAnnouncementsForStudent(req.user!.id, query);
  return sendSuccess(res, result.items, 'Announcements retrieved', 200, result.meta);
});

export const attendanceController = asyncHandler(async (req, res) => {
  const query = studentAttendanceQuery.parse(req.query);
  const result = await listMyAttendance(req.user!.id, query.page, query.limit);
  return sendSuccess(res, result, 'Attendance retrieved', 200, result.meta);
});
