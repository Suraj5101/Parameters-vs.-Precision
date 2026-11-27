# Runs the full evaluation for each model, one at a time (sequential => clean speed/memory numbers).
# Re-runnable: run_eval.py resumes per model, and finished speed probes are skipped.
$models = @(
  "qwen2.5:3b-instruct-q4_K_M","qwen2.5:3b-instruct-q8_0","qwen2.5:3b-instruct-fp16",
  "qwen2.5:1.5b-instruct-q4_K_M","qwen2.5:1.5b-instruct-q8_0","qwen2.5:1.5b-instruct-fp16",
  "qwen2.5:7b-instruct-q4_K_M","qwen2.5:7b-instruct-q3_K_M","qwen2.5:7b-instruct-q2_K",
  # second family (already installed)
  "llama3.2:3b","llama3.2:3b-instruct-q8_0","llama3.2:3b-instruct-fp16"
)
foreach ($m in $models) {
  # wait (up to 2h) for the model to finish downloading
  $waited = 0
  while (-not ((ollama list) -match [regex]::Escape($m)) -and $waited -lt 7200) { Start-Sleep 30; $waited += 30 }
  if (-not ((ollama list) -match [regex]::Escape($m))) { Write-Host "SKIP (not installed): $m"; continue }
  Write-Host "##### $m  $(Get-Date -Format s)"
  python -u "D:\Parameters vs. Precision\scripts\run_eval.py" $m
}
Write-Host "QUEUE DONE $(Get-Date -Format s)"
