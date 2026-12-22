# Audits how each saved answer was parsed (no Python/Ollama needed).
# For every reply that is not a bare letter, checks whether the option text the model echoed
# after the letter matches the option that letter points to, and flags hedged replies
# ("A is incorrect, B is correct", "the answer is ...", two letters).
# Writes results_v2/parsing_audit.csv and prints a per-model summary.
$root = Split-Path $PSScriptRoot -Parent
$json = Get-Content "$root\benchmark\questions_v2.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$byId = @{}
foreach ($q in $json) { $byId[[string]$q.id] = $q }
$L = "ABCDEFGHIJKLM"
function Norm([string]$s) { return ($s.ToLower() -replace '[^a-z0-9]', '') }

$out = New-Object System.Collections.Generic.List[object]
foreach ($f in Get-ChildItem "$root\results_v2\*.csv" | Where-Object { $_.Name -notmatch 'summary|audit' } | Sort-Object Name) {
  $m = $f.BaseName
  foreach ($r in Import-Csv $f.FullName -Encoding UTF8) {
    $raw = $r.raw.Trim()
    $q = $byId[[string]$r.id]
    $kind = 'bare_letter'
    $echo = ''
    $textPoints = ''
    if (-not $r.pred) { $kind = 'no_letter' }
    elseif ($raw -notmatch '^\W*\(?[A-M]\)?\.?\W*$') {
      $text = $raw -replace '^\W*\(?[A-M]\)?[\.\):]?\s*', ''
      $nt = Norm $text
      $i = $L.IndexOf($r.pred)
      $no = if ($i -ge 0 -and $i -lt $q.choices.Count) { Norm ([string]$q.choices[$i]) } else { '' }
      for ($k = 0; $k -lt $q.choices.Count; $k++) {
        $c = Norm ([string]$q.choices[$k])
        if ($nt.Length -ge 2 -and $c.Length -ge 1 -and ($c.StartsWith($nt) -or $nt.StartsWith($c))) { $textPoints += $L[$k] }
      }
      if ($nt.Length -eq 0) { $kind = 'letter_only' }
      elseif ($no.Length -gt 0 -and ($no.StartsWith($nt) -or $nt.StartsWith($no))) { $kind = 'letter+matching_text' }
      else { $kind = 'letter+OTHER_text' }
      if (($raw -match '(?i)incorrect|not correct|wrong answer|answer is|correct answer') -or ($raw -cmatch '\b[A-M]\b[^A-Za-z]+.*\b[A-HJ-M]\b(?![a-z])')) { $echo = 'HEDGE' }
    }
    $out.Add([pscustomobject]@{ model = $m; id = $r.id; gold = $r.gold; pred = $r.pred; correct = $r.correct;
      gen_tokens = $r.gen_tokens; hit_cap = ([int]$r.gen_tokens -ge 12); kind = $kind; text_points_to = $textPoints; flag = $echo; raw = $raw })
  }
}
$utf8NoBom = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllLines("$root\results_v2\parsing_audit.csv", ($out | ConvertTo-Csv -NoTypeInformation), $utf8NoBom)

"{0,-34} {1,6} {2,8} {3,9} {4,8} {5,8} {6,6} {7,6}" -f 'model', 'bare', 'ltr+txt', 'OTHERtxt', 'noLetter', 'hitCap', 'hedge', 'risky'
foreach ($g in $out | Group-Object model | Sort-Object Name) {
  $c = { param($k) @($g.Group | Where-Object { $_.kind -eq $k }).Count }
  $risky = @($g.Group | Where-Object { $_.kind -eq 'letter+OTHER_text' -or $_.flag -eq 'HEDGE' }).Count
  "{0,-34} {1,6} {2,8} {3,9} {4,8} {5,8} {6,6} {7,6}" -f $g.Name, (& $c 'bare_letter'), (& $c 'letter+matching_text'),
    (& $c 'letter+OTHER_text'), (& $c 'no_letter'), @($g.Group | Where-Object { $_.hit_cap }).Count,
    @($g.Group | Where-Object { $_.flag -eq 'HEDGE' }).Count, $risky
}
""
"Risky replies (echoed text does not match the parsed letter, or hedged wording):"
$out | Where-Object { $_.kind -eq 'letter+OTHER_text' -or $_.flag -eq 'HEDGE' } | ForEach-Object {
  "  {0,-30} q{1,-4} gold={2} pred={3} ok={4} text->{5,-3} {6}" -f $_.model, $_.id, $_.gold, $_.pred, $_.correct, $_.text_points_to,
    $_.raw.Substring(0, [Math]::Min(70, $_.raw.Length))
}
