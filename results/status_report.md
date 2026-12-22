# Parameters vs. Precision: Final Results (summary)

The full report is **status_report.docx** (tables, paired tests, charts, conclusions, limitations).
The first 20-question report is archived as `status_report_v1_archived.md`.

**Scope:** all results are from one CPU-only laptop running Ollama/GGUF (hardware below). No GPU experiments were run and no GPU leaderboard was reproduced, so no claim is made about how GPU benchmarks transfer to consumer hardware.

## Hardware and software

| Component | Specification |
|---|---|
| Laptop | ASUS ExpertBook B1403CVA |
| CPU | Intel Core i3-1315U (13th gen mobile): 6 cores (2 performance + 4 efficiency), 8 threads, 1.2 GHz base / up to 4.5 GHz, 10 MB L3, 15 W |
| GPU | Intel UHD Graphics (integrated), **not used**: Ollama reported every model as "100% CPU" |
| Memory | 16 GB DDR5-5200, one module (single-channel) |
| Storage | 512 GB NVMe SSD |
| OS | Windows 11 Pro (build 26200 at the time of the runs), "Balanced" power plan; mains/battery state during runs not logged |
| Runtime | Ollama (llama.cpp engine, CPU backend); exact version not recorded |
| Evaluation code | Python 3.11.9 calling Ollama's local API |
| Settings | temperature 0, seed 0, context 2,048 tokens, max 12 generated tokens per question (128 for the speed probe), one model loaded at a time |

## Models

All are instruction-tuned GGUF files from the Ollama library, quantized from the Hugging Face releases Qwen/Qwen2.5-{1.5B,3B,7B}-Instruct and meta-llama/Llama-3.2-3B-Instruct.

| Short name | Exact Ollama tag | Params | GGUF type | ≈ bits/weight | File GB / GiB |
|---|---|---|---|---|---|
| Qwen2.5 1.5B q4 | `qwen2.5:1.5b-instruct-q4_K_M` | 1.54B | Q4_K_M | 5.1 | 0.99 / 0.92 |
| Qwen2.5 1.5B q8 | `qwen2.5:1.5b-instruct-q8_0` | 1.54B | Q8_0 | 8.6 | 1.6 / 1.53 |
| Qwen2.5 1.5B fp16 | `qwen2.5:1.5b-instruct-fp16` | 1.54B | F16 | 16.1 | 3.1 / 2.88 |
| Qwen2.5 3B q4 | `qwen2.5:3b-instruct-q4_K_M` | 3.09B | Q4_K_M | 5.0 | 1.9 / 1.80 |
| Qwen2.5 3B q8 | `qwen2.5:3b-instruct-q8_0` | 3.09B | Q8_0 | 8.5 | 3.3 / 3.06 |
| Qwen2.5 3B fp16 | `qwen2.5:3b-instruct-fp16` | 3.09B | F16 | 16.0 | 6.2 / 5.75 |
| Qwen2.5 7B q4 | `qwen2.5:7b-instruct-q4_K_M` | 7.62B | Q4_K_M | 4.9 | 4.7 / 4.36 |
| Qwen2.5 7B q3 | `qwen2.5:7b-instruct-q3_K_M` | 7.62B | Q3_K_M | 4.0 | 3.8 / 3.55 |
| Qwen2.5 7B q2 | `qwen2.5:7b-instruct-q2_K` | 7.62B | Q2_K | 3.2 | 3.0 / 2.81 |
| Llama 3.2 3B q4 | `llama3.2:3b` (= 3b-instruct-q4_K_M) | 3.21B | Q4_K_M | 5.0 | 2.0 / 1.88 |
| Llama 3.2 3B q8 | `llama3.2:3b-instruct-q8_0` | 3.21B | Q8_0 | 8.5 | 3.4 / 3.19 |
| Llama 3.2 3B fp16 | `llama3.2:3b-instruct-fp16` | 3.21B | F16 | 16.0 | 6.4 / 5.99 |

Bits/weight = file bytes × 8 ÷ parameter count, so it includes embedding/output layers kept at higher precision. That is why "q4" files average about 5 bits and "q2" about 3 bits per weight. Formats: F16 = unquantized 16-bit; Q8_0 = 8-bit blocks of 32; Q4_K_M / Q3_K_M / Q2_K = llama.cpp k-quants with most weights at 4 / 3 / 2 bits and some sensitive layers kept higher. File sizes are shown in both decimal GB ($10^9$ bytes) and binary GiB ($1024^3$ bytes); Peak RAM is in GiB, equal to File GiB plus a consistent ~126–345 MiB KV-cache/runtime overhead.

## Results

**Benchmark:** 350 auto-scored multiple-choice questions (MMLU 120 from the 57-subject pool covering 44 subjects in this fixed-seed sample, ARC-Challenge 80, HellaSwag 50, TruthfulQA-MC1 50, BoolQ 50), fixed seed (`20260922`), temperature 0.

