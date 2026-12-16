export const dynamic = 'force-dynamic';

// The navigation lives in the root layout so it is the same everywhere.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
