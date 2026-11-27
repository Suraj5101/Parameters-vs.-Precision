# Pulls every model variant used in the same-family study. Safe to re-run (already-present layers are skipped).
$tags = @(
  # Qwen2.5 family (focused study): 1.5B / 3B / 7B x quantization levels
  "qwen2.5:3b-instruct-fp16",
  "qwen2.5:1.5b-instruct-q4_K_M","qwen2.5:1.5b-instruct-q8_0","qwen2.5:1.5b-instruct-fp16",
  "qwen2.5:7b-instruct-q4_K_M","qwen2.5:7b-instruct-q3_K_M","qwen2.5:7b-instruct-q2_K"
)
foreach ($t in $tags) {
  Write-Host "=== pulling $t"
  ollama pull $t
  if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: $t" }
}
Write-Host "ALL DONE"
