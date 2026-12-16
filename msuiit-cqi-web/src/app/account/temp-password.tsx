'use client';

import { useEffect, useState } from 'react';
import { dismissTempPassword } from './actions';

// Shown once, right after a first Google sign-in.
export function TempPassword({ password }: { password: string }) {
  const [shown] = useState(password);
  useEffect(() => {
    void dismissTempPassword();
  }, []);
  return (
    <div className="space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
      <p className="font-medium">Your account was created.</p>
      <p>
        To sign in with your email and password as well as Google, use this
        temporary password, then change it below. It is shown only once.
      </p>
      <code className="block select-all rounded bg-white px-2 py-1 text-base dark:bg-neutral-900">
        {shown}
      </code>
    </div>
  );
}
