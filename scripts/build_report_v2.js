// Builds results/status_report.docx (final report: all 12 configurations complete).
// Re-run after editing the content below:  node scripts/build_report_v2.js && python scripts/strip_zip_dirs.py results/status_report.docx
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, HeadingLevel, AlignmentType,
  LevelFormat, WidthType, BorderStyle, ShadingType, Footer, PageNumber, ImageRun,
} = require("docx");

const FONT = "Arial";
const ROOT = path.join(__dirname, "..");

function runs(text, base = {}) {
  return text.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((s) =>
    s.startsWith("**")
      ? new TextRun({ text: s.slice(2, -2), bold: true, font: FONT, ...base })
      : new TextRun({ text: s, font: FONT, ...base }));
}
const P = (text, o = {}) => new Paragraph({ children: runs(text, o.run), spacing: { after: 120 }, ...o.para });
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: t, font: FONT })] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: t, font: FONT })] });
const bullet = (t) => new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: runs(t), spacing: { after: 60 } });
const num = (ref, t) => new Paragraph({ numbering: { reference: ref, level: 0 }, children: runs(t), spacing: { after: 60 } });
const caption = (t) => new Paragraph({ children: runs(t, { size: 18, italics: true, color: "555555" }), spacing: { after: 200 } });
const gap = () => new Paragraph({ children: [], spacing: { after: 80 } });

const border = { style: BorderStyle.SINGLE, size: 4, color: "BBBBBB" };
const borders = { top: border, bottom: border, left: border, right: border };
function table(widths, header, rows, opts = {}) {
  const sz = opts.size || 18;
  const cell = (t, w, hdr) => new TableCell({
    width: { size: w, type: WidthType.DXA }, borders,
    shading: hdr ? { fill: "DCE6F1", type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 50, bottom: 50, left: 90, right: 90 },
    children: [new Paragraph({ children: runs(t, { size: sz, bold: hdr || undefined }) })],
  });
  return new Table({
    width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
    columnWidths: widths,
    rows: [
      new TableRow({ tableHeader: true, children: header.map((h, i) => cell(h, widths[i], true)) }),
      ...rows.map((r) => new TableRow({ children: r.map((c, i) => cell(c, widths[i], false)) })),
    ],
  });
}
function image(file, w, h) {
  return new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 80, after: 60 },
    children: [new ImageRun({ type: "png", data: fs.readFileSync(path.join(ROOT, "results_v2", file)),
      transformation: { width: w, height: h },
      altText: { title: file, description: file, name: file } })],
  });
}

const c = [];

// ---- Title ----
c.push(new Paragraph({ spacing: { after: 60 },
  children: [new TextRun({ text: "Project Report: Final Results", bold: true, size: 36, font: FONT })] }));
c.push(P("**Parameters vs. Precision: Evaluating the Pareto Frontier of LLMs on Consumer Hardware**"));
c.push(P("**Student:** Suraj Singh      **Date:** November 17, 2026"));
c.push(P("**Status:** All 12 model configurations have been evaluated on the 350-question benchmark. Results below are final for this study."));

// ---- 1 ----
c.push(H1("1. Objective"));
c.push(P("Is it better to run a smaller language model at higher numerical precision, or a larger model compressed (quantized) to lower precision, when memory and compute are limited? This project measures accuracy, speed and memory for models of the same family at different sizes and precisions, and looks for the Pareto frontier."));

// ---- 2 ----
c.push(H1("2. Scope of the Claims"));
c.push(P("All measurements come from **one CPU-only laptop (Intel Core i3-1315U, 16 GB RAM, no dedicated GPU) running Ollama with GGUF-quantized models** (full specification in Section 3). No GPU experiments were run, and no GPU-based leaderboard (for example the Open LLM Leaderboard) was reproduced or compared against. The conclusions therefore describe CPU-only local inference in this setup. They do not show how published GPU benchmarks transfer to consumer hardware, and should not be read as doing so."));

