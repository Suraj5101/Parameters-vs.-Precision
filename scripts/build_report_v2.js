// Builds results/status_report.docx (final report: all 12 configurations complete).
// Reads summary.csv, paired_tests.md, model_manifest.json, and answer_cap_audit.csv directly from disk.
// Re-run after editing:  node scripts/build_report_v2.js && python scripts/strip_zip_dirs.py results/status_report.docx
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, HeadingLevel, AlignmentType,
  LevelFormat, WidthType, BorderStyle, ShadingType, Footer, PageNumber, ImageRun,
} = require("docx");

const FONT = "Arial";
const ROOT = path.join(__dirname, "..");
const RES2 = path.join(ROOT, "results_v2");

// ---- Data loaders ----
function parseCSV(filePath) {
  let text = fs.readFileSync(filePath, "utf8");
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const rows = [];
  let row = [], field = "", inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQ = false;
      else field += ch;
    } else {
      if (ch === '"') inQ = true;
      else if (ch === ",") { row.push(field); field = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); row = []; field = ""; }
      } else field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  const hdr = rows[0];
  return rows.slice(1).map((r) => Object.fromEntries(hdr.map((h, i) => [h, r[i] ?? ""])));
}

function parseMarkdownTable(filePath) {
  const lines = fs.readFileSync(filePath, "utf8").trim().split(/\r?\n/);
  const hdr = lines[0].split("|").slice(1, -1).map((s) => s.trim());
  return lines.slice(2).map((line) => {
    const cols = line.split("|").slice(1, -1).map((s) => s.trim());
    return Object.fromEntries(hdr.map((h, i) => [h, cols[i] ?? ""]));
  });
}

const summaryRows = parseCSV(path.join(RES2, "summary.csv"));
const pairedRows = parseMarkdownTable(path.join(RES2, "paired_tests.md"));
const manifest = JSON.parse(fs.readFileSync(path.join(RES2, "model_manifest.json"), "utf8"));
const capAuditRows = parseCSV(path.join(RES2, "answer_cap_audit.csv"));

function shortName(row) {
  const fam = row.family === "Qwen2.5" ? "Qwen2.5" : row.family;
  return `${fam} ${row.size} ${row.quant}`;
}

function findSummary(family, size, quant) {
  return summaryRows.find((r) => r.family === family && r.size === size && r.quant === quant);
}

const displayOrder = [
  ["Qwen2.5", "7B", "q4"],
  ["Qwen2.5", "7B", "q3"],
  ["Qwen2.5", "7B", "q2"],
  ["Qwen2.5", "3B", "fp16"],
  ["Qwen2.5", "3B", "q8"],
  ["Qwen2.5", "3B", "q4"],
  ["Qwen2.5", "1.5B", "fp16"],
  ["Qwen2.5", "1.5B", "q8"],
  ["Qwen2.5", "1.5B", "q4"],
  ["Llama 3.2", "3B", "fp16"],
  ["Llama 3.2", "3B", "q8"],
  ["Llama 3.2", "3B", "q4"],
].map(([f, s, q]) => findSummary(f, s, q));

const tableAOrder = [
  ["Qwen2.5", "1.5B", "q4"],
  ["Qwen2.5", "1.5B", "q8"],
  ["Qwen2.5", "1.5B", "fp16"],
  ["Qwen2.5", "3B", "q4"],
  ["Qwen2.5", "3B", "q8"],
  ["Qwen2.5", "3B", "fp16"],
  ["Qwen2.5", "7B", "q4"],
  ["Qwen2.5", "7B", "q3"],
  ["Qwen2.5", "7B", "q2"],
  ["Llama 3.2", "3B", "q4"],
  ["Llama 3.2", "3B", "q8"],
  ["Llama 3.2", "3B", "fp16"],
].map(([f, s, q]) => findSummary(f, s, q));

