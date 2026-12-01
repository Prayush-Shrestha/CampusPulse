import { prisma } from '../config/prisma.js';
import {
  countByMonth,
  endOfMonth,
  monthKeys,
  monthsAgoStart,
} from '../utils/date.js';

const statusMap = <T extends { status: string; _count: { _all: number } }>(
  rows: T[],
): Record<string, number> =>
  Object.fromEntries(rows.map((row) => [row.status, row._count._all]));

export const getAnalytics = async (months: number) => {
  const now = new Date();
  const from = monthsAgoStart(months, now);
  const to = endOfMonth(now);
  const keys = monthKeys(months, now);
  const range = { gte: from, lte: to };

  const [
    users,
    events,
    registrations,
    attendanceRows,
    attendanceTotalBefore,
    totalUsersBeforeRange,
    confirmedByEvent,
    clubs,
    registrationStatusRows,
    eventStatusRows,
    totalUsers,
    totalStudents,
    totalClubs,
    totalEvents,
  ] = await Promise.all([
    prisma.user.findMany({ where: { createdAt: range }, select: { createdAt: true } }),
    prisma.event.findMany({ where: { createdAt: range }, select: { createdAt: true } }),
    prisma.eventRegistration.findMany({
      where: { registeredAt: range },
      select: { registeredAt: true },
    }),
    prisma.attendance.groupBy({
      by: ['status'],
      where: { createdAt: range },
      _count: { _all: true },
    }),
    prisma.attendance.count({
      where: {
        createdAt: { lt: from },
        status: { in: ['PRESENT', 'LATE'] },
      },
    }),
    prisma.user.count({ where: { createdAt: { lt: from } } }),
    prisma.eventRegistration.groupBy({
      by: ['eventId'],
      where: { status: 'CONFIRMED', registeredAt: range },
      _count: { _all: true },
    }),
    prisma.club.findMany({
      where: { status: 'ACTIVE' },
      select: {
        id: true,
        name: true,
        category: true,
        createdAt: true,
        _count: {
          select: {
            memberships: { where: { status: 'ACTIVE' } },
            events: true,
          },
        },
      },
    }),
    prisma.eventRegistration.groupBy({
      by: ['status'],
      where: { registeredAt: range },
      _count: { _all: true },
    }),
    prisma.event.groupBy({
      by: ['status'],
      where: { createdAt: range },
      _count: { _all: true },
    }),
    prisma.user.count(),
    prisma.user.count({ where: { role: 'STUDENT' } }),
    prisma.club.count(),
    prisma.event.count(),
  ]);

  const eventIds = confirmedByEvent.map((row) => row.eventId);
  const popularEventDetails = await prisma.event.findMany({
    where: { id: { in: eventIds } },
    select: {
      id: true,
      title: true,
      category: true,
      status: true,
      startAt: true,
      capacity: true,
      club: { select: { name: true } },
    },
  });
  const eventDetailMap = new Map(popularEventDetails.map((event) => [event.id, event]));

  const popularEvents = confirmedByEvent
    .map((row) => {
      const event = eventDetailMap.get(row.eventId);
      return event
        ? {
            ...event,
            registrations: row._count._all,
            capacityUsed:
              event.capacity && event.capacity > 0
                ? (row._count._all / event.capacity) * 100
                : null,
          }
        : null;
    })
    .filter((event): event is NonNullable<typeof event> => event !== null)
    .sort((a, b) => b.registrations - a.registrations)
    .slice(0, 8);

  const activeClubs = clubs
    .map((club) => ({
      id: club.id,
      name: club.name,
      category: club.category,
      activeMembers: club._count.memberships,
      events: club._count.events,
    }))
    .sort(
      (a, b) =>
        b.activeMembers - a.activeMembers || b.events - a.events,
    )
    .slice(0, 8);

  const userMonthly = countByMonth(users.map((row) => row.createdAt), keys);
  const eventMonthly = countByMonth(events.map((row) => row.createdAt), keys);
  const registrationMonthly = countByMonth(
    registrations.map((row) => row.registeredAt),
    keys,
  );

  let runningUsers = totalUsersBeforeRange;
  const userGrowth = keys.map((month) => {
    runningUsers += userMonthly[month] ?? 0;
    return { month, total: runningUsers };
  });

  const attendance = statusMap(attendanceRows);
  const attendanceInRange = attendanceRows.reduce(
    (sum, row) => sum + row._count._all,
    0,
  );
  const attended =
    (attendance.PRESENT ?? 0) + (attendance.LATE ?? 0);

  return {
    range: {
      from: from.toISOString(),
      to: to.toISOString(),
      months,
    },
    summary: {
      totalUsers,
      totalStudents,
      totalClubs,
      totalEvents,
      totalRegistrations: registrations.length,
      attendanceRate:
        attendanceInRange > 0 ? (attended / attendanceInRange) * 100 : 0,
    },
    monthlyEvents: keys.map((month) => ({
      month,
      count: eventMonthly[month] ?? 0,
    })),
    monthlyUsers: keys.map((month) => ({
      month,
      count: userMonthly[month] ?? 0,
    })),
    monthlyRegistrations: keys.map((month) => ({
      month,
      count: registrationMonthly[month] ?? 0,
    })),
    userGrowth,
    registrationStatus: registrationStatusRows.map((row) => ({
      status: row.status,
      count: row._count._all,
    })),
    eventStatus: eventStatusRows.map((row) => ({
      status: row.status,
      count: row._count._all,
    })),
    attendance: {
      counts: attendance,
      total: attendanceInRange,
      attended,
      priorAttended: attendanceTotalBefore,
      rate: attendanceInRange > 0 ? (attended / attendanceInRange) * 100 : 0,
    },
    popularEvents,
    activeClubs,
  };
};
