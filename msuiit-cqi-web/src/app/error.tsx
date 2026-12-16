'use client'; // Error boundaries must be Client Components

export default function ErrorPage({ unstable_retry }: { unstable_retry: () => void }) {
  return (
    <div className="max-w-md space-y-2">
      <h1 className="text-2xl font-semibold">That didn&rsquo;t work</h1>
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        Nothing was saved. Your account may not have permission for that change, or your sign-in may
        have expired.
      </p>
      <button type="button" onClick={() => unstable_retry()} className="text-sm underline">
        Try again
      </button>
    </div>
  );
}
