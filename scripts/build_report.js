const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell,
  WidthType, ShadingType, AlignmentType, ImageRun, BorderStyle, PageBreak
} = require("docx");

const PAGE_WIDTH_DXA = 12240; // US Letter
const PAGE_HEIGHT_DXA = 15840;
const MARGIN = 1440; // 1 inch
const CONTENT_WIDTH = PAGE_WIDTH_DXA - 2 * MARGIN;

const GREEN = "2E7D32";
const GRAY_HEADER = "4A4A4A";
const LIGHT_SHADE = "F2F2F2";

function h1(text) {
  return new Paragraph({ text, heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 200 } });
}
function h2(text) {
  return new Paragraph({ text, heading: HeadingLevel.HEADING_2, spacing: { before: 300, after: 150 } });
}
function body(text, opts = {}) {
  return new Paragraph({
    children: [new TextRun({ text, ...opts })],
    spacing: { after: 160 },
  });
}
function bullet(text) {
  return new Paragraph({
    text,
    bullet: { level: 0 },
    spacing: { after: 100 },
  });
}

function makeTable(headers, rows, colWidths) {
  const total = CONTENT_WIDTH;
  const widths = colWidths || headers.map(() => Math.floor(total / headers.length));

  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map((htext, i) => new TableCell({
      width: { size: widths[i], type: WidthType.DXA },
      shading: { type: ShadingType.CLEAR, fill: GREEN },
      children: [new Paragraph({
        children: [new TextRun({ text: htext, bold: true, color: "FFFFFF", size: 20 })],
      })],
    })),
  });

  const bodyRows = rows.map((row, idx) => new TableRow({
    children: row.map((cell, i) => new TableCell({
      width: { size: widths[i], type: WidthType.DXA },
      shading: { type: ShadingType.CLEAR, fill: idx % 2 === 0 ? "FFFFFF" : LIGHT_SHADE },
      children: [new Paragraph({
        children: [new TextRun({ text: String(cell), size: 20 })],
      })],
    })),
  }));

  return new Table({
    width: { size: total, type: WidthType.DXA },
    columnWidths: widths,
    rows: [headerRow, ...bodyRows],
  });
}

function chartImage(path, caption) {
  const imgBuffer = fs.readFileSync(path);
  const displayWidth = 5200; // dxa-ish not used for images; use pixel-based below
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 200, after: 100 },
      children: [
        new ImageRun({
          type: "png",
          data: imgBuffer,
          transformation: { width: 500, height: 375 },
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 300 },
      children: [new TextRun({ text: caption, italics: true, size: 18, color: "595959" })],
    }),
  ];
}

const titleBlock = [
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 600, after: 100 },
    children: [new TextRun({ text: "Parameters vs. Precision", bold: true, size: 44, color: GREEN })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 400 },
    children: [new TextRun({ text: "Evaluating the Pareto Frontier of LLMs on Consumer Hardware", size: 28, color: GRAY_HEADER })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 80 },
    children: [new TextRun({ text: "Suraj Singh", size: 22 })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 600 },
    children: [new TextRun({ text: "October 2026", size: 22, color: "595959" })],
  }),
];

