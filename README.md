# Parameters-vs.-Precision

Benchmarking small local LLMs: model size vs. quantization precision, comparing accuracy, speed and memory.

**Question:** on limited hardware, is it better to run a smaller model at higher precision, or a larger model quantized to lower precision?

## Setup of the study

- **Models:** 12 instruction-tuned GGUF configurations from the Ollama library: Qwen2.5 1.5B and 3B (q4, q8, fp16), Qwen2.5 7B (q2, q3, q4) and Llama 3.2 3B (q4, q8, fp16).
- **Benchmark:** 350 auto-scored multiple-choice questions, temperature 0, seed 0.
- **Hardware:** one laptop, Intel Core i3-1315U, 16 GB RAM, CPU only, Ollama.

## Results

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

![Accuracy vs. peak RAM](results_v2/acc_vs_ram.png)

### Conclusions (this setup only)

1. Within the Qwen2.5 family, model size drove accuracy: 1.5B to 3B added 9.7 to 12.6 points, and 3B to 7B 6.0 points at q4 (consistent under both pooled micro-accuracy and equal-weight 5-source macro-accuracy).
2. Precision above 4 bits gave no statistically significant gain (`q8` and `fp16` equivalent within ±2.0 pp everywhere tested; `q4` within ±3.0 pp at 3B, while `1.5B q4` dipped −3.1 pp with 2.4× more cap hits), whereas `fp16` used 2.8–3.0× the RAM of `q4` and ran 2.2–3.0× slower (`q8` used ~1.6× RAM).
3. Larger models at 3 to 4 bits (4.0–5.1 effective bits/weight) beat smaller models that used more memory at higher precision: 3B q4 over 1.5B fp16 (p = 0.0004, survives Bonferroni), and 7B q4 over 3B fp16 (p = 0.0319, suggestive against the 24-test Bonferroni threshold of 0.0021). Note that while 7B q3 and q2 decoded faster in the 128-token probe, their end-to-end MCQ latency (`Wall s/q`) was slower than 7B q4.
4. At 7B Q2_K (3.2 effective bits/weight), the 7B model lost 7 to 8 points and was not significantly different from 3B q8 at similar memory.
5. Llama 3.2 3B scored 10 to 12 points below Qwen2.5 3B at the same precision (p ≤ 0.0002), and also showed no significant precision effect.

P-values are from exact McNemar tests on the same 350 questions (24 tests in [paired_tests.md](results_v2/paired_tests.md)). All measurements come from a single CPU-only machine, so they may not transfer to GPUs or other hardware. Full details are in [results/status_report.md](results/status_report.md) and `results/status_report.docx`.

## Repository layout

| Path | Contents |
|---|---|
| `benchmark/questions_v2.json` | The 350-question benchmark |
| `benchmark/questions.json` | Earlier, smaller question set |
| `scripts/` | Dataset building, evaluation, analysis, audit and report scripts |
| `results_v2/` | Final per-question results, speed and memory data, `model_manifest.json`, tests, audits and charts |
| `results/` | Final status report, plus earlier results and run logs |

## Running it

Requirements: [Ollama](https://ollama.com), Python (3.11.9 was used) and these packages:

```bash
pip install requests psutil matplotlib
```

Evaluate one model, then rebuild the summaries and charts (note `analyze.py` only requires `matplotlib` and runs offline using `results_v2/model_manifest.json`):

```bash
ollama pull qwen2.5:3b-instruct-q4_K_M
python scripts/run_eval.py qwen2.5:3b-instruct-q4_K_M
python scripts/analyze.py
```

`run_eval.py` resumes from existing files in `results_v2/`, so it skips questions and speed tests already recorded there. For a fresh run, move that model's `.csv` and `.speed.json` files elsewhere first. Ollama must be running for `run_eval.py`.

`scripts/run_queue.ps1` and `scripts/backfill_after_queue.sh` contain a local folder path; edit it before using them.

## Dataset credits and licenses

`benchmark/questions_v2.json` holds a fixed-seed sample (`SEED=20260922`) from these datasets, converted to a common multiple-choice format by `scripts/build_dataset.py`.

| Dataset | Questions | License listed on Hugging Face |
|---|---|---|
| [MMLU](https://huggingface.co/datasets/cais/mmlu) | 120 (44 of 57 subjects) | MIT |
| [ARC-Challenge](https://huggingface.co/datasets/allenai/ai2_arc) | 80 | CC BY-SA 4.0 |
| [HellaSwag](https://huggingface.co/datasets/Rowan/hellaswag) | 50 | MIT |
| [TruthfulQA (MC1)](https://huggingface.co/datasets/truthfulqa/truthful_qa) | 50 | Apache 2.0 |
| [BoolQ](https://huggingface.co/datasets/google/boolq) | 50 | CC BY-SA 3.0 |

The questions remain under their original licenses.
