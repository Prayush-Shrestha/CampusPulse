import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { uuidParam } from '../validators/common.js';
import {
  leaderClubUpdateSchema,
  leaderEventCancelSchema,
  leaderEventCreateSchema,
  leaderEventListQuery,
  leaderEventUpdateSchema,
  leaderMembershipListQuery,
  leaderMembershipUpdateSchema,
  leaderRegistrationListQuery,
  leaderRegistrationUpdateSchema,
  leaderAttendanceUpdateSchema,
} from '../validators/leader.validator.js';
import {
  cancelLeaderEvent,
  createLeaderEvent,
  deleteLeaderEvent,
  getLeaderClub,
  getLeaderDashboard,
  getLeaderEvent,
  getLeaderStatistics,
  listLeaderClubs,
  listLeaderEventAttendance,
  listLeaderEventRegistrations,
  listLeaderEvents,
  listLeaderMemberships,
  markLeaderAttendance,
  submitLeaderEvent,
  updateLeaderClub,
  updateLeaderEvent,
  updateLeaderMembership,
  updateLeaderRegistration,
} from '../services/leader.service.js';

export const dashboardController = asyncHandler(async (req, res) => {
  const data = await getLeaderDashboard(req.user!.id);
  return sendSuccess(res, data, 'Club leader dashboard');
});

export const clubsController = asyncHandler(async (req, res) => {
  const data = await listLeaderClubs(req.user!.id);
  return sendSuccess(res, data, 'Your clubs');
});

export const clubDetailController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await getLeaderClub(req.user!.id, id);
  return sendSuccess(res, data, 'Club retrieved');
});

export const clubUpdateController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const input = leaderClubUpdateSchema.parse(req.body);
  const data = await updateLeaderClub(req.user!, id, input, req.ip);
  return sendSuccess(res, data, 'Club updated');
});

export const eventsController = asyncHandler(async (req, res) => {
  const query = leaderEventListQuery.parse(req.query);
  const result = await listLeaderEvents(req.user!.id, query);
  return sendSuccess(res, result.items, 'Events retrieved', 200, result.meta);
});

export const eventCreateController = asyncHandler(async (req, res) => {
  const input = leaderEventCreateSchema.parse(req.body);
  const data = await createLeaderEvent(req.user!, input, req.ip);
  return sendSuccess(res, data, 'Event created as a draft', 201);
});

export const eventDetailController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await getLeaderEvent(req.user!.id, id);
  return sendSuccess(res, data, 'Event retrieved');
});

export const eventUpdateController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const input = leaderEventUpdateSchema.parse(req.body);
  const data = await updateLeaderEvent(req.user!, id, input, req.ip);
  return sendSuccess(res, data, 'Event updated');
});

export const eventSubmitController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await submitLeaderEvent(req.user!, id, req.ip);
  return sendSuccess(res, data, 'Event submitted for approval');
});

export const eventCancelController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const input = leaderEventCancelSchema.parse(req.body ?? {});
  const data = await cancelLeaderEvent(req.user!, id, input.reason, req.ip);
  return sendSuccess(res, data, 'Event cancelled');
});

export const eventDeleteController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  await deleteLeaderEvent(req.user!, id, req.ip);
  return sendSuccess(res, null, 'Event deleted');
});

export const eventRegistrationsController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const query = leaderRegistrationListQuery.parse(req.query);
  const result = await listLeaderEventRegistrations(req.user!.id, id, query);
  return sendSuccess(
    res,
    { event: result.event, items: result.items },
    'Event registrations retrieved',
    200,
    result.meta,
  );
});

export const registrationUpdateController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const input = leaderRegistrationUpdateSchema.parse(req.body);
  const data = await updateLeaderRegistration(req.user!, id, input.status, req.ip);
  return sendSuccess(res, data, 'Registration updated');
});

export const eventAttendanceController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await listLeaderEventAttendance(req.user!.id, id);
  return sendSuccess(res, data, 'Attendance retrieved');
});

export const attendanceUpdateController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const input = leaderAttendanceUpdateSchema.parse(req.body);
  const data = await markLeaderAttendance(
    req.user!,
    id,
    input.status,
    input.notes,
    req.ip,
  );
  return sendSuccess(res, data, 'Attendance recorded');
});

export const membershipsController = asyncHandler(async (req, res) => {
  const query = leaderMembershipListQuery.parse(req.query);
  const result = await listLeaderMemberships(req.user!.id, query);
  return sendSuccess(res, result.items, 'Memberships retrieved', 200, result.meta);
});

export const membershipUpdateController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const input = leaderMembershipUpdateSchema.parse(req.body);
  const data = await updateLeaderMembership(req.user!, id, input.status, req.ip);
  return sendSuccess(res, data, 'Membership updated');
});

export const statisticsController = asyncHandler(async (req, res) => {
  const data = await getLeaderStatistics(req.user!.id);
  return sendSuccess(res, data, 'Club statistics');
});
