param(
  [int]$Port = 8080
)

# Zero-dependency local preview server (Windows PowerShell)
# Serves static files AND proxies /api/pokedex live to https://tw.portal-pokemon.com/play/pokedex/

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$TwBase = "https://tw.portal-pokemon.com"

function Extract-RscJson {
  param([string]$Source, [string]$KeyToken)
  $idx = $Source.IndexOf($KeyToken)
  if ($idx -lt 0) { return $null }
  $start = $idx + $KeyToken.Length
  $open = $Source[$start]
  $close = if ($open -eq '[') { ']' } elseif ($open -eq '{') { '}' } else { return $null }
  $depth = 0
  $inString = $false
  for ($i = $start; $i -lt $Source.Length; $i++) {
    $ch = $Source[$i]
    if ($ch -eq '\' -and ($i + 1) -lt $Source.Length) {
      $nxt = $Source[$i + 1]
      if ($nxt -eq '"') {
        $inString = -not $inString
        $i++
        continue
      }
      if ($nxt -eq '\') {
        if ($inString -and ($i + 2) -lt $Source.Length -and $Source[$i + 2] -eq '"') {
          $i += 2
          continue
        }
        $i++
        continue
      }
      $i++
      continue
    }
    if (-not $inString) {
      if ($ch -eq $open) { $depth++ }
      elseif ($ch -eq $close) {
        $depth--
        if ($depth -eq 0) {
          $raw = $Source.Substring($start, $i - $start + 1)
          $unescaped = ('"' + $raw + '"') | ConvertFrom-Json
          return ($unescaped | ConvertFrom-Json)
        }
      }
    }
  }
  return $null
}

function Fetch-Utf8Text {
  param([string]$Url)
  $tmp = [System.IO.Path]::GetTempFileName()
  try {
    curl.exe -s -L -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" $Url -o $tmp | Out-Null
    return [System.IO.File]::ReadAllText($tmp, [System.Text.Encoding]::UTF8)
  } finally {
    if (Test-Path $tmp) { Remove-Item $tmp -Force -ErrorAction SilentlyContinue }
  }
}


$MoveTranslationMap = $null
$MoveCategoryMap = @{}
$MoveTypeMap = @{}
$PokeApiTypeNames = @{ "1"="一般"; "2"="格鬥"; "3"="飛行"; "4"="毒"; "5"="地面"; "6"="岩石"; "7"="蟲"; "8"="幽靈"; "9"="鋼"; "10"="火"; "11"="水"; "12"="草"; "13"="電"; "14"="超能力"; "15"="冰"; "16"="龍"; "17"="惡"; "18"="妖精" }
$PokeApiDamageClasses = @{ "1"="status"; "2"="physical"; "3"="special" }
$ChampionsTypeMap = @{
  "Normal"="一般"; "Fire"="火"; "Water"="水"; "Electric"="電"; "Grass"="草";
  "Ice"="冰"; "Fighting"="格鬥"; "Poison"="毒"; "Ground"="地面"; "Flying"="飛行";
  "Psychic"="超能力"; "Bug"="蟲"; "Rock"="岩石"; "Ghost"="幽靈"; "Dragon"="龍";
  "Dark"="惡"; "Steel"="鋼"; "Fairy"="妖精"
}
# 以「招式連結」為單位解析（不依賴 <tr> 結構，一列有多個招式也能全部取得）
function Parse-ChampionsMoveSection([string]$Section) {
  $opt = [System.Text.RegularExpressions.RegexOptions]::IgnoreCase
  $anchors = [regex]::Matches($Section, '<a\b[^>]*href=["''][^"'']*attackdex-champions/([^"''/?#]+)\.shtml?[^"'']*["''][^>]*>([\s\S]*?)</a>', $opt)
  $result = New-Object System.Collections.ArrayList
  $seen = @{}
  for ($i = 0; $i -lt $anchors.Count; $i++) {
    $a = $anchors[$i]
    $englishName = [System.Net.WebUtility]::HtmlDecode(([regex]::Replace($a.Groups[2].Value, '<[^>]+>', '') -replace '\s+', ' ')).Trim()
    $moveSlug = (($englishName.ToLowerInvariant() -replace '[^a-z0-9]+', '-') -replace '^-|-$', '')
    if (-not $moveSlug -or -not $englishName -or $seen.ContainsKey($moveSlug)) { continue }
    $from = $a.Index + $a.Length
    $to = if ($i + 1 -lt $anchors.Count) { $anchors[$i + 1].Index } else { [Math]::Min($Section.Length, $from + 1500) }
    $win = $Section.Substring($from, [Math]::Max(0, $to - $from))
    $translatedName = Get-TraditionalMoveName -Slug $moveSlug -EnglishName $englishName
    $type = $null
    if ($MoveTypeMap.ContainsKey($moveSlug)) { $type = $MoveTypeMap[$moveSlug] }
    if (-not $type) {
      $tm = [regex]::Match($win, '(?:alt|title)=["''][^"'']*?\b(Normal|Fire|Water|Electric|Grass|Ice|Fighting|Poison|Ground|Flying|Psychic|Bug|Rock|Ghost|Dragon|Dark|Steel|Fairy)-type\b', $opt)
      if ($tm.Success) { $te = $tm.Groups[1].Value; $type = $ChampionsTypeMap[$te.Substring(0,1).ToUpperInvariant() + $te.Substring(1).ToLowerInvariant()] }
    }
    if (-not $type) { $type = "未知" }
    $category = ""
    if ($MoveCategoryMap.ContainsKey($moveSlug)) { $category = $MoveCategoryMap[$moveSlug] }
    else {
      $cm = [regex]::Match($win, '(?:src|alt|title)=["'']([^"'']*?(physical|special|other|status)[^"'']*)["'']', $opt)
      if ($cm.Success) { $category = $cm.Groups[2].Value.ToLowerInvariant(); if ($category -eq "other") { $category = "status" } }
    }
    $seen[$moveSlug] = $true
    [void]$result.Add([ordered]@{ slug = $moveSlug; attackdexSlug = $a.Groups[1].Value.ToLowerInvariant(); englishName = $englishName; name = $translatedName; type = $type; category = $category })
  }
  # 不使用 return ,$result：呼叫端以 @() 收集時會變成「只有 1 個元素的巢狀陣列」
  return $result
}

