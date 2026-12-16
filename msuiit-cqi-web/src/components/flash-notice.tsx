'use client';

import { useEffect, useState } from 'react';
import { FLASH_COOKIE } from '@/lib/session';

const SHOWN_FOR = 3000;

// A short "Saved" / "Added" / "Deleted" notice after a change. `value` is the
// message and when it happened ("Saved:1700000000000"), so two saves in a row
// each show.
export function FlashNotice({ value }: { value: string | null }) {
  const [shown, setShown] = useState(value);
  const [dismissed, setDismissed] = useState<string | null>(null);
  // Kept here because the cookie is cleared at once and the next render
  // passes nothing.
  if (value && value !== shown) setShown(value);

  useEffect(() => {
    if (!shown) return;
    document.cookie = `${FLASH_COOKIE}=; Max-Age=0; path=/`;
    const timer = setTimeout(() => setDismissed(shown), SHOWN_FOR);
    return () => clearTimeout(timer);
  }, [shown]);

  // The live region stays mounted so screen readers announce new messages.
  return (
    <div role="status" className="pointer-events-none fixed bottom-4 right-4 z-50">
      {shown && shown !== dismissed && (
        <div className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white shadow-lg">
          {shown.split(':')[0]}
        </div>
      )}
    </div>
  );
}
