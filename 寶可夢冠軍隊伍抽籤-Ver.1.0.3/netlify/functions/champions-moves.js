import { loadChampionsMoves } from "../../lib/champions-moves.js";

export default async (request) => {
  const url = new URL(request.url);
  try {
    const result = await loadChampionsMoves(url.searchParams.get("pokemon"));
    return new Response(JSON.stringify(result), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=21600, stale-while-revalidate=86400" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ ok: false, error: error?.message || "招式資料讀取失敗" }), {
      status: 502, headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
};
