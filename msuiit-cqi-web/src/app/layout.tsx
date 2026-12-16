import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { BrandLink } from '@/components/brand-link';
import { UserMenu } from '@/components/user-menu';
import { AppShell, type ShellUser } from '@/components/app-shell';
import { FlashNotice } from '@/components/flash-notice';
import { cookies } from 'next/headers';
import { FLASH_COOKIE } from '@/lib/session';
import { apiFetch, type Program } from '@/lib/api';
import { canManageAnywhere, getMe, isActingAdmin, ROLE_LABEL } from '@/lib/me';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'MSU-IIT PACE',
  description: 'Program Assessment & Continuous Evaluation — CLO to PLO attainment tracking',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const flash = (await cookies()).get(FLASH_COOKIE)?.value ?? null;
  const me = await getMe();
  // Public, so the navigation works for visitors who are not signed in.
  const programs = await apiFetch<Program[]>('/programs').catch(() => []);
  const user: ShellUser | null = me && {
    fullName: me.fullName,
    email: me.email,
    actingAs: me.actingAs,
    roles: me.availableRoles.map((value) => ({ value, label: ROLE_LABEL[value] })),
    actingAdmin: isActingAdmin(me),
    adminHome: me.actingAs === 'ADMIN' || me.actingAs === 'PROGRAM_CHAIR',
    canManage: canManageAnywhere(me),
  };

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
        <AppShell
          programs={programs}
          user={user}
          header={
            <header className="border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-6 px-6 py-4">
                <BrandLink />
                <UserMenu user={user} />
              </div>
            </header>
          }
        >
          {children}
        </AppShell>
        <FlashNotice value={flash} />
      </body>
    </html>
  );
}
