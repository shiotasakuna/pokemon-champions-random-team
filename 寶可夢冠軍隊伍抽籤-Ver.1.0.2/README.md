# Pokémon Champions 隨機隊伍抽籤（Ver.1.0.2）

此網站僅為「**娛樂向對戰**」開發，如需強力陣容請參閱其他網站，謝謝您！

## 主要功能

- **抽取數量 1～6 隻・必定不重複**：每次抽選與單格重抽皆強制依全國圖鑑編號去重，絕不會抽到重複寶可夢。
- **固定收錄地區型態與其他對戰型態（共 287 筆）**：
  - 基礎形態：**254 種**（對齊 Serebii *Pokémon Champions* 收錄名單與台灣官網圖鑑）
  - 地區型態：**16 種**（阿羅拉／伽勒爾／洗翠／帕底亞，含肯泰羅鬥戰・火熾・水瀾種）
  - 其他型態：**14 種**（洛托姆 5 型態、鬃岩狼人、顫弦蠑螈、一家鼠、怒鸚哥、米立龍）
  - 地區型態＋其他型態合計 **30 體**，並額外保留對戰有實際差異的性別型態 **3 體**（超能妙喵、愛管侍、幽尾玄魚之雌性形態）。
  - 已排除對戰上沒有實際影響的外觀性別差異（如皮卡丘、大竺葵、火炎獅雌性外觀）。
- **精簡篩選條件**：
  - `含特殊的寶可夢`（勾選）
  - `屬性`（下拉式選單）
  - `世代篩選`（下拉式選單：第一世代～第九世代；**第八世代包含《寶可夢傳說 阿爾宙斯》登場新寶可夢與洗翠地區型態**）
- **兩個獨立頁面**：
  - `一般抽選`：僅抽寶可夢。
  - `特殊規則抽選`：獨立頁面，可分別勾選 `隨機道具`、`隨機特性`、`招式隨機指定`（互相獨立），各頁面的篩選條件與抽選結果互不影響。