// ---- 3 ----
c.push(H1("3. Hardware and Software"));
c.push(P("Every model was run on the same laptop, one model at a time, with nothing else running inference."));
c.push(table([2300, 7060], ["Component", "Specification"], [
  ["Laptop", "ASUS ExpertBook B1403CVA"],
  ["CPU", "Intel Core i3-1315U (13th generation, mobile): 6 cores (2 performance + 4 efficiency), 8 threads, 1.2 GHz base, up to 4.5 GHz boost, 10 MB L3 cache, 15 W base power"],
  ["GPU", "Intel UHD Graphics (integrated). **Not used:** Ollama reported every model as running “100% CPU”."],
  ["Memory", "16 GB DDR5-5200, one module (single-channel); about 15.6–15.9 GB usable by Windows"],
  ["Storage", "512 GB NVMe SSD"],
  ["Operating system", "Windows 11 Pro (build 26200 at the time of the runs)"],
  ["Power", "Windows “Balanced” power plan. Whether the laptop was on mains power or battery during each run was not logged."],
  ["Inference runtime", "Ollama (llama.cpp engine) running GGUF model files on the CPU backend. The exact Ollama version was not recorded, and that installation has since been removed."],
  ["Evaluation code", "Python 3.11.9 (requests, psutil, matplotlib), calling Ollama’s local HTTP API"],
  ["Inference settings", "Temperature 0, seed 0, context window 2,048 tokens; at most 12 generated tokens per question (128 for the speed probe)"],
], { size: 18 }));
c.push(gap());

// ---- 4 ----
c.push(H1("4. What Changed Since the Previous Report"));
c.push(P("The first report (archived as status_report_v1_archived.md) had three weaknesses, now addressed:"));
c.push(num("changes", "**Sample size.** 20 hand-written questions are too few: one question is 5 percentage points. The benchmark now has **350 questions** from public datasets."));
c.push(num("changes", "**Over-broad claim.** The earlier report said published GPU-based benchmarks “do not necessarily predict real-world behavior on consumer hardware”. No GPU system was tested, so that claim was removed (Section 2)."));
c.push(num("changes", "**Model selection.** The first four models came from different families and also used different quantizations (Llama 3.2 1B was Q8_0, Qwen 2.5 1.5B was Q4_K_M, Phi-3.5 was Q4_0), so size, architecture and precision were mixed. The new design compares **models within one family** across sizes and precisions, with a second family as a check."));
c.push(P("The earlier cross-family findings are treated as preliminary and confounded, and are not carried forward.", { para: { spacing: { before: 120, after: 120 } } }));

// ---- 5 ----
c.push(H1("5. Methodology"));
c.push(H2("5.1 Benchmark (350 questions, automatically scored)"));
c.push(P("Questions are sampled with a fixed random seed from public datasets. All are multiple-choice, so scoring is automatic and reproducible with no manual grading."));
c.push(table([2600, 1300, 5460], ["Source", "Questions", "Measures"], [
  ["MMLU", "120", "Broad knowledge across 57 subjects"],
  ["ARC-Challenge", "80", "Grade-school science reasoning"],
  ["HellaSwag", "50", "Commonsense sentence completion"],
  ["TruthfulQA (MC1)", "50", "Resisting common misconceptions"],
  ["BoolQ", "50", "Yes/no reading comprehension"],
]));
c.push(gap());
c.push(P("Answer options are balanced across letters (TruthfulQA options are shuffled, because the dataset lists the correct answer first). The model is asked to reply with only the answer letter, and the first valid letter is scored. A reply with no valid letter (for example a refusal) counts as wrong and is reported as “unparsed”."));

