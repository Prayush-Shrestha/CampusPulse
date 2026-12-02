import { prisma } from '../config/prisma.js';
import {
  countByMonth,
  endOfMonth,
  monthKeys,
  monthsAgoStart,
} from '../utils/date.js';

const statusCountMap = <T extends { status: string; _count: { _all: number } }>(
  rows: T[],
): Record<string, number> =>
  Object.fromEntries(rows.map((row) => [row.status, row._count._all]));

export const getDashboard = async () => {
  const now = new Date();
  const trendStart = monthsAgoStart(6, now);
  const trendKeys = monthKeys(6, now);
  const trendEnd = endOfMonth(now);

  const [
    totalUsers,
    totalStudents,
    totalClubs,
    totalEvents,
    upcomingEvents,
    pendingEvents,
    pendingClubs,
    totalRegistrations,
    attendanceRows,
    recentActivities,
    upcomingEventList,
    pendingEventList,
    pendingClubList,
    trendUsers,
    trendEvents,
    trendRegistrations,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: 'STUDENT' } }),
    prisma.club.count(),
    prisma.event.count(),
    prisma.event.count({
      where: {
        startAt: { gte: now },
        status: { in: ['PUBLISHED', 'ONGOING'] },
      },
    }),
    prisma.event.count({
      where: { status: 'DRAFT', submittedAt: { not: null } },
    }),
    prisma.club.count({ where: { status: 'PENDING' } }),
    prisma.eventRegistration.count(),
    prisma.attendance.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.auditLog.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        metadata: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
          },
        },
      },
    }),
    prisma.event.findMany({
      where: {
        startAt: { gte: now },
        status: { in: ['PUBLISHED', 'ONGOING'] },
      },
      take: 5,
      orderBy: { startAt: 'asc' },
      select: {
        id: true,
        title: true,
        category: true,
        status: true,
        startAt: true,
        endAt: true,
        location: true,
        capacity: true,
        club: { select: { name: true } },
        _count: { select: { registrations: true } },
      },
    }),
    prisma.event.findMany({
      where: { status: 'DRAFT', submittedAt: { not: null } },
      take: 5,
      orderBy: { submittedAt: 'asc' },
      select: {
        id: true,
        title: true,
        category: true,
        status: true,
        startAt: true,
        submittedAt: true,
        createdAt: true,
        club: { select: { name: true } },
        createdBy: { select: { firstName: true, lastName: true } },
      },
    }),
    prisma.club.findMany({
      where: { status: 'PENDING' },
      take: 5,
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        name: true,
        category: true,
        status: true,
        createdAt: true,
        createdBy: { select: { firstName: true, lastName: true } },
        _count: { select: { memberships: true } },
      },
    }),
    prisma.user.findMany({
      where: { createdAt: { gte: trendStart, lte: trendEnd } },
      select: { createdAt: true },
    }),
    prisma.event.findMany({
      where: { createdAt: { gte: trendStart, lte: trendEnd } },
      select: { createdAt: true },
    }),
    prisma.eventRegistration.findMany({
      where: { registeredAt: { gte: trendStart, lte: trendEnd } },
      select: { registeredAt: true },
    }),
  ]);

  const attendance = statusCountMap(attendanceRows);
  const attendanceTotal = attendanceRows.reduce(
    (sum, row) => sum + row._count._all,
    0,
  );
  const attended = (attendance.PRESENT ?? 0) + (attendance.LATE ?? 0);

  const userTrend = countByMonth(trendUsers.map((row) => row.createdAt), trendKeys);
  const eventTrend = countByMonth(trendEvents.map((row) => row.createdAt), trendKeys);
  const registrationTrend = countByMonth(
    trendRegistrations.map((row) => row.registeredAt),
    trendKeys,
  );

  return {
    generatedAt: now.toISOString(),
    stats: {
      totalUsers,
      totalStudents,
      totalClubs,
      totalEvents,
      upcomingEvents,
      pendingEventApprovals: pendingEvents,
      pendingClubApprovals: pendingClubs,
      pendingApprovals: pendingEvents + pendingClubs,
      totalRegistrations,
      attendanceRecords: attendanceTotal,
      attendanceRate:
        attendanceTotal > 0 ? (attended / attendanceTotal) * 100 : 0,
    },
    trends: trendKeys.map((month) => ({
      month,
      users: userTrend[month] ?? 0,
      events: eventTrend[month] ?? 0,
      registrations: registrationTrend[month] ?? 0,
    })),
    attendance,
    recentActivities,
    upcomingEvents: upcomingEventList,
    pendingEvents: pendingEventList,
    pendingClubs: pendingClubList,
  };
};
