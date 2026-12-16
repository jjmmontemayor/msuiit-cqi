'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Students filling in a survey get the name without a way into the app.
export function BrandLink() {
  const pathname = usePathname();
  if (pathname.startsWith('/survey/')) {
    return <span className="font-semibold">MSU-IIT PACE</span>;
  }
  return (
    <Link href="/" className="font-semibold hover:underline">
      MSU-IIT PACE
    </Link>
  );
}
