export const startOfMonth = (value: Date): Date =>
  new Date(value.getFullYear(), value.getMonth(), 1, 0, 0, 0, 0);

export const endOfMonth = (value: Date): Date =>
  new Date(value.getFullYear(), value.getMonth() + 1, 0, 23, 59, 59, 999);

export const startOfDay = (value: Date): Date => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

export const endOfDay = (value: Date): Date => {
  const date = new Date(value);
  date.setHours(23, 59, 59, 999);
  return date;
};

export const monthKey = (value: Date): string =>
  `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}`;

export const monthKeys = (months: number, now = new Date()): string[] => {
  const keys: string[] = [];

  for (let offset = months - 1; offset >= 0; offset -= 1) {
    keys.push(monthKey(new Date(now.getFullYear(), now.getMonth() - offset, 1)));
  }

  return keys;
};

export const monthsAgoStart = (months: number, now = new Date()): Date =>
  startOfMonth(new Date(now.getFullYear(), now.getMonth() - (months - 1), 1));

export const countByMonth = (
  dates: Date[],
  keys: string[],
): Record<string, number> => {
  const counts = Object.fromEntries(keys.map((key) => [key, 0]));

  for (const date of dates) {
    const key = monthKey(date);
    if (key in counts) counts[key] = (counts[key] ?? 0) + 1;
  }

  return counts;
};