const doc = new Document({
  styles: {
    default: {
      document: { run: { font: "Calibri", size: 22 } },
    },
  },
  sections: [
    {
      properties: {
        page: {
          size: { width: PAGE_WIDTH_DXA, height: PAGE_HEIGHT_DXA },
          margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
        },
      },
      children: [
        ...titleBlock,

        h1("1. Abstract"),
        body(
          "Large language models (LLMs) are typically benchmarked on data-center-grade GPUs, leaving an open question for the vast majority of users: what is the best model to run on an ordinary consumer laptop? This project answers that question empirically. Four open-source LLMs spanning 1B to 3.8B parameters, and one model (Llama 3.2 3B) at three bit-precision levels (4-bit, 8-bit, and 16-bit), were benchmarked on a CPU-only, 16GB RAM laptop for response speed, answer accuracy, and peak memory usage. The results identify a clear Pareto frontier of model/precision combinations that are not dominated by any alternative, offering a practical, reproducible recommendation for consumer-grade LLM deployment."
        ),

        h1("2. Objective"),
        body(
          "This project evaluates whether it is better to run a small AI language model at full precision, or a larger model compressed (quantized) to lower precision, when working under the memory and compute limits of ordinary consumer hardware. The goal is to find the best trade-off point — the “Pareto frontier” — between model accuracy, response speed, and memory usage, so as to answer the practical question: “which AI model should I actually run on my own laptop?”"
        ),

        h1("3. Test Environment"),
        bullet("Hardware: Consumer laptop, CPU-only (no dedicated GPU), 16 GB RAM"),
        bullet("Software: Ollama (local LLM runtime), Python 3.11 for automated testing and analysis"),
        body(
          "This setup was chosen deliberately to reflect what a typical student or small business could actually run, rather than data-center-grade hardware with dedicated GPUs."
        ),

        h1("4. Methodology"),
        h2("4.1 Benchmark Design"),
        body(
          "A 20-question benchmark was created spanning six categories: general knowledge, math, logical reasoning, coding, instruction-following, and language/summarization. This ensured a fair evaluation across different types of model capability, rather than testing only one narrow skill."
        ),
        h2("4.2 Models Selected"),
        body("Four openly available models spanning a range of parameter counts were tested:"),
        bullet("Llama 3.2 — 1B parameters"),
        bullet("Qwen 2.5 — 1.5B parameters"),
        bullet("Llama 3.2 — 3B parameters"),
        bullet("Phi-3.5 mini — 3.8B parameters"),
        body(
          "These were chosen from different organizations (Meta, Alibaba, Microsoft) to avoid bias toward a single model family's architecture."
        ),
        h2("4.3 Automated Testing"),
        body(
          "A Python script sent each of the 20 questions to each model through Ollama's local API and recorded the full response, total response time, and generation speed in tokens per second."
        ),
        h2("4.4 Accuracy Scoring"),
        body(
          "Each model's answers were manually scored against expected answers as correct (1), partially correct (0.5), or incorrect (0), then totaled as a percentage out of 20 questions."
        ),
        h2("4.5 Memory Measurement"),
        body(
          "Peak RAM usage was measured by monitoring the memory footprint of Ollama's model-serving process (“llama-server”) while each model processed a prompt, isolating each model's own memory consumption from other background processes."
        ),

        h1("5. Results: Parameter Count Comparison"),
        body(
          "All four models were benchmarked for speed, accuracy, and peak memory usage:"
        ),
        makeTable(
          ["Model", "Parameters", "Speed (tok/s)", "Accuracy", "Peak Memory"],
          [
            ["Qwen 2.5", "1.5B", "22.5", "80.0%", "1.09 GB"],
            ["Llama 3.2", "1B", "18.7", "67.5%", "1.42 GB"],
            ["Llama 3.2", "3B", "11.2", "87.5%", "2.38 GB"],
            ["Phi-3.5 mini", "3.8B", "4.4", "87.5%", "3.55 GB"],
          ],
          [2800, 1800, 2200, 1800, 1840]
        ),

        h2("5.1 Pareto Frontier Analysis"),
        body(
          "Plotting accuracy against speed and against memory reveals the same two models sitting on the Pareto frontier in both cases — meaning no other tested model beats them on both dimensions at once:"
        ),
        bullet("Qwen 2.5 (1.5B) — best speed/accuracy and memory/accuracy balance: nearly as fast and as light as the smallest model, while scoring well above it on accuracy."),
        bullet("Llama 3.2 (3B) — best raw accuracy, worth the added latency and memory when correctness matters more than response time."),
        body(
          "The other two models are dominated (a strictly worse choice on both axes than an available alternative):"
        ),
        bullet("Llama 3.2 (1B) is beaten by Qwen 2.5 1.5B on speed, accuracy, and memory simultaneously."),
        bullet("Phi-3.5 mini (3.8B) ties Llama 3.2 3B on accuracy but runs at less than half the speed and uses noticeably more memory, with occasional text corruption artifacts observed in its output (e.g. garbled words during code generation)."),

        ...chartImage("results/pareto_speed_vs_accuracy.png", "Figure 1. Accuracy vs. speed across model sizes. Green circles mark the Pareto frontier."),
        ...chartImage("results/pareto_memory_vs_accuracy.png", "Figure 2. Accuracy vs. peak memory usage across model sizes."),

        new Paragraph({ children: [new PageBreak()] }),

        h1("6. Results: Precision Comparison"),
        body(
          "To directly test the “Precision” half of this project's core question, the same model (Llama 3.2, 3B parameters) was run at three different quantization/precision levels, holding parameter count constant:"
        ),
        makeTable(
          ["Precision", "File Size", "Speed (tok/s)", "Accuracy", "Peak Memory"],
          [
            ["q4 (4-bit, default)", "2.0 GB", "11.2", "87.5%", "2.38 GB"],
            ["q8 (8-bit)", "3.4 GB", "6.76", "92.5%", "3.69 GB"],
            ["fp16 (16-bit, full)", "6.4 GB", "3.87", "95.0%", "6.49 GB"],
          ],
          [2800, 1800, 2200, 1800, 1840]
        ),

        ...chartImage("results/precision_speed_vs_accuracy.png", "Figure 3. Accuracy vs. speed for Llama 3.2 3B at three bit-precisions, holding parameter count fixed."),

        h2("6.1 Finding"),
        body(
          "Precision alone produces a clear, monotonic trade-off: each step up in bit-precision roughly halves generation speed while yielding a comparatively small accuracy gain. Going from q4 to q8 cost about 40% of speed for a 5-point accuracy gain; going from q8 to fp16 cost a further ~43% of speed for only a 2.5-point gain. This demonstrates diminishing returns — on constrained consumer hardware, the default 4-bit quantized model already captures most of the achievable accuracy, and paying for higher precision mainly sacrifices speed and memory rather than meaningfully improving correctness. This is the project's key result connecting directly to its title."
        ),

        h1("7. Discussion"),
        bullet("Response speed drops roughly in proportion to (and sometimes faster than) parameter count on identical CPU-only hardware."),
        bullet("Parameter count alone does not determine speed — Phi-3.5 mini (3.8B) was far slower than the similarly-sized Llama 3.2 (3B), indicating that model architecture and quantization format matter as much as raw size."),
        bullet("Most accuracy loss in the smaller/faster models came from answers being cut off mid-reasoning rather than being flatly wrong, suggesting response length limits should be accounted for in a fully controlled comparison."),
        bullet("Precision increases cost disproportionately more in speed and memory than they gain in accuracy, confirming that 4-bit quantization is a sound default for resource-constrained deployment."),

        h1("8. Conclusion and Recommendations"),
        body(
          "For a typical consumer laptop with no dedicated GPU, this project recommends:"
        ),
        bullet("Qwen 2.5 (1.5B) when response speed is the priority — it delivers strong accuracy (80%) at the fastest speed tested."),
        bullet("Llama 3.2 (3B) at 4-bit precision when accuracy is the priority — it achieves the highest accuracy-per-resource-cost of any configuration tested, without the diminishing returns seen at higher precision."),
        bullet("Avoid defaulting to maximum precision (fp16) on consumer hardware — the accuracy gain rarely justifies the roughly 3x increase in compute cost and memory footprint."),
        body(
          "More broadly, this project shows that published GPU-based benchmarks do not necessarily predict real-world behavior on consumer hardware: architecture and quantization format can matter as much as parameter count. Original, reproducible local benchmarking — as performed here — offers a practical answer that generic leaderboards cannot."
        ),

        h1("9. Limitations and Future Work"),
        bullet("The accuracy benchmark used 20 questions scored manually; a larger, automatically-graded benchmark (e.g., MMLU subset) would reduce subjectivity and increase statistical confidence."),
        bullet("Some model responses were cut off due to a fixed generation length in the test harness, which may have under-counted accuracy for verbose models."),
        bullet("Only one model family (Llama 3.2) was tested across multiple precisions; extending this to Qwen and Phi-3.5 would confirm whether the diminishing-returns pattern generalizes."),
        bullet("Testing was limited to CPU-only inference; results may differ on consumer GPUs (e.g., entry-level NVIDIA cards with 4–8GB VRAM)."),
      ],
    },
  ],
});

Packer.toBuffer(doc).then((buffer) => {
  fs.writeFileSync("Parameters_vs_Precision_Report.docx", buffer);
  console.log("Report written: Parameters_vs_Precision_Report.docx");
});
