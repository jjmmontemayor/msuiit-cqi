import { NextResponse } from 'next/server';
import { API_URL, authHeader } from '@/lib/api';


// Streams the program CQI report PDF from the API to the browser.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const query = new URLSearchParams({
    startYear: searchParams.get('startYear') ?? '',
    endYear: searchParams.get('endYear') ?? '',
  });

  const headers = await authHeader();

  // The page URL carries the program code; the API wants its id.
  const program = await fetch(`${API_URL}/programs/${encodeURIComponent(id)}`, {
    cache: 'no-store',
    headers,
  });
  if (!program.ok) {
    return NextResponse.json({ error: await program.text() }, { status: program.status });
  }
  const { id: programId } = (await program.json()) as { id: string };

  const res = await fetch(`${API_URL}/programs/${programId}/cqi/export?${query}`, {
    cache: 'no-store',
    headers,
  });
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
