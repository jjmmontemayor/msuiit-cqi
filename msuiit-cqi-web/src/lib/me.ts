import { cookies } from 'next/headers';
import { API_URL, authHeader } from './api';
import { ACTING_ROLE_COOKIE } from './session';

export interface Me {
  id: string;
  email: string;
  fullName: string;
  // The account's own rights, whatever role it is acting as.
  isAdmin: boolean;
  // Still the password given at the first Google sign-in, so none is needed to set a new one.
  passwordIsTemporary?: boolean;
  programRoles: { programId: string; role: string }[];
  // The role chosen in the sidebar, and the ones this account may choose.
  actingAs: Role;
  availableRoles: Role[];
}

export type Role = 'ADMIN' | 'PROGRAM_CHAIR' | 'FACULTY' | 'STAFF' | 'VIEWER';

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Admin',
  PROGRAM_CHAIR: 'Program admin',
  FACULTY: 'Faculty',
  STAFF: 'Staff',
  VIEWER: 'Viewer',
};

const RANK: Record<Role, number> = {
  ADMIN: 4,
  PROGRAM_CHAIR: 3,
  FACULTY: 2,
  STAFF: 1,
  VIEWER: 0,
};

const CHOICES: Role[] = ['ADMIN', 'PROGRAM_CHAIR', 'FACULTY', 'VIEWER'];

type Account = Omit<Me, 'actingAs' | 'availableRoles'>;

function topRank(account: Account): number {
  if (account.isAdmin) return RANK.ADMIN;
  return Math.max(0, ...account.programRoles.map((r) => RANK[r.role as Role] ?? 0));
}

// The signed-in user, or null. Unlike apiFetch it never redirects, so the
// layout can use it on the sign-in and survey pages.
export async function getMe(): Promise<Me | null> {
  const headers = await authHeader();
  if (!headers.Authorization) return null;
  try {
    const res = await fetch(`${API_URL}/auth/me`, { cache: 'no-store', headers });
    if (!res.ok) return null;
    const account = (await res.json()) as Account;
    const top = topRank(account);
    const availableRoles = CHOICES.filter((r) => RANK[r] <= top);
    const chosen = (await cookies()).get(ACTING_ROLE_COOKIE)?.value as Role | undefined;
    const actingAs =
      chosen && availableRoles.includes(chosen)
        ? chosen
        : (availableRoles[0] ?? 'VIEWER');
    return { ...account, availableRoles, actingAs };
  } catch {
    return null;
  }
}

// What the account may do in a program, held down to the role it is acting as.
// Switching role only hides controls: the API still checks every change
// against the account's real roles.
function rankIn(me: Me, programId: string): number {
  const own = me.isAdmin
    ? RANK.ADMIN
    : Math.max(
        0,
        ...me.programRoles
          .filter((r) => r.programId === programId)
          .map((r) => RANK[r.role as Role] ?? 0),
      );
  return Math.min(own, RANK[me.actingAs]);
}

// Whether to show editing controls.
export function canEditProgram(me: Me | null, programId: string): boolean {
  return !!me && rankIn(me, programId) >= RANK.STAFF;
}

// Program-admin changes: course details, CLOs, mappings, PLOs and report
// settings. Beta testing: faculty count too, as on the API.
export function canChairProgram(me: Me | null, programId: string): boolean {
  return !!me && rankIn(me, programId) >= RANK.FACULTY;
}

// Locking CLOs: admins and this program's program admins.
export function canLockClos(me: Me | null, programId: string): boolean {
  return !!me && rankIn(me, programId) >= RANK.PROGRAM_CHAIR;
}

// Managing user accounts.
export function isActingAdmin(me: Me | null): boolean {
  return !!me && me.isAdmin && me.actingAs === 'ADMIN';
}

// Chair-level somewhere, for showing the management links.
export function canManageAnywhere(me: Me | null): boolean {
  if (!me) return false;
  if (RANK[me.actingAs] < RANK.FACULTY) return false;
  return (
    me.isAdmin ||
    me.programRoles.some((r) => r.role === 'PROGRAM_CHAIR' || r.role === 'FACULTY')
  );
}