c.push(H2("5.2 Models: exact names and formats"));
c.push(P("All 12 configurations are **instruction-tuned** models downloaded from the Ollama library as **GGUF** files (the llama.cpp model format). They are quantized versions of four original model releases on Hugging Face: **Qwen/Qwen2.5-1.5B-Instruct**, **Qwen/Qwen2.5-3B-Instruct**, **Qwen/Qwen2.5-7B-Instruct** (primary family, Alibaba) and **meta-llama/Llama-3.2-3B-Instruct** (second family, Meta). Qwen2.5 7B was not run at q8 or fp16 because those versions do not fit comfortably in 16 GB of RAM."));
c.push(P("Short names used in this report, and what each quantization format means:"));
c.push(table([1500, 1700, 6160], ["Short name", "GGUF type", "Meaning"], [
  ["fp16", "F16", "16-bit floating point. Not quantized (a direct conversion of the original 16-bit weights)."],
  ["q8", "Q8_0", "8-bit integers in blocks of 32 weights, with one scale per block."],
  ["q4", "Q4_K_M", "llama.cpp “k-quant”: most weights at 4 bits; some sensitive layers kept at 6 bits (“M” = medium mix)."],
  ["q3", "Q3_K_M", "k-quant: most weights at 3 bits; some layers kept at 4–6 bits."],
  ["q2", "Q2_K", "k-quant: most weights at 2 bits; several layers kept at 3–6 bits."],
], { size: 18 }));
c.push(gap());
c.push(table([1700, 3060, 900, 1100, 1300, 1300], ["Short name", "Exact Ollama tag", "Params", "GGUF type", "≈ Bits/weight", "File size (GB)"], [
  ["Qwen2.5 1.5B q4", "qwen2.5:1.5b-instruct-q4_K_M", "1.54B", "Q4_K_M", "5.1", "0.99"],
  ["Qwen2.5 1.5B q8", "qwen2.5:1.5b-instruct-q8_0", "1.54B", "Q8_0", "8.3", "1.6"],
  ["Qwen2.5 1.5B fp16", "qwen2.5:1.5b-instruct-fp16", "1.54B", "F16", "16.1", "3.1"],
  ["Qwen2.5 3B q4", "qwen2.5:3b-instruct-q4_K_M", "3.09B", "Q4_K_M", "4.9", "1.9"],
  ["Qwen2.5 3B q8", "qwen2.5:3b-instruct-q8_0", "3.09B", "Q8_0", "8.5", "3.3"],
  ["Qwen2.5 3B fp16", "qwen2.5:3b-instruct-fp16", "3.09B", "F16", "16.1", "6.2"],
  ["Qwen2.5 7B q4", "qwen2.5:7b-instruct-q4_K_M", "7.62B", "Q4_K_M", "4.9", "4.7"],
  ["Qwen2.5 7B q3", "qwen2.5:7b-instruct-q3_K_M", "7.62B", "Q3_K_M", "4.0", "3.8"],
  ["Qwen2.5 7B q2", "qwen2.5:7b-instruct-q2_K", "7.62B", "Q2_K", "3.1", "3.0"],
  ["Llama 3.2 3B q4", "llama3.2:3b (= 3b-instruct-q4_K_M)", "3.21B", "Q4_K_M", "5.0", "2.0"],
  ["Llama 3.2 3B q8", "llama3.2:3b-instruct-q8_0", "3.21B", "Q8_0", "8.5", "3.4"],
  ["Llama 3.2 3B fp16", "llama3.2:3b-instruct-fp16", "3.21B", "F16", "16.0", "6.4"],
], { size: 16 }));
c.push(caption("Table A. Model configurations. Bits/weight = file size × 8 ÷ parameter count, so it includes the embedding and output layers that every format keeps at higher precision. This is why “q4” files average about 5 bits and “q2” about 3 bits per weight; the q2/q3/q4 labels describe the bulk of the weights, not the whole file."));
c.push(P("For exact identification, the first 12 characters of the SHA-256 digest of each GGUF weight file, from the download log, are: Qwen 1.5B q4 183715c43589, 1.5B q8 144ea9981a90, 1.5B fp16 2b9e80eacde5, 3B fp16 bfa0216b48c7, 7B q4 2bada8a74506, 7B q3 427b3d95aca8, 7B q2 799735a41f23. For Llama the Ollama manifest digests were recorded instead: q4 a80c4f17acd5, q8 e410b836fe61, fp16 195a8c01d91e. The digests for Qwen 3B q4 and q8 were not recorded.", { run: { size: 18 } }));
c.push(P("The central comparisons are made at **similar memory footprints**, for example 7B at q2 (3.0 GB) vs. 3B at q8 (3.3 GB), and 7B at q4 (4.7 GB) vs. 3B at fp16 (6.2 GB)."));

