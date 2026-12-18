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

// Each section of the navigation has its own colour, on its heading mark and on
// the current page's link. Written out in full for Tailwind.
const TONES = {
  view: {
    mark: 'bg-sky-500',
    active: 'border-sky-500 bg-sky-50 text-sky-900 dark:bg-sky-950/50 dark:text-sky-100',
  },
  manage: {
    mark: 'bg-violet-500',
    active: 'border-violet-500 bg-violet-50 text-violet-900 dark:bg-violet-950/50 dark:text-violet-100',
  },
  setup: {
    mark: 'bg-amber-500',
    active: 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-100',
  },
  account: {
    mark: 'bg-neutral-400',
    active: 'border-neutral-500 bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100',
  },
} as const;

type Tone = keyof typeof TONES;

function Section({
  title,
  tone,
  children,
}: {
  title: string;
  tone: Tone;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-neutral-200 px-2 py-3 dark:border-neutral-800">
      <div className="flex items-center gap-2 px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
        <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${TONES[tone].mark}`} />
        {title}
      </div>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

export function AppShell({
  programs,
  user,
  header,
  children,
}: {
  programs: Program[];
  user: ShellUser | null;
  // The top bar. It sits beside the sidebar, which runs the full height.
  header: React.ReactNode;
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
    return (
      <>
        {header}
        <main className="w-full flex-1 px-6 py-8">{children}</main>
      </>
    );
  }

  const link = (href: string, tone: Tone) =>
    `block rounded-r-md border-l-2 px-2.5 py-1.5 text-sm transition-colors ${
      pathname === href
        ? `font-medium ${TONES[tone].active}`
        : 'border-transparent text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100'
    }`;

  const initials = user.fullName
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .filter((_, i, all) => i === 0 || i === all.length - 1)
    .join('')
    .toUpperCase();

  // The dashboard of the selected program; all programs when none is.
  const dashboardHref = current ? `/programs/${current.id}/dashboard` : '/dashboard';

  const manage = current
    ? [
        { href: `/programs/${current.id}/setup/learning-outcomes`, label: 'Program Learning Outcomes' },
        { href: `/programs/${current.id}/courses`, label: 'Courses' },
        { href: `/programs/${current.id}/setup/cohorts`, label: 'Student Batches' },
      ]
    : [];

  return (
    <div className="flex flex-1">
      {/* A full-height column against the left edge; its contents stay in view
          while the page scrolls. */}
      <div
        className={`shrink-0 border-r border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950 ${
          collapsed ? 'w-12' : 'w-60'
        }`}
      >
      {collapsed ? (
        <div className="sticky top-0 flex justify-center pt-3">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            title="Expand navigation"
            aria-label="Expand navigation"
            aria-expanded={false}
            className="rounded-md p-2 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-neutral-900 dark:hover:text-neutral-100"
          >
            &#9776;
          </button>
        </div>
      ) : (
        <aside className="sticky top-0 flex h-screen flex-col overflow-y-auto">
          <div className="px-3 pb-3 pt-2">
            <div className="flex items-center justify-between pb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                Program
              </span>
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                title="Collapse navigation"
                aria-label="Collapse navigation"
                aria-expanded={true}
                className="rounded-md p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
              >
                &#171;
              </button>
            </div>
            <ProgramPicker
              programs={programs}
              currentCode={current?.code ?? null}
              onSelect={(code) => router.push(code ? `/programs/${code}` : '/')}
            />
          </div>

          <nav aria-label="Main">
            {current && (
              <Section title={`${current.code} views`} tone="view">
                {VIEW_PAGES.map((page) => {
                  const href = `/programs/${current.code}/${page.segment}`;
                  return (
                    <Link key={href} href={href} className={link(href, 'view')}>
                      {page.label}
                    </Link>
                  );
                })}
              </Section>
            )}
            {(user.adminHome || user.actingAdmin) && (
              <Section title="Manage" tone="manage">
                {user.adminHome && (
                  <Link href={dashboardHref} className={link(dashboardHref, 'manage')}>
                    Dashboard
                  </Link>
                )}
                {user.actingAdmin && (
                  <>
                    <Link
                      href="/academic-terms"
                      className={link('/academic-terms', 'manage')}
                    >
                      Academic Terms
                    </Link>
                    <Link href="/users" className={link('/users', 'manage')}>
                      Users
                    </Link>
                  </>
                )}
              </Section>
            )}
            {user.canManage && current && (
              <Section title={`${current.code} setup`} tone="setup">
                {manage.map((item) => (
                  <Link key={item.href} href={item.href} className={link(item.href, 'setup')}>
                    {item.label}
                  </Link>
                ))}
              </Section>
            )}
          </nav>

          <div className="mt-auto space-y-2 border-t border-neutral-200 bg-neutral-50 px-2 py-3 dark:border-neutral-800 dark:bg-neutral-900/50">
            <div className="flex items-center gap-2 px-2">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs font-semibold text-white dark:bg-neutral-100 dark:text-neutral-900"
              >
                {initials}
              </span>
              <div className="min-w-0 text-sm">
                <div className="truncate font-medium">{user.fullName}</div>
                <div className="truncate text-xs text-neutral-500">{user.email}</div>
              </div>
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
                  className="mt-1 w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                >
                  {user.roles.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div>
              <Link href="/account" className={link('/account', 'account')}>
                Profile settings
              </Link>
              <Link href="/feedback" className={link('/feedback', 'account')}>
                Report an issue
              </Link>
              <form action={signOut}>
                <button className="block w-full rounded-r-md border-l-2 border-transparent px-2.5 py-1.5 text-left text-sm text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100">
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </aside>
      )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        {header}
        <main className="flex-1 px-6 py-8">{children}</main>
      </div>
    </div>
  );
}
