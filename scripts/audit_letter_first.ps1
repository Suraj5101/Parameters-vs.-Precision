# Audits the 12-token answer cap (no Python/Ollama needed).
# For each saved reply: was the scored answer letter the FIRST thing the model generated?
#   letter_first : reply starts with the scored letter ("B", "B.", "(B) ...") -> the cap cannot
#                  have changed the score, because the letter was emitted before anything else
#   no_letter    : no valid answer letter found (refusals etc.) -> scored wrong; a longer
#                  limit might have produced an answer, so these ARE affected by the cap
#   letter_later : a letter was scored but something else came first -> at risk of
#                  "A is incorrect, B is correct" style mis-scoring
# Also counts replies that hit the 12-token cap.
# Writes results_v2/answer_cap_audit.csv and prints a per-model table.
$root = Split-Path $PSScriptRoot -Parent
$rowsOut = New-Object System.Collections.Generic.List[object]
"{0,-34} {1,6} {2,13} {3,10} {4,13} {5,8}" -f 'model', 'total', 'letter_first', 'no_letter', 'letter_later', 'hit_cap'
foreach ($f in Get-ChildItem "$root\results_v2\*.csv" | Where-Object { $_.Name -notmatch 'summary|audit' } | Sort-Object Name) {
  $rows = @(Import-Csv $f.FullName -Encoding UTF8)
  $c = @{ letter_first = 0; no_letter = 0; letter_later = 0 }
  $cap = 0
  foreach ($r in $rows) {
    $raw = $r.raw.Trim()
    if (-not $r.pred) { $kind = 'no_letter' }
    elseif ($raw -match ('^[\s\(\[\*"]*' + $r.pred + '(?![A-Za-z])')) { $kind = 'letter_first' }
    else { $kind = 'letter_later' }
    $c[$kind]++
    $hit = ([int]$r.gen_tokens -ge 12)
    if ($hit) { $cap++ }
    $rowsOut.Add([pscustomobject]@{ model = $f.BaseName; id = $r.id; gold = $r.gold; pred = $r.pred; correct = $r.correct;
      gen_tokens = $r.gen_tokens; hit_cap = $hit; kind = $kind; raw = $raw })
  }
  "{0,-34} {1,6} {2,13} {3,10} {4,13} {5,8}" -f $f.BaseName, $rows.Count, $c.letter_first, $c.no_letter, $c.letter_later, $cap
}
$utf8NoBom = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllLines("$root\results_v2\answer_cap_audit.csv", ($rowsOut | ConvertTo-Csv -NoTypeInformation), $utf8NoBom)
""
"Replies with no valid letter:"
$rowsOut | Where-Object { $_.kind -eq 'no_letter' } | ForEach-Object { "  {0} q{1} gold={2} tokens={3} {4}" -f $_.model, $_.id, $_.gold, $_.gen_tokens, $_.raw }
""
"Replies where the scored letter was NOT first:"
$late = @($rowsOut | Where-Object { $_.kind -eq 'letter_later' })
if ($late.Count -eq 0) { "  (none)" } else { $late | ForEach-Object { "  {0} q{1} gold={2} pred={3} {4}" -f $_.model, $_.id, $_.gold, $_.pred, $_.raw } }
