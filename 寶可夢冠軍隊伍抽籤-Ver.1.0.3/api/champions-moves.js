// Vercel Serverless Function: GET /api/champions-moves?pokemon=archaludon
const TYPE_NAMES = {
  Normal: "一般", Fire: "火", Water: "水", Electric: "電", Grass: "草", Ice: "冰",
  Fighting: "格鬥", Poison: "毒", Ground: "地面", Flying: "飛行", Psychic: "超能力",
  Bug: "蟲", Rock: "岩石", Ghost: "幽靈", Dragon: "龍", Dark: "惡", Steel: "鋼", Fairy: "妖精",
};
const clean = (s = "") => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&")
  .replace(/&#39;|&apos;/gi, "'").replace(/&quot;/gi, '"').replace(/\s+/g, " ").trim();

async function fetchText(url) {
  const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; PokemonChampionsDrafter/2.0)" } });
  if (!response.ok) throw new Error(`資料來源 HTTP ${response.status}`);
  return response.text();
}
function parseCsvLine(line) {
  const cells = []; let value = ""; let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') { value += '"'; i++; }
      else quoted = !quoted;
    } else if (ch === "," && !quoted) { cells.push(value); value = ""; }
    else value += ch;
  }
  cells.push(value); return cells;
}
const POKEAPI_TYPE_IDS = {
  1: "一般", 2: "格鬥", 3: "飛行", 4: "毒", 5: "地面", 6: "岩石", 7: "蟲", 8: "幽靈", 9: "鋼",
  10: "火", 11: "水", 12: "草", 13: "電", 14: "超能力", 15: "冰", 16: "龍", 17: "惡", 18: "妖精",
};
const POKEAPI_DAMAGE_CLASSES = { 1: "status", 2: "physical", 3: "special" };

// 招式資料：繁體中文名稱、屬性、分類（物理/特殊/變化），來源為 PokéAPI CSV
let moveMetaPromise;
async function getMoveMeta() {
  if (!moveMetaPromise) {
    moveMetaPromise = (async () => {
      const base = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/";
      const [movesCsv, namesCsv] = await Promise.all([
        fetchText(`${base}moves.csv`),
        fetchText(`${base}move_names.csv`),
      ]);
      const lines = movesCsv.split(/\r?\n/);
      const header = parseCsvLine(lines[0] || "");
      const col = (name) => header.indexOf(name);
      const iId = col("id"), iSlug = col("identifier"), iType = col("type_id"), iClass = col("damage_class_id");
      const idToSlug = new Map();
      const categories = new Map();
      const types = new Map();
      for (const line of lines.slice(1)) {
        if (!line) continue;
        const cells = parseCsvLine(line);
        const id = cells[iId], slug = cells[iSlug];
        if (!id || !slug) continue;
        idToSlug.set(id, slug);
        if (iClass >= 0 && POKEAPI_DAMAGE_CLASSES[cells[iClass]]) categories.set(slug, POKEAPI_DAMAGE_CLASSES[cells[iClass]]);
        if (iType >= 0 && POKEAPI_TYPE_IDS[cells[iType]]) types.set(slug, POKEAPI_TYPE_IDS[cells[iType]]);
      }
      const names = new Map();
      for (const line of namesCsv.split(/\r?\n/).slice(1)) {
        if (!line) continue;
        const [moveId, languageId, name] = parseCsvLine(line);
        if (!moveId || !name) continue;
        const slug = idToSlug.get(moveId);
        if (!slug) continue;
        const current = names.get(slug) || {};
        if (languageId === "4") current.zh = name;
        if (languageId === "9") current.en = name;
        if (languageId === "11") current.ja = name;
        names.set(slug, current);
      }
      return { names, categories, types };
    })().catch(() => ({ names: new Map(), categories: new Map(), types: new Map() }));
  }
  return moveMetaPromise;
}