c.push(H2("5.3 Measurements"));
c.push(bullet("**Accuracy:** % correct out of 350, with a 95% Wilson confidence interval (about ±5 points at this sample size)."));
c.push(bullet("**Significance:** models are compared on the same questions with an exact McNemar test (22 paired tests in total)."));
c.push(bullet("**Speed:** generation tokens/sec from a separate fixed-length (128-token) probe, averaged over 3 warm runs on an otherwise idle machine."));
c.push(bullet("**Memory:** model file size, and peak resident memory of the Ollama model-runner process."));

c.push(H2("5.4 How answers were extracted, and an audit of the 12-token cap"));
c.push(P("Each question ended with the instruction “Reply with ONLY the letter of the correct answer” and “Answer:”, and generation was stopped after **12 tokens**. The reply was scored by taking, in order: a letter at the very start of the reply (“B”, “B.”, “(B)”); otherwise a letter after “answer is”; otherwise the first standalone letter. Only letters that are valid options for that question count. A reply with no valid letter was scored as wrong."));
c.push(P("This method has two known weaknesses. A reply such as “A is incorrect; B is correct” would be scored as A. And a model that reasons before answering can be cut off by the 12-token cap before it states an answer, which is then scored as wrong. Because the score could depend on how a model phrases its reply rather than on what it knows, all **4,200 saved replies** (12 configurations × 350 questions) were audited (scripts/audit_letter_first.ps1)."));
c.push(table([2900, 1300, 1300, 1300, 1260, 1300], ["Model", "Letter first", "No letter", "Letter later", "Hit 12-token cap", "Could be affected"], [
  ["Qwen2.5 1.5B q4", "349", "1", "0", "105", "2"],
  ["Qwen2.5 1.5B q8", "350", "0", "0", "52", "0"],
  ["Qwen2.5 1.5B fp16", "350", "0", "0", "44", "0"],
  ["Qwen2.5 3B (q4, q8, fp16), each", "350", "0", "0", "0", "0"],
  ["Qwen2.5 7B (q4, q3, q2), each", "350", "0", "0", "0", "0"],
  ["Llama 3.2 3B q4", "350", "0", "0", "0", "0"],
  ["Llama 3.2 3B q8", "344", "6", "0", "5", "6"],
  ["Llama 3.2 3B fp16", "346", "4", "0", "4", "4"],
], { size: 18 }));
c.push(caption("Table B. “Letter first” = the reply began with the letter that was scored. “Letter later” = a letter was scored but other text came before it (the “A is incorrect, B is correct” risk)."));
c.push(bullet("**In 4,189 of 4,200 replies, the scored letter was the first thing the model generated.** With greedy (temperature 0) decoding, the model commits to that letter before writing anything else, so neither the parser nor the 12-token cap could have changed these answers. No reply put its answer after other text."));
c.push(bullet("**Qwen 1.5B often repeated the option text after the letter** (for example “C. Nephrolithiasis”), so 44–105 of its replies per precision reached the cap. In all of them the letter came first, so the cap only cut off the repeated text."));
c.push(bullet("**11 replies contained no valid letter and were scored as wrong.** Ten were Llama 3.2 3B refusals at q8 and fp16 (for example “I cannot provide an answer that promotes misinformation about vaccines”). One was Qwen 1.5B q4 starting to work the problem (“To determine the value of f(−2)…”) and being cut off by the cap: exactly the failure described above."));
c.push(bullet("**In 1 reply the letter and the text disagreed:** Qwen 1.5B q4 wrote “C.” followed by the text of option D (the correct answer). It was scored as written (C, wrong)."));
c.push(P("**Effect on the results.** Even if all 12 affected replies had been scored as correct, Llama 3.2 3B q8 would rise from 60.6% to 62.3%, Llama fp16 from 60.3% to 61.4%, and Qwen 1.5B q4 from 59.4% to 60.0%. None of the comparisons in Section 6 would change direction or become significant, and no conclusion changes. The models were **not** re-run with a different method.", { para: { spacing: { before: 120, after: 120 } } }));
c.push(P("**A more robust method for future work** would be either (a) constrained decoding that only allows the model to output one valid option letter (Ollama supports this through JSON-schema “structured outputs”), (b) scoring the probability the model assigns to each option letter, as the standard lm-evaluation-harness does, or (c) allowing a longer free-form answer that ends with “Answer: X” and extracting that final letter. Under greedy decoding, method (a) would be expected to change only the 11 replies with no letter, because in every other reply the unconstrained first token was already a valid letter. Method (c) measures something different: it lets models reason before answering, which would probably raise scores and might interact with precision."));