- **規則（下拉式選單）**：無指定、M-A、M-B、M-C、M-D（兩個頁面皆有）。選擇規則後，抽籤池僅包含該規則可使用的寶可夢；規則採累進制（M-B 包含 M-A 的全部，依此類推）。特殊規則抽選時，道具與超級石也限制在該規則已開放的範圍內。
- **道具抽選規則**：
  - 讀取神奇寶貝百科 [道具列表（Champions）](https://wiki.52poke.com/zh-hant/%E9%81%93%E5%85%B7%E5%88%97%E8%A1%A8%EF%BC%88Champions%EF%BC%89)（93 種對戰道具＋85 種超級石）。
  - **超級石限制**：可超級進化的寶可夢**不會**抽到其他寶可夢的進化石，僅會抽到「自己的進化石」或「進化石以外的對戰道具」；不可超級進化的寶可夢不會抽到任何進化石。
- **道具圖片**：Cloudflare Pages 透過 `/api/serebii-item-image` 代理取得 Serebii ItemDex 圖示；本機預覽由 PowerShell 伺服器提供相同端點。\n- **圖片欄位**：寶可夢若有 `image_zukan` 欄位（data/champions-pokedex.json）會優先使用，載入失敗時退回原本的台灣官網圖；持有物若有 `image` 欄位（data/champions-items.json）會顯示圖示。
- **語言切換**：支援繁體中文（台灣）、日本語及 English；寶可夢名稱使用 PokéAPI 物種官方語言名稱資料，型態說明及屬性名稱提供日／英文對照，招式與特性使用 PokéAPI 官方遊戲語系名稱資料。\n- **即時連動雙資料源**：
  - `/api/pokedex` → 讀取 [台灣寶可夢官方網站 圖鑑](https://tw.portal-pokemon.com/play/pokedex/)（含詳細視窗說明、特性與 15 階能力條）
  - `/api/items` → 讀取 [道具列表（Champions）](https://wiki.52poke.com/zh-hant/%E9%81%93%E5%85%B7%E5%88%97%E8%A1%A8%EF%BC%88Champions%EF%BC%89)
  - 同時內建預同步快照（`data/champions-pokedex.json`、`data/champions-items.json`），純靜態部署亦能正常運作。

## 本機預覽（免安裝 Node.js / Python）

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\local-server.ps1
```

開啟 `http://localhost:8080` 即可使用（內建 `/api/pokedex`、`/api/items` 與 `/api/champions-moves` Serebii 招式代理）。

## 免費上架部署

專案已備妥 **Cloudflare Pages**（`functions/api/` + `wrangler.toml`）、**Vercel**（`api/` + `vercel.json`）、**Netlify**（`netlify/functions/` + `netlify.toml`）三平台設定，推上 GitHub 後直接匯入部署即可（免建置指令、根目錄 `.`）。

## 製作資訊

- ①網頁製作：老田だ麻園
- ②製作輔助工具：Antigravity CLI、Gemini、Claude、ChatGPT
- ③版本：Ver.1.0.2

本網站為非官方粉絲輔助工具，寶可夢相關智慧財產權皆歸任天堂、Creatures Inc.、GAME FREAK inc. 及 The Pokémon Company 所有。

## localhost 圖片載入（PowerShell）

使用 `scripts/local-server.ps1` 啟動本機伺服器後，以下兩個圖片代理會由本機伺服器處理：

- `/api/zukan-image?detail=025`：讀取日本官方圖鑑頁面的 JSON 圖片欄位；表單可使用 `978-1` 形式。若日本圖片無法取得，前端會保留／退回原本台灣官方圖鑑圖片。
- `/api/serebii-item-image?name=leftovers`：由本機伺服器取得 Serebii 道具 PNG，避免瀏覽器直接跨站請求。`name` 僅接受英數字與連字號。

啟動方式：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\local-server.ps1
```

瀏覽器開啟 `http://localhost:8080`。修改伺服器腳本後，請先在 PowerShell 視窗按 `Ctrl+C` 停止舊伺服器，再重新執行啟動指令。


## Beta 1.05 hotfix：日本官方圖鑑圖片解析

日本官方圖鑑目前可能不提供舊版 `json-data` script，因此本機 PowerShell API 會先嘗試讀取舊資料，再從官方頁面 HTML 擷取 `zukan-api/up/images/index/` 圖片網址（支援完整網址及相對路徑）。

更新後請停止舊伺服器（PowerShell 按 Ctrl+C），以新版資料夾重新執行：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\local-server.ps1
```

測試：`http://localhost:8080/api/zukan-image?detail=025`。成功時應回傳 `ok: true` 及日本官方圖片網址。Serebii 測試：`http://localhost:8080/api/serebii-item-image?name=leftovers`。

## Beta1.05 圖片來源更新

- 寶可夢圖片優先使用 Pokémon HOME 風格模型圖（PokeAPI sprites 專案的 `other/home` 圖片鏡像）。
- 花葉蒂「永恆之花」指定使用 HOME0670E 圖片，避免誤用五種一般花色。
- 持有物圖片由本機 `/api/serebii-item-image?name=...` 代理讀取；伺服器會先讀取 Serebii ItemDex 頁面，解析當前 `sprites/sv/` 圖片路徑，再回傳 PNG。
- 本機測試：`http://localhost:8080/api/serebii-item-image?name=leftovers`

注意：Pokémon HOME 圖片由第三方公開 sprite 鏡像提供，花葉蒂永恆之花使用 Bulbagarden Archives 圖片。外部來源若調整網址或限制請求，圖片可能需要更新來源。

## Beta1.06 追加調整（版本號維持不變）
- 抽選結果卡片的「鎖定」與「重抽」按鈕改為兩欄等寬配置，桌面與手機版一致。
- 「含傳說寶可夢」篩選文字更名為「含特殊的寶可夢」。
- 寶可夢卡片上的「(準)限制傳說」標籤更名為「特殊的寶可夢」。
- 新增「至少一隻可超級進化」隊伍篩選；啟用後，重新抽選隊伍時會保證隊伍至少包含一隻具有超級進化石的寶可夢。若鎖定欄位導致無法滿足條件，會提示先解鎖欄位。


## Beta2.03 更新

- 通常的甲賀忍蛙不再顯示「最新賽季追加」標籤（牽絆變身型態不變）。
- 特殊規則抽選新增「隨機招式」開關：開啟後每隻寶可夢隨機抽出 1～4 個招式（百變怪固定為「變身」；抽出 4 個招式時至少含 1 個物理或特殊攻擊招式）；招式依屬性顯示顏色。
- 招式可學習清單改由 Serebii Pokémon Champions Pokédex 的 Standard Moves 區段讀取；各招式連結至 Serebii Champions AttackDex。
- 招式顯示名稱使用 PokéAPI 的 zh-Hant、日文及英文遊戲語系名稱，未提供對應語系名稱時才回退英文名稱。
- 依寶可夢個別招式清單及目前規則篩選；排除蚊香蛙皇「拍擊」、鋁鋼橋龍「鏡面反射」與「金屬爆炸」。
- 保留 M-A～M-D 的保守賽制差異限制：M-A／M-B 排除 M-C 新增的「劈開」；M-A～M-C 排除 M-D 新增的六種招式。
- 製作輔助工具補列 Claude、ChatGPT，頁尾列出 Serebii、台灣寶可夢官方網站、PokéAPI、神奇寶貝百科等資料來源連結。
- 版本調整為 Beta2.03。

本機啟動請使用 `scripts/local-server.ps1`。招式 API 為 `/api/champions-moves?pokemon=archaludon`，會讀取 Serebii Champions Pokédex 的 Standard Moves 區段，並以 PokéAPI zh-Hant／日文／英文遊戲語系名稱對照招式譯名。第一次查詢寶可夢招式時需要網路連線，資料在瀏覽器端暫存；本機伺服器程序也會快取已查詢的招式譯名。若外部網站沒有提供繁體中文名稱，該招式會暫時顯示英文名稱。


## Ver.1.0.2 更新
- 移除堅盾劍怪（盾牌形態）下方的型態說明，並移除日文／英文寶可夢名稱後重複顯示的型態後綴。
- 追加寶可夢型態說明、屬性、招式及特性的日文與英文譯文；招式與特性使用 PokéAPI 官方遊戲語系名稱資料。
- 特殊規則抽選的招式結果改用與抽選紀錄相同的文字背景及配色。
- 新增日文／英文版 `version-history-ja.txt`、`version-history-en.txt`、`about-ja.txt`、`about-en.txt`，可直接編輯文字檔更新內容。
- 頁尾 GitHub 圖示置中。

## Ver.1.0.1 正式版更新
- 修正 Cloudflare Pages 缺少 Serebii 道具圖片代理，造成隨機道具圖片無法顯示的問題。
- 開發者視窗顯示 `about-icon.png`。
- 調整抽選結果工具列按鈕位置。
- 新增 LINE、X、Facebook、WhatsApp 及複製分享內容功能。
- 抽籤紀錄更名為抽選紀錄；紀錄顯示道具圖片與彩色招式，特殊規則以紅色標示。
- 新增繁體中文（台灣）、日本語、English 介面切換及 GitHub 連結。