function Get-TraditionalMoveName {
  param([string]$Slug, [string]$EnglishName)
  try {
    if ($null -eq $script:MoveTranslationMap) {
      $base = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/"
      $moveCsv = Fetch-Utf8Text "${base}moves.csv"
      $nameCsv = Fetch-Utf8Text "${base}move_names.csv"
      $moveRows = ($moveCsv -split "`r?`n") | ConvertFrom-Csv
      $nameRows = ($nameCsv -split "`r?`n") | ConvertFrom-Csv
      $idToSlug = @{}
      foreach ($row in $moveRows) {
        if ($row.id -and $row.identifier) {
          $idToSlug[[string]$row.id] = [string]$row.identifier
          $dc = [string]$row.damage_class_id
          if ($PokeApiDamageClasses.ContainsKey($dc)) { $script:MoveCategoryMap[[string]$row.identifier] = $PokeApiDamageClasses[$dc] }
          $tid = [string]$row.type_id
          if ($PokeApiTypeNames.ContainsKey($tid)) { $script:MoveTypeMap[[string]$row.identifier] = $PokeApiTypeNames[$tid] }
        }
      }
      $script:MoveTranslationMap = @{}
      foreach ($row in $nameRows) {
        if ([string]$row.local_language_id -eq "4" -and $idToSlug.ContainsKey([string]$row.move_id) -and $row.name) {
          $script:MoveTranslationMap[$idToSlug[[string]$row.move_id]] = [string]$row.name
        }
      }
    }
    if ($script:MoveTranslationMap.ContainsKey($Slug)) { return $script:MoveTranslationMap[$Slug] }
  } catch { }
  return $EnglishName
}

$ItemsSourceUrl = "https://wiki.52poke.com/zh-hant/%E9%81%93%E5%85%B7%E5%88%97%E8%A1%A8%EF%BC%88Champions%EF%BC%89"