// 從 Serebii 招式列判斷分類（備援）：physical / special / other(變化)
function serebiiCategory(row) {
  const m = row.match(/(?:src|alt|title)=["'][^"']*?(physical|special|other|status)[^"']*["']/i);
  if (!m) return "";
  const v = m[1].toLowerCase();
  return v === "other" ? "status" : v;
}



// 圖鑑英文代號與 Serebii 網址寫法不同者
const SEREBII_SLUGS = { farfetchd: "farfetch'd", sirfetchd: "sirfetch'd", "mr-mime": "mr.mime", "mr-rime": "mr.rime" };
const END_MARKERS = /Egg Moves|Base Stats|Mega Evolution Moves/i;
const TYPE_IN_WINDOW = /(?:alt|title)=["'][^"']*?\b(Normal|Fire|Water|Electric|Grass|Ice|Fighting|Poison|Ground|Flying|Psychic|Bug|Rock|Ghost|Dragon|Dark|Steel|Fairy)-type\b[^"']*["']|\/type\/(normal|fire|water|electric|grass|ice|fighting|poison|ground|flying|psychic|bug|rock|ghost|dragon|dark|steel|fairy)\.(?:gif|png)/i;
const MOVE_LINK = /<a\b[^>]*href=["'][^"']*attackdex-champions\/([^"'/?#]+)\.shtml?[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi;

// 以「招式連結」為單位解析（不依賴 <tr> 表格結構，一列有多個招式也能全部取得）
function parseMoveSection(section, meta) {
  const anchors = [...section.matchAll(MOVE_LINK)];
  const found = new Map();
  anchors.forEach((a, i) => {
    const englishName = clean(a[2]);
    const moveSlug = englishName.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!moveSlug || !englishName || found.has(moveSlug)) return;
    const from = a.index + a[0].length;
    const to = i + 1 < anchors.length ? anchors[i + 1].index : Math.min(section.length, from + 1500);
    const win = section.slice(from, to);
    const t = win.match(TYPE_IN_WINDOW);
    const rawType = (t?.[1] || t?.[2] || "");
    const winType = rawType ? TYPE_NAMES[rawType[0].toUpperCase() + rawType.slice(1).toLowerCase()] : "";
    const type = meta.types.get(moveSlug) || winType || "未知";
    const category = meta.categories.get(moveSlug) || serebiiCategory(win) || "";
    found.set(moveSlug, { slug: moveSlug, attackdexSlug: String(a[1] || "").toLowerCase(), englishName, type, category });
  });
  return found;
}

function extractMoves(html, meta) {
  const starts = [...html.matchAll(/Standard Moves/gi)].map((m) => m.index);
  if (!starts.length) {
    // 部分寶可夢頁面的標題結構不同；改以 Egg Moves / Base Stats 作為標準招式區段的結尾。
    let fallbackSection = html;
    const fallbackEnd = fallbackSection.search(END_MARKERS);
    if (fallbackEnd > 0) fallbackSection = fallbackSection.slice(0, fallbackEnd);
    const allMoves = parseMoveSection(fallbackSection, meta);
    return allMoves.size ? allMoves : null;
  }
  let best = new Map();
  for (const start of starts) {
    let section = html.slice(start);
    const end = section.search(END_MARKERS);
    if (end > 0) section = section.slice(0, end);
    const found = parseMoveSection(section, meta);
    if (found.size > best.size) best = found;
  }
  // 若截斷後招式過少，改用「到頁尾」的完整範圍再解析一次
  if (best.size < 4) {
    const wide = parseMoveSection(html.slice(starts[0]), meta);
    if (wide.size > best.size) best = wide;
  }
  return best;
}

module.exports = async function handler(req, res) {
  try {
    const pokemon = String(req.query?.pokemon || "").toLowerCase().trim().replace(/’/g, "'").replace(/\s+/g, "");
    if (!/^[a-z0-9.'-]{2,50}$/.test(pokemon) || pokemon.includes("..")) return res.status(400).json({ ok: false, error: "Invalid Pokémon English slug" });
    const source = `https://www.serebii.net/pokedex-champions/${SEREBII_SLUGS[pokemon] || pokemon}/`;
    const html = await fetchText(source);
    const meta = await getMoveMeta();
    const found = extractMoves(html, meta);
    if (!found) throw new Error(`Serebii 找不到 ${pokemon} 的 Standard Moves 區段`);
    if (!found.size) throw new Error(`Serebii 招式表沒有可解析的招式：${pokemon}`);
    const moves = [...found.values()].map((m) => { const names = meta.names.get(m.slug) || {}; return { ...m, name: names.zh || m.englishName, ja: names.ja || m.englishName, en: names.en || m.englishName }; });
    res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=3600");
    return res.status(200).json({ ok: true, pokemon, source, count: moves.length, moves });
  } catch (error) {
    return res.status(502).json({ ok: false, error: error?.message || "招式資料讀取失敗" });
  }
};