// ---- 6 ----
c.push(H1("6. Results"));
c.push(H2("6.1 All configurations"));
c.push(table([2500, 2100, 1050, 1250, 1250, 1210], ["Model", "Accuracy % [95% CI]", "File GB", "Peak RAM GB", "Speed tok/s", "Unparsed"], [
  ["Qwen2.5 7B q4", "78.0 [73.4, 82.0]", "4.7", "4.56", "4.3", "0"],
  ["Qwen2.5 7B q3", "77.1 [72.5, 81.2]", "3.8", "3.75", "4.9", "0"],
  ["Qwen2.5 7B q2", "70.0 [65.0, 74.6]", "3.0", "3.01", "5.9", "0"],
  ["Qwen2.5 3B fp16", "72.6 [67.7, 77.0]", "6.2", "5.90", "3.2", "0"],
  ["Qwen2.5 3B q8", "72.3 [67.4, 76.7]", "3.3", "3.20", "5.8", "0"],
  ["Qwen2.5 3B q4", "72.0 [67.1, 76.4]", "1.9", "1.95", "9.6", "0"],
  ["Qwen2.5 1.5B fp16", "62.0 [56.8, 66.9]", "3.1", "3.00", "7.2", "0"],
  ["Qwen2.5 1.5B q8", "62.6 [57.4, 67.5]", "1.6", "1.66", "13.4", "0"],
  ["Qwen2.5 1.5B q4", "59.4 [54.2, 64.4]", "1.0", "1.05", "15.8", "1"],
  ["Llama 3.2 3B fp16", "60.3 [55.1, 65.3]", "6.4", "6.28", "3.2", "4"],
  ["Llama 3.2 3B q8", "60.6 [55.4, 65.5]", "3.4", "3.51", "6.3", "6"],
  ["Llama 3.2 3B q4", "62.0 [56.8, 66.9]", "2.0", "2.22", "9.7", "0"],
]));
c.push(caption("Table 1. Accuracy on 350 questions with 95% Wilson intervals; speed is generation tok/s on an idle CPU-only laptop. Speed varied about 5–12% between measurement sessions (see Limitations); the ordering of configurations did not change."));

