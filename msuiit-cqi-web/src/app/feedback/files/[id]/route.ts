import { API_URL, authHeader } from '@/lib/api';

// Streams an attached file through, using the signed-in user's session; the
// API only serves it to the reporter or an admin.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await fetch(`${API_URL}/feedback/files/${encodeURIComponent(id)}`, {
    cache: 'no-store',
    headers: await authHeader(),
  });
  if (!res.ok || !res.body) return new Response('Not available', { status: res.status || 502 });
  const headers = new Headers();
  for (const h of ['content-type', 'content-disposition', 'content-length']) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  headers.set('X-Content-Type-Options', 'nosniff');
  // Never let an uploaded HTML/SVG file run scripts on this origin.
  headers.set('Content-Security-Policy', "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'");
  return new Response(res.body, { headers });
}
