import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { buildPaginationMeta } from '../utils/pagination.js';
import {
  analyticsQuery,
  clubStatusSchema,
  eventRegistrationsQuery,
  eventStatusSchema,
  eventUpdateSchema,
  listClubsQuery,
  listEventsQuery,
  listUsersQuery,
  rejectionSchema,
  reportQuery,
  reportTypeParam,
  updateUserRoleSchema,
  updateUserStatusSchema,
} from '../validators/admin.validator.js';
import { uuidParam } from '../validators/common.js';
import { getAnalytics } from '../services/admin-analytics.service.js';
import {
  approveClub,
  deleteClub,
  getClubDetail,
  listClubs,
  rejectClub,
  updateClubStatus,
} from '../services/admin-clubs.service.js';
import { getDashboard } from '../services/admin-dashboard.service.js';
import {
  approveEvent,
  deleteEvent,
  getEventDetail,
  getEventRegistrations,
  listEvents,
  rejectEvent,
  updateEvent,
  updateEventStatus,
} from '../services/admin-events.service.js';
import {
  getUserDetail,
  listUsers,
  updateUserRole,
  updateUserStatus,
} from '../services/admin-users.service.js';
import { generateReport, reportToCsv } from '../services/report.service.js';

const ip = (req: { ip?: string }) => req.ip;

export const dashboardController = asyncHandler(async (_req, res) => {
  const data = await getDashboard();
  return sendSuccess(res, data, 'Admin dashboard statistics');
});

export const usersController = asyncHandler(async (req, res) => {
  const query = listUsersQuery.parse(req.query);
  const result = await listUsers(query);
  return sendSuccess(res, result.items, 'Users retrieved', 200, result.meta);
});

export const userDetailController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await getUserDetail(id);
  return sendSuccess(res, data, 'User retrieved');
});

export const userStatusController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const input = updateUserStatusSchema.parse(req.body);
  const data = await updateUserStatus(req.user!, id, input, ip(req));
  return sendSuccess(res, data, 'User status updated');
});

export const userRoleController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const input = updateUserRoleSchema.parse(req.body);
  const data = await updateUserRole(req.user!, id, input, ip(req));
  return sendSuccess(res, data, 'User role updated');
});

export const eventsController = asyncHandler(async (req, res) => {
  const query = listEventsQuery.parse(req.query);
  const result = await listEvents(query);
  return sendSuccess(res, result.items, 'Events retrieved', 200, result.meta);
});

export const eventDetailController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await getEventDetail(id);
  return sendSuccess(res, data, 'Event retrieved');
});

export const eventUpdateController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const input = eventUpdateSchema.parse(req.body);
  const data = await updateEvent(req.user!, id, input, ip(req));
  return sendSuccess(res, data, 'Event updated');
});

export const eventApproveController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await approveEvent(req.user!, id, ip(req));
  return sendSuccess(res, data, 'Event approved');
});

export const eventRejectController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const input = rejectionSchema.parse(req.body);
  const data = await rejectEvent(req.user!, id, input, ip(req));
  return sendSuccess(res, data, 'Event rejected');
});

export const eventStatusController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const input = eventStatusSchema.parse(req.body);
  const data = await updateEventStatus(req.user!, id, input, ip(req));
  return sendSuccess(res, data, 'Event status updated');
});

export const eventDeleteController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  await deleteEvent(req.user!, id, ip(req));
  return sendSuccess(res, null, 'Event deleted');
});

export const eventRegistrationsController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const query = eventRegistrationsQuery.parse(req.query);
  const result = await getEventRegistrations(id, query);
  return sendSuccess(
    res,
    { event: result.event, items: result.items },
    'Event registrations retrieved',
    200,
    result.meta,
  );
});

export const clubsController = asyncHandler(async (req, res) => {
  const query = listClubsQuery.parse(req.query);
  const result = await listClubs(query);
  return sendSuccess(res, result.items, 'Clubs retrieved', 200, result.meta);
});

export const clubDetailController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await getClubDetail(id);
  return sendSuccess(res, data, 'Club retrieved');
});

export const clubApproveController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const data = await approveClub(req.user!, id, ip(req));
  return sendSuccess(res, data, 'Club approved');
});

export const clubRejectController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const input = rejectionSchema.parse(req.body);
  const data = await rejectClub(req.user!, id, input, ip(req));
  return sendSuccess(res, data, 'Club rejected');
});

export const clubStatusController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  const input = clubStatusSchema.parse(req.body);
  const data = await updateClubStatus(req.user!, id, input, ip(req));
  return sendSuccess(res, data, 'Club status updated');
});

export const clubDeleteController = asyncHandler(async (req, res) => {
  const id = uuidParam.parse(req.params.id);
  await deleteClub(req.user!, id, ip(req));
  return sendSuccess(res, null, 'Club deleted');
});

export const analyticsController = asyncHandler(async (req, res) => {
  const query = analyticsQuery.parse(req.query);
  const data = await getAnalytics(query.months);
  return sendSuccess(res, data, 'Analytics retrieved');
});

export const reportController = asyncHandler(async (req, res) => {
  const type = reportTypeParam.parse(req.params.type);
  const query = reportQuery.parse(req.query);
  const report = await generateReport(type, query, {
    page: query.page,
    limit: query.limit,
  });

  if (query.format === 'csv') {
    const filename = `campuspulse-${type}-report-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(reportToCsv(report));
  }

  return sendSuccess(
    res,
    { type: report.type, columns: report.columns, rows: report.rows },
    'Report generated',
    200,
    buildPaginationMeta(query.page, query.limit, report.total),
  );
});
