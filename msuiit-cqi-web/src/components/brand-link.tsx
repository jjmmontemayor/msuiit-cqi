'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Students filling in a survey get the name without a way into the app.
export function BrandLink() {
  const pathname = usePathname();
  return (
    <div>
      {pathname.startsWith('/survey/') ? (
        <span className="font-semibold">MSU-IIT PACE</span>
      ) : (
        <Link href="/" className="font-semibold hover:underline">
          MSU-IIT PACE
        </Link>
      )}
      <p className="text-xs text-neutral-500">
        Program Assessment &amp; Continuous Evaluation
      </p>
    </div>
  );
}
