// Cloudflare Pages Function: GET /api/items
// Reads live content from 神奇寶貝百科「道具列表（Champions）」
// https://wiki.52poke.com/zh-hant/%E9%81%93%E5%85%B7%E5%88%97%E8%A1%A8%EF%BC%88Champions%EF%BC%89

const SOURCE_URL =
  "https://wiki.52poke.com/zh-hant/%E9%81%93%E5%85%B7%E5%88%97%E8%A1%A8%EF%BC%88Champions%EF%BC%89";

function stripHtml(html) {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseChampionsItems(html) {
  const parts = html.split(/<div class="mw-heading mw-heading2">|<h2[^>]*>/);
  const battle_items = [];
  const mega_stones = [];

  const catMap = {
    樹果: "berry",
    對戰影響道具: "battle",
    屬性增強道具: "type_boost",
  };

  for (const part of parts) {
    const titleMatch = part.match(
      /<span[^>]*class="mw-headline"[^>]*id="([^"]+)"[^>]*>([^<]+)<\/span>|<h2[^>]*>([^<]+)<\/h2>|^([^<]+)<\/h2>/
    );
    const title = (
      titleMatch?.[2] ||
      titleMatch?.[3] ||
      titleMatch?.[4] ||
      ""
    ).trim();

    if (title !== "超級石" && !(title in catMap)) continue;

    const rowRe = /<tr[^>]*>([\s\S]*?)<\/tr>/g;
    let rm;
    while ((rm = rowRe.exec(part)) !== null) {
      const tds = [];
      const tdRe = /<td[^>]*>([\s\S]*?)<\/td>/g;
      let tm;
      while ((tm = tdRe.exec(rm[1])) !== null) tds.push(tm[1]);
      if (tds.length < 5) continue;

      const name = stripHtml(tds[1]);
      const ja = stripHtml(tds[2]);
      const en = stripHtml(tds[3]);
      const desc = stripHtml(tds[4]);
      if (!name) continue;

      if (title === "超級石") {
        const ownerMatch = desc.match(/能讓(.+?)超級進化/);
        mega_stones.push({
          name,
          ja,
          en,
          category: "mega_stone",
          category_name: "超級石",
          owner_name: ownerMatch ? ownerMatch[1].trim() : "",
          desc,
        });
      } else {
        battle_items.push({
          name,
          ja,
          en,
          category: catMap[title],
          category_name: title,
          desc,
        });
      }
    }
  }

  return { battle_items, mega_stones };
}

export async function onRequestGet() {
  try {
    const res = await fetch(SOURCE_URL, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; PokemonChampionsDrafter/1.0.1)",
        "Accept-Language": "zh-TW,zh;q=0.9",
      },
      redirect: "follow",
    });
    if (!res.ok) {
      return new Response(
        JSON.stringify({ ok: false, error: `Upstream HTTP ${res.status}` }),
        { status: 502, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }
    const html = await res.text();
    const { battle_items, mega_stones } = parseChampionsItems(html);
    if (battle_items.length === 0) {
      return new Response(
        JSON.stringify({ ok: false, error: "Could not parse Champions items" }),
        { status: 502, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }
    return new Response(
      JSON.stringify({
        ok: true,
        source: SOURCE_URL,
        fetchedAt: new Date().toISOString(),
        counts: { battle_total: battle_items.length, mega_stone: mega_stones.length },
        battle_items,
        mega_stones,
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "public, s-maxage=43200, stale-while-revalidate=604800",
        },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: String(err?.message || err) }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }
}
