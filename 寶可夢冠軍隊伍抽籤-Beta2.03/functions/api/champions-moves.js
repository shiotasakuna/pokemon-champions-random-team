import { loadChampionsMoves } from "../../lib/champions-moves.js";

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  try {
    const result = await loadChampionsMoves(url.searchParams.get("pokemon"));
    return Response.json(result, { headers: { "Cache-Control": "public, max-age=21600, stale-while-revalidate=86400" } });
  } catch (error) {
    return Response.json({ ok: false, error: error?.message || "招式資料讀取失敗" }, { status: 502 });
  }
}