function Parse-ChampionsItems {
  param([string]$Html)
  $parts = [regex]::Split($Html, '<div class="mw-heading mw-heading2">|<h2[^>]*>')
  $battleItems = @()
  $megaStones = @()
  $catMap = @{
    "樹果" = "berry"
    "對戰影響道具" = "battle"
    "屬性增強道具" = "type_boost"
  }
  foreach ($part in $parts) {
    $m = [regex]::Match($part, '<span[^>]*class="mw-headline"[^>]*id="([^"]+)"[^>]*>([^<]+)</span>|<h2[^>]*>([^<]+)</h2>|^([^<]+)</h2>')
    $title = if ($m.Groups[2].Value) { $m.Groups[2].Value.Trim() } elseif ($m.Groups[3].Value) { $m.Groups[3].Value.Trim() } elseif ($m.Groups[4].Value) { $m.Groups[4].Value.Trim() } else { "" }
    if ($title -ne "超級石" -and -not $catMap.ContainsKey($title)) { continue }
    $rows = [regex]::Matches($part, '<tr[^>]*>(.*?)</tr>', [System.Text.RegularExpressions.RegexOptions]::Singleline)
    foreach ($r in $rows) {
      $tds = [regex]::Matches($r.Groups[1].Value, '<td[^>]*>(.*?)</td>', [System.Text.RegularExpressions.RegexOptions]::Singleline)
      if ($tds.Count -lt 5) { continue }
      $name = ($tds[1].Groups[1].Value -replace '<[^>]+>', '' -replace '\s+', ' ').Trim()
      $ja = ($tds[2].Groups[1].Value -replace '<[^>]+>', '' -replace '\s+', ' ').Trim()
      $en = ($tds[3].Groups[1].Value -replace '<[^>]+>', '' -replace '\s+', ' ').Trim()
      $desc = ($tds[4].Groups[1].Value -replace '<[^>]+>', '' -replace '\s+', ' ').Trim()
      if (-not $name) { continue }
      if ($title -eq "超級石") {
        $ownerName = if ($desc -match '能讓(.+?)超級進化') { $Matches[1].Trim() } else { "" }
        $megaStones += [ordered]@{
          name = $name; ja = $ja; en = $en
          category = "mega_stone"; category_name = "超級石"
          owner_name = $ownerName; desc = $desc
        }
      } else {
        $battleItems += [ordered]@{
          name = $name; ja = $ja; en = $en
          category = $catMap[$title]; category_name = $title
          desc = $desc
        }
      }
    }
  }
  return @{ battle_items = $battleItems; mega_stones = $megaStones }
}

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".ico"  = "image/x-icon"
  ".txt"  = "text/plain; charset=utf-8"
}

$Listener = New-Object System.Net.HttpListener
$Prefix = "http://localhost:$Port/"
$Listener.Prefixes.Add($Prefix)
$Listener.Start()

Write-Host "Pokémon Champions 隨機隊伍抽籤 本機伺服器已啟動：$Prefix" -ForegroundColor Green
Write-Host "已啟用 /api/pokedex 即時代理 → $TwBase/play/pokedex/" -ForegroundColor Cyan
Write-Host "已啟用 /api/zukan-image 日本官方圖鑑圖片代理" -ForegroundColor Cyan
Write-Host "已啟用 /api/serebii-item-image Serebii 道具圖片代理" -ForegroundColor Cyan
Write-Host "已啟用 /api/champions-moves Serebii Champions 招式表代理（zh-Hant 譯名）" -ForegroundColor Cyan
Write-Host "按 Ctrl+C 停止伺服器。" -ForegroundColor Gray

