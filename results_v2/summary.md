| Model | Family | Size | Quant | Acc % [95% CI] | File GB | Peak RAM GB | Gen tok/s | Unparsed |
|---|---|---|---|---|---|---|---|---|
| llama3.2:3b | Llama 3.2 | 3B | q4 | 62.0 [56.8, 66.9] | 2.0 | 2.22 | 9.7 | 0 |
| llama3.2:3b-instruct-q8_0 | Llama 3.2 | 3B | q8 | 60.6 [55.4, 65.5] | 3.4 | 3.51 | 6.3 | 6 |
| llama3.2:3b-instruct-fp16 | Llama 3.2 | 3B | fp16 | 60.3 [55.1, 65.3] | 6.4 | 6.28 | 3.2 | 4 |
| qwen2.5:1.5b-instruct-q8_0 | Qwen2.5 | 1.5B | q8 | 62.6 [57.4, 67.5] | 1.6 | 1.66 | 13.4 | 0 |
| qwen2.5:1.5b-instruct-fp16 | Qwen2.5 | 1.5B | fp16 | 62.0 [56.8, 66.9] | 3.1 | 3.00 | 7.2 | 0 |
| qwen2.5:1.5b-instruct-q4_K_M | Qwen2.5 | 1.5B | q4 | 59.4 [54.2, 64.4] | 1.0 | 1.05 | 15.8 | 1 |
| qwen2.5:3b-instruct-fp16 | Qwen2.5 | 3B | fp16 | 72.6 [67.7, 77.0] | 6.2 | 5.90 | 3.2 | 0 |
| qwen2.5:3b-instruct-q8_0 | Qwen2.5 | 3B | q8 | 72.3 [67.4, 76.7] | 3.3 | 3.20 | 5.8 | 0 |
| qwen2.5:3b-instruct-q4_K_M | Qwen2.5 | 3B | q4 | 72.0 [67.1, 76.4] | 1.9 | 1.95 | 9.6 | 0 |
| qwen2.5:7b-instruct-q4_K_M | Qwen2.5 | 7B | q4 | 78.0 [73.4, 82.0] | 4.7 | 4.56 | 4.3 | 0 |
| qwen2.5:7b-instruct-q3_K_M | Qwen2.5 | 7B | q3 | 77.1 [72.5, 81.2] | 3.8 | 3.75 | 4.9 | 0 |
| qwen2.5:7b-instruct-q2_K | Qwen2.5 | 7B | q2 | 70.0 [65.0, 74.6] | 3.0 | 3.01 | 5.9 | 0 |

Per-source accuracy (%):

| Model | arc_challenge | boolq | hellaswag | mmlu | truthfulqa_mc1 |
|---|---|---|---|---|---|
| llama3.2:3b | 78.8 | 76.0 | 60.0 | 58.3 | 32.0 |
| llama3.2:3b-instruct-q8_0 | 80.0 | 76.0 | 54.0 | 55.8 | 32.0 |
| llama3.2:3b-instruct-fp16 | 80.0 | 76.0 | 54.0 | 55.0 | 32.0 |
| qwen2.5:1.5b-instruct-q8_0 | 76.2 | 86.0 | 50.0 | 57.5 | 42.0 |
| qwen2.5:1.5b-instruct-fp16 | 75.0 | 86.0 | 50.0 | 56.7 | 42.0 |
| qwen2.5:1.5b-instruct-q4_K_M | 71.2 | 82.0 | 46.0 | 54.2 | 44.0 |
| qwen2.5:3b-instruct-fp16 | 85.0 | 76.0 | 86.0 | 65.8 | 52.0 |
| qwen2.5:3b-instruct-q8_0 | 85.0 | 76.0 | 86.0 | 65.0 | 52.0 |
| qwen2.5:3b-instruct-q4_K_M | 85.0 | 78.0 | 88.0 | 64.2 | 48.0 |
| qwen2.5:7b-instruct-q4_K_M | 92.5 | 86.0 | 80.0 | 75.0 | 52.0 |
| qwen2.5:7b-instruct-q3_K_M | 92.5 | 80.0 | 90.0 | 72.5 | 48.0 |
| qwen2.5:7b-instruct-q2_K | 85.0 | 82.0 | 70.0 | 61.7 | 54.0 |