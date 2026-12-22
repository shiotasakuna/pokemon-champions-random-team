// Cloudflare Pages Function: GET /api/pokedex  or  GET /api/pokedex?detail=0025
// Reads live content from 台灣寶可夢官方網站 (https://tw.portal-pokemon.com/play/pokedex/)

const TW_BASE = "https://tw.portal-pokemon.com";

function extractJsonValue(source, keyToken) {
  const idx = source.indexOf(keyToken);
  if (idx === -1) return null;
  const start = idx + keyToken.length;
  const open = source[start];
  const close = open === "[" ? "]" : open === "{" ? "}" : null;
  if (!close) return null;

  let depth = 0;
  let inString = false;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (ch === "\\" && i + 1 < source.length) {
      const nxt = source[i + 1];
      if (nxt === '"') {
        inString = !inString;
        i++;
        continue;
      }
      if (nxt === "\\") {
        // Inside RSC string, \\" represents an escaped quote inside a JSON string value
        if (inString && source[i + 2] === '"') {
          i += 2;
          continue;
        }
        i++;
        continue;
      }
      i++;
      continue;
    }
    if (!inString) {
      if (ch === open) depth++;
      else if (ch === close) {
        depth--;
        if (depth === 0) {
          const raw = source.slice(start, i + 1);
          // Unescape the Next.js RSC string slice exactly using JSON.parse
          const unescaped = JSON.parse(`"${raw}"`);
          return JSON.parse(unescaped);
        }
      }
    }
  }
  return null;
}

function parseDetailHtml(html) {
  // Inside Next.js RSC payload: \"pokemon\":{\"zukan_id\":...},\"weak\":[...],\"pokemonAbility\":[...],\"maxStatus\":15
  const pokemon = extractJsonValue(html, '\\"pokemon\\":');
  if (!pokemon) return null;
  const weak = extractJsonValue(html, '\\"weak\\":') || [];
  const abilities = extractJsonValue(html, '\\"pokemonAbility\\":') || [];
  const maxMatch = html.match(/\\"maxStatus\\":(\d+)/);
  return {
    pokemon,
    weak,
    abilities,
    maxStatus: maxMatch ? Number(maxMatch[1]) : 15,
  };
}

function jsonResponse(body, status = 200, maxAge = 3600) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge * 6}`,
    },
  });
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const detail = url.searchParams.get("detail");

  try {
    if (detail) {
      if (!/^\d{4}(?:_\d+)?$/.test(detail)) {
        return jsonResponse({ ok: false, error: "Invalid detail ID" }, 400, 60);
      }
      const target = `${TW_BASE}/pokedex/${detail}/`;
      const res = await fetch(target, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; PokemonChampionsDrafter/1.0)",
          "Accept-Language": "zh-TW,zh;q=0.9",
        },
        redirect: "follow",
      });
      if (!res.ok) {
        return jsonResponse({ ok: false, error: `Upstream HTTP ${res.status}` }, 502, 60);
      }
      const html = await res.text();
      const parsed = parseDetailHtml(html);
      if (!parsed) {
        return jsonResponse({ ok: false, error: "Could not parse Pokémon detail" }, 502, 60);
      }
      return jsonResponse({
        ok: true,
        source: `${TW_BASE}/play/pokedex/${detail}`,
        fetchedAt: new Date().toISOString(),
        ...parsed,
      }, 200, 86400);
    }

    const res = await fetch(`${TW_BASE}/pokedex/`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; PokemonChampionsDrafter/1.0)",
        "Accept-Language": "zh-TW,zh;q=0.9",
      },
      redirect: "follow",
    });
    if (!res.ok) {
      return jsonResponse({ ok: false, error: `Upstream HTTP ${res.status}` }, 502, 60);
    }
    const html = await res.text();
    const pokemons = extractJsonValue(html, '\\"initialPokemons\\":');
    if (!Array.isArray(pokemons)) {
      return jsonResponse({ ok: false, error: "Could not parse initialPokemons" }, 502, 60);
    }
    return jsonResponse({
      ok: true,
      source: `${TW_BASE}/play/pokedex/`,
      fetchedAt: new Date().toISOString(),
      count: pokemons.length,
      pokemons,
    }, 200, 21600);
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err?.message || err) }, 500, 30);
  }
}