try {
  while ($Listener.IsListening) {
    $Ctx = $Listener.GetContext()
    $Req = $Ctx.Request
    $Res = $Ctx.Response
    try {
      $Path = $Req.Url.AbsolutePath

      # Japanese official Pokédex image proxy. The browser calls this local endpoint,
      # and PowerShell fetches the official page server-side to avoid CORS restrictions.
      if ($Path -eq "/api/zukan-image") {
        $Res.ContentType = "application/json; charset=utf-8"
        $Res.AddHeader("Cache-Control", "public, max-age=86400")
        $Detail = ($Req.QueryString["detail"] -as [string]).Trim()
        if ($Detail -notmatch '^\d{1,4}(?:-\d{1,2})?$') {
          $Res.StatusCode = 400
          $bytes = [System.Text.Encoding]::UTF8.GetBytes('{"ok":false,"error":"Invalid detail ID"}')
        } else {
          $bits = $Detail -split '-'
          $dex = $bits[0].PadLeft(3, '0')
          $suffix = if ($bits.Count -gt 1 -and [int]$bits[1] -gt 0) { "-$([int]$bits[1])" } else { "" }
          $jpUrl = "https://zukan.pokemon.co.jp/detail/$dex$suffix"
          try {
            $html = Fetch-Utf8Text $jpUrl
            # The official Pokédex page no longer consistently exposes the old
            # <script id="json-data"> payload. Try it first for compatibility,
            # then extract the official artwork URL embedded in the rendered HTML.
            $image = $null
            $scriptMatch = [regex]::Match($html, '<script[^>]+id=["'']json-data["''][^>]*>([\s\S]*?)</script>', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
            if ($scriptMatch.Success) {
              try {
                $data = $scriptMatch.Groups[1].Value | ConvertFrom-Json
                $image = $data.pokemon.image_m
                if (-not $image) { $image = $data.pokemon.image_l }
              } catch { $image = $null }
            }
            if (-not $image) {
              $imageMatch = [regex]::Match($html, '(?:https?:)?//zukan\.pokemon\.co\.jp/zukan-api/up/images/index/[A-Za-z0-9_-]+\.(?:png|jpe?g|webp)', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
              if ($imageMatch.Success) { $image = $imageMatch.Value }
            }
            if (-not $image) {
              $imageMatch = [regex]::Match($html, '(?:https?:)?//[^"''\s<>]+/zukan-api/up/images/index/[A-Za-z0-9_-]+\.(?:png|jpe?g|webp)', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
              if ($imageMatch.Success) { $image = $imageMatch.Value }
            }
            if (-not $image) {
              $imageMatch = [regex]::Match($html, '/zukan-api/up/images/index/[A-Za-z0-9_-]+\.(?:png|jpe?g|webp)', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
              if ($imageMatch.Success) { $image = "https://zukan.pokemon.co.jp$($imageMatch.Value)" }
            }
            if (-not $image) { throw "Japanese Pokédex artwork URL not found in official page HTML" }
            if ($image.StartsWith('//')) { $image = "https:$image" }
            $out = @{ ok = $true; image = [string]$image; source = $jpUrl } | ConvertTo-Json -Compress
            $bytes = [System.Text.Encoding]::UTF8.GetBytes($out)
          } catch {
            $Res.StatusCode = 502
            $out = @{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress
            $bytes = [System.Text.Encoding]::UTF8.GetBytes($out)
          }
        }
        $Res.OutputStream.Write($bytes, 0, $bytes.Length)
        $Res.Close()
        continue
      }

      # Serebii item sprite proxy. Resolve the current Scarlet/Violet sprite
      # from the item's own ItemDex page (sprites are under /sprites/sv/).
      if ($Path -eq "/api/serebii-item-image") {
        $slug = ($Req.QueryString["name"] -as [string]).ToLowerInvariant()
        if ($slug -notmatch '^[a-z0-9.\-]{1,80}$') {
          $Res.StatusCode = 400
          $Res.Close()
          continue
        }
        $tmp = [System.IO.Path]::GetTempFileName()
        try {
          $pageUrl = "https://www.serebii.net/itemdex/$slug.shtml"
          $html = Fetch-Utf8Text $pageUrl
          $spritePath = $null
          $spriteMatch = [regex]::Match($html, '(?:https?:)?//www\.serebii\.net/itemdex/sprites/(?:sv/)?[A-Za-z0-9_.\-]+\.png|/itemdex/sprites/(?:sv/)?[A-Za-z0-9_.\-]+\.png', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
          if ($spriteMatch.Success) {
            $spritePath = $spriteMatch.Value
            if ($spritePath.StartsWith('//')) { $spritePath = "https:$spritePath" }
            elseif ($spritePath.StartsWith('/')) { $spritePath = "https://www.serebii.net$spritePath" }
          }
          if (-not $spritePath) {
            $spritePath = "https://www.serebii.net/itemdex/sprites/sv/$slug.png"
          }
          $status = & curl.exe -s -L -A "Mozilla/5.0" -o $tmp -w "%{http_code}" $spritePath
          if ([string]$status -ne "200" -or (Get-Item $tmp).Length -lt 100) {
            $Res.StatusCode = 404
            $Res.ContentType = "application/json; charset=utf-8"
            $err = [System.Text.Encoding]::UTF8.GetBytes('{"ok":false,"error":"Serebii item image not found","item":"' + $slug + '"}')
            $Res.OutputStream.Write($err, 0, $err.Length)
            $Res.Close()
            continue
          }
          $Res.ContentType = "image/png"
          $Res.AddHeader("Cache-Control", "public, max-age=86400")
          $bytes = [System.IO.File]::ReadAllBytes($tmp)
          $Res.ContentLength64 = $bytes.Length
          $Res.OutputStream.Write($bytes, 0, $bytes.Length)
          $Res.Close()
        } finally {
          if (Test-Path $tmp) { Remove-Item $tmp -Force -ErrorAction SilentlyContinue }
        }
        continue
      }

      # Champions learnset proxy: Serebii's Champions Pokédex Standard Moves.
      # Each move links to the Serebii Champions AttackDex; zh-Hant names are
      # resolved from the game's Traditional Chinese localization data.
      if ($Path -eq "/api/champions-moves") {
        $Res.ContentType = "application/json; charset=utf-8"
        $Res.AddHeader("Cache-Control", "public, max-age=21600, stale-while-revalidate=86400")
        $Pokemon = ($Req.QueryString["pokemon"] -as [string]).Trim().ToLowerInvariant().Replace([string][char]0x2019, "'") -replace '\s+', ''
        if (-not $Pokemon -or $Pokemon -notmatch '^[a-z0-9.''-]{2,50}$' -or $Pokemon.Contains('..')) {
          $Res.StatusCode = 400
          $bytes = [System.Text.Encoding]::UTF8.GetBytes('{"ok":false,"error":"Invalid Pokémon English slug"}')
        } else {
          try {
            $SerebiiSlugs = @{ "farfetchd" = "farfetch'd"; "sirfetchd" = "sirfetch'd"; "mr-mime" = "mr.mime"; "mr-rime" = "mr.rime" }
            $SourceName = if ($SerebiiSlugs.ContainsKey($Pokemon)) { $SerebiiSlugs[$Pokemon] } else { $Pokemon }
            $source = "https://www.serebii.net/pokedex-champions/$SourceName/"
            $html = Fetch-Utf8Text $source
            $starts = [regex]::Matches($html, 'Standard Moves', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
            if ($starts.Count -eq 0) { throw "Serebii 找不到 $Pokemon 的 Standard Moves 區段" }
            [void](Get-TraditionalMoveName -Slug "tackle" -EnglishName "Tackle")
            $moves = @()
            foreach ($st in $starts) {
              $section = $html.Substring($st.Index)
              $endHeading = [regex]::Match($section, '(?i)Egg Moves|Base Stats|Mega Evolution Moves')
              if ($endHeading.Success -and $endHeading.Index -gt 0) { $section = $section.Substring(0, $endHeading.Index) }
              $cand = @(Parse-ChampionsMoveSection $section)
              if ($cand.Count -gt $moves.Count) { $moves = $cand }
            }
            if ($moves.Count -lt 4) {
              $wide = @(Parse-ChampionsMoveSection ($html.Substring($starts[0].Index)))
              if ($wide.Count -gt $moves.Count) { $moves = $wide }
            }
            if ($moves.Count -eq 0) { throw "Serebii 招式表沒有可解析的招式：$Pokemon" }
            $out = [ordered]@{ ok = $true; pokemon = $Pokemon; source = $source; count = $moves.Count; moves = $moves } | ConvertTo-Json -Depth 6 -Compress
            $bytes = [System.Text.Encoding]::UTF8.GetBytes($out)
          } catch {
            $Res.StatusCode = 502
            $out = @{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress
            $bytes = [System.Text.Encoding]::UTF8.GetBytes($out)
          }
        }
        $Res.OutputStream.Write($bytes, 0, $bytes.Length)
        $Res.Close()
        continue
      }

      if ($Path -eq "/api/items") {
        $Res.ContentType = "application/json; charset=utf-8"
        $Res.AddHeader("Access-Control-Allow-Origin", "*")
        $html = Fetch-Utf8Text $ItemsSourceUrl
        $parsed = Parse-ChampionsItems -Html $html
        if ($parsed.battle_items.Count -eq 0) {
          $Res.StatusCode = 502
          $bytes = [System.Text.Encoding]::UTF8.GetBytes('{"ok":false,"error":"Parse failed"}')
        } else {
          $out = [ordered]@{
            ok = $true
            source = $ItemsSourceUrl
            fetchedAt = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
            counts = [ordered]@{
              battle_total = $parsed.battle_items.Count
              mega_stone = $parsed.mega_stones.Count
            }
            battle_items = $parsed.battle_items
            mega_stones = $parsed.mega_stones
          } | ConvertTo-Json -Depth 6 -Compress
          $bytes = [System.Text.Encoding]::UTF8.GetBytes($out)
        }
        $Res.OutputStream.Write($bytes, 0, $bytes.Length)
        $Res.Close()
        continue
      }

      if ($Path -eq "/api/pokedex") {
        $Res.ContentType = "application/json; charset=utf-8"
        $Res.AddHeader("Access-Control-Allow-Origin", "*")
        $Detail = $Req.QueryString["detail"]
        if ($Detail) {
          if ($Detail -notmatch '^\d{4}(?:_\d+)?$') {
            $Res.StatusCode = 400
            $bytes = [System.Text.Encoding]::UTF8.GetBytes('{"ok":false,"error":"Invalid detail ID"}')
            $Res.OutputStream.Write($bytes, 0, $bytes.Length)
          } else {
            $html = Fetch-Utf8Text "$TwBase/pokedex/$Detail/"
            $pokemon = Extract-RscJson -Source $html -KeyToken '\"pokemon\":'
            if ($null -eq $pokemon) {
              $Res.StatusCode = 502
              $bytes = [System.Text.Encoding]::UTF8.GetBytes('{"ok":false,"error":"Parse failed"}')
            } else {
              $weak = Extract-RscJson -Source $html -KeyToken '\"weak\":'
              if ($null -eq $weak) { $weak = @() }
              $abilities = Extract-RscJson -Source $html -KeyToken '\"pokemonAbility\":'
              if ($null -eq $abilities) { $abilities = @() }
              $maxStatus = if ($html -match '\\"maxStatus\\":(\d+)') { [int]$Matches[1] } else { 15 }
              $out = [ordered]@{
                ok = $true
                source = "$TwBase/play/pokedex/$Detail"
                fetchedAt = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
                pokemon = $pokemon
                weak = @($weak)
                abilities = @($abilities)
                maxStatus = $maxStatus
              } | ConvertTo-Json -Depth 8 -Compress
              $bytes = [System.Text.Encoding]::UTF8.GetBytes($out)
            }
            $Res.OutputStream.Write($bytes, 0, $bytes.Length)
          }
        } else {
          $html = Fetch-Utf8Text "$TwBase/pokedex/"
          $pokemons = Extract-RscJson -Source $html -KeyToken '\"initialPokemons\":'
          if ($null -eq $pokemons) {
            $Res.StatusCode = 502
            $bytes = [System.Text.Encoding]::UTF8.GetBytes('{"ok":false,"error":"Parse failed"}')
          } else {
            $out = [ordered]@{
              ok = $true
              source = "$TwBase/play/pokedex/"
              fetchedAt = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
              count = $pokemons.Count
              pokemons = $pokemons
            } | ConvertTo-Json -Depth 6 -Compress
            $bytes = [System.Text.Encoding]::UTF8.GetBytes($out)
          }
          $Res.OutputStream.Write($bytes, 0, $bytes.Length)
        }
        $Res.Close()
        continue
      }

      # Static files
      $Rel = if ($Path -eq "/") { "index.html" } else { $Path.TrimStart("/") }
      $Full = [System.IO.Path]::GetFullPath((Join-Path $Root $Rel))
      if (-not $Full.StartsWith($Root) -or -not (Test-Path $Full -PathType Leaf)) {
        $Res.StatusCode = 404
        $bytes = [System.Text.Encoding]::UTF8.GetBytes("Not Found")
        $Res.OutputStream.Write($bytes, 0, $bytes.Length)
        $Res.Close()
        continue
      }

      $Ext = [System.IO.Path]::GetExtension($Full).ToLower()
      $Res.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
      $bytes = [System.IO.File]::ReadAllBytes($Full)
      $Res.ContentLength64 = $bytes.Length
      $Res.OutputStream.Write($bytes, 0, $bytes.Length)
      $Res.Close()
    } catch {
      try {
        $Res.StatusCode = 500
        $errBytes = [System.Text.Encoding]::UTF8.GetBytes("{`"ok`":false,`"error`":`"$($_.Exception.Message -replace '"','''')`"}")
        $Res.OutputStream.Write($errBytes, 0, $errBytes.Length)
        $Res.Close()
      } catch {}
    }
  }
} finally {
  $Listener.Stop()
}
