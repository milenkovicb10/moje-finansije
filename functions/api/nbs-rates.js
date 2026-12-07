const SOURCE = 'https://kurs.resenje.org/api/v1/rates/today';

export async function onRequestGet() {
  try {
    const upstream = await fetch(SOURCE, { headers: { Accept: 'application/json' } });
    const headers = new Headers({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      'Access-Control-Allow-Origin': '*',
    });
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch {
    return Response.json({ error: 'NBS kurs je trenutno nedostupan.' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
