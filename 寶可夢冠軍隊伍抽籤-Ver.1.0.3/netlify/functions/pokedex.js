// Netlify Function: GET /.netlify/functions/pokedex  or  ?detail=0025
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
          const unescaped = JSON.parse(`"${raw}"`);
          return JSON.parse(unescaped);
        }
      }
    }
  }
  return null;
}

function parseDetailHtml(html) {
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

exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
  };
  const detail = event.queryStringParameters?.detail;

  try {
    if (detail) {
      if (!/^\d{4}(?:_\d+)?$/.test(detail)) {
        return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: "Invalid detail ID" }) };
      }
      const res = await fetch(`${TW_BASE}/pokedex/${detail}/`, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; PokemonChampionsDrafter/1.0)",
          "Accept-Language": "zh-TW,zh;q=0.9",
        },
        redirect: "follow",
      });
      if (!res.ok) {
        return { statusCode: 502, headers, body: JSON.stringify({ ok: false, error: `Upstream HTTP ${res.status}` }) };
      }
      const html = await res.text();
      const parsed = parseDetailHtml(html);
      if (!parsed) {
        return { statusCode: 502, headers, body: JSON.stringify({ ok: false, error: "Could not parse Pokémon detail" }) };
      }
      return {
        statusCode: 200,
        headers: { ...headers, "Cache-Control": "public, s-maxage=86400" },
        body: JSON.stringify({ ok: true, source: `${TW_BASE}/play/pokedex/${detail}`, fetchedAt: new Date().toISOString(), ...parsed }),
      };
    }

    const res = await fetch(`${TW_BASE}/pokedex/`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; PokemonChampionsDrafter/1.0)",
        "Accept-Language": "zh-TW,zh;q=0.9",
      },
      redirect: "follow",
    });
    if (!res.ok) {
      return { statusCode: 502, headers, body: JSON.stringify({ ok: false, error: `Upstream HTTP ${res.status}` }) };
    }
    const html = await res.text();
    const pokemons = extractJsonValue(html, '\\"initialPokemons\\":');
    if (!Array.isArray(pokemons)) {
      return { statusCode: 502, headers, body: JSON.stringify({ ok: false, error: "Could not parse initialPokemons" }) };
    }
    return {
      statusCode: 200,
      headers: { ...headers, "Cache-Control": "public, s-maxage=21600" },
      body: JSON.stringify({ ok: true, source: `${TW_BASE}/play/pokedex/`, fetchedAt: new Date().toISOString(), count: pokemons.length, pokemons }),
    };
  } catch (err) {
    return { statusCode: 500, headers, body: JSON.stringify({ ok: false, error: String(err?.message || err) }) };
  }
};
