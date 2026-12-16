import { NextResponse } from 'next/server';
import { API_URL, authHeader } from '@/lib/api';


// Streams the course CQI report PDF from the API to the browser.
export async function GET(request: Request) {
  const offeringId = new URL(request.url).searchParams.get('offeringId');
  if (!offeringId) {
    return NextResponse.json({ error: 'offeringId is required' }, { status: 400 });
  }

  const res = await fetch(
    `${API_URL}/course-offerings/${encodeURIComponent(offeringId)}/cqi/export?format=pdf`,
    { cache: 'no-store', headers: await authHeader() },
  );
  if (!res.ok) {
    return NextResponse.json({ error: await res.text() }, { status: res.status });
  }
  return new NextResponse(res.body, {
    headers: {
      'Content-Type': res.headers.get('content-type') ?? 'application/pdf',
      'Content-Disposition': res.headers.get('content-disposition') ?? 'attachment',
    },
  });
}
