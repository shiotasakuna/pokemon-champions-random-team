# One-click snapshot updater for data/champions-pokedex.json
# Reads the latest entries from 台灣寶可夢官方網站 (https://tw.portal-pokemon.com/play/pokedex/)
# and updates names, types, height, weight, and official image URLs in place.

$ErrorActionPreference = "Stop"
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$JsonPath = Join-Path $Root "data\champions-pokedex.json"

Write-Host "正在讀取台灣寶可夢官方網站圖鑑…" -ForegroundColor Cyan
$tmp = Join-Path $env:TEMP "tw_pokedex_sync.html"
curl.exe -s -L "https://tw.portal-pokemon.com/pokedex/" -o $tmp
$tw = Get-Content $tmp -Raw -Encoding UTF8

$start = $tw.IndexOf('initialPokemons\":[')
if ($start -lt 0) { throw "找不到 initialPokemons 資料，官網結構可能已變更。" }
$jsonStart = $start + 'initialPokemons\":'.Length
$depth = 0; $end = -1
for ($j = $jsonStart; $j -lt $tw.Length; $j++) {
  $ch = $tw[$j]
  if ($ch -eq '[') { $depth++ }
  elseif ($ch -eq ']') { $depth--; if ($depth -eq 0) { $end = $j + 1; break } }
}
$raw = $tw.Substring($jsonStart, $end - $jsonStart)
$twList = (('"' + $raw + '"') | ConvertFrom-Json) | ConvertFrom-Json
Write-Host "取得官網圖鑑共 $($twList.Count) 筆！" -ForegroundColor Green

$lookup = @{}
foreach ($item in $twList) {
  $lookup["$($item.zukan_id)_$($item.zukan_sub_id)"] = $item
}

$data = Get-Content $JsonPath -Raw -Encoding UTF8 | ConvertFrom-Json
$updated = 0
foreach ($e in $data.entries) {
  $k = "$($e.zukan_id)_$($e.zukan_sub_id)"
  if ($lookup.ContainsKey($k)) {
    $live = $lookup[$k]
    $e.name = $live.pokemon_name
    $e.height = $live.height
    $e.weight = $live.weight
    $e.file_name = $live.file_name
    if ($e.category -ne "gender_visual") {
      $e.image = "https://tw.portal-pokemon.com$($live.file_name)"
    } else {
      $e.official_image = "https://tw.portal-pokemon.com$($live.file_name)"
    }
    $e.types = @($live.pokemon_type_id -split ',')
    $e.type_names = @($live.pokemon_type_name -split ',')
    $updated++
  }
}

$data.meta.synced_at = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
$data.meta.tw_pokedex_total = $twList.Count

$compact = $data | ConvertTo-Json -Depth 6 -Compress
[System.IO.File]::WriteAllText($JsonPath, $compact, (New-Object System.Text.UTF8Encoding($false)))
Write-Host "已同步更新 $updated 筆寶可夢資料 → data\champions-pokedex.json" -ForegroundColor Green
