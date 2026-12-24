/* =========================================================
   Pokémon Champions Random Team Drafter — Ver.1.0.2
   Data sources:
   - 台灣寶可夢官方網站 (https://tw.portal-pokemon.com/play/pokedex/)
   - Serebii Champions Pokédex / AttackDex (https://www.serebii.net/attackdex-champions/)
   - PokéAPI zh-Hant move names (https://pokeapi.co/)
   - 道具列表（Champions）(https://wiki.52poke.com/zh-hant/道具列表（Champions）)
   ========================================================= */

(() => {
  "use strict";

  const TYPE_LIST = [
    { id: "normal", name: "一般", ja: "ノーマル", en: "Normal", color: "#9099a1" },
    { id: "fire", name: "火", ja: "ほのお", en: "Fire", color: "#ff9c54" },
    { id: "water", name: "水", ja: "みず", en: "Water", color: "#4d90d5" },
    { id: "grass", name: "草", ja: "くさ", en: "Grass", color: "#63bb5b" },
    { id: "electric", name: "電", ja: "でんき", en: "Electric", color: "#e2be19" },
    { id: "ice", name: "冰", ja: "こおり", en: "Ice", color: "#67c4b5" },
    { id: "fighting", name: "格鬥", ja: "かくとう", en: "Fighting", color: "#ce4069" },
    { id: "poison", name: "毒", ja: "どく", en: "Poison", color: "#ab6ac8" },
    { id: "ground", name: "地面", ja: "じめん", en: "Ground", color: "#d97746" },
    { id: "flying", name: "飛行", ja: "ひこう", en: "Flying", color: "#7f9ad6" },
    { id: "psychic", name: "超能力", ja: "エスパー", en: "Psychic", color: "#f97176" },
    { id: "bug", name: "蟲", ja: "むし", en: "Bug", color: "#8ab824" },
    { id: "rock", name: "岩石", ja: "いわ", en: "Rock", color: "#bfb07e" },
    { id: "ghost", name: "幽靈", ja: "ゴースト", en: "Ghost", color: "#5269ac" },
    { id: "dragon", name: "龍", ja: "ドラゴン", en: "Dragon", color: "#0a6dc4" },
    { id: "dark", name: "惡", ja: "あく", en: "Dark", color: "#5a5366" },
    { id: "steel", name: "鋼", ja: "はがね", en: "Steel", color: "#5a8ea1" },
    { id: "fairy", name: "妖精", ja: "フェアリー", en: "Fairy", color: "#e47fdd" },
  ];

  const TYPE_MAP = Object.fromEntries(TYPE_LIST.map((t) => [t.id, t]));

  const GEN_LABELS = {
    1: "第1世代", 2: "第2世代", 3: "第3世代",
    4: "第4世代", 5: "第5世代", 6: "第6世代",
    7: "第7世代", 8: "第8世代", 9: "第9世代",
  };

  // Standard defending effectiveness chart: chart[attacking][defending] = multiplier
  const CHART = {
    normal:   { rock: 0.5, ghost: 0, steel: 0.5 },
    fire:     { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
    water:    { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
    electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
    grass:    { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
    ice:      { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
    fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
    poison:   { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
    ground:   { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
    flying:   { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
    psychic:  { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
    bug:      { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
    rock:     { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
    ghost:    { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
    dragon:   { dragon: 2, steel: 0.5, fairy: 0 },
    dark:     { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
    steel:    { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
    fairy:    { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
  };

  // ---------- Regulations (M-A ~ M-D, cumulative: later regulations keep everything from earlier ones) ----------
  // Species added by each regulation (national dex numbers). Everything not listed belongs to M-A.
  const REG_ORDER = ["M-A", "M-B", "M-C", "M-D"];
  const REG_NEW_SPECIES = {
    "M-B": [45, 211, 254, 257, 260, 303, 376, 398, 518, 545, 560, 604, 668, 687, 689, 691, 861, 870, 904, 972, 979, 1000],
    "M-C": [40, 53, 83, 122, 317, 373, 673, 768, 812, 815, 818, 828, 849, 853, 863, 865, 871, 876, 923, 930, 931, 943, 998],
    "M-D": [330, 326, 335, 336, 352, 377, 378, 379, 380, 381, 474, 485, 486, 615, 638, 639, 640, 658, 894, 895, 945, 973, 977, 978],
  };
  // Held items added by each regulation (names as used in data/champions-items.json)
  const REG_NEW_ITEMS = {
    "M-C": ["氣球", "凸凸頭盔", "紅牌", "緊綁束帶", "逃脫按鍵", "大地膜", "一般寶石", "大蔥", "電氣種子", "薄霧種子", "青草種子", "精神種子"],
    "M-D": ["講究頭帶", "劇毒寶珠", "火焰寶珠", "講究眼鏡", "弱點保險", "突擊背心", "膽怯球", "模仿香草"],
  };
  // Mega Stones added by each regulation, keyed by the owner's dex number (Z-A "Z" stones are M-C)
  const REG_NEW_MEGA_OWNERS = {
    "M-B": ["0026", "0254", "0257", "0260", "0303", "0376", "0398", "0545", "0560", "0604", "0668", "0687", "0689", "0691", "0870"],
    "M-C": ["0373", "0768", "0998"],
    "M-D": ["0485", "0978", "0380", "0381"],
  };
  const SPECIES_REG = new Map();
  const ITEM_REG = new Map();
  const MEGA_OWNER_REG = new Map();
  for (const [reg, ids] of Object.entries(REG_NEW_SPECIES)) ids.forEach((n) => SPECIES_REG.set(String(n).padStart(4, "0"), REG_ORDER.indexOf(reg)));
  for (const [reg, names] of Object.entries(REG_NEW_ITEMS)) names.forEach((n) => ITEM_REG.set(n, REG_ORDER.indexOf(reg)));
  for (const [reg, ids] of Object.entries(REG_NEW_MEGA_OWNERS)) ids.forEach((n) => MEGA_OWNER_REG.set(n, REG_ORDER.indexOf(reg)));
  const speciesRegIdx = (zukanId) => SPECIES_REG.get(String(zukanId).padStart(4, "0")) ?? 0;
  const itemRegIdx = (name) => ITEM_REG.get(name) ?? 0;
  const stoneRegIdx = (stone) => {
    if (/Ｚ$/.test(stone.name)) return REG_ORDER.indexOf("M-C");
    return MEGA_OWNER_REG.get(String(stone.owner_zukan_id || "").padStart(4, "0")) ?? 0;
  };
  const currentRuleIdx = () => {
    const v = $("optRule").value;
    return v ? REG_ORDER.indexOf(v) : -1; // -1 = 無指定
  };

  const STORAGE_KEYS = {
    theme: "pc_drafter_theme",
    history: "pc_drafter_history_v2",
  };

  const state = {
    meta: null,
    itemsMeta: null,
    entries: [],
    entryMap: new Map(),
    battleItems: [],      // 93 non-Mega-Stone battle items (berry, battle, type_boost)
    megaStones: [],       // 85 Mega Stones with owner_zukan_id
    megaStoneMap: new Map(),
    drawCount: 6,
    team: [],             // [{ key, locked, animate, ability, item }]
    history: [],
    toastTimer: null,
    mode: "draw",         // "draw" = 一般抽選, "special" = 特殊規則抽選
    store: {},            // per-page settings & results
  };

  const $ = (id) => document.getElementById(id);

  const isSpecialPage = () => state.mode === "special";
  const useAbility = () => isSpecialPage() && $("optAbility").checked;
  const useItem = () => isSpecialPage() && ($("optItemNormal").checked || $("optItem").checked);
  const isChaosItems = () => $("optItem").checked;
  const useMoves = () => isSpecialPage() && Boolean($("optMove")?.checked);
  // 開啟「隨機招式」時，每隻寶可夢隨機抽 1～4 個招式（百變怪除外）
  const rollMoveCount = () => randomInt(4) + 1;
  const moveCache = new Map();
  const MOVE_TYPE_COLORS = Object.fromEntries(TYPE_LIST.map((t) => [t.name, t.color]));
  Object.assign(MOVE_TYPE_COLORS, { "飞行": MOVE_TYPE_COLORS["飛行"], "恶": MOVE_TYPE_COLORS["惡"], "龙": MOVE_TYPE_COLORS["龍"], "幽灵": MOVE_TYPE_COLORS["幽靈"], "钢": MOVE_TYPE_COLORS["鋼"] });

  function isMoveAllowed(entry, move) {
    // Pokémon Champions v1.2.0 bans these moves for the listed species.
    const bannedSlugs = {
      "0186": ["pound"], // 蚊香蛙皇
      "1018": ["mirror-coat", "metal-burst"], // 鋁鋼橋龍
    };
    const bannedNames = {
      "0186": ["拍擊", "拍击"],
      "1018": ["鏡面反射", "镜面反射", "金屬爆炸", "金属爆炸"],
    };
    const dex = String(entry.zukan_id);
    if ((bannedSlugs[dex] || []).includes(String(move.slug || "").toLowerCase())) return false;
    if ((bannedNames[dex] || []).includes(move.name)) return false;
    // 洛托姆：家電樣子專用招式只有對應樣子能使用（其餘樣子與一般洛托姆不可使用）
    if (dex === "0479") {
      const ROTOM_FORM_MOVES = {
        "0479_1": { slug: "overheat", names: ["過熱", "过热"] },        // 加熱
        "0479_2": { slug: "hydro-pump", names: ["水炮", "水砲"] },       // 清洗
        "0479_3": { slug: "blizzard", names: ["暴風雪", "暴风雪"] },     // 結冰
        "0479_4": { slug: "air-slash", names: ["空氣之刃", "空气之刃"] }, // 旋轉
        "0479_5": { slug: "leaf-storm", names: ["飛葉風暴", "飞叶风暴"] }, // 切割
      };
      const mSlug = String(move.slug || "").toLowerCase();
      for (const [formKey, info] of Object.entries(ROTOM_FORM_MOVES)) {
        const isThisMove = mSlug === info.slug || info.names.includes(move.name);
        if (isThisMove && entry.key !== formKey) return false;
      }
    }
    // 鬃岩狼人：雷電拳為黑夜的樣子專用（白晝的樣子不可使用）
    if (entry.key === "0745_0" && (String(move.slug || "").toLowerCase() === "thunder-punch" || ["雷電拳", "雷电拳"].includes(move.name))) return false;
    // Conservative regulation gates for moves introduced to Champions in later rule sets.
    const ruleIdx = currentRuleIdx();
    const moveSlug = String(move.slug || "").toLowerCase();
    if (ruleIdx >= 0 && ruleIdx < REG_ORDER.indexOf("M-C") && (moveSlug === "slash" || ["劈開", "劈开"].includes(move.name))) return false;
    const mDAddedSlugs = ["psych-up", "slack-off", "roost", "tailwind", "wonder-room", "play-rough"];
    const mDAddedNames = ["自我暗示", "偷懶", "偷懒", "羽棲", "羽栖", "順風", "顺风", "奇妙空間", "奇妙空间", "嬉鬧", "嬉闹"];
    if (ruleIdx >= 0 && ruleIdx < REG_ORDER.indexOf("M-D") && (mDAddedSlugs.includes(moveSlug) || mDAddedNames.includes(move.name))) return false;
    return true;
  }

  async function fetchMovePool(entry) {
    if (moveCache.has(entry.key)) return moveCache.get(entry.key);
    const task = (async () => {
      // v：更新版本時換新數字，避免讀到舊版快取的（不完整）招式資料
      const params = new URLSearchParams({ pokemon: entry.en_name || "", v: "1.0.3b" });
      let lastError;
      // 網路或來源網站偶爾失敗時自動重試，避免因此少抽招式
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const response = await fetch(`/api/champions-moves?${params.toString()}`);
          if (!response.ok) throw new Error(`招式資料 HTTP ${response.status}`);
          const payload = await response.json();
          if (!payload.ok || !Array.isArray(payload.moves)) throw new Error(payload.error || "找不到招式資料");
          const moves = payload.moves.flat(2).filter((m) => m && m.name);
          if (!moves.length) throw new Error("招式清單為空");
          return moves;
        } catch (error) {
          lastError = error;
          await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
        }
      }
      throw lastError;
    })();
    moveCache.set(entry.key, task);
    try { return await task; } catch (error) { moveCache.delete(entry.key); throw error; }
  }

  const isDitto = (entry) => String(entry?.zukan_id) === "0132";
  // category: physical(物理) / special(特殊) / status(變化)
  const isDamagingMove = (m) => m && (m.category === "physical" || m.category === "special");

  function chooseRandomMoves(pool, count, entry) {
    const available = [...pool];
    // 百變怪只有「變身」，不受數量與攻擊招式限制
    if (isDitto(entry)) return available.slice(0, Math.max(1, Math.min(count, available.length)));
    const target = Math.min(count, available.length);
    const chosen = [];
    // 抽出 4 個招式時：至少一個物理或特殊攻擊招式（1～3 個不限制）
    const attackIdx = available.map((m, i) => (isDamagingMove(m) ? i : -1)).filter((i) => i >= 0);
    if (attackIdx.length && target >= 4) {
      const pick = attackIdx[randomInt(attackIdx.length)];
      chosen.push(available.splice(pick, 1)[0]);
    }
    // 1-1：補滿到指定數量
    while (chosen.length < target && available.length) {
      const idx = randomInt(available.length);
      chosen.push(available.splice(idx, 1)[0]);
    }
    // 打散順序，避免攻擊招式永遠排在第一個
    for (let i = chosen.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
    }
    return chosen;
  }

  // 取得某隻寶可夢的招式；資料不足或失敗時重試，確保達到指定數量
  // ---------- 性別／樣子／地區型態的招式差異 ----------
  // Serebii 的寶可夢頁面會把同一種寶可夢「各型態」的招式混在一起，
  // 因此依 PokéAPI 的各型態招式資料，排除「其他型態才能學、本型態不能學」的招式。
  const FORM_GROUPS = {
    "0026": { "0026_0": "raichu", "0026_1": "raichu-alola" },
    "0038": { "0038_0": "ninetales", "0038_1": "ninetales-alola" },
    "0053": { "0053_0": "persian", "0053_1": "persian-alola" },
    "0059": { "0059_0": "arcanine", "0059_1": "arcanine-hisui" },
    "0080": { "0080_0": "slowbro", "0080_2": "slowbro-galar" },
    "0128": { "0128_0": "tauros", "0128_1": "tauros-paldea-combat-breed", "0128_2": "tauros-paldea-blaze-breed", "0128_3": "tauros-paldea-aqua-breed" },
    "0157": { "0157_0": "typhlosion", "0157_1": "typhlosion-hisui" },
    "0199": { "0199_0": "slowking", "0199_1": "slowking-galar" },
    "0479": { "0479_0": "rotom", "0479_1": "rotom-heat", "0479_2": "rotom-wash", "0479_3": "rotom-frost", "0479_4": "rotom-fan", "0479_5": "rotom-mow" },
    "0503": { "0503_0": "samurott", "0503_1": "samurott-hisui" },
    "0571": { "0571_0": "zoroark", "0571_1": "zoroark-hisui" },
    "0618": { "0618_0": "stunfisk", "0618_1": "stunfisk-galar" },
    "0678": { "0678_0": "meowstic-male", "0678_1": "meowstic-female" },
    "0706": { "0706_0": "goodra", "0706_1": "goodra-hisui" },
    "0713": { "0713_0": "avalugg", "0713_1": "avalugg-hisui" },
    "0724": { "0724_0": "decidueye", "0724_1": "decidueye-hisui" },
    "0745": { "0745_0": "lycanroc-midday", "0745_1": "lycanroc-midnight", "0745_2": "lycanroc-dusk" },
    "0849": { "0849_0": "toxtricity-amped", "0849_1": "toxtricity-low-key" },
    "0876": { "0876_0": "indeedee-male", "0876_1": "indeedee-female" },
    "0902": { "0902_0": "basculegion-male", "0902_1": "basculegion-female" },
  };
  // 比較時優先使用的遊戲版本（新 → 舊）
  const VERSION_GROUP_ORDER = [
    "scarlet-violet", "the-indigo-disk", "the-teal-mask", "legends-arceus", "brilliant-diamond-shining-pearl",
    "the-crown-tundra", "the-isle-of-armor", "sword-shield", "ultra-sun-ultra-moon", "sun-moon",
    "omega-ruby-alpha-sapphire", "x-y", "black-2-white-2", "black-white", "heartgold-soulsilver",
    "platinum", "diamond-pearl",
  ];
  const pokeApiFormCache = new Map();
  function fetchPokeApiForm(slug) {
    if (!pokeApiFormCache.has(slug)) {
      const task = fetch(`https://pokeapi.co/api/v2/pokemon/${slug}`)
        .then((response) => { if (!response.ok) throw new Error(`PokéAPI HTTP ${response.status}`); return response.json(); })
        .then((data) => {
          const groups = new Map();
          for (const item of data.moves || []) {
            const moveName = item.move?.name;
            for (const detail of item.version_group_details || []) {
              const group = detail.version_group?.name;
              if (!moveName || !group) continue;
              if (!groups.has(group)) groups.set(group, { all: new Set(), noEgg: new Set() });
              const bucket = groups.get(group);
              bucket.all.add(moveName);
              if (detail.move_learn_method?.name !== "egg") bucket.noEgg.add(moveName);
            }
          }
          return groups;
        });
      task.catch(() => pokeApiFormCache.delete(slug));
      pokeApiFormCache.set(slug, task);
    }
    return pokeApiFormCache.get(slug);
  }

  // 回傳「本型態不能學、但其他型態能學」的招式（英文 slug 集合）；資料不足時回傳空集合
  async function formExclusiveExclusions(entry) {
    const group = FORM_GROUPS[String(entry.zukan_id)];
    const mySlug = group?.[entry.key];
    if (!mySlug) return new Set();
    try {
      const siblingSlugs = Object.entries(group).filter(([key]) => key !== entry.key).map(([, slug]) => slug);
      const [mine, ...siblings] = await Promise.all([mySlug, ...siblingSlugs].map(fetchPokeApiForm));
      for (const groupName of VERSION_GROUP_ORDER) {
        const myBucket = mine.get(groupName);
        if (!myBucket || myBucket.all.size < 10) continue;
        const siblingBuckets = siblings.map((m) => m.get(groupName)).filter((b) => b && b.noEgg.size >= 10);
        if (!siblingBuckets.length) continue;
        const excluded = new Set();
        for (const bucket of siblingBuckets) for (const name of bucket.noEgg) if (!myBucket.all.has(name)) excluded.add(name);
        return excluded;
      }
    } catch (error) {
      console.warn("型態招式資料無法取得，略過型態篩選：", entry.name, error);
    }
    return new Set();
  }

  async function applyFormFilter(entry, pool) {
    const excluded = await formExclusiveExclusions(entry);
    if (!excluded.size) return pool;
    const filtered = pool.filter((move) => !excluded.has(String(move.slug || "").toLowerCase()));
    return filtered.length >= Math.min(4, pool.length) ? filtered : pool;
  }

  async function pickMovesFor(entry, count) {
    let best = [];
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const basePool = (await fetchMovePool(entry)).filter((move) => isMoveAllowed(entry, move));
        const pool = await applyFormFilter(entry, basePool);
        const picked = chooseRandomMoves(pool, count, entry);
        const need = isDitto(entry) ? 1 : count;
        if (picked.length > best.length) best = picked;
        if (picked.length >= Math.min(need, pool.length) && (isDitto(entry) || picked.length >= need)) return picked;
        if (pool.length < need) {
          console.warn(`招式資料不足：${entry.name}（${entry.en_name}）只有 ${pool.length} 個可用招式`);
          return picked; // 資料本身招式不足，無法再補
        }
      } catch (error) {
        console.warn("Champions move data unavailable:", entry.name, error);
        moveCache.delete(entry.key);
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }
    return best;
  }

  async function assignMovesToTeam({ preserveLocked = true } = {}) {
    if (!useMoves()) { state.team.forEach((slot) => { slot.moves = []; }); renderTeam(); return; }
    const wanted = new Map();
    const tasks = state.team.map(async (slot) => {
      if (preserveLocked && slot.locked && Array.isArray(slot.moves) && slot.moves.length) return;
      const entry = state.entryMap.get(slot.key);
      if (!entry) { slot.moves = []; return; }
      const count = rollMoveCount();
      wanted.set(slot, isDitto(entry) ? 1 : count);
      slot.moves = await pickMovesFor(entry, count);
    });
    await Promise.all(tasks);
    renderTeam();
    if (state.team.some((slot) => !slot.moves?.length || slot.moves.length < (wanted.get(slot) || 1))) showToast("部分寶可夢暫時無法取得招式資料，請確認網路或稍後重抽。", 3200);
  }
  // Pokémon HOME renders (PokeAPI sprite mirror). Keep the original official
  // artwork as a fallback in case a HOME sprite is unavailable.
  const ETERNAL_FLOETTE_HOME = "https://archives.bulbagarden.net/media/upload/6/6d/HOME0670E.png";
  const REGION_HOME_SLUGS = {
    "0026_1": "raichu-alolan", "0038_1": "ninetales-alolan", "0053_1": "persian-alolan",
    "0059_1": "arcanine-hisuian", "0080_2": "slowbro-galarian",
    "0128_1": "tauros-paldean-combat", "0128_2": "tauros-paldean-blaze", "0128_3": "tauros-paldean-aqua",
    "0157_1": "typhlosion-hisuian", "0199_1": "slowking-galarian",
    "0503_1": "samurott-hisuian", "0571_1": "zoroark-hisuian",
    "0618_1": "stunfisk-galarian", "0706_1": "goodra-hisuian",
    "0713_1": "avalugg-hisuian", "0724_1": "decidueye-hisuian"
  };
  // 戰鬥中有實際差異的性別／樣子，使用對應的 Pokémon HOME 圖片
  // （PokéAPI sprites 的 HOME 圖片編號；0931_0 / 0479_0 等基本樣子使用全國圖鑑編號）
  const HOME_FORM_IDS = {
    // 怒鸚哥（羽毛顏色）
    "0931_0": 931, "0931_1": 10260, "0931_2": 10261, "0931_3": 10262,
    // 超能妙喵、愛管侍、幽尾玄魚（性別差異：種族值／招式／特性）
    "0678_0": 678, "0678_1": 10025,
    "0876_0": 876, "0876_1": 10186,
    "0902_0": 902, "0902_1": 10248,
    // 洛托姆（家電樣子）
    "0479_0": 479, "0479_1": 10008, "0479_2": 10009, "0479_3": 10010, "0479_4": 10011, "0479_5": 10012,
    // 鬃岩狼人（白晝／黑夜／黃昏）
    "0745_0": 745, "0745_1": 10126, "0745_2": 10152,
    // 顫弦蠑螈（高調／低調）
    "0849_0": 849, "0849_1": 10184,
    // 米立龍（上弓／下垂／平挺姿勢：與吃吼霸的「發號施令」互動）
    "0978_0": 978, "0978_1": 10258, "0978_2": 10259,
    // 南瓜怪人（尺寸：種族值不同）
    "0711_0": 711, "0711_small": 10030, "0711_large": 10031, "0711_super": 10032,
  };
  const pokemonHomeImage = (e) => {
    if (String(e.zukan_id) === "0670" && /永恆之花|eternal/i.test(`${e.sub_name || ""} ${e.en_name || ""}`)) {
      return ETERNAL_FLOETTE_HOME;
    }
    // 依性別／樣子使用對應的 HOME 圖片（怒鸚哥、洛托姆、鬃岩狼人、愛管侍…）。
    const homeFormId = HOME_FORM_IDS[e.key];
    if (homeFormId) return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/${homeFormId}.png`;
    const regionalSlug = REGION_HOME_SLUGS[e.key];
    if (regionalSlug) {
      return `https://images.pokemondatabase.com/${regionalSlug}-pokemon-home-sprite-front-view.webp`;
    }
    const dex = Number(e.zukan_id);
    return Number.isFinite(dex) && dex > 0
      ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/${dex}.png`
      : (e.image_zukan || e.image || "");
  };
  const entryImage = (e) => pokemonHomeImage(e);
  // HOME is the primary image source; do not replace it asynchronously with
  // the Japanese Pokédex artwork. The existing image remains the fallback.
  const hydrateVisibleZukanImages = () => {};
  const imgFallbackAttr = (e) => {
    // Regional HOME sprites must never fall back to the base-form HOME image.
    const fallback = e.image_zukan || e.image || "";
    return fallback ? ` data-fb="${escapeHtml(fallback)}" onerror="if(this.dataset.fb&&this.src!==this.dataset.fb){const f=this.dataset.fb;this.dataset.fb='';this.onerror=null;this.src=f}else{this.style.visibility='hidden'}"` : ` onerror="this.style.visibility='hidden'"`;
  };

  // ---------- Helpers ----------
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg, duration = 2200) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => el.classList.add("hidden"), duration);
  }

  function formatDateTime(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("zh-TW", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function getGenderDisplay(entry) {
    // Only display gender symbols for battle-relevant gender forms (Meowstic, Indeedee, Basculegion)
    if (entry.is_functional_gender) {
      if (entry.gender === "female") return { symbol: "♀", cls: "female", label: "雌性" };
      if (entry.gender === "male") return { symbol: "♂", cls: "male", label: "雄性" };
    }
    return { symbol: "", cls: "", label: "" };
  }

  function getBadgesHtml(entry) {
    const badges = [];
    if (entry.generation) {
      badges.push(`<span class="badge badge-gen">${GEN_LABELS[entry.generation] || `第${entry.generation}世代`}</span>`);
    }
    const isOrdinaryGreninja = String(entry.zukan_id) === "0658" && !entry.sub_name;
    if (!isOrdinaryGreninja && (entry.is_new || speciesRegIdx(entry.zukan_id) === REG_ORDER.indexOf("M-D"))) {
      badges.push(`<span class="badge badge-new">最新賽季追加</span>`);
    }
    if (entry.is_legendary) badges.push(`<span class="badge badge-legend">特殊的寶可夢</span>`);
    return badges.join("");
  }

  function typePillsHtml(entry, small = false) {
    return (entry.types || [])
      .map((tid, i) => {
        const info = TYPE_MAP[tid] || { name: entry.type_names?.[i] || tid, color: "#888" };
        const label = localizedTypeName(tid, entry.type_names?.[i] || info.name);
        return `<span class="type-pill${small ? " sm" : ""}" style="--type-bg:${info.color}">${escapeHtml(label)}</span>`;
      })
      .join("");
  }

  function getDefenseMultiplier(attackType, defTypes) {
    let mult = 1;
    const row = CHART[attackType] || {};
    for (const dt of defTypes) {
      if (dt in row) mult *= row[dt];
    }
    return mult;
  }

  // ---------- Filtering & Pool ----------
  // Always includes: base (254) + regional (16) + form (14) + battle-relevant gender_functional (3)
  // Always excludes duplicate Dex numbers (zukan_id) during team draw
  function canMegaEvolve(entry) {
    return Array.isArray(entry?.mega_stones) && entry.mega_stones.length > 0;
  }

  function getEligiblePool() {
    const useLegendary = $("optLegendary").checked;
    const typeFilter = $("optType").value;
    const genFilter = $("optGen").value ? Number($("optGen").value) : 0;
    const ruleIdx = currentRuleIdx();

    return state.entries.filter((e) => {
      if (ruleIdx >= 0 && speciesRegIdx(e.zukan_id) > ruleIdx) return false;
      if (!useLegendary && e.is_legendary) return false;
      if (typeFilter && !(e.types || []).includes(typeFilter)) return false;
      if (genFilter && e.generation !== genFilter) return false;
      return true;
    });
  }

  function updateCountsUI() {
    const pool = getEligiblePool();
    const uniqueSpecies = new Set(pool.map((e) => e.zukan_id)).size;
    const formCount = pool.filter((e) => e.category === "regional" || e.category === "form").length;
    const genVal = $("optGen").value;
    const genText = genVal ? `・${GEN_LABELS[genVal]}` : "";
    const ruleText = $("optRule").value ? `・規則 ${$("optRule").value}` : "";
    $("poolInfo").textContent = `抽籤池：${uniqueSpecies} 種寶可夢（共 ${pool.length} 筆，含地區／其他型態 ${formCount} 體${genText}${ruleText}）`;
    $("drawBtn").disabled = uniqueSpecies === 0;
    const parts = [$("optLegendary").checked ? "含特殊的寶可夢" : "不含特殊的寶可夢"];
    if ($("optMega").checked) parts.unshift("至少一隻可超級進化");
    if ($("optType").value) parts.push(`屬性：${TYPE_MAP[$("optType").value]?.name || $("optType").value}`);
    if (genVal) parts.push(GEN_LABELS[genVal]);
    if ($("optRule").value) parts.push(`規則：${$("optRule").value}`);
    $("filterSummary").textContent = ` 目前條件：${parts.join("・")}`;
  }

  // ---------- Secure Random ----------
  function randomInt(max) {
    if (max <= 0) return 0;
    if (window.crypto?.getRandomValues) {
      const buf = new Uint32Array(1);
      const limit = Math.floor(0xffffffff / max) * max;
      let val;
      do {
        window.crypto.getRandomValues(buf);
        val = buf[0];
      } while (val >= limit);
      return val % max;
    }
    return Math.floor(Math.random() * max);
  }

  // Special Rule Draw: roll a legal Ability + a legal Champions Held Item
  // Mega-capable Pokémon can roll: all non-Mega-Stone battle items + ONLY their own Mega Stone(s)
  // Non-Mega-capable Pokémon can roll: all non-Mega-Stone battle items (NO Mega Stones)
  function rollAbility(entry) {
    const abs = Array.isArray(entry.abilities) ? entry.abilities : [];
    if (abs.length === 0) return null;
    const picked = abs[randomInt(abs.length)];
    return { name: picked.name, is_hidden: Boolean(picked.is_hidden) };
  }

  // Any Pokémon may receive any held item (including any Mega Stone); items never repeat within a team
  function rollHeldItem(entry, exclude = new Set()) {
    const ruleIdx = currentRuleIdx();
    // 一般模式: only the Pokémon's own Mega Stones (none if it cannot Mega Evolve)
    // 混沌模式: any Pokémon may receive any Mega Stone
    const ownNames = Array.isArray(entry.mega_stones) ? entry.mega_stones : [];
    const stones = isChaosItems()
      ? state.megaStones
      : ownNames.map(
          (n) => state.megaStoneMap.get(n) || { name: n, category: "mega_stone", category_name: "超級石", desc: "", owner_zukan_id: entry.zukan_id }
        );
    const pool = [...state.battleItems, ...stones].filter((it) => {
      if (exclude.has(it.name)) return false;
      if (ruleIdx < 0) return true;
      return it.category === "mega_stone" ? stoneRegIdx(it) <= ruleIdx : itemRegIdx(it.name) <= ruleIdx;
    });
    if (pool.length === 0) return null;
    const picked = pool[randomInt(pool.length)];
    return {
      name: picked.name,
      en: picked.en || "",
      ja: picked.ja || "",
      category: picked.category,
      category_name: picked.category_name,
      desc: picked.desc || "",
      image: picked.image || "",
    };
  }

  function usedItemNames(exceptIdx = -1) {
    const set = new Set();
    state.team.forEach((s, i) => { if (i !== exceptIdx && s?.item) set.add(s.item.name); });
    return set;
  }

  function buildSlot(entry, animate = true, usedItems = new Set()) {
    return {
      key: entry.key,
      locked: false,
      animate,
      ability: useAbility() ? rollAbility(entry) : null,
      item: useItem() ? rollHeldItem(entry, usedItems) : null,
      moves: [],
    };
  }

  function pickRandomUnique(pool, usedIds) {
    const candidates = pool.filter((e) => !usedIds.has(e.zukan_id));
    if (candidates.length === 0) return null;
    return candidates[randomInt(candidates.length)];
  }

  async function drawTeam() {
    const pool = getEligiblePool();
    const uniqueSpecies = new Set(pool.map((e) => e.zukan_id)).size;
    if (uniqueSpecies === 0) {
      showToast("目前的篩選條件沒有任何寶可夢，請調整條件！");
      return;
    }

    const count = state.drawCount;
    const next = [];
    const usedIds = new Set();
    const usedItems = new Set();
    state.team.forEach((t) => { if (t?.locked && t.item) usedItems.add(t.item.name); });

    // Keep locked slots (preserving their ability/item if special rule is active)
    for (let i = 0; i < count; i++) {
      const prev = state.team[i];
      if (prev?.locked && state.entryMap.has(prev.key)) {
        const entry = state.entryMap.get(prev.key);
        if (!usedIds.has(entry.zukan_id)) {
          next.push({
            key: prev.key,
            locked: true,
            animate: false,
            ability: useAbility() ? (prev.ability || rollAbility(entry)) : null,
            item: useItem() ? (prev.item || rollHeldItem(entry, usedItems)) : null,
            moves: Array.isArray(prev.moves) ? prev.moves : [],
          });
          usedIds.add(entry.zukan_id);
          continue;
        }
      }
      next.push(null);
    }

    // If requested, guarantee at least one Mega-capable Pokémon in the team.
    if ($("optMega").checked && !next.some((slot) => slot && canMegaEvolve(state.entryMap.get(slot.key)))) {
      const mandatoryPool = pool.filter(canMegaEvolve);
      const mandatory = pickRandomUnique(mandatoryPool, usedIds);
      const openIndex = next.findIndex((slot) => !slot);
      if (!mandatory || openIndex < 0) {
        showToast("目前鎖定欄位或篩選條件無法組成至少一隻可超級進化的隊伍，請解鎖欄位或調整條件。");
        return;
      }
      next[openIndex] = buildSlot(mandatory, true, usedItems);
      if (next[openIndex].item) usedItems.add(next[openIndex].item.name);
      usedIds.add(mandatory.zukan_id);
    }

    // Fill unlocked slots — strictly no duplicate zukan_id
    for (let i = 0; i < count; i++) {
      if (next[i]) continue;
      const picked = pickRandomUnique(pool, usedIds);
      if (!picked) break;
      next[i] = buildSlot(picked, true, usedItems);
      if (next[i].item) usedItems.add(next[i].item.name);
      usedIds.add(picked.zukan_id);
    }

    state.team = next.filter(Boolean);
    if (state.team.length < count) {
      showToast(`符合條件且不重複的寶可夢只有 ${state.team.length} 種`);
    }
    renderTeam();
    if (useMoves()) await assignMovesToTeam({ preserveLocked: true });
    saveHistory();
    if ((localStorage.getItem("pc_drafter_language") || "zh") !== "zh") hydrateLocalizedAbilities(state.team.filter(slot => slot.ability).map(slot => state.entryMap.get(slot.key)).filter(Boolean), true);
  }

  async function rerollSlot(index) {
    const slot = state.team[index];
    if (!slot || slot.locked) return;
    let pool = getEligiblePool();

    if ($("optMega").checked) {
      const otherMegaExists = state.team.some((s, idx) => idx !== index && canMegaEvolve(state.entryMap.get(s.key)));
      if (!otherMegaExists && canMegaEvolve(state.entryMap.get(slot.key))) {
        pool = pool.filter(canMegaEvolve);
      }
    }

    const usedIds = new Set();
    state.team.forEach((s, idx) => {
      if (idx === index) return;
      const e = state.entryMap.get(s.key);
      if (e) usedIds.add(e.zukan_id);
    });
    const current = state.entryMap.get(slot.key);
    if (current) usedIds.add(current.zukan_id); // try to pick a different Pokémon

    let picked = pickRandomUnique(pool, usedIds);
    if (!picked && current) {
      // Allow re-rolling ability/item on same species if pool only has 1 species left
      picked = current;
      if (!(useAbility() || useItem())) {
        showToast("目前篩選條件下沒有其他不重複的寶可夢！");
        return;
      }
    }
    if (!picked) {
      showToast("沒有其他符合條件的寶可夢可以替換！");
      return;
    }

    state.team[index] = buildSlot(picked, true, usedItemNames(index));
    if (useMoves()) {
      state.team[index].moves = await pickMovesFor(picked, rollMoveCount());
      if (!state.team[index].moves.length) showToast("無法取得這隻寶可夢的招式資料。");
    }
    renderTeam();
    saveHistory();
    if ((localStorage.getItem("pc_drafter_language") || "zh") !== "zh") hydrateLocalizedAbilities(state.team.filter(slot => slot.ability).map(slot => state.entryMap.get(slot.key)).filter(Boolean), true);
  }

  function toggleLock(index) {
    if (!state.team[index]) return;
    state.team[index].locked = !state.team[index].locked;
    state.team[index].animate = false;
    renderTeam();
  }

  function unlockAll() {
    state.team.forEach((s) => { s.locked = false; s.animate = false; });
    renderTeam();
    showToast("已解鎖所有欄位");
  }

  // ---------- Rendering ----------
  function itemTagClass(cat) {
    if (cat === "mega_stone") return "mega-stone";
    if (cat === "berry") return "berry";
    if (cat === "type_boost") return "type-boost";
    return "";
  }

  const localizedSpeciesCache = new Map();
  const FORM_LABELS = {
    "阿羅拉的樣子": { ja: "アローラのすがた", en: "Alolan Form" },
    "伽勒爾的樣子": { ja: "ガラルのすがた", en: "Galarian Form" },
    "洗翠的樣子": { ja: "ヒスイのすがた", en: "Hisuian Form" },
    "帕底亞的樣子（鬥戰種）": { ja: "パルデアのすがた（コンバットしゅ）", en: "Paldean Form (Combat Breed)" },
    "帕底亞的樣子（火熾種）": { ja: "パルデアのすがた（ブレイズしゅ）", en: "Paldean Form (Blaze Breed)" },
    "帕底亞的樣子（水瀾種）": { ja: "パルデアのすがた（ウォーターしゅ）", en: "Paldean Form (Aqua Breed)" },
    "雄性的樣子": { ja: "オスのすがた", en: "Male Form" }, "雌性的樣子": { ja: "メスのすがた", en: "Female Form" },
    "洛托姆的樣子": { ja: "ロトムのすがた", en: "Rotom Form" },
    "加熱洛托姆": { ja: "ヒートロトム", en: "Heat Rotom" }, "清洗洛托姆": { ja: "ウォッシュロトム", en: "Wash Rotom" },
    "結冰洛托姆": { ja: "フロストロトム", en: "Frost Rotom" }, "旋轉洛托姆": { ja: "スピンロトム", en: "Fan Rotom" }, "切割洛托姆": { ja: "カットロトム", en: "Mow Rotom" },
    "牽絆變身": { ja: "きずなへんげ", en: "Battle Bond" }, "永恆之花": { ja: "えいえんのはな", en: "Eternal Flower" },
    "中顆種": { ja: "ちゅうサイズ", en: "Average Size" }, "小顆種": { ja: "ちいさいサイズ", en: "Small Size" }, "大顆種": { ja: "おおきいサイズ", en: "Large Size" }, "巨顆種": { ja: "とくだいサイズ", en: "Super Size" },
    "白晝的樣子": { ja: "まひるのすがた", en: "Midday Form" }, "黑夜的樣子": { ja: "まよなかのすがた", en: "Midnight Form" }, "黃昏的樣子": { ja: "たそがれのすがた", en: "Dusk Form" },
    "化形的樣子": { ja: "ばけたすがた", en: "Disguised Form" }, "高調的樣子": { ja: "ハイなすがた", en: "Amped Form" }, "低調的樣子": { ja: "ローなすがた", en: "Low Key Form" },
    "贗品形態": { ja: "がんさくフォルム", en: "Phony Form" }, "滿腹花紋": { ja: "まんぷくもよう", en: "Full Belly Mode" },
    "綠羽毛": { ja: "グリーンフェザー", en: "Green Plumage" }, "藍羽毛": { ja: "ブルーフェザー", en: "Blue Plumage" }, "黃羽毛": { ja: "イエローフェザー", en: "Yellow Plumage" }, "白羽毛": { ja: "ホワイトフェザー", en: "White Plumage" },
    "平凡形態": { ja: "ゼロのすがた", en: "Zero Form" }, "上弓姿勢": { ja: "そったすがた", en: "Curly Form" }, "下垂姿勢": { ja: "たれたすがた", en: "Droopy Form" }, "平挺姿勢": { ja: "のびたすがた", en: "Stretchy Form" }, "凡作的樣子": { ja: "ボンサクのすがた", en: "Unremarkable Form" }
  };
  function localizedPokemonName(entry, language = (localStorage.getItem("pc_drafter_language") || "zh")) {
    if (!entry) return "";
    if (language === "zh") return entry.name;
    const names = entry.localizedNames || localizedSpeciesCache.get(String(Number(entry.zukan_id)));
    return names?.[language] || entry.name;
  }
  function localizedPokemonDescription(entry) {
    if (!entry || ["0855", "0964", "1013"].includes(String(entry.zukan_id)) || (entry.name === "堅盾劍怪" && entry.sub_name === "盾牌形態") || (entry.name === "一家鼠" && entry.sub_name === "四隻家庭")) return "";
    const lang = localStorage.getItem("pc_drafter_language") || "zh";
    if (lang === "zh") return entry.sub_name || "";
    return FORM_LABELS[entry.sub_name]?.[lang] || "";
  }
  const TYPE_TRANSLATIONS = {
    "一般": { ja: "ノーマル", en: "Normal" }, "火": { ja: "ほのお", en: "Fire" }, "水": { ja: "みず", en: "Water" }, "草": { ja: "くさ", en: "Grass" },
    "電": { ja: "でんき", en: "Electric" }, "冰": { ja: "こおり", en: "Ice" }, "格鬥": { ja: "かくとう", en: "Fighting" }, "毒": { ja: "どく", en: "Poison" },
    "地面": { ja: "じめん", en: "Ground" }, "飛行": { ja: "ひこう", en: "Flying" }, "超能力": { ja: "エスパー", en: "Psychic" }, "蟲": { ja: "むし", en: "Bug" },
    "岩石": { ja: "いわ", en: "Rock" }, "幽靈": { ja: "ゴースト", en: "Ghost" }, "龍": { ja: "ドラゴン", en: "Dragon" }, "惡": { ja: "あく", en: "Dark" },
    "鋼": { ja: "はがね", en: "Steel" }, "妖精": { ja: "フェアリー", en: "Fairy" }
  };
  function localizedTypeName(typeId, fallback = "") {
    const lang = localStorage.getItem("pc_drafter_language") || "zh";
    if (lang === "zh") return fallback || TYPE_MAP[typeId]?.name || "";
    return TYPE_LIST.find(t => t.id === typeId)?.[lang] || TYPE_TRANSLATIONS[fallback]?.[lang] || fallback;
  }
  const localizedAbilityCache = new Map();
  const abilityHydrationTasks = new Map();
  const POKEMON_API_FORM_SLUGS = {
    "0026_1":"raichu-alola", "0038_1":"ninetales-alola", "0053_1":"persian-alola",
    "0059_1":"arcanine-hisui", "0080_2":"slowbro-galar", "0128_1":"tauros-paldea-combat", "0128_2":"tauros-paldea-blaze", "0128_3":"tauros-paldea-aqua",
    "0157_1":"typhlosion-hisui", "0199_1":"slowking-galar", "0479_1":"rotom-heat", "0479_2":"rotom-wash", "0479_3":"rotom-frost", "0479_4":"rotom-fan", "0479_5":"rotom-mow",
    "0503_1":"samurott-hisui", "0571_1":"zoroark-hisui", "0618_1":"stunfisk-galar", "0658_bb":"greninja-ash", "0670_0":"floette-eternal",
    "0678_0":"meowstic-male", "0678_1":"meowstic-female", "0681_0":"aegislash-shield", "0706_1":"goodra-hisui",
    "0711_0":"gourgeist-average", "0711_small":"gourgeist-small", "0711_large":"gourgeist-large", "0711_super":"gourgeist-super", "0713_1":"avalugg-hisui", "0724_1":"decidueye-hisui",
    "0745_0":"lycanroc-midday", "0745_1":"lycanroc-midnight", "0745_2":"lycanroc-dusk", "0778_0":"mimikyu-disguised", "0849_0":"toxtricity-amped", "0849_1":"toxtricity-low-key",
    "0855_0":"polteageist", "0876_0":"indeedee-male", "0876_1":"indeedee-female", "0877_0":"morpeko-full-belly", "0902_0":"basculegion-male", "0902_1":"basculegion-female",
    "0925_1":"maushold-family-of-four", "0931_0":"squawkabilly-green-plumage", "0931_1":"squawkabilly-blue-plumage", "0931_2":"squawkabilly-yellow-plumage", "0931_3":"squawkabilly-white-plumage",
    "0964_0":"palafin-zero", "0978_0":"tatsugiri-curly", "0978_1":"tatsugiri-droopy", "0978_2":"tatsugiri-stretchy", "1013_0":"sinistcha"
  };
  const abilityPokemonSlug = entry => POKEMON_API_FORM_SLUGS[entry?.key] || entry?.en_name || "";
  function localizedAbilityName(entry, ability) {
    const lang = localStorage.getItem("pc_drafter_language") || "zh";
    if (lang === "zh") return ability?.name || "";
    return localizedAbilityCache.get(`${entry?.key}|${ability?.name}`)?.[lang] || ability?.name || "";
  }
  async function hydrateLocalizedAbilities(entries, rerender = false) {
    const lang = localStorage.getItem("pc_drafter_language") || "zh";
    if (lang === "zh") return;
    const unique = [...new Map(entries.filter(e => e?.abilities?.length).map(e => [e.key, e])).values()];
    await Promise.all(unique.map(entry => {
      if (abilityHydrationTasks.has(entry.key)) return abilityHydrationTasks.get(entry.key);
      const task = (async () => {
        try {
          let pokemonRes = await fetch(`https://pokeapi.co/api/v2/pokemon/${abilityPokemonSlug(entry)}/`);
          if (!pokemonRes.ok && abilityPokemonSlug(entry) !== entry.en_name) pokemonRes = await fetch(`https://pokeapi.co/api/v2/pokemon/${entry.en_name}/`);
          if (!pokemonRes.ok) return;
          const pokemon = await pokemonRes.json();
          await Promise.all((entry.abilities || []).map(async (ability, index) => {
            const candidate = pokemon.abilities?.[index] || (pokemon.abilities || []).find(a => Boolean(a.is_hidden) === Boolean(ability.is_hidden));
            const slug = candidate?.ability?.name;
            if (!slug) return;
            const abilityRes = await fetch(`https://pokeapi.co/api/v2/ability/${slug}/`);
            if (!abilityRes.ok) return;
            const detail = await abilityRes.json();
            const names = {};
            (detail.names || []).forEach(n => { if (["ja", "en"].includes(n.language?.name)) names[n.language.name] = n.name; });
            localizedAbilityCache.set(`${entry.key}|${ability.name}`, names);
          }));
        } catch { /* retain Traditional Chinese fallback */ }
      })();
      abilityHydrationTasks.set(entry.key, task);
      return task;
    }));
    if (rerender && state.team.length) renderTeam();
    if (rerender && state.history.length) renderHistory();
  }
  async function hydrateLocalizedPokemonNames(entries, selector) {
    const language = localStorage.getItem("pc_drafter_language") || "zh";
    if (language === "zh") return;
    const ids = [...new Set(entries.map(e => String(Number(e.zukan_id))))].filter(id => !localizedSpeciesCache.has(id));
    let cursor = 0;
    const workers = Array.from({ length: Math.min(8, ids.length) }, async () => {
      while (cursor < ids.length) {
        const id = ids[cursor++];
        try {
          const response = await fetch(`https://pokeapi.co/api/v2/pokemon-species/${id}/`);
          if (!response.ok) continue;
          const data = await response.json();
          const names = {};
          for (const item of data.names || []) {
            if (item.language?.name === "ja" || item.language?.name === "en") names[item.language.name] = item.name;
          }
          localizedSpeciesCache.set(id, names);
        } catch { /* keep the Traditional Chinese fallback */ }
      }
    });
    await Promise.all(workers);
    document.querySelectorAll(selector).forEach(el => {
      const entry = state.entryMap.get(el.dataset.pokemonNameKey);
      if (entry) el.textContent = localizedPokemonName(entry, language);
    });
  }
  function localizedMoveName(move) {
    const lang = localStorage.getItem("pc_drafter_language") || "zh";
    return lang === "zh" ? (move.name || move.englishName || "") : (move[lang] || move.englishName || move.name || "");
  }
  // 內建資料的譯名對照：抽選結果與舊履歷即使缺少 ja／en 也能翻譯
  const itemNameDict = new Map();
  function localizedItemName(item) {
    const language = localStorage.getItem("pc_drafter_language") || "zh";
    if (language === "zh") return item?.name || "";
    return itemNameDict.get(item?.name)?.[language] || item?.[language] || item?.name || "";
  }

  function serebiiItemImage(item) {
    if (item.image) return item.image;
    let englishName = String(item.en || item.name || "").toLowerCase().normalize("NFKD");
    if (item.category === "berry") englishName = englishName.replace(/\s*berry$/, "");
    const slug = englishName.replace(/[^a-z0-9.]+/g, "").trim();
    return slug ? `/api/serebii-item-image?name=${encodeURIComponent(slug)}` : "";
  }

  function renderLoadoutHtml(slot, entry) {
    if (!slot.ability && !slot.item && !slot.moves?.length) return "";
    const abHtml = slot.ability
      ? `<div class="loadout-row">
           <span class="loadout-label">特性</span>
           <span class="loadout-val">
             
             ${escapeHtml(localizedAbilityName(entry, slot.ability))}
           </span>
         </div>`
      : "";
    const itemHtml = slot.item
      ? `<div class="loadout-row">
           <span class="loadout-label">持有物</span>
           <span class="loadout-val">
             ${serebiiItemImage(slot.item) ? `<img class="item-ico" src="${escapeHtml(serebiiItemImage(slot.item))}" alt="${escapeHtml(slot.item.name)}" loading="lazy" onerror="this.remove()" data-slug="${escapeHtml(String(slot.item.en || slot.item.name || "").toLowerCase().replace(/[^a-z0-9.]+/g, ""))}" />` : ""}
             ${escapeHtml(localizedItemName(slot.item))}
           </span>
         </div>`
      : "";
    const movesHtml = Array.isArray(slot.moves) && slot.moves.length
      ? `<div class="loadout-row move-loadout-row"><span class="loadout-label">隨機招式</span><span class="move-list">${slot.moves.map((m) => `<small class="history-move" style="--move-color:${MOVE_TYPE_COLORS[m.type] || "#888"}">${escapeHtml(localizedMoveName(m))}</small>`).join("")}</span></div>`
      : "";
    return `<div class="special-loadout">${abHtml}${itemHtml}${movesHtml}</div>`;
  }

  function renderTeam() {
    const grid = $("teamGrid");
    const toolbar = $("teamToolbar");

    grid.className = `team-grid count-${Math.max(1, Math.min(6, state.team.length || 6))}`;

    if (state.team.length === 0) {
      toolbar.classList.remove("hidden");
      $("copyBtn").disabled = true;
      $("resetResultBtn").disabled = true;
      $("unlockAllBtn").disabled = true;
      grid.innerHTML = `
        <div class="empty-stage">
          <div class="empty-ball" aria-hidden="true"></div>
          <h3>準備好抽選你的《Pokémon Champions》隊伍了嗎？</h3>
          <p>將會隨機抽出 6 隻寶可夢作為你的隊伍成員，可搭配世代、規則篩選。或切換到「特殊規則抽選」體驗更刺激的對戰吧！</p>
        </div>`;
      return;
    }

    toolbar.classList.remove("hidden");
    $("copyBtn").disabled = false;
    $("resetResultBtn").disabled = false;
    $("unlockAllBtn").disabled = false;

    const drawnEntries = state.team.map((s) => state.entryMap.get(s.key)).filter(Boolean);

    grid.innerHTML = state.team
      .map((slot, idx) => {
        const e = state.entryMap.get(slot.key);
        if (!e) return "";
        const primaryColor = TYPE_MAP[e.types?.[0]]?.color || "#4d90d5";
        const g = getGenderDisplay(e);
        const animCls = slot.animate ? "reveal" : "";
        const delayStyle = slot.animate ? `animation-delay:${idx * 60}ms;` : "";
        return `
          <article class="poke-card ${slot.locked ? "locked" : ""} ${animCls}" style="--accent-type:${primaryColor};${delayStyle}">
            <div class="card-head">
              <span class="dex-no">#${escapeHtml(e.zukan_id)}</span>
              <div class="badge-stack">${getBadgesHtml(e)}</div>
            </div>
            <div class="card-art">
              <img data-zukan-key="${escapeHtml(e.key)}" src="${escapeHtml(entryImage(e))}" alt="${escapeHtml(e.name)}" loading="lazy"${imgFallbackAttr(e)} />
            </div>
            <div class="card-body">
              <h3 class="poke-name">
                <span data-pokemon-name-key="${escapeHtml(e.key)}">${escapeHtml(localizedPokemonName(e))}</span>
                ${g.symbol ? `<span class="gender-sym ${g.cls}" title="${escapeHtml(g.label)}">${g.symbol}</span>` : ""}
              </h3>
              <div class="poke-sub">${escapeHtml(localizedPokemonDescription(e))}</div>
              <div class="type-row">${typePillsHtml(e)}</div>
              ${renderLoadoutHtml(slot, e)}
            </div>
            <div class="card-actions">
              <button type="button" class="card-act ${slot.locked ? "active-lock" : ""}" data-lock="${idx}">
                ${slot.locked ? "🔒 已鎖定" : "🔓 鎖定"}
              </button>
              <button type="button" class="card-act" data-reroll="${idx}" ${slot.locked ? "disabled style='opacity:.45;cursor:not-allowed'" : ""}>
                ↻ 重抽
              </button>
            </div>
          </article>`;
      })
      .join("");

    hydrateVisibleZukanImages();
    state.team.forEach((s) => { s.animate = false; });
    const selectedLanguage = localStorage.getItem("pc_drafter_language") || "zh";
    if (selectedLanguage !== "zh") {
      setLanguage(selectedLanguage);
      hydrateLocalizedPokemonNames(drawnEntries, "[data-pokemon-name-key]");
    }
  }

  function formatTeamText(slots, rule = $("optRule").value) {
    const hasSpecial = slots.some((s) => s.ability || s.item || s.moves?.length);
    const ruleText = rule ? `｜規則 ${rule}` : "";
    const title = hasSpecial
      ? `【Pokémon Champions 特殊規則隨機隊伍（${slots.length}隻）${ruleText}】`
      : `【Pokémon Champions 隨機隊伍（${slots.length}隻）${ruleText}】`;
    const lines = [title];
    slots.forEach((s, i) => {
      const e = state.entryMap.get(s.key);
      if (!e) return;
      const g = getGenderDisplay(e);
      const baseName = localizedPokemonName(e);
      const description = localizedPokemonDescription(e);
      const label = description ? `${baseName}（${description}）` : baseName;
      const gText = g.symbol ? ` ${g.symbol}` : "";
      const types = (e.types || []).map((typeId, index) => localizedTypeName(typeId, e.type_names?.[index] || "")).join("/");
      let line = `${i + 1}. #${e.zukan_id} ${label}${gText}｜${types}`;
      if (s.ability) {
        line += `｜${localStorage.getItem("pc_drafter_language") === "ja" ? "とくせい" : localStorage.getItem("pc_drafter_language") === "en" ? "Ability" : "特性"}：${localizedAbilityName(e, s.ability)}`;
      }
      if (s.item) {
        line += `｜${localStorage.getItem("pc_drafter_language") === "ja" ? "もちもの" : localStorage.getItem("pc_drafter_language") === "en" ? "Held Item" : "持有物"}：${localizedItemName(s.item)}`;
      }
      if (s.moves?.length) line += `｜${localStorage.getItem("pc_drafter_language") === "ja" ? "わざ" : localStorage.getItem("pc_drafter_language") === "en" ? "Moves" : "招式"}：${s.moves.map(localizedMoveName).join("、")}`;
      lines.push(line);
    });
    return lines.join("\n");
  }

  let shareSlots = null;
  function makeShareText(slots) {
    const names = (slots || []).map(s => {
      const e = state.entryMap.get(s.key);
      return e ? localizedPokemonName(e) : "";
    }).filter(Boolean);
    return `【Pokémon Champions隨機隊伍產生器】\\n我的隊伍：${names.join("、")}\\n來抽出屬於自己的隊伍吧！\\nhttps://pokemon-champions-random-team.pages.dev/`;
  }
  function openShare(slots) {
    shareSlots = slots;
    $("shareModal").classList.remove("hidden");
  }
  function shareTo(platform) {
    if (!shareSlots) return;
    const text = makeShareText(shareSlots);
    const encoded = encodeURIComponent(text);
    const urls = {
      line: `https://line.me/R/msg/text/?${encoded}`,
      x: `https://twitter.com/intent/tweet?text=${encoded}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent("https://pokemon-champions-random-team.pages.dev/")}&quote=${encoded}`,
      whatsapp: `https://wa.me/?text=${encoded}`,
    };
    $("shareModal").classList.add("hidden");
    if (platform === "copy") { copyText(text, "已複製分享內容！"); return; }
    if (urls[platform]) window.open(urls[platform], "_blank", "noopener,noreferrer");
  }

  async function copyText(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast(successMsg);
    }
  }

  function setCountSelectorUI(n) {
    document.querySelectorAll(".count-btn").forEach((btn) => {
      const active = Number(btn.dataset.count) === n;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });
  }

  // ---------- History ----------
  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.history);
      const arr = raw ? JSON.parse(raw) : [];
      state.history = Array.isArray(arr) ? arr : [];
    } catch {
      state.history = [];
    }
    updateHistoryBadge();
  }

  function saveHistory() {
    if (!state.team.length) return;
    const record = {
      id: Date.now(),
      at: new Date().toISOString(),
      special: isSpecialPage(),
      rule: $("optRule").value || "",
      slots: state.team.map((s) => ({
        key: s.key,
        ability: s.ability || null,
        item: s.item ? { name: s.item.name, en: s.item.en || "", ja: s.item.ja || "", category: s.item.category, category_name: s.item.category_name, desc: s.item.desc, image: s.item.image || serebiiItemImage(s.item) } : null,
        moves: Array.isArray(s.moves) ? s.moves : [],
      })),
    };
    state.history.unshift(record);
    if (state.history.length > 30) state.history.length = 30;
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(state.history));
    } catch { /* ignore */ }
    updateHistoryBadge();
  }

  function updateHistoryBadge() {
    $("historyCount").textContent = state.history.length;
    $("historyPill").textContent = state.history.length;
  }

  function renderHistory() {
    const list = $("historyList");
    if (state.history.length === 0) {
      list.innerHTML = `<div class="empty-stage"><h3>還沒有抽選紀錄</h3><p>每次抽選後都會自動保存在瀏覽器中，方便隨時回顧或分享隊伍。</p></div>`;
      const selectedLanguage = localStorage.getItem("pc_drafter_language") || "zh";
      if (selectedLanguage !== "zh") setLanguage(selectedLanguage);
      return;
    }
    list.innerHTML = state.history
      .map((rec, idx) => {
        const slots = (rec.slots || []).filter((s) => state.entryMap.has(s.key));
        if (!slots.length) return "";
        return `
          <div class="history-item">
            <div>
              <div class="history-meta">${escapeHtml(formatDateTime(rec.at))}・共 ${slots.length} 隻<span class="${rec.special ? "history-special" : ""}">${rec.special ? "・特殊規則" : "・一般"}</span>${rec.rule ? `・${escapeHtml(rec.rule)}` : ""}</div>
              <div class="history-sprites">
                ${slots.map((s) => {
                  const e = state.entryMap.get(s.key);
                  const g = getGenderDisplay(e);
                  const itemImg = s.item ? `<img class="history-item-ico" src="${escapeHtml(s.item.image || serebiiItemImage(s.item))}" alt="${escapeHtml(s.item.name)}" loading="lazy" onerror="this.remove()" />` : "";
                  const abilityLabel = localStorage.getItem("pc_drafter_language") === "ja" ? "とくせい" : localStorage.getItem("pc_drafter_language") === "en" ? "Ability" : "特性";
                  const ability = s.ability ? `<small class="history-extra">${abilityLabel}：${escapeHtml(localizedAbilityName(e, s.ability))}</small>` : "";
                  const itemLabel = localStorage.getItem("pc_drafter_language") === "ja" ? "もちもの" : localStorage.getItem("pc_drafter_language") === "en" ? "Held Item" : "持有物";
                  const item = s.item ? `<small class="history-extra">${itemLabel}：${escapeHtml(localizedItemName(s.item))}${itemImg}</small>` : "";
                  const moves = (s.moves || []).map(m => `<small class="history-move" style="--move-color:${MOVE_TYPE_COLORS[m.type] || "#888"}">${escapeHtml(localizedMoveName(m))}</small>`).join("");
                  return `<span class="history-chip"><img data-zukan-key="${escapeHtml(e.key)}" src="${escapeHtml(entryImage(e))}" alt="${escapeHtml(e.name)}" loading="lazy"${imgFallbackAttr(e)} /><span data-pokemon-name-key="${escapeHtml(e.key)}">${escapeHtml(localizedPokemonName(e))}</span>${g.symbol ? ` <span class="gender-sym ${g.cls}">${g.symbol}</span>` : ""}${ability}${item}${moves}</span>`;
                }).join("")}
              </div>
            </div>
            <div class="history-actions">
              <button type="button" class="btn-ghost" data-restore="${idx}">載入隊伍</button>
              <button type="button" class="btn-secondary" data-share-hist="${idx}">分享隊伍內容</button>
            </div>
          </div>`;
      })
      .join("");
    const selectedLanguage = localStorage.getItem("pc_drafter_language") || "zh";
    if (selectedLanguage !== "zh") {
      setLanguage(selectedLanguage);
      const historyEntries = state.history.flatMap(rec => (rec.slots || []).map(slot => state.entryMap.get(slot.key)).filter(Boolean));
      hydrateLocalizedPokemonNames(historyEntries, "[data-pokemon-name-key]");
    }
  }

  // ---------- Live Sync (Official Pokédex + 52poke Champions Items) ----------
  function applyLiveOfficialList(twItems, syncedAt) {
    const lookup = new Map();
    for (const item of twItems) {
      lookup.set(`${item.zukan_id}_${item.zukan_sub_id}`, item);
    }
    let updated = 0;
    for (const e of state.entries) {
      const live = lookup.get(`${e.zukan_id}_${e.zukan_sub_id}`);
      if (!live) continue;
      if (live.file_name) e.image = `https://tw.portal-pokemon.com${live.file_name}`;
      if (live.pokemon_name) e.name = live.pokemon_name;
      if (live.height != null) e.height = live.height;
      if (live.weight != null) e.weight = live.weight;
      if (live.pokemon_type_id) {
        e.types = String(live.pokemon_type_id).split(",").filter(Boolean);
        e.type_names = String(live.pokemon_type_name || "").split(",").filter(Boolean);
      }
      updated++;
    }
    state.meta.synced_at = syncedAt;
    state.meta.tw_pokedex_total = twItems.length;
    return updated;
  }

  function applyLiveItems(payload) {
    if (Array.isArray(payload.battle_items) && payload.battle_items.length > 0) {
      state.battleItems = payload.battle_items;
    }
    if (Array.isArray(payload.mega_stones) && payload.mega_stones.length > 0) {
      state.megaStones = payload.mega_stones;
      state.megaStoneMap = new Map(state.megaStones.map((s) => [s.name, s]));
      // Refresh owner mega_stones mapping from live list when owner matches
      const byDex = new Map();
      const nameToDex = new Map();
      for (const e of state.entries) {
        if (e.category === "base") nameToDex.set(e.name, e.zukan_id);
      }
      for (const ms of state.megaStones) {
        let dexId = ms.owner_zukan_id || "";
        if (!dexId && ms.owner_name) {
          const clean = ms.owner_name.replace(/（.*）$/, "");
          dexId = nameToDex.get(ms.owner_name) || nameToDex.get(clean) || "";
        }
        if (!dexId) continue;
        ms.owner_zukan_id = dexId;
        if (!byDex.has(dexId)) byDex.set(dexId, []);
        byDex.get(dexId).push(ms.name);
      }
      if (byDex.size > 0) {
        for (const e of state.entries) {
          if (e.category !== "regional") {
            e.mega_stones = byDex.get(e.zukan_id) || [];
          }
        }
      }
    }
    state.itemsMeta = {
      source: payload.source || state.itemsMeta?.source,
      synced_at: payload.fetchedAt || new Date().toISOString(),
    };
  }

  async function tryFetchJson(urls) {
    for (const url of urls) {
      try {
        const res = await fetch(url, { headers: { Accept: "application/json" } });
        if (!res.ok) continue;
        const ct = res.headers.get("content-type") || "";
        if (!ct.includes("application/json")) continue;
        const data = await res.json();
        if (data?.ok) return data;
      } catch { /* try next */ }
    }
    return null;
  }

  function updateSourceStatus(liveDex = false, liveItems = false) {
    const dexLabel = liveDex ? "官網圖鑑 LIVE" : `官網圖鑑快照(${state.entries.length}筆)`;
    const itemLabel = liveItems
      ? `Champions 道具 LIVE`
      : `Champions 道具快照(${state.battleItems.length}對戰+${state.megaStones.length}超級石)`;
    $("sourceStatus").textContent = `資料來源：${dexLabel}・${itemLabel}`;
  }

  async function syncAllLive(manual = false) {
    const btn = $("syncBtn");
    const dot = $("syncDot");
    const lbl = $("syncLabel");
    btn.classList.add("syncing");
    lbl.textContent = "同步中…";

    const [dexData, itemsData] = await Promise.all([
      tryFetchJson(["/api/pokedex", "/.netlify/functions/pokedex"]),
      tryFetchJson(["/api/items", "/.netlify/functions/items"]),
    ]);

    btn.classList.remove("syncing");

    const okDex = Boolean(dexData && Array.isArray(dexData.pokemons) && dexData.pokemons.length > 0);
    const okItems = Boolean(itemsData && Array.isArray(itemsData.battle_items) && itemsData.battle_items.length > 0);

    if (okDex) applyLiveOfficialList(dexData.pokemons, dexData.fetchedAt || new Date().toISOString());
    if (okItems) applyLiveItems(itemsData);

    updateSourceStatus(okDex, okItems);
    updateCountsUI();
    if (state.team.length) renderTeam();

    if (okDex || okItems) {
      dot.className = "sync-dot";
      lbl.textContent = "已即時同步";
      if (manual) {
        const parts = [];
        if (okDex) parts.push(`官網圖鑑 ${dexData.count || dexData.pokemons.length} 筆`);
        if (okItems) parts.push(`對戰道具 ${itemsData.battle_items.length}＋超級石 ${itemsData.mega_stones.length}`);
        showToast(`已即時同步：${parts.join("、")}`);
      }
      return true;
    }

    dot.className = "sync-dot fallback";
    lbl.textContent = "使用快照";
    if (manual) {
      showToast("目前為純靜態模式，使用內建快照資料（部署至 Cloudflare／Vercel／Netlify 可啟用即時代理同步）", 3500);
    }
    return false;
  }

  // ---------- Theme ----------
  function initTheme() {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    applyTheme(saved || (prefersDark ? "dark" : "light"));
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(STORAGE_KEYS.theme, theme); } catch { /* ignore */ }
    $("themeIcon").innerHTML =
      theme === "dark"
        ? `<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>`
        : `<path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z"/>`;
  }

  // ---------- Navigation ----------
  const PAGE_FIELDS = ["optMega", "optLegendary", "optType", "optGen", "optRule", "optItemNormal", "optItem", "optAbility", "optMove"];

  function capturePage() {
    const vals = {};
    PAGE_FIELDS.forEach((id) => {
      const el = $(id);
      vals[id] = el.type === "checkbox" ? el.checked : el.value;
    });
    return { vals, team: state.team, drawCount: state.drawCount };
  }

  function applyPage(saved) {
    const defaults = { optMega: false, optLegendary: true, optType: "", optGen: "", optRule: "", optItemNormal: true, optItem: false, optAbility: true, optMove: false };
    const vals = saved?.vals || defaults;
    PAGE_FIELDS.forEach((id) => {
      const el = $(id);
      if (el.type === "checkbox") el.checked = Boolean(vals[id]);
      else el.value = vals[id] ?? "";
    });
    state.team = saved?.team || [];
    state.drawCount = saved?.drawCount || 6;
    setCountSelectorUI(state.drawCount);
    updateCountsUI();
    renderTeam();
  }

  function updateSpecialHelp() {
    const visible = isSpecialPage();
    $("specialNote").classList.toggle("hidden", !visible);
    const selected = {
      itemNormal: $("optItemNormal").checked,
      itemChaos: $("optItem").checked,
      ability: $("optAbility").checked,
      moves: $("optMove").checked,
    };
    $("itemNormalNote").classList.toggle("hidden", !selected.itemNormal);
    $("itemChaosNote").classList.toggle("hidden", !selected.itemChaos);
    $("abilityNote").classList.toggle("hidden", !selected.ability);
    $("moveNote").classList.toggle("hidden", !selected.moves);
    $("specialEmptyNote").classList.toggle("hidden", selected.itemNormal || selected.itemChaos || selected.ability || selected.moves);
  }

  function switchTab(tab) {
    const isPage = tab === "draw" || tab === "special";
    if (isPage && tab !== state.mode) {
      state.store[state.mode] = capturePage();
      state.mode = tab;
      applyPage(state.store[tab]);
    }
    document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${isPage ? "draw" : tab}`));
    if (isPage) {
      $("specialOptions").classList.toggle("hidden", !isSpecialPage());
      updateSpecialHelp();
    }
    if (tab === "history") renderHistory();
  }

  // ---------- Event Binding ----------
  function bindEvents() {
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.querySelector(".brand").addEventListener("click", (e) => {
      e.preventDefault();
      switchTab("draw");
    });

    $("drawBtn").addEventListener("click", drawTeam);

    ["optMega", "optLegendary", "optType", "optGen", "optRule"].forEach((id) => {
      $(id).addEventListener("change", () => {
        updateCountsUI();
        if (id === "optRule" && useMoves() && state.team.length) assignMovesToTeam({ preserveLocked: false });
      });
    });

    const onLoadoutToggle = () => {
      updateSpecialHelp();
      if (!state.team.length) return;
      const wantAbility = useAbility();
      const wantItem = useItem();
      state.team.forEach((s) => {
        const e = state.entryMap.get(s.key);
        if (!e) return;
        s.ability = wantAbility ? (s.ability || rollAbility(e)) : null;
        s.item = wantItem ? (s.item || rollHeldItem(e, usedItemNames())) : null;
        s.animate = false;
      });
      renderTeam();
      if (wantAbility && (localStorage.getItem("pc_drafter_language") || "zh") !== "zh") hydrateLocalizedAbilities(state.team.map(slot => state.entryMap.get(slot.key)).filter(Boolean), true);
    };
    // 一般模式 / 混沌模式 are mutually exclusive; switching mode re-rolls every item
    const onItemModeToggle = (self, other) => () => {
      if ($(self).checked) $(other).checked = false;
      state.team.forEach((s) => { s.item = null; });
      onLoadoutToggle();
    };
    $("optItemNormal").addEventListener("change", onItemModeToggle("optItemNormal", "optItem"));
    $("optItem").addEventListener("change", onItemModeToggle("optItem", "optItemNormal"));
    $("optAbility").addEventListener("change", onLoadoutToggle);
    $("optMove").addEventListener("change", async () => {
      updateSpecialHelp();
      if (!state.team.length) return;
      await assignMovesToTeam({ preserveLocked: false });
      saveHistory();
    });
    updateSpecialHelp();

    $("resetFilterBtn").addEventListener("click", () => {
      $("optMega").checked = false;
      $("optLegendary").checked = true;
      $("optType").value = "";
      $("optGen").value = "";
      $("optRule").value = "";
      updateCountsUI();
      if (useMoves() && state.team.length) assignMovesToTeam({ preserveLocked: false });
      showToast("已重置篩選條件");
    });

    $("resetResultBtn").addEventListener("click", () => {
      state.team = [];
      renderTeam();
      showToast("已重置抽選結果");
    });

    $("unlockAllBtn").addEventListener("click", unlockAll);

    $("copyBtn").addEventListener("click", () => openShare(state.team));
    $("shareModalClose").addEventListener("click", () => $("shareModal").classList.add("hidden"));
    $("shareModal").addEventListener("click", (event) => {
      if (event.target === $("shareModal")) $("shareModal").classList.add("hidden");
    });
    $("shareModal").addEventListener("click", (event) => {
      const button = event.target.closest("[data-share-platform]");
      if (button) shareTo(button.dataset.sharePlatform);
    });

    $("syncBtn").addEventListener("click", () => syncAllLive(true));
    $("languageSelect").addEventListener("change", (event) => {
      setLanguage(event.target.value);
      renderTeam();
      renderHistory();
      if (event.target.value !== "zh") {
        const entries = [
          ...state.team.filter(slot => slot.ability).map(slot => state.entryMap.get(slot.key)).filter(Boolean),
          ...state.history.flatMap(rec => (rec.slots || []).filter(slot => slot.ability).map(slot => state.entryMap.get(slot.key)).filter(Boolean))
        ];
        hydrateLocalizedAbilities(entries, true);
        hydrateLocalizedPokemonNames([...state.team.map(slot => state.entryMap.get(slot.key)).filter(Boolean), ...state.history.flatMap(rec => (rec.slots || []).map(slot => state.entryMap.get(slot.key)).filter(Boolean))], "[data-pokemon-name-key]");
      }
    });

    $("themeBtn").addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      applyTheme(next);
    });

    $("sideMenuBtn").addEventListener("click", () => {
      $("sideMenu").classList.add("open");
      $("sideMenuBackdrop").classList.add("visible");
    });
    const closeSideMenu = () => {
      $("sideMenu").classList.remove("open");
      $("sideMenuBackdrop").classList.remove("visible");
    };
    $("sideMenuClose").addEventListener("click", closeSideMenu);
    $("sideMenuBackdrop").addEventListener("click", closeSideMenu);
    $("aboutDeveloperBtn").addEventListener("click", async () => {
      closeSideMenu();
      const modal = $("aboutModal");
      const content = $("aboutContent");
      content.textContent = "正在載入內容…";
      modal.classList.remove("hidden");
      try {
        const lang = localStorage.getItem("pc_drafter_language") || "zh";
        const response = await fetch(lang === "zh" ? "about.txt" : `about-${lang}.txt`, { cache: "no-store" });
        if (!response.ok) throw new Error("about.txt 載入失敗");
        content.textContent = (await response.text()).trim() || "尚未填寫關於網站開發者的內容。";
      } catch {
        content.textContent = "無法載入 about.txt。請確認檔案與 index.html 位於同一資料夾。";
      }
    });
    $("versionHistoryBtn").addEventListener("click", async () => {
      closeSideMenu();
      const modal = $("historyModal");
      const content = $("historyContent");
      content.textContent = "正在載入內容…";
      modal.classList.remove("hidden");
      try {
        const lang = localStorage.getItem("pc_drafter_language") || "zh";
        const response = await fetch(lang === "zh" ? "version-history.txt" : `version-history-${lang}.txt`, { cache: "no-store" });
        if (!response.ok) throw new Error("version-history.txt 載入失敗");
        content.textContent = (await response.text()).trim() || "尚未填寫版本更新紀錄。";
      } catch {
        content.textContent = "無法載入 version-history.txt。請確認檔案與 index.html 位於同一資料夾。";
      }
    });
    $("historyModalClose").addEventListener("click", () => $("historyModal").classList.add("hidden"));
    $("historyModal").addEventListener("click", (event) => {
      if (event.target === $("historyModal")) $("historyModal").classList.add("hidden");
    });
    $("aboutModalClose").addEventListener("click", () => $("aboutModal").classList.add("hidden"));
    $("aboutModal").addEventListener("click", (event) => {
      if (event.target === $("aboutModal")) $("aboutModal").classList.add("hidden");
    });

    $("teamGrid").addEventListener("click", (e) => {
      const lockBtn = e.target.closest("[data-lock]");
      if (lockBtn) return toggleLock(Number(lockBtn.dataset.lock));
      const rerollBtn = e.target.closest("[data-reroll]");
      if (rerollBtn) return rerollSlot(Number(rerollBtn.dataset.reroll));
    });

    $("historyList").addEventListener("click", (e) => {
      const restoreBtn = e.target.closest("[data-restore]");
      if (restoreBtn) {
        const rec = state.history[Number(restoreBtn.dataset.restore)];
        if (rec) {
          const valid = (rec.slots || []).filter((s) => state.entryMap.has(s.key));
          switchTab(rec.special ? "special" : "draw");
          $("optRule").value = rec.rule || "";
          if (rec.special) {
            const hasItems = valid.some((s) => s.item);
            const chaos = valid.some((s) => s.item && s.item.category === "mega_stone" && !(state.entryMap.get(s.key)?.mega_stones || []).includes(s.item.name));
            $("optItemNormal").checked = (hasItems || !valid.some((s) => s.ability)) && !chaos;
            $("optItem").checked = chaos;
            $("optAbility").checked = valid.some((s) => s.ability) || !valid.some((s) => s.item);
          }
          state.drawCount = 6;
          updateCountsUI();
          state.team = valid.map((s) => ({
            key: s.key,
            locked: false,
            animate: true,
            ability: s.ability || null,
            item: s.item || null,
            moves: Array.isArray(s.moves) ? s.moves : [],
          }));
          renderTeam();
          if (useMoves()) assignMovesToTeam({ preserveLocked: false });
          showToast("已載入歷史隊伍！");
        }
        return;
      }
      const shareBtn = e.target.closest("[data-share-hist]");
      if (shareBtn) {
        const rec = state.history[Number(shareBtn.dataset.shareHist)];
        if (rec) openShare(rec.slots || []);
      }
    });

    $("clearHistoryBtn").addEventListener("click", () => {
      state.history = [];
      try { localStorage.removeItem(STORAGE_KEYS.history); } catch { /* ignore */ }
      updateHistoryBadge();
      renderHistory();
      showToast("已清空抽選紀錄");
    });

    window.addEventListener("keydown", (e) => {
      const tag = document.activeElement?.tagName;
      if (
        e.code === "Space" &&
        !["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(tag) &&
        $("tab-draw").classList.contains("active")
      ) {
        e.preventDefault();
        drawTeam();
      }
    });
  }

  // ---------- Language switcher (official Pokémon product terminology) ----------
  const UI_TEXT = {
    ja: {
      "一般抽選":"通常抽選", "特殊規則抽選":"特殊ルール抽選", "抽選紀錄":"抽選履歴",
      "同步資料":"データ同期", "網站選單":"サイトメニュー", "版本更新紀錄":"更新履歴",
      "關於網站開發者":"開発者について", "提問・回饋・錯誤回報 ↗":"質問・フィードバック・不具合報告 ↗",
      "篩選條件":"絞り込み条件", "重置篩選條件":"条件をリセット", "至少一隻可超級進化":"メガシンカ可能なポケモンを1匹以上",
      "含特殊的寶可夢":"特別なポケモンを含む", "特殊的寶可夢":"特別なポケモン", "最新賽季新增":"最新シーズン追加", "最新賽季追加":"最新シーズン追加", "所有屬性":"すべてのタイプ", "所有世代":"すべての世代", "第1世代":"第1世代", "第2世代":"第2世代", "第3世代":"第3世代", "第4世代":"第4世代", "第5世代":"第5世代", "第6世代":"第6世代", "第7世代":"第7世代", "第8世代":"第8世代", "第9世代":"第9世代",
      "規則":"レギュレーション", "無指定":"指定なし", "隨機道具（一般模式）":"ランダム持ち物（通常）", "隨機持有物（一般模式）":"ランダム持ち物（通常）",
      "隨機道具（混沌模式）":"ランダム持ち物（カオス）", "隨機持有物（混沌模式）":"ランダム持ち物（カオス）", "隨機特性":"ランダムとくせい", "隨機招式":"ランダムわざ",
      "抽選結果":"抽選結果", "隨機抽選隊伍":"チームをランダム生成", "重置抽選結果":"抽選結果をリセット",
      "全部解鎖":"すべてロック解除", "分享隊伍內容":"チームをシェア", "抽選紀錄":"抽選履歴",
      "清空紀錄":"履歴を消去", "載入隊伍":"チームを読み込む", "選擇要分享的平台":"共有先を選択", "分享隊伍內容":"チームをシェア", "一般":"通常", "特殊規則":"特殊ルール", "清空紀錄":"履歴を消去",
      "繁體中文（台灣）":"繁體中文（台灣）", "日本語":"日本語", "English":"English",
      "清空紀錄":"履歴を消去", "已清空抽選紀錄":"抽選履歴を消去しました",
      "載入圖鑑資料中…":"図鑑データを読み込み中…", "抽出數量：固定 6 隻・必定不重複":"抽選数：6匹固定・重複なし",
      "重置篩選條件":"条件をリセット", "屬性篩選":"タイプで絞り込む", "世代篩選":"世代で絞り込む", "正在載入內容…":"読み込み中…",
      "特殊規則":"特殊ルール", "一般":"通常", "持有物":"もちもの", "特性":"とくせい",
      "招式":"わざ", "載入隊伍":"チームを読み込む", "分享隊伍內容":"チームをシェア",
      "此網頁仍在開發中，若出現錯誤還請見諒！":"このウェブページは開発中です。不具合が発生した場合はご了承ください。",
      "選擇要分享到哪個平台":"共有先を選択", "複製分享內容":"共有内容をコピー"
    },
    en: {
      "一般抽選":"Standard Draw", "特殊規則抽選":"Special Rules", "抽選紀錄":"Draw History",
      "同步資料":"Sync Data", "網站選單":"Site Menu", "版本更新紀錄":"Version History",
      "關於網站開發者":"About the Developer", "提問・回饋・錯誤回報 ↗":"Questions・Feedback・Bug Reports ↗",
      "篩選條件":"Filters", "重置篩選條件":"Reset Filters", "至少一隻可超級進化":"At least one Pokémon that can Mega Evolve",
      "含特殊的寶可夢":"Include special Pokémon", "特殊的寶可夢":"Special Pokémon", "最新賽季新增":"Added in Latest Season", "最新賽季追加":"Added in Latest Season", "所有屬性":"All Types", "所有世代":"All Generations", "第1世代":"Gen 1", "第2世代":"Gen 2", "第3世代":"Gen 3", "第4世代":"Gen 4", "第5世代":"Gen 5", "第6世代":"Gen 6", "第7世代":"Gen 7", "第8世代":"Gen 8", "第9世代":"Gen 9",
      "規則":"Regulation", "無指定":"None", "隨機持有物（一般模式）":"Random Held Items (Standard)",
      "隨機持有物（混沌模式）":"Random Held Items (Chaos)", "隨機特性":"Random Ability", "隨機招式":"Random Moves",
      "抽選結果":"Draw Results", "隨機抽選隊伍":"Generate Random Team", "重置抽選結果":"Reset Results",
      "全部解鎖":"Unlock All", "分享隊伍內容":"Share Team", "清空紀錄":"Clear History",
      "載入隊伍":"Load Team", "選擇要分享的平台":"Choose a platform to share", "分享隊伍內容":"Share Team", "一般":"Standard", "特殊規則":"Special Rules",
      "繁體中文（台灣）":"繁體中文（台灣）", "日本語":"日本語", "English":"English",
      "已清空抽選紀錄":"Draw history cleared", "載入圖鑑資料中…":"Loading Pokédex data…",
      "抽出數量：固定 6 隻・必定不重複":"Team size: 6 Pokémon · No duplicates",
      "屬性篩選":"Filter by type", "世代篩選":"Filter by generation", "正在載入內容…":"Loading content…",
      "特殊規則":"Special Rules", "一般":"Standard", "持有物":"Held Item",
      "特性":"Ability", "招式":"Moves", "此網頁仍在開發中，若出現錯誤還請見諒！":"This website is still under development. Thank you for your understanding if you encounter any issues.",
      "選擇要分享到哪個平台":"Choose a platform to share", "複製分享內容":"Copy share text"
    }
  };
  function setLanguage(language) {
    const lang = ["zh","ja","en"].includes(language) ? language : "zh";
    document.documentElement.lang = lang === "zh" ? "zh-Hant-TW" : lang;
    try { localStorage.setItem("pc_drafter_language", lang); } catch {}
    const dict = UI_TEXT[lang] || {};
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || ["SCRIPT","STYLE"].includes(parent.tagName)) continue;
      if (!node.__originalText) node.__originalText = node.nodeValue;
      const original = node.__originalText.trim();
      if (!original) continue;
      const translated = lang === "zh" ? original : (dict[original] || original);
      if (node.nodeValue.trim() !== translated) {
        const leading = node.nodeValue.match(/^\\s*/)?.[0] || "";
        const trailing = node.nodeValue.match(/\\s*$/)?.[0] || "";
        node.nodeValue = leading + translated + trailing;
      }
    }
    $("languageSelect").value = lang;
    const typeSelect = $("optType");
    if (typeSelect) {
      const selectedType = typeSelect.value;
      typeSelect.innerHTML = `<option value="">${lang === "ja" ? "すべてのタイプ" : lang === "en" ? "All Types" : lang === "zh" ? "所有屬性" : "すべてのタイプ"}</option>` + TYPE_LIST.map(t => `<option value="${t.id}">${localizedTypeName(t.id, t.name)}</option>`).join("");
      typeSelect.value = selectedType;
    }
  }

  // ---------- Init ----------
  function populateTypeSelect() {
    $("optType").insertAdjacentHTML(
      "beforeend",
      TYPE_LIST.map((t) => `<option value="${t.id}">${localizedTypeName(t.id, t.name)}</option>`).join("")
    );
  }

  async function init() {
    initTheme();
    populateTypeSelect();
    loadHistory();
    bindEvents();
    setLanguage(localStorage.getItem("pc_drafter_language") || "zh");

    try {
      const [dexRes, itemsRes] = await Promise.all([
        fetch("data/champions-pokedex.json"),
        fetch("data/champions-items.json"),
      ]);
      if (!dexRes.ok) throw new Error(`Pokédex HTTP ${dexRes.status}`);
      if (!itemsRes.ok) throw new Error(`Items HTTP ${itemsRes.status}`);

      const dexData = await dexRes.json();
      const itemsData = await itemsRes.json();

      state.meta = dexData.meta;
      state.entries = dexData.entries || [];
      state.entryMap = new Map(state.entries.map((e) => [e.key, e]));

      [...(itemsData.battle_items || []), ...(itemsData.mega_stones || [])].forEach((it) => itemNameDict.set(it.name, it));
      state.itemsMeta = itemsData.meta;
      state.battleItems = itemsData.battle_items || [];
      state.megaStones = itemsData.mega_stones || [];
      state.megaStoneMap = new Map(state.megaStones.map((s) => [s.name, s]));

      const startupLanguage = localStorage.getItem("pc_drafter_language") || "zh";
      if (startupLanguage !== "zh") {
        const savedAbilityEntries = state.history.flatMap(rec => (rec.slots || []).filter(slot => slot.ability).map(slot => state.entryMap.get(slot.key)).filter(Boolean));
        hydrateLocalizedAbilities(savedAbilityEntries, false).then(() => { if (startupLanguage === (localStorage.getItem("pc_drafter_language") || "zh")) renderHistory(); });
      }

      updateSourceStatus(false, false);
      updateCountsUI();

      // Quietly try live proxy sync when deployed on serverless platform or local-server.ps1
      syncAllLive(false);
    } catch (err) {
      $("poolInfo").textContent = "載入資料失敗";
      $("teamGrid").innerHTML = `<div class="empty-stage"><h3>無法載入圖鑑或道具資料</h3><p>請透過本機伺服器或正式部署網址開啟網站。(${escapeHtml(err.message)})</p></div>`;
    }
  }

  init();
})();
