// Fetch the official Japanese Pokédex artwork URL for one Pokémon form.
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const raw = (url.searchParams.get('detail') || '').trim();
  if (!/^\d{1,4}(?:-\d{1,2})?$/.test(raw)) return Response.json({ ok: false }, { status: 400 });
  const [number, form] = raw.split('-');
  const dex = number.padStart(3, '0');
  const detailUrl = `https://zukan.pokemon.co.jp/detail/${dex}${form && Number(form) > 0 ? `-${Number(form)}` : ''}`;
  try {
    const response = await fetch(detailUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!response.ok) return Response.json({ ok: false }, { status: 502 });
    const html = await response.text();
    // The official site may omit the legacy json-data script. Prefer its
    // structured payload when present, then fall back to its embedded artwork URL.
    let image = '';
    const match = html.match(/<script[^>]+id=["']json-data["'][^>]*>([\s\S]*?)<\/script>/i);
    if (match) {
      try {
        const data = JSON.parse(match[1]);
        image = data?.pokemon?.image_m || data?.pokemon?.image_l || '';
      } catch { /* continue with HTML artwork extraction */ }
    }
    if (!image) {
      const artwork = html.match(/(?:https?:)?\/\/zukan\.pokemon\.co\.jp\/zukan-api\/up\/images\/index\/[A-Za-z0-9_-]+\.(?:png|jpe?g|webp)/i);
      if (artwork) image = artwork[0].startsWith('//') ? `https:${artwork[0]}` : artwork[0];
    }
    if (!image) {
      const artwork = html.match(/\/zukan-api\/up\/images\/index\/[A-Za-z0-9_-]+\.(?:png|jpe?g|webp)/i);
      if (artwork) image = `https://zukan.pokemon.co.jp${artwork[0]}`;
    }
    if (!image) return Response.json({ ok: false, error: 'Japanese Pokédex artwork URL not found' }, { status: 404 });
    return Response.json({ ok: true, image, source: detailUrl });
  } catch {
    return Response.json({ ok: false }, { status: 502 });
  }
}