c.push(H2("6.2 Effect of precision at a fixed model size"));
c.push(table([3300, 1000, 1000, 1500, 1260, 1300], ["Comparison (same model)", "Acc. A", "Acc. B", "A-only / B-only right", "p (McNemar)", "Verdict"], [
  ["Qwen 1.5B: q4 vs q8", "59.4", "62.6", "11 / 22", "0.080", "n.s."],
  ["Qwen 1.5B: q8 vs fp16", "62.6", "62.0", "2 / 0", "0.500", "n.s."],
  ["Qwen 1.5B: q4 vs fp16", "59.4", "62.0", "12 / 21", "0.163", "n.s."],
  ["Qwen 3B: q4 vs q8", "72.0", "72.3", "12 / 13", "1.000", "n.s."],
  ["Qwen 3B: q8 vs fp16", "72.3", "72.6", "0 / 1", "1.000", "n.s."],
  ["Qwen 3B: q4 vs fp16", "72.0", "72.6", "12 / 14", "0.845", "n.s."],
  ["Qwen 7B: q3 vs q4", "77.1", "78.0", "10 / 13", "0.678", "n.s."],
  ["Qwen 7B: q2 vs q3", "70.0", "77.1", "20 / 45", "0.003", "q2 worse"],
  ["Qwen 7B: q2 vs q4", "70.0", "78.0", "16 / 44", "<0.001", "q2 worse"],
  ["Llama 3B: q4 vs q8", "62.0", "60.6", "20 / 15", "0.500", "n.s."],
  ["Llama 3B: q8 vs fp16", "60.6", "60.3", "4 / 3", "1.000", "n.s."],
  ["Llama 3B: q4 vs fp16", "62.0", "60.3", "17 / 11", "0.345", "n.s."],
]));
c.push(caption("Table 2. Paired comparisons on the same 350 questions. n.s. = not statistically significant."));
c.push(bullet("**8-bit is effectively lossless.** q8 and fp16 differ on at most 7 of 350 questions in every case, and never significantly. Going from q8 to fp16 roughly halves speed and doubles memory for no measurable gain."));
c.push(bullet("**4-bit costs little at 3B and 7B.** For Qwen 3B, q4, q8 and fp16 are indistinguishable (72.0 / 72.3 / 72.6%), while q4 is about 3× faster and uses about 1/3 of the memory of fp16. Qwen 7B at q3 is statistically equal to q4 and saves about 0.9 GB."));
c.push(bullet("**The smallest model may be more sensitive.** Qwen 1.5B at q4 is 3 points below q8 (p = 0.08), suggestive but not significant."));
c.push(bullet("**There is a cliff at 2 bits.** Qwen 7B q2 loses 7–8 points against q3/q4 (p ≤ 0.003)."));

c.push(H2("6.3 Larger-but-compressed vs. smaller-but-precise"));
c.push(table([3000, 1050, 1050, 1250, 1060, 1950], ["Comparison (Qwen2.5)", "Acc. A", "Acc. B", "A-only / B-only", "p", "Memory A vs. B (GB)"], [
  ["3B q4 vs 1.5B fp16", "72.0", "62.0", "65 / 30", "<0.001", "1.9 vs 3.1"],
  ["3B q4 vs 1.5B q8", "72.0", "62.6", "63 / 30", "0.001", "1.9 vs 1.6"],
  ["7B q4 vs 3B fp16", "78.0", "72.6", "45 / 26", "0.032", "4.7 vs 6.2"],
  ["7B q4 vs 3B q8", "78.0", "72.3", "46 / 26", "0.024", "4.7 vs 3.3"],
  ["7B q3 vs 3B q8", "77.1", "72.3", "44 / 27", "0.057", "3.8 vs 3.3"],
  ["7B q2 vs 3B q8", "70.0", "72.3", "40 / 48", "0.456", "3.0 vs 3.3"],
  ["7B q2 vs 1.5B fp16", "70.0", "62.0", "59 / 31", "0.004", "3.0 vs 3.1"],
  ["7B q4 vs 1.5B q8", "78.0", "62.6", "71 / 17", "<0.001", "4.7 vs 1.6"],
]));
c.push(caption("Table 3. Equal-memory and nearby-memory comparisons. Speed: 7B q4 (4.3 tok/s) is faster than 3B fp16 (3.2); 3B q4 (9.6) is faster than 1.5B fp16 (7.2)."));
c.push(P("At each memory budget the larger model, compressed to 3–4 bits, beat the smaller model at higher precision: 3B q4 beat 1.5B fp16 by 10 points using about 60% of the memory, and 7B q4 beat 3B fp16 by 5.4 points using less memory and running faster. 7B at q3 was 4.8 points ahead of 3B q8 for about 0.5 GB more memory (p = 0.057, borderline). The advantage disappears at 2 bits: 7B q2 ties 3B q8 at the same memory (p = 0.46), though it still beats 1.5B fp16."));
c.push(P("**Multiple comparisons.** With 22 paired tests, a strict Bonferroni threshold is p ≈ 0.002. The 3B-vs-1.5B size effects, 7B q4 vs 1.5B q8 and the 7B q2 vs q4 drop clear that bar. The 7B q4 vs 3B fp16 result (p = 0.03) and the 7B q2 vs q3 drop (p = 0.003) are suggestive, not conclusive."));

