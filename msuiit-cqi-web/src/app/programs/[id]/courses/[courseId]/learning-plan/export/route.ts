import { NextResponse } from 'next/server';
import { API_URL, authHeader } from '@/lib/api';


// Streams the syllabus / grading-sheet export from the API to the browser.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const offeringId = searchParams.get('offeringId');
  const kind = searchParams.get('kind');
  const format = searchParams.get('format') ?? '';
  if (!offeringId || (kind !== 'syllabus' && kind !== 'grading-sheet')) {
    return NextResponse.json({ error: 'offeringId and kind are required' }, { status: 400 });
  }

  const res = await fetch(
    `${API_URL}/course-offerings/${encodeURIComponent(offeringId)}/export/${kind}?format=${encodeURIComponent(format)}`,
    { cache: 'no-store', headers: await authHeader() },
  );
  if (!res.ok) {
    return NextResponse.json({ error: await res.text() }, { status: res.status });
  }
  return new NextResponse(res.body, {
    headers: {
      'Content-Type': res.headers.get('content-type') ?? 'application/octet-stream',
      'Content-Disposition': res.headers.get('content-disposition') ?? 'attachment',
    },
  });
}
