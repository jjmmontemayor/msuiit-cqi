import Link from 'next/link';
import { signOut } from '@/app/login/actions';

// Top right of every page: who is signed in, and how to leave.
export function UserMenu({
  user,
}: {
  user: { fullName: string } | null;
}) {
  if (!user) {
    return (
      <div className="ml-auto text-sm">
        <Link href="/login" className="hover:underline">
          Sign in to edit
        </Link>
      </div>
    );
  }
  return (
    <div className="ml-auto flex items-center gap-4 text-sm">
      <Link href="/account" className="hover:underline">
        {user.fullName}
      </Link>
      <form action={signOut}>
        <button className="text-neutral-500 hover:underline">Sign out</button>
      </form>
    </div>
  );
}