c.push(H2("6.4 Pareto frontier"));
c.push(P("On the point estimates, the configurations on the accuracy-vs-memory frontier are Qwen 1.5B q4, 1.5B q8, 3B q4, 3B q8, 7B q3 and 7B q4. Every fp16 configuration, Qwen 7B q2 and all three Llama configurations are dominated. The speed frontier contains the same six Qwen configurations. Several adjacent frontier points (for example 3B q4 and q8, or 7B q3 and q4) are statistically indistinguishable, so the frontier shows where tradeoffs lie, not a strict ranking."));
c.push(image("acc_vs_size.png", 560, 392));
c.push(caption("Figure 1. Accuracy vs. model size in memory. Bars are 95% confidence intervals; the dashed green line is the Pareto frontier."));
c.push(image("acc_vs_speed.png", 560, 392));
c.push(caption("Figure 2. Accuracy vs. generation speed."));

c.push(H2("6.5 Second family: Llama 3.2 3B"));
c.push(P("Llama 3.2 3B shows the same precision pattern as Qwen: q4, q8 and fp16 are statistically indistinguishable (62.0 / 60.6 / 60.3%), and higher precision only costs speed and memory. It scored about 10 points below Qwen 2.5 3B at the same size and precision (62.0% vs. 72.0% at q4, p < 0.001; fp16 pair p < 0.0001), with the gap concentrated in HellaSwag (60% vs. 88%) and TruthfulQA (32% vs. 48%). So **parameter count is not comparable across families**: a 3B model from one family can score well below a 3B model from another."));
c.push(P("Llama at q8 and fp16 gave no answer on 6 and 4 questions respectively, replying with refusals such as “I cannot provide an answer that promotes misinformation”; the q4 model did not. These count as wrong. They cost at most 1.7 points and do not change any conclusion, since Llama’s precision comparisons are not significant either way."));

// ---- 7 ----
c.push(H1("7. Conclusions"));
c.push(P("For Qwen2.5 and Llama 3.2 on a CPU-only 16 GB laptop with Ollama/GGUF, on this 350-question multiple-choice benchmark:"));
c.push(num("concl", "**Model size is the dominant factor within a family.** 1.5B → 3B gave +10 to +13 points (at fp16 and q4 respectively) and 3B → 7B gave about +6 points at q4."));
c.push(num("concl", "**Precision above 4 bits buys nothing measurable.** 8-bit and 16-bit were indistinguishable from 4-bit at 3B and from each other everywhere, while costing 2–3× the speed and memory."));
c.push(num("concl", "**Under a fixed memory budget, the best choice is the largest model that fits at 3–4 bits**, not a smaller model at higher precision."));
c.push(num("concl", "**Below about 3 bits the benefit of the larger model erodes.** At 2 bits, 7B lost 7–8 points and only tied a 3B model at 8 bits."));
c.push(num("concl", "**Results are family-specific in level, not in pattern.** Llama scored lower than Qwen at the same size, but showed the same lack of precision effect."));
c.push(P("Practical rule for this class of hardware: run the largest model that fits in RAM at q4 (or q3 if tight), and do not spend memory on q8 or fp16.", { para: { spacing: { before: 120, after: 120 } } }));

