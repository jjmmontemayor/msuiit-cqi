'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore, useTransition } from 'react';
import type { Program } from '@/lib/api';
import { signOut } from '@/app/login/actions';
import { ProgramPicker } from './program-picker';
import { setActingRole } from './sidebar-actions';

export interface ShellUser {
  fullName: string;
  email: string;
  actingAs: string;
  roles: { value: string; label: string }[];
  actingAdmin: boolean;
  // Admin or program admin; not faculty, even where faculty can manage.
  adminHome: boolean;
  // Chair-level or above in the program being viewed, or anywhere if none is.
  canManage: boolean;
}

const VIEW_PAGES = [
  { segment: 'mappings', label: 'CLO-PLO Mapping' },
  { segment: 'clo-pi-mapping', label: 'CLO-PI Mapping' },
  { segment: 'clo-attainments', label: 'CLO Attainments' },
  { segment: 'plo-attainments', label: 'PLO Attainments' },
  { segment: 'evaluations', label: 'Evaluations' },
  { segment: 'cqi', label: 'CQI Report' },
];

// Pages that are not part of the app proper: no navigation around them.
const BARE = ['/login', '/survey/'];

export function AppShell({
  programs,
  user,
  children,
}: {
  programs: Program[];
  user: ShellUser | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [pending, startTransition] = useTransition();
  // The last program looked at, so pages outside a program keep it selected.
  const lastCode = useSyncExternalStore(
    () => () => {},
    () => localStorage.getItem('pace_program'),
    () => null,
  );

  const ref = pathname.match(/^\/(?:admin\/)?programs\/([^/]+)/)?.[1] ?? null;
  const fromPath = programs.find((p) => p.code === ref || p.id === ref) ?? null;
  // On the home page All Programs is the choice, so no program is current.
  const current =
    fromPath ?? (pathname === '/' ? null : programs.find((p) => p.code === lastCode) ?? null);
  const pathCode = fromPath?.code ?? null;

  useEffect(() => {
    if (pathCode) localStorage.setItem('pace_program', pathCode);
  }, [pathCode]);

  if (!user || BARE.some((p) => pathname === p.replace(/\/$/, '') || pathname.startsWith(p))) {
    return <main className="w-full flex-1 px-6 py-8">{children}</main>;
  }

  const link = (href: string) =>
    `block rounded-md px-2 py-1.5 text-sm ${
      pathname === href
        ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
        : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900'
    }`;
  const heading =
    'px-2 pt-2 text-xs font-semibold uppercase tracking-wide text-neutral-400';

  // The dashboard of the selected program; all programs when none is.
  const dashboardHref = current ? `/admin/programs/${current.id}/dashboard` : '/admin';

  const manage = current
    ? [
        { href: `/admin/programs/${current.id}/settings/learning-outcomes`, label: 'Program Learning Outcomes' },
        { href: `/admin/programs/${current.id}/courses`, label: 'Courses' },
        { href: `/admin/programs/${current.id}/settings/cohorts`, label: 'Student Batches' },
      ]
    : [];

  return (
    <div className="flex flex-1 items-start gap-6 px-6 py-8">
      {collapsed ? (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Expand navigation"
          aria-label="Expand navigation"
          className="h-fit shrink-0 rounded-md border border-neutral-200 p-2 text-neutral-500 hover:bg-neutral-100 dark:border-neutral-800 dark:hover:bg-neutral-900"
        >
          &#9776;
        </button>
      ) : (
        <aside className="sticky top-4 flex max-h-[calc(100vh-2rem)] w-56 shrink-0 flex-col gap-3 overflow-y-auto">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
              Navigation
            </span>
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              title="Collapse navigation"
              aria-label="Collapse navigation"
              className="rounded-md p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
            >
              &#171;
            </button>
          </div>

          <div>
            <label className="text-xs text-neutral-500">
              Program
            </label>
            <ProgramPicker
              programs={programs}
              currentCode={current?.code ?? null}
              onSelect={(code) => router.push(code ? `/programs/${code}` : '/')}
            />
          </div>

          <nav className="space-y-0.5">
            {current && (
              <>
                <div className={heading}>{current.code}</div>
                {VIEW_PAGES.map((page) => {
                  const href = `/programs/${current.code}/${page.segment}`;
                  return (
                    <Link key={href} href={href} className={link(href)}>
                      {page.label}
                    </Link>
                  );
                })}
              </>
            )}
            {(user?.adminHome || user?.actingAdmin) && (
              <>
                <div className={heading}>Manage</div>
                {user.adminHome && (
                  <Link href={dashboardHref} className={link(dashboardHref)}>
                    Dashboard
                  </Link>
                )}
                {user.actingAdmin && (
                  <>
                    <Link href="/admin/academic-terms" className={link('/admin/academic-terms')}>
                      Academic Terms
                    </Link>
                    <Link href="/users" className={link('/users')}>
                      Users
                    </Link>
                  </>
                )}
              </>
            )}
            {user?.canManage && current && (
              <>
                <div className={heading}>{current.code} setup</div>
                {manage.map((item) => (
                  <Link key={item.href} href={item.href} className={link(item.href)}>
                    {item.label}
                  </Link>
                ))}
              </>
            )}
          </nav>

          {user && (<div className="mt-auto space-y-2 border-t border-neutral-200 pt-3 dark:border-neutral-800">
            {user && (
              <>
                <div className="px-2 text-sm">
                  <div className="truncate font-medium">{user.fullName}</div>
                  <div className="truncate text-xs text-neutral-500">{user.email}</div>
                </div>
                {user.roles.length > 1 && (
                  <label className="block px-2 text-xs text-neutral-500">
                    Acting as
                    <select
                      value={user.actingAs}
                      disabled={pending}
                      onChange={(e) =>
                        startTransition(async () => {
                          await setActingRole(e.target.value);
                          router.refresh();
                        })
                      }
                      className="mt-1 w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                    >
                      {user.roles.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <Link href="/account" className={link('/account')}>
                  Profile settings
                </Link>
                <form action={signOut}>
                  <button className="block w-full rounded-md px-2 py-1.5 text-left text-sm text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900">
                    Sign out
                  </button>
                </form>
              </>
            )}
          </div>)}
        </aside>
      )}
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
