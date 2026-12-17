import { NextResponse } from 'next/server';
import { API_URL, authHeader } from '@/lib/api';

// The live dashboard panel polls this; the API only answers admins.
export async function GET() {
  const res = await fetch(`${API_URL}/programs/setup-stats`, {
    cache: 'no-store',
    headers: await authHeader(),
  });
  if (!res.ok) {
    return NextResponse.json({ error: 'unavailable' }, { status: res.status });
  }
  return NextResponse.json(await res.json(), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
