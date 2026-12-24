exports.handler = async (event) => {
  const raw = (event.queryStringParameters?.detail || '').trim();
  if (!/^\d{1,4}(?:-\d{1,2})?$/.test(raw)) return { statusCode: 400, body: JSON.stringify({ ok: false }) };
  const [number, form] = raw.split('-');
  const dex = number.padStart(3, '0');
  const url = `https://zukan.pokemon.co.jp/detail/${dex}${form && Number(form) > 0 ? `-${Number(form)}` : ''}`;
  try {
    const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!response.ok) return { statusCode: 502, body: JSON.stringify({ ok: false }) };
    const html = await response.text();
    const match = html.match(/<script[^>]+id=["']json-data["'][^>]*>([\s\S]*?)<\/script>/i);
    if (!match) return { statusCode: 404, body: JSON.stringify({ ok: false }) };
    const data = JSON.parse(match[1]);
    const image = data?.pokemon?.image_m || data?.pokemon?.image_l || '';
    return { statusCode: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=86400' }, body: JSON.stringify({ ok: Boolean(image), image }) };
  } catch {
    return { statusCode: 502, body: JSON.stringify({ ok: false }) };
  }
};
