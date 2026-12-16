import Link from 'next/link';

export default function NoAccessPage() {
  return (
    <div className="max-w-md space-y-2">
      <h1 className="text-2xl font-semibold">No access</h1>
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        Your account does not have permission to open that page. An admin can change your role.
      </p>
      <Link href="/" className="text-sm underline">
        Back to your programs
      </Link>
    </div>
  );
}
