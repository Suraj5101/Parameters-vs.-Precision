| Comparison | A acc | B acc | A-only right | B-only right | exact McNemar p |
|---|---|---|---|---|---|
| Precision effect, Qwen2.5 1.5B: q4 vs q8 | 59.4 | 62.6 | 11 | 22 | 0.080 |
| Precision effect, Qwen2.5 1.5B: q8 vs fp16 | 62.6 | 62.0 | 2 | 0 | 0.500 |
| Precision effect, Qwen2.5 1.5B: q4 vs fp16 | 59.4 | 62.0 | 12 | 21 | 0.163 |
| Precision effect, Qwen2.5 3B: q4 vs q8 | 72.0 | 72.3 | 12 | 13 | 1.000 |
| Precision effect, Qwen2.5 3B: q8 vs fp16 | 72.3 | 72.6 | 0 | 1 | 1.000 |
| Precision effect, Qwen2.5 3B: q4 vs fp16 | 72.0 | 72.6 | 12 | 14 | 0.845 |
| Precision effect, Qwen2.5 7B: q2 vs q4 | 70.0 | 78.0 | 16 | 44 | 0.000 |
| Precision effect, Qwen2.5 7B: q3 vs q4 | 77.1 | 78.0 | 10 | 13 | 0.678 |
| Precision effect, Qwen2.5 7B: q2 vs q3 | 70.0 | 77.1 | 20 | 45 | 0.003 |
| Precision effect, Llama 3.2 3B: q4 vs q8 | 62.0 | 60.6 | 20 | 15 | 0.500 |
| Precision effect, Llama 3.2 3B: q8 vs fp16 | 60.6 | 60.3 | 4 | 3 | 1.000 |
| Precision effect, Llama 3.2 3B: q4 vs fp16 | 62.0 | 60.3 | 17 | 11 | 0.345 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 7B q2 vs 3B q8 | 70.0 | 72.3 | 40 | 48 | 0.456 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 7B q2 vs 1.5B fp16 | 70.0 | 62.0 | 59 | 31 | 0.004 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 7B q3 vs 3B q8 | 77.1 | 72.3 | 44 | 27 | 0.057 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 7B q4 vs 3B fp16 | 78.0 | 72.6 | 45 | 26 | 0.032 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 7B q4 vs 3B q8 | 78.0 | 72.3 | 46 | 26 | 0.024 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 7B q4 vs 1.5B q8 | 78.0 | 62.6 | 71 | 17 | 0.000 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 3B q4 vs 1.5B fp16 | 72.0 | 62.0 | 65 | 30 | 0.000 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 3B q4 vs 1.5B q8 | 72.0 | 62.6 | 63 | 30 | 0.001 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 7B q4 vs 3B q4 | 78.0 | 72.0 | 41 | 20 | 0.010 |