// Cloudflare Pages Function: GET /api/serebii-item-image?name=leftovers
// Resolve Serebii's current Scarlet/Violet item sprite and proxy the PNG.
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const slug = (url.searchParams.get("name") || "").toLowerCase();
  if (!/^[a-z0-9.-]{1,80}$/.test(slug)) {
    return new Response("Invalid item name", { status: 400 });
  }
  const headers = {
    "User-Agent": "Mozilla/5.0 (compatible; PokemonChampionsDrafter/1.0.1)",
    "Accept": "text/html,image/avif,image/webp,image/apng,*/*",
  };
  try {
    const page = await fetch(`https://www.serebii.net/itemdex/${slug}.shtml`, { headers, redirect: "follow" });
    let imageUrl = "";
    if (page.ok) {
      const html = await page.text();
      const match = html.match(/(?:https?:)?\/\/www\.serebii\.net\/itemdex\/sprites\/(?:sv\/)?[A-Za-z0-9_.-]+\.png|\/itemdex\/sprites\/(?:sv\/)?[A-Za-z0-9_.-]+\.png/i);
      if (match) imageUrl = match[0].startsWith("//") ? `https:${match[0]}` :
        match[0].startsWith("/") ? `https://www.serebii.net${match[0]}` : match[0];
    }
    if (!imageUrl) imageUrl = `https://www.serebii.net/itemdex/sprites/sv/${slug}.png`;
    const imageResponse = await fetch(imageUrl, { headers, redirect: "follow" });
    const contentType = imageResponse.headers.get("content-type") || "";
    if (!imageResponse.ok || !contentType.includes("image")) {
      return new Response("Item image not found", { status: 404 });
    }
    return new Response(imageResponse.body, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=604800",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (error) {
    return new Response("Unable to load item image", { status: 502 });
  }
}
