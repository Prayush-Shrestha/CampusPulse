import type { Role } from './types';

export const homeForRole = (role: Role): string => {
  if (role === 'ADMIN' || role === 'SUPER_ADMIN') return '/admin';
  if (role === 'CLUB_ADMIN') return '/leader';
  return '/';
};

export const isAdminRole = (role: Role | undefined): boolean =>
  role === 'ADMIN' || role === 'SUPER_ADMIN';

export const isClubLeader = (role: Role | undefined): boolean =>
  role === 'CLUB_ADMIN';

export const canUseWorkspace = (role: Role | undefined): boolean =>
  role === 'STUDENT' || role === 'CLUB_ADMIN';