| Model | Accuracy % [95% CI] | Macro % | File GiB | Peak RAM GiB | Decode tok/s | Wall s/q |
|---|---|---|---|---|---|---|
| Qwen2.5 7B q4 | 78.0 [73.4, 82.0] | 77.1 | 4.36 | 4.56 | 4.3 | 8.79 |
| Qwen2.5 7B q3 | 77.1 [72.5, 81.2] | 76.6 | 3.55 | 3.75 | 4.9 | 15.73 |
| Qwen2.5 7B q2 | 70.0 [65.0, 74.6] | 70.5 | 2.81 | 3.01 | 5.9 | 12.85 |
| Qwen2.5 3B fp16 | 72.6 [67.7, 77.0] | 73.0 | 5.75 | 5.90 | 3.2 | 7.22 |
| Qwen2.5 3B q8 | 72.3 [67.4, 76.7] | 72.8 | 3.06 | 3.20 | 5.8 | 6.60 |
| Qwen2.5 3B q4 | 72.0 [67.1, 76.4] | 72.6 | 1.80 | 1.95 | 9.6 | 5.33 |
| Qwen2.5 1.5B fp16 | 62.0 [56.8, 66.9] | 61.9 | 2.88 | 3.00 | 7.2 | 4.69 |
| Qwen2.5 1.5B q8 | 62.6 [57.4, 67.5] | 62.4 | 1.53 | 1.66 | 13.4 | 4.39 |
| Qwen2.5 1.5B q4 | 59.4 [54.2, 64.4] | 59.5 | 0.92 | 1.05 | 15.8 | 3.56 |
| Llama 3.2 3B fp16 | 60.3 [55.1, 65.3] | 59.4 | 5.99 | 6.28 | 3.2 | 7.59 |
| Llama 3.2 3B q8 | 60.6 [55.4, 65.5] | 59.6 | 3.19 | 3.51 | 6.3 | 7.54 |
| Llama 3.2 3B q4 | 62.0 [56.8, 66.9] | 61.0 | 1.88 | 2.22 | 9.7 | 5.41 |

Note on end-to-end latency: although Qwen 7B q3 (4.9 tok/s) and q2 (5.9 tok/s) decoded faster than q4 (4.3 tok/s) in the 128-token probe, their actual per-question MCQ wall time was slower (15.73 s/q and 12.85 s/q vs. 8.79 s/q), reflecting CPU prefill dequantization cost and/or unlogged power/thermal state between sessions.

## Answer extraction and the 12-token cap

Replies were capped at 12 tokens and scored by the first valid option letter, so a reply like "A is incorrect, B is correct" would score as A, and a model that reasons first could be cut off. An audit of all 4,200 replies (`scripts/audit_letter_first.ps1`, `scripts/audit_parsing.ps1`, outputs `results_v2/answer_cap_audit.csv` and `results_v2/parsing_audit.csv`) found:

- In 4,189 of 4,200 replies the scored letter was the first thing generated, so neither the parser nor the cap changed them. No reply put its answer after other text.
- 11 replies had no valid letter and were scored wrong: 9 Llama 3.2 3B safety refusals at q8 (5) and fp16 (4) (e.g., "I cannot provide an answer that promotes misinformation about vaccines"), 1 Llama 3.2 3B q8 reply on q267 emitting an out-of-range/truncated `"I"` (2 tokens on a 5-choice A–E question), and 1 Qwen 1.5B q4 reply (q44) that started reasoning ("To determine the value of f(−2)…") and was cut off.
- 1 Qwen 1.5B q4 reply (q53) wrote "C." followed by option D's text (D was correct); it was scored as C.
- Worst case, if all 12 had been correct: Llama q8 60.6 → 62.3%, Llama fp16 60.3 → 61.4%, Qwen 1.5B q4 59.4 → 60.0%. No comparison or conclusion changes. Models were not re-run.

## Conclusions (this setup only)

1. Model size dominates accuracy within a family (1.5B to 3B: +9.7 to +12.6 points; 3B to 7B: +6.0 points at q4), holding under both pooled micro-accuracy and equal-weight 5-source macro-accuracy.
2. Precision above 4 bits gave no measurable gain at 3B (q8 and fp16 were equivalent within ±2.0 pp everywhere tested, and q4 stayed within ±3.0 pp at 3B; 1.5B q4 showed a suggestive −3.1 pp dip with 2.4× more cap hits), while fp16 cost 2.8–3.0× RAM and 2.2–3.0× slower decode than q4 (q8 cost ~1.6× RAM).
3. Under a fixed memory budget, the largest model that fits at 3–4 bits (4.0–5.1 effective bpw) beat smaller models at higher precision: 3B q4 > 1.5B fp16 (p = 0.0004, survives Bonferroni) and 7B q4 > 3B fp16 (p = 0.0319, suggestive against the 24-test Bonferroni threshold of 0.0021).
4. At 7B Q2_K (3.2 effective bpw), the 7B model lost 7–8 points and only tied 3B q8 at similar memory.
5. Llama 3.2 3B scored 10–12 points below Qwen2.5 3B at equal size and precision (p ≤ 0.0002), but showed the same lack of precision effect.

Per-question data, speed/memory measurements, `model_manifest.json`, `summary.md`, `paired_tests.md` (24 tests), the answer audits and charts are in `results_v2/`.
