"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

const PAGES: Record<string, string> = {
  mappings: "mappings",
  "clo-pi-mapping": "clo-pi-mapping",
  "clo-attainments": "clo-attainments",
  courses: "courses",
};

// "← BSCS" goes back to the page the course was opened from. Those pages add
// ?from=<page> to their course links; it is remembered for this browser tab so
// moving around inside the course page doesn't lose it. Defaults to Courses.
export function BackLink({
  programCode,
  courseId,
  className,
}: {
  programCode: string;
  courseId: string;
  className: string;
}) {
  const fromParam = useSearchParams().get("from");
  const key = `courseBack:${courseId}`;
  // Read the remembered page after hydration (null on the server).
  const stored = useSyncExternalStore(
    () => () => {},
    () => sessionStorage.getItem(key),
    () => null,
  );

  useEffect(() => {
    if (fromParam && PAGES[fromParam]) sessionStorage.setItem(key, fromParam);
  }, [fromParam, key]);

  const from = fromParam && PAGES[fromParam] ? fromParam : stored;
  const page = (from && PAGES[from]) || "courses";

  return (
    <Link href={`/programs/${programCode}/${page}`} className={className}>
      &larr; {programCode}
    </Link>
  );
}