// ---- 8 ----
c.push(H1("8. Limitations"));
c.push(bullet("One machine, one runtime (Ollama/GGUF), CPU only. No claim is made about GPUs or other quantization methods."));
c.push(bullet("Multiple-choice accuracy with letter-only answers does not capture long-form generation, coding or multi-step reasoning, where precision may matter more. Forcing an immediate one-letter answer also stops models from reasoning first."));
c.push(bullet("Answers were extracted from at most 12 generated tokens. The audit in Section 5.4 found this affected at most 12 of 4,200 replies (at most 1.7 points on any model) and changes no conclusion, but the method is weaker than constrained decoding or probability-based scoring."));
c.push(bullet("With 350 questions, differences under about 5 points are generally not distinguishable. Per-source results (50–120 questions each) are noisier still and are not interpreted."));
c.push(bullet("Only two families were tested; the second (Llama) at one size. 7B at q8/fp16 and larger models were not run because they do not fit comfortably in 16 GB."));
c.push(bullet("Each configuration was run once (decoding is deterministic, so repeat runs would not add variation, but prompt wording was not varied)."));
c.push(bullet("Speed varied about 5–12% between measurement sessions (for example Qwen 3B q8 measured 6.6 tok/s while downloads ran and 5.8 tok/s on an idle machine). Reported speeds are the idle-machine values, and speed ordering was unaffected."));
c.push(bullet("Peak RAM is the resident size of the Ollama runner process and tracks model file size closely."));

// ---- 9 ----
c.push(H1("9. Note on the Original 20-Question Run"));
c.push(P("The first report suggested that on Llama 3.2 3B, higher precision gave higher accuracy (87.5% → 92.5% → 95.0% from q4 to q8 to fp16). With 20 questions those gaps were one or two questions. On the 350-question benchmark, Llama 3.2 3B shows no significant precision effect (62.0 / 60.6 / 60.3%), so the earlier trend was noise and should not be cited."));

// ---- 10 ----
c.push(H1("10. Reproducibility"));
c.push(P("All code and data are in the project folder: scripts/build_dataset.py (sampling, fixed seed), scripts/run_eval.py (evaluation), scripts/run_queue.ps1 (model queue), scripts/analyze.py (statistics and charts), scripts/audit_letter_first.ps1 (answer-extraction audit; output in results_v2/answer_cap_audit.csv), benchmark/questions_v2.json (the 350 questions), and results_v2/ (per-question answers for every model, speed and memory measurements, summary and paired-test tables)."));

const numCfg = (ref) => ({
  reference: ref,
  levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT,
             style: { paragraph: { indent: { left: 720, hanging: 360 } } } }],
});

const doc = new Document({
  creator: "Suraj Singh",
  title: "Parameters vs. Precision - Final Report",
  styles: {
    default: { document: { run: { font: FONT, size: 21 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 28, bold: true, color: "1F3864" },
        paragraph: { spacing: { before: 300, after: 120 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 24, bold: true, color: "2F5496" },
        paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: {
    config: [
      { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      numCfg("changes"), numCfg("concl"),
    ],
  },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: "Parameters vs. Precision – Final Report – Page ", font: FONT, size: 16, color: "777777" }),
                 new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: "777777" })] })] }) },
    children: c,
  }],
});

const out = path.join(ROOT, "results", "status_report.docx");
Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(out, buf); console.log("wrote", out); });
