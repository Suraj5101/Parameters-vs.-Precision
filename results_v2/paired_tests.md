| Comparison | A acc | B acc | Diff (pp) | 95% CI (pp) | 90% TOST CI (pp) | A-only right | B-only right | exact McNemar p |
|---|---|---|---|---|---|---|---|---|
| Precision effect, Qwen2.5 1.5B: q4 vs q8 | 59.4 | 62.6 | -3.1 | [-6.4, +0.2] | [-5.9, -0.4] | 11 | 22 | 0.0801 |
| Precision effect, Qwen2.5 1.5B: q8 vs fp16 | 62.6 | 62.0 | +0.6 | [-0.5, +1.7] | [-0.4, +1.5] | 2 | 0 | 0.5000 |
| Precision effect, Qwen2.5 1.5B: q4 vs fp16 | 59.4 | 62.0 | -2.6 | [-5.8, +0.7] | [-5.3, +0.2] | 12 | 21 | 0.1628 |
| Precision effect, Qwen2.5 3B: q4 vs q8 | 72.0 | 72.3 | -0.3 | [-3.2, +2.6] | [-2.7, +2.1] | 12 | 13 | 1.0000 |
| Precision effect, Qwen2.5 3B: q8 vs fp16 | 72.3 | 72.6 | -0.3 | [-1.2, +0.7] | [-1.1, +0.5] | 0 | 1 | 1.0000 |
| Precision effect, Qwen2.5 3B: q4 vs fp16 | 72.0 | 72.6 | -0.6 | [-3.5, +2.4] | [-3.0, +1.9] | 12 | 14 | 0.8450 |
| Precision effect, Qwen2.5 7B: q2 vs q4 | 70.0 | 78.0 | -8.0 | [-12.3, -3.6] | [-11.6, -4.3] | 16 | 44 | 0.0004 |
| Precision effect, Qwen2.5 7B: q3 vs q4 | 77.1 | 78.0 | -0.9 | [-3.6, +1.9] | [-3.2, +1.5] | 10 | 13 | 0.6776 |
| Precision effect, Qwen2.5 7B: q2 vs q3 | 70.0 | 77.1 | -7.1 | [-11.6, -2.6] | [-10.9, -3.3] | 20 | 45 | 0.0026 |
| Precision effect, Llama 3.2 3B: q4 vs q8 | 62.0 | 60.6 | +1.4 | [-2.0, +4.8] | [-1.4, +4.3] | 20 | 15 | 0.4996 |
| Precision effect, Llama 3.2 3B: q8 vs fp16 | 60.6 | 60.3 | +0.3 | [-1.4, +2.0] | [-1.1, +1.7] | 4 | 3 | 1.0000 |
| Precision effect, Llama 3.2 3B: q4 vs fp16 | 62.0 | 60.3 | +1.7 | [-1.3, +4.7] | [-0.9, +4.3] | 17 | 11 | 0.3449 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 7B q2 vs 3B q8 | 70.0 | 72.3 | -2.3 | [-7.5, +3.0] | [-6.7, +2.2] | 40 | 48 | 0.4557 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 7B q2 vs 1.5B fp16 | 70.0 | 62.0 | +8.0 | [+2.7, +13.2] | [+3.5, +12.4] | 59 | 31 | 0.0042 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 7B q3 vs 3B q8 | 77.1 | 72.3 | +4.9 | [+0.1, +9.6] | [+0.9, +8.8] | 44 | 27 | 0.0568 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 7B q4 vs 3B fp16 | 78.0 | 72.6 | +5.4 | [+0.7, +10.1] | [+1.4, +9.4] | 45 | 26 | 0.0319 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 7B q4 vs 3B q8 | 78.0 | 72.3 | +5.7 | [+0.9, +10.4] | [+1.7, +9.7] | 46 | 26 | 0.0245 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 7B q4 vs 1.5B q8 | 78.0 | 62.6 | +15.4 | [+10.3, +20.4] | [+11.1, +19.6] | 71 | 17 | 0.0000 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 3B q4 vs 1.5B fp16 | 72.0 | 62.0 | +10.0 | [+4.6, +15.3] | [+5.4, +14.5] | 65 | 30 | 0.0004 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 3B q4 vs 1.5B q8 | 72.0 | 62.6 | +9.4 | [+4.0, +14.7] | [+4.9, +13.9] | 63 | 30 | 0.0008 |
| Bigger+compressed vs smaller+precise, Qwen2.5: 7B q4 vs 3B q4 | 78.0 | 72.0 | +6.0 | [+1.6, +10.3] | [+2.3, +9.6] | 41 | 20 | 0.0099 |
| Cross-family, 3B q4: Qwen2.5 vs Llama 3.2 | 72.0 | 62.0 | +10.0 | [+4.8, +15.1] | [+5.6, +14.3] | 61 | 26 | 0.0002 |
| Cross-family, 3B q8: Qwen2.5 vs Llama 3.2 | 72.3 | 60.6 | +11.7 | [+6.4, +16.9] | [+7.2, +16.1] | 67 | 26 | 0.0000 |
| Cross-family, 3B fp16: Qwen2.5 vs Llama 3.2 | 72.6 | 60.3 | +12.3 | [+6.9, +17.5] | [+7.8, +16.6] | 68 | 25 | 0.0000 |