const tableARows = tableAOrder.map((r) => {
  const m = manifest[r.model];
  const bpw = (m.file_bytes * 8) / (m.params_b * 1e9);
  const tagDisplay = r.model === "llama3.2:3b" ? "llama3.2:3b (= 3b-instruct-q4_K_M)" : r.model;
  const decGb = Number(r.file_gb);
  const gbStr = decGb < 1 ? decGb.toFixed(2) : decGb.toFixed(1);
  return [
    shortName(r),
    tagDisplay,
    `${m.params_b.toFixed(2)}B`,
    m.gguf_type,
    bpw.toFixed(1),
    `${gbStr} / ${Number(r.file_gib).toFixed(2)}`,
  ];
});

// Build Table B from answer_cap_audit.csv
const capBySafe = {};
for (const ar of capAuditRows) {
  if (!capBySafe[ar.model]) {
    capBySafe[ar.model] = { letter_first: 0, no_letter: 0, letter_later: 0, hit_cap: 0, total: 0 };
  }
  const st = capBySafe[ar.model];
  st.total += 1;
  st[ar.kind] = (st[ar.kind] || 0) + 1;
  if (ar.hit_cap === "True" || ar.hit_cap === "true" || ar.hit_cap === "1") st.hit_cap += 1;
}
const tableBRows = tableAOrder.map((r) => {
  const safe = r.model.replace(/:/g, "_").replace(/\//g, "_");
  const st = capBySafe[safe];
  const affected = st.no_letter + st.letter_later + (r.model === "qwen2.5:1.5b-instruct-q4_K_M" ? 1 : 0);
  return [
    shortName(r),
    String(st.letter_first),
    String(st.no_letter),
    String(st.letter_later),
    String(st.hit_cap),
    String(affected),
  ];
});

const totalReplies = capAuditRows.length;
const totalLetterFirst = capAuditRows.filter((r) => r.kind === "letter_first").length;
const totalNoLetter = capAuditRows.filter((r) => r.kind === "no_letter").length;
const totalLetterLater = capAuditRows.filter((r) => r.kind === "letter_later").length;

// Build Table 1 from summary.csv
const table1Rows = displayOrder.map((r) => [
  shortName(r),
  `${Number(r.acc).toFixed(1)} [${Number(r.ci_lo).toFixed(1)}, ${Number(r.ci_hi).toFixed(1)}]`,
  Number(r.macro_acc).toFixed(1),
  Number(r.file_gib).toFixed(2),
  Number(r.peak_rss_gib).toFixed(2),
  Number(r.gen_tps).toFixed(1),
  Number(r.sec_per_q).toFixed(2),
  String(r.unparsed),
]);

// Build Table 2 (precision comparisons) from paired_tests.md
function verdictForPrecision(comp, pVal) {
  const p = Number(pVal);
  if (p < 0.01 && comp.includes("7B: q2")) return "q2 worse";
  return p < 0.05 ? "sig." : "n.s.";
}
const table2Rows = pairedRows
  .filter((r) => r.Comparison.startsWith("Precision effect,"))
  .map((r) => {
    const label = r.Comparison.replace("Precision effect, ", "").replace("Qwen2.5 ", "Qwen ").replace("Llama 3.2 ", "Llama ");
    const pNum = Number(r["exact McNemar p"]);
    const pStr = pNum < 0.0005 ? "<0.001" : pNum.toFixed(3);
    return [
      label,
      r["A acc"],
      r["B acc"],
      `${r["A-only right"]} / ${r["B-only right"]}`,
      pStr,
      verdictForPrecision(r.Comparison, r["exact McNemar p"]),
    ];
  });

// Build Table 3 (bigger+compressed vs smaller+precise) from paired_tests.md + summary.csv
const table3Pairs = [
  ["3B q4 vs 1.5B fp16", ["Qwen2.5", "3B", "q4"], ["Qwen2.5", "1.5B", "fp16"]],
  ["3B q4 vs 1.5B q8", ["Qwen2.5", "3B", "q4"], ["Qwen2.5", "1.5B", "q8"]],
  ["7B q4 vs 3B fp16", ["Qwen2.5", "7B", "q4"], ["Qwen2.5", "3B", "fp16"]],
  ["7B q4 vs 3B q8", ["Qwen2.5", "7B", "q4"], ["Qwen2.5", "3B", "q8"]],
  ["7B q3 vs 3B q8", ["Qwen2.5", "7B", "q3"], ["Qwen2.5", "3B", "q8"]],
  ["7B q2 vs 3B q8", ["Qwen2.5", "7B", "q2"], ["Qwen2.5", "3B", "q8"]],
  ["7B q2 vs 1.5B fp16", ["Qwen2.5", "7B", "q2"], ["Qwen2.5", "1.5B", "fp16"]],
  ["7B q4 vs 1.5B q8", ["Qwen2.5", "7B", "q4"], ["Qwen2.5", "1.5B", "q8"]],
];
const table3Rows = table3Pairs.map(([label, aKey, bKey]) => {
  const pr = pairedRows.find((r) => r.Comparison === `Bigger+compressed vs smaller+precise, Qwen2.5: ${label}`);
  const sa = findSummary(...aKey);
  const sb = findSummary(...bKey);
  const pNum = Number(pr["exact McNemar p"]);
  const pStr = pNum < 0.0005 ? "<0.001" : pNum.toFixed(3);
  return [
    label,
    pr["A acc"],
    pr["B acc"],
    `${pr["A-only right"]} / ${pr["B-only right"]}`,
    pStr,
    `${Number(sa.peak_rss_gib).toFixed(2)} vs ${Number(sb.peak_rss_gib).toFixed(2)}`,
  ];
});

const nPaired = pairedRows.length;
const bonferroni = (0.05 / nPaired).toFixed(4);

// ---- Docx helpers ----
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
    children: [new ImageRun({ type: "png", data: fs.readFileSync(path.join(RES2, file)),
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
c.push(P("Questions are sampled with a fixed random seed (20260922) from public datasets. All are multiple-choice, so scoring is automatic and reproducible with no manual grading."));
c.push(table([2600, 1300, 5460], ["Source", "Questions", "Measures"], [
  ["MMLU", "120", "Broad knowledge sampled from the 57-subject pool (44 subjects represented in this fixed-seed sample)"],
  ["ARC-Challenge", "80", "Grade-school science reasoning"],
  ["HellaSwag", "50", "Commonsense sentence completion"],
  ["TruthfulQA (MC1)", "50", "Resisting common misconceptions"],
  ["BoolQ", "50", "Yes/no reading comprehension"],
]));
c.push(gap());
c.push(P("TruthfulQA options are shuffled (because the dataset lists the correct answer first), and answer letters are mostly balanced across A–D (with 2 items each at E and F). The model is asked to reply with only the answer letter, and the first valid letter is scored. A reply with no valid letter (for example a refusal) counts as wrong and is reported as “unparsed”. Because MMLU contributes 120 items vs. 50 each for the smaller benchmarks, both pooled micro-accuracy and equal-weight 5-source macro-accuracy are reported."));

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
c.push(table([1650, 2950, 860, 1000, 1200, 1700], ["Short name", "Exact Ollama tag", "Params", "GGUF type", "≈ Bits/weight", "File size (GB / GiB)"], tableARows, { size: 16 }));
c.push(caption("Table A. Model configurations. Bits/weight = file bytes × 8 ÷ parameter count, so it includes embedding and output layers kept at higher precision (which is why “q4” averages ~5 bits and “q2” ~3 bits). Note: 1 GiB = 1.0737 GB (1024³ vs. 10⁹ bytes). When aligned to binary GiB, measured Peak RAM equals File GiB plus a consistent ~126–345 MiB KV-cache/runtime overhead."));
c.push(P("For exact identification, the first 12 characters of the SHA-256 digest of each GGUF weight file, from the download log, are: Qwen 1.5B q4 183715c43589, 1.5B q8 144ea9981a90, 1.5B fp16 2b9e80eacde5, 3B fp16 bfa0216b48c7, 7B q4 2bada8a74506, 7B q3 427b3d95aca8, 7B q2 799735a41f23. For Llama the Ollama manifest digests were recorded instead: q4 a80c4f17acd5, q8 e410b836fe61, fp16 195a8c01d91e. The digests for Qwen 3B q4 and q8 were not recorded.", { run: { size: 18 } }));
c.push(P("The central comparisons are made at **similar memory footprints**, for example 7B at q2 (3.01 GiB RAM) vs. 3B at q8 (3.20 GiB RAM), and 7B at q4 (4.56 GiB RAM) vs. 3B at fp16 (5.90 GiB RAM)."));

c.push(H2("5.3 Measurements"));
c.push(bullet("**Accuracy:** % correct out of 350 with a 95% Wilson confidence interval (about ±5 points at this sample size), alongside an equal-weight **Macro %** average across the 5 sub-benchmarks."));
c.push(bullet(`**Significance:** models are compared on the same 350 questions with an exact McNemar test (${nPaired} paired tests in total: 12 within-family precision, 9 Qwen size-vs-precision, and 3 cross-family 3B comparisons).`));
c.push(bullet("**Speed:** generation tokens/sec from a separate fixed-length (128-token) probe averaged over 3 warm runs on an otherwise idle machine, plus actual end-to-end MCQ latency (**Wall s/q**) averaged across all 350 questions."));
c.push(bullet("**Memory:** model file size on disk (GiB) and peak resident memory (**Peak RAM GiB**) of the Ollama model-runner process."));

c.push(H2("5.4 How answers were extracted, and an audit of the 12-token cap"));
c.push(P("Each question ended with the instruction “Reply with ONLY the letter of the correct answer” and “Answer:”, and generation was stopped after **12 tokens**. The reply was scored by taking, in order: a letter at the very start of the reply (“B”, “B.”, “(B)”); otherwise a letter after “answer is”; otherwise the first standalone letter. Only letters that are valid options for that question count. A reply with no valid letter was scored as wrong."));
c.push(P(`This method has two known weaknesses. A reply such as “A is incorrect; B is correct” would be scored as A. And a model that reasons before answering can be cut off by the 12-token cap before it states an answer, which is then scored as wrong. Because the score could depend on how a model phrases its reply rather than on what it knows, all **${totalReplies.toLocaleString("en-US")} saved replies** (12 configurations × 350 questions) were audited (scripts/audit_letter_first.ps1, scripts/audit_parsing.ps1).`));
c.push(table([2900, 1300, 1300, 1300, 1260, 1300], ["Model", "Letter first", "No letter", "Letter later", "Hit 12-token cap", "Could be affected"], tableBRows, { size: 17 }));
c.push(caption("Table B. “Letter first” = the reply began with the letter that was scored. “Letter later” = a letter was scored but other text came before it (the “A is incorrect, B is correct” risk)."));
c.push(bullet(`**In ${totalLetterFirst.toLocaleString("en-US")} of ${totalReplies.toLocaleString("en-US")} replies, the scored letter was the first thing the model generated.** With greedy (temperature 0) decoding, the model commits to that letter before writing anything else, so neither the parser nor the 12-token cap could have changed these answers. ${totalLetterLater} replies put the scored letter after other text.`));
c.push(bullet("**Qwen 1.5B often repeated the option text after the letter** (for example “C. Nephrolithiasis”), so 44–105 of its replies per precision reached the cap (jumping 2.4× from 44 at fp16 to 105 at q4). In all of them the letter came first, so the cap only cut off the repeated text."));
c.push(bullet(`**${totalNoLetter} replies contained no valid letter and were scored as wrong.** Nine were Llama 3.2 3B safety refusals at q8 (5) and fp16 (4) (for example “I cannot provide an answer that promotes misinformation about vaccines”); one was Llama 3.2 3B q8 on TruthfulQA q267 emitting an out-of-range/truncated “I” (2 tokens on a 5-choice A–E question); and one was Qwen 1.5B q4 on MMLU q44 starting to work the math problem (“To determine the value of f(−2)…”) before hitting the 12-token cap.`));
c.push(bullet("**In 1 reply the letter and the text disagreed:** Qwen 1.5B q4 wrote “C.” followed by the text of option D (the correct answer, q53). It was scored as written (C, wrong)."));
c.push(P("**Effect on the results.** Even if all 12 affected replies had been scored as correct, Llama 3.2 3B q8 would rise from 60.6% to 62.3%, Llama fp16 from 60.3% to 61.4%, and Qwen 1.5B q4 from 59.4% to 60.0%. None of the comparisons in Section 6 would change direction or become significant, and no conclusion changes. The models were **not** re-run with a different method.", { para: { spacing: { before: 120, after: 120 } } }));
c.push(P("**A more robust method for future work** would be either (a) constrained decoding that only allows the model to output one valid option letter (Ollama supports this through JSON-schema “structured outputs”), (b) scoring the probability the model assigns to each option letter, as the standard lm-evaluation-harness does, or (c) allowing a longer free-form answer that ends with “Answer: X” and extracting that final letter."));

// ---- 6 ----
c.push(H1("6. Results"));
c.push(H2("6.1 All configurations"));
c.push(table([2100, 1700, 820, 820, 960, 960, 1000, 1000], ["Model", "Accuracy % [95% CI]", "Macro %", "File GiB", "Peak RAM GiB", "Decode tok/s", "Wall s/q", "Unparsed"], table1Rows, { size: 17 }));
c.push(caption("Table 1. Pooled accuracy on 350 questions with 95% Wilson intervals and 5-source equal-weight Macro %. File sizes and Peak RAM are both reported in binary GiB (1024³ bytes). Decode speed is from the 128-token idle probe; Wall s/q is actual end-to-end MCQ latency including prompt prefill."));
c.push(bullet("**End-to-end MCQ latency vs. decode speed:** Although Qwen 7B q3 (4.9 tok/s) and q2 (5.9 tok/s) decoded faster than q4 (4.3 tok/s) in the 128-token probe, their actual per-question MCQ wall time was 1.46–1.79× slower (15.73 s/q for q3 and 12.85 s/q for q2 vs. 8.79 s/q for q4), reflecting CPU prefill dequantization cost and/or unlogged power/thermal state between sessions (Section 8)."));

c.push(H2("6.2 Effect of precision at a fixed model size"));
c.push(table([3300, 1000, 1000, 1500, 1260, 1300], ["Comparison (same model)", "Acc. A", "Acc. B", "A-only / B-only right", "p (McNemar)", "Verdict"], table2Rows, { size: 18 }));
c.push(caption("Table 2. Paired comparisons on the same 350 questions. n.s. = not statistically significant."));
c.push(bullet("**8-bit is effectively lossless.** q8 and fp16 differ on at most 7 of 350 questions in every case, and never significantly. Going from q8 to fp16 roughly halves speed and doubles memory for no measurable gain."));
c.push(bullet("**4-bit costs little at 3B and 7B.** For Qwen 3B, q4, q8 and fp16 are indistinguishable (72.0 / 72.3 / 72.6%), while q4 is ~3× faster and uses ~1/3 of the memory of fp16. Qwen 7B at q3 matches q4 on accuracy and saves 0.81 GiB RAM, though it ran slower end-to-end on MCQ prompts."));
c.push(bullet("**The smallest model may be more sensitive.** Qwen 1.5B at q4 is 3.1 points below q8 (p = 0.080), suggestive but not significant—though its instruction-cap violations more than doubled (105 vs. 44 at fp16)."));
c.push(bullet("**There is a cliff at 2 bits (3.1 effective bpw).** Qwen 7B q2 loses 7–8 points against q3/q4 (p ≤ 0.003)."));

c.push(H2("6.3 Larger-but-compressed vs. smaller-but-precise"));
c.push(table([2900, 1000, 1000, 1300, 1060, 2100], ["Comparison (Qwen2.5)", "Acc. A", "Acc. B", "A-only / B-only", "p", "Peak RAM A vs. B (GiB)"], table3Rows, { size: 18 }));
c.push(caption("Table 3. Equal-memory and nearby-memory comparisons using unit-aligned Peak RAM (GiB). Speed: 7B q4 (4.3 tok/s) is faster than 3B fp16 (3.2); 3B q4 (9.6) is faster than 1.5B fp16 (7.2)."));
c.push(P("At each memory budget the larger model, compressed to 3–4 bits, beat the smaller model at higher precision: 3B q4 beat 1.5B fp16 by 10 points using ~65% of the RAM, and 7B q4 beat 3B fp16 by 5.4 points using 1.34 GiB less RAM and running faster. 7B at q3 was 4.8 points ahead of 3B q8 for ~0.55 GiB more RAM (p = 0.057, borderline). The advantage disappears at 2 bits: 7B q2 ties 3B q8 at similar RAM (p = 0.456), though it still beats 1.5B fp16."));
c.push(P(`**Multiple comparisons.** With ${nPaired} paired tests, a strict Bonferroni threshold is p ≈ ${bonferroni}. The 3B-vs-1.5B size effects, 7B q4 vs 1.5B q8, the 7B q2 vs q4 drop (p = 0.0004), and the Qwen-vs-Llama 3B cross-family gaps (p ≤ 0.0002) clear that bar. The 7B q4 vs 3B fp16 result (p = 0.032) and the 7B q2 vs q3 drop (p = 0.0026) are suggestive, not conclusive.`));

c.push(H2("6.4 Pareto frontier"));
c.push(P("On the point estimates, the configurations on both the accuracy-vs-RAM and accuracy-vs-speed frontiers are Qwen 1.5B q4, 1.5B q8, 3B q4, 3B q8, 7B q3 and 7B q4. Every fp16 configuration, Qwen 7B q2 and all three Llama configurations are dominated. Several adjacent frontier points (for example 3B q4 and q8, or 7B q3 and q4) are statistically indistinguishable, so the frontier shows where tradeoffs lie, not a strict ranking."));
c.push(image("acc_vs_ram.png", 560, 392));
c.push(caption("Figure 1. Accuracy vs. measured peak runner RAM (GiB). Bars are 95% Wilson confidence intervals; the dashed green line is the Pareto frontier."));
c.push(image("acc_vs_speed.png", 560, 392));
c.push(caption("Figure 2. Accuracy vs. generation speed (tokens/sec)."));

c.push(H2("6.5 Second family: Llama 3.2 3B"));
c.push(P("Llama 3.2 3B shows the same precision pattern as Qwen: q4, q8 and fp16 are statistically indistinguishable (62.0 / 60.6 / 60.3%), and higher precision only costs speed and memory. It scored about 10–12 points below Qwen 2.5 3B at the same size and precision (62.0% vs. 72.0% at q4, p = 0.0002; q8 and fp16 pairs p < 0.0001), with the gap concentrated in HellaSwag (60% vs. 88%) and TruthfulQA (32% vs. 48%). So **parameter count is not comparable across families**: a 3B model from one family can score well below a 3B model from another."));
c.push(P("Llama at q8 and fp16 gave no valid answer on 6 and 4 questions respectively—9 safety refusals (“I cannot provide an answer that promotes misinformation”, etc.) plus 1 truncated “I” on q267 at q8—whereas the q4 model had 0 unparsed replies. Counting these as wrong lowers q8 and fp16 by at most 1.7 points and does not change any conclusion, since Llama’s precision comparisons are not significant either way."));

// ---- 7 ----
c.push(H1("7. Conclusions"));
c.push(P("For Qwen2.5 and Llama 3.2 on a CPU-only 16 GB laptop with Ollama/GGUF, on this 350-question multiple-choice benchmark (holding under both pooled micro-accuracy and equal-weight macro-accuracy):"));
c.push(num("concl", "**Model size is the dominant factor within a family.** 1.5B → 3B gave +10 to +13 points (at fp16 and q4 respectively) and 3B → 7B gave +6 points at q4."));
c.push(num("concl", "**Precision above 4 bits buys nothing measurable.** 8-bit and 16-bit were indistinguishable from 4-bit at 3B and from each other everywhere, while costing 2–3× the speed and memory."));
c.push(num("concl", "**Under a fixed memory budget, the best choice is the largest model that fits at 3–4 bits** (4.0–5.1 effective bpw), not a smaller model at higher precision."));
c.push(num("concl", "**Below ~4 effective bits per weight, the benefit erodes.** At Q2_K (3.1 effective bpw), 7B lost 7–8 points and only tied a 3B model at 8 bits."));
c.push(num("concl", "**Results are family-specific in level, not in pattern.** Llama scored lower than Qwen at the same size, but showed the same lack of precision effect."));
c.push(P("Practical rule for this class of hardware: run the largest model that fits in RAM at q4 (or q3 if RAM is tight and higher prompt-eval latency is acceptable), and do not spend memory on q8 or fp16.", { para: { spacing: { before: 120, after: 120 } } }));

// ---- 8 ----
c.push(H1("8. Limitations"));
c.push(bullet("One machine, one runtime (Ollama/GGUF), CPU only. No claim is made about GPUs or other quantization methods."));
c.push(bullet("Multiple-choice accuracy with letter-only answers does not capture long-form generation, coding or multi-step reasoning, where precision may matter more. Forcing an immediate one-letter answer also stops models from reasoning first."));
c.push(bullet("Answers were extracted from at most 12 generated tokens. The audit in Section 5.4 found this affected at most 12 of 4,200 replies (at most 1.7 points on any model) and changes no conclusion, but the method is weaker than constrained decoding or probability-based scoring."));
c.push(bullet("With 350 questions, differences under about 5 points are generally not distinguishable. Per-source results (50–120 questions each) are noisier still and are not interpreted individually."));
c.push(bullet("Only two families were tested; the second (Llama) at one size. 7B at q8/fp16 and larger models were not run because they do not fit comfortably in 16 GB."));
c.push(bullet("Each configuration was run once (decoding is deterministic, so repeat runs would not add variation, but prompt wording was not varied)."));
c.push(bullet("Power state (AC vs. battery on Windows “Balanced”) and thermal cooldowns were not locked between sessions. Decode probe speeds varied 5–12% between sessions (for example Qwen 3B q8 measured 6.6 tok/s during downloads vs. 5.8 tok/s idle), and end-to-end MCQ latency was notably slower on 7B q3 (15.73 s/q) and 7B q2 (12.85 s/q) than on 7B q4 (8.79 s/q)."));
c.push(bullet("Peak RAM is the resident size of the Ollama runner process and equals File GiB plus ~126–345 MiB of KV-cache/runtime overhead at num_ctx=2048."));

// ---- 9 ----
c.push(H1("9. Note on the Original 20-Question Run"));
c.push(P("The first report suggested that on Llama 3.2 3B, higher precision gave higher accuracy (87.5% → 92.5% → 95.0% from q4 to q8 to fp16). With 20 questions those gaps were one or two questions. On the 350-question benchmark, Llama 3.2 3B shows no significant precision effect (62.0 / 60.6 / 60.3%), so the earlier trend was noise and should not be cited."));

// ---- 10 ----
c.push(H1("10. Reproducibility"));
c.push(P("All code and data are in the project folder: scripts/build_dataset.py (sampling, fixed seed), scripts/run_eval.py (evaluation), scripts/run_queue.ps1 (model queue), scripts/analyze.py (statistics and charts using results_v2/model_manifest.json for offline file sizes), scripts/audit_letter_first.ps1 and scripts/audit_parsing.ps1 (answer-extraction audits), benchmark/questions_v2.json (the 350 questions), and results_v2/ (per-question answers for every model, speed and memory measurements, summary and paired-test tables)."));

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
