# Project Status Report
**Project Title:** Parameters vs. Precision: Evaluating the Pareto Frontier of LLMs on Consumer Hardware
**Student:** Suraj Singh
**Date:** September 22, 2026

## 1. Objective
This project evaluates whether it is better to run a small AI language model at full
precision, or a larger model compressed (quantized) to lower precision, when working
under the memory and compute limits of ordinary consumer hardware. The goal is to find
the best trade-off point — the "Pareto frontier" — between model accuracy, response
speed, and memory usage.

## 2. Test Environment
- **Hardware:** Consumer laptop, CPU-only (no dedicated GPU), 16 GB RAM
- **Software:** Ollama (local LLM runtime), Python 3.11 for automated testing
- This setup was chosen deliberately to reflect what a typical student or small business
  could actually run, rather than data-center-grade hardware.

## 3. Methodology
1. **Benchmark design:** Created a 20-question test set spanning 6 categories —
   general knowledge, math, logical reasoning, coding, instruction-following, and
   language/summarization — to fairly evaluate different types of model capability.
2. **Models selected:** Four openly available models spanning a range of sizes:
   - Llama 3.2 (1B parameters)
   - Qwen 2.5 (1.5B parameters)
   - Llama 3.2 (3B parameters)
   - Phi-3.5 mini (3.8B parameters)
3. **Automated testing:** Built a Python script that sends each of the 20 questions to
   each model via Ollama's API and records the response, total response time, and
   generation speed (tokens/second).
4. **Accuracy scoring:** Each model's answers are being manually scored as correct,
   partial, or incorrect against expected answers.
5. **Analysis (upcoming):** Combine speed, memory footprint, and accuracy scores into a
   single comparison and plot the Pareto frontier — the set of models that offer the
   best accuracy for their resource cost, with no other option beating them on both
   dimensions simultaneously.

## 4. Results So Far

| Model | Parameters | Avg. Speed (tokens/sec) | Accuracy (out of 20) | Peak Memory |
|---|---|---|---|---|
| Qwen 2.5 | 1.5B | 22.5 | 80.0% | 1.09 GB |
| Llama 3.2 | 1B | 18.7 | 67.5% | 1.42 GB |
| Llama 3.2 | 3B | 11.2 | 87.5% | 2.38 GB |
| Phi-3.5 mini | 3.8B | 4.4 | 87.5% | 3.55 GB |

All four models have been fully benchmarked for speed, accuracy (scored manually
against expected answers across the 6 test categories), and peak RAM usage during
inference.

## 5. Pareto Frontier Analysis

Plotting accuracy against speed reveals two models sitting on the Pareto frontier —
i.e., no other tested model beats them on both dimensions at once:

- **Qwen 2.5 (1.5B)** — best speed/accuracy balance for constrained hardware: nearly as
  fast as the smallest model while scoring well above it on accuracy.
- **Llama 3.2 (3B)** — best raw accuracy, worth the added latency when correctness
  matters more than response time.

The other two models are **dominated** (a worse choice on both axes than an available
alternative):
- **Llama 3.2 (1B)** is beaten by Qwen 2.5 1.5B on both speed and accuracy.
- **Phi-3.5 mini (3.8B)** ties Llama 3.2 3B on accuracy but runs at less than half the
  speed, with occasional text corruption artifacts observed in its output (e.g. garbled
  words in code generation), likely related to its GGUF quantization/packaging.

**Key early takeaways:**
1. Response speed drops roughly in proportion to (and sometimes faster than) parameter
   count on identical CPU-only hardware.
2. Parameter count alone does not determine speed — Phi-3.5 mini (3.8B) was far slower
   than the similarly-sized Llama 3.2 (3B), indicating that model architecture and
   quantization format matter as much as raw size.
3. Most accuracy loss in the smaller/faster models came from answers being cut off
   mid-reasoning rather than being flatly wrong — suggesting response length limits
   also need to be accounted for in a fair comparison (noted as a methodology
   limitation, see Section 6).

## 6. Precision Comparison (Fixed Model Size, Varying Bit-Precision)

To directly test the "Precision" half of the project's core question, the same model
(Llama 3.2, 3B parameters) was run at three different quantization/precision levels,
holding parameter count constant:

| Precision | File Size | Avg. Speed (tokens/sec) | Accuracy (out of 20) | Peak Memory |
|---|---|---|---|---|
| q4 (4-bit, default) | 2.0 GB | 11.2 | 87.5% | 2.38 GB |
| q8 (8-bit) | 3.4 GB | 6.76 | 92.5% | 3.69 GB |
| fp16 (16-bit, full precision) | 6.4 GB | 3.87 | 95.0% | 6.49 GB |

**Finding:** Precision alone produces a clear, monotonic trade-off — each step up in
bit-precision roughly halves generation speed while yielding a comparatively small
accuracy gain. Going from q4 to q8 cost about 40% of speed for a 5-point accuracy gain;
going from q8 to fp16 cost a further ~43% of speed for only a 2.5-point gain. This shows
diminishing returns: on constrained consumer hardware, the default 4-bit quantized
model already captures most of the achievable accuracy, and paying for higher precision
mainly sacrifices speed rather than meaningfully improving correctness. This is the
project's key result connecting directly to its title.

## 7. Pareto Frontier Charts

Three charts were produced from the complete dataset (see `results/` folder):
1. `pareto_speed_vs_accuracy.png` — accuracy vs. speed across the 4 models.
   Qwen 2.5 (1.5B) and Llama 3.2 (3B) form the Pareto frontier; Llama 3.2 (1B) and
   Phi-3.5 mini (3.8B) are dominated.
2. `pareto_memory_vs_accuracy.png` — accuracy vs. peak RAM usage across the 4 models.
   Same frontier models (Qwen 1.5B, Llama 3B) are optimal on memory too.
3. `precision_speed_vs_accuracy.png` — accuracy vs. speed for Llama 3.2 (3B) at three
   precisions (q4/q8/fp16). Shows a clear diminishing-returns curve: each precision
   increase costs much more speed than it gains in accuracy.

## 8. Next Steps
1. Finalize written analysis and recommendations for the report.
2. Prepare presentation/demo materials.

## 9. Expected Contribution
Rather than relying on published benchmarks (usually run on high-end GPUs), this project
produces original, reproducible data on how these models actually behave on the kind of
hardware most students and small organizations have access to — offering a practical
answer to "which AI model should I actually run on my own laptop?"
