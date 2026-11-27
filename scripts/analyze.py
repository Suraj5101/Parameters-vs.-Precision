"""
Aggregates results_v2/*.csv + *.speed.json into:
  results_v2/summary.csv, results_v2/summary.md   (accuracy +/- 95% CI, per-source accuracy, speed, memory)
  results_v2/paired_tests.md                      (exact McNemar tests on the same 350 questions)
  results_v2/*.png                                (accuracy vs memory / speed, with Pareto frontier)

Only models with a complete run (all questions answered) are included.
Usage: python analyze.py
"""
import csv
import json
import math
from collections import defaultdict
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import requests

BASE = Path(__file__).resolve().parent.parent
RES = BASE / "results_v2"
N_EXPECTED = len(json.loads((BASE / "benchmark" / "questions_v2.json").read_text(encoding="utf-8")))

# (family, params in B, quant label, order key) from the Ollama tag
def describe(tag):
    t = tag.lower()
    fam = "Qwen2.5" if t.startswith("qwen2.5") else "Llama 3.2" if t.startswith("llama3.2") else t.split(":")[0]
    size = t.split(":")[1].split("-")[0]
    params = {"3b": 3.2, "1b": 1.2}.get(size) if fam == "Llama 3.2" else float(size.rstrip("b"))
    if "fp16" in t: q, bits = "fp16", 16
    elif "q8_0" in t: q, bits = "q8", 8
    elif "q6" in t: q, bits = "q6", 6
    elif "q4_k_m" in t: q, bits = "q4", 4
    elif "q3_k_m" in t: q, bits = "q3", 3
    elif "q2_k" in t: q, bits = "q2", 2
    else: q, bits = "q4", 4   # bare llama3.2:3b is Q4_K_M
    return fam, size.upper(), params, q, bits


def wilson(k, n, z=1.96):
    if n == 0:
        return 0, 0
    p = k / n
    d = 1 + z * z / n
    c = p + z * z / (2 * n)
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return (c - h) / d, (c + h) / d


def mcnemar_exact(a_only, b_only):
    """Two-sided exact McNemar p-value from discordant pair counts."""
    n = a_only + b_only
    if n == 0:
        return 1.0
    k = min(a_only, b_only)
    p = sum(math.comb(n, i) for i in range(0, k + 1)) / 2 ** n
    return min(1.0, 2 * p)


def file_sizes():
    try:
        r = requests.get("http://localhost:11434/api/tags", timeout=10).json()
        return {m["name"]: m["size"] / 1e9 for m in r["models"]}
    except Exception:
        return {}


def load():
    sizes = file_sizes()
    models = {}
    for csvp in sorted(RES.glob("*.csv")):
        if csvp.name.startswith("summary"):
            continue
        rows = list(csv.DictReader(csvp.open(encoding="utf-8")))
        if len({r["id"] for r in rows}) < N_EXPECTED:
            print(f"skipping incomplete: {csvp.name} ({len(rows)}/{N_EXPECTED})")
            continue
        sp_path = csvp.with_suffix(".speed.json")
        sp = json.loads(sp_path.read_text()) if sp_path.exists() else {}
        tag = sp.get("model")
        if not tag:  # recover tag from filename: first '_' is the ':' separator
            stem = csvp.stem
            tag = stem.replace("_", ":", 1)
        by_id = {int(r["id"]): r for r in rows}
        fam, size, params, q, bits = describe(tag)
        models[tag] = dict(tag=tag, family=fam, size=size, params=params, quant=q, bits=bits,
                           rows=by_id, speed=sp, file_gb=sizes.get(tag))
    return models


def summarize(models):
    out = []
    for tag, m in models.items():
        rows = m["rows"].values()
        n = len(m["rows"])
        k = sum(int(r["correct"]) for r in rows)
        lo, hi = wilson(k, n)
        src = defaultdict(lambda: [0, 0])
        for r in rows:
            src[r["source"]][0] += int(r["correct"])
            src[r["source"]][1] += 1
        unparsed = sum(1 for r in rows if not r["pred"])
        sp = m["speed"]
        out.append(dict(
            model=tag, family=m["family"], size=m["size"], quant=m["quant"], params=m["params"],
            n=n, correct=k, acc=100 * k / n, ci_lo=100 * lo, ci_hi=100 * hi, unparsed=unparsed,
            **{f"acc_{s}": 100 * v[0] / v[1] for s, v in sorted(src.items())},
            file_gb=m["file_gb"], peak_rss_gb=(sp.get("peak_runner_rss_mb") or 0) / 1024 or None,
            gen_tps=sp.get("gen_tokens_per_sec"), prompt_tps=sp.get("prompt_eval_tokens_per_sec"),
            sec_per_q=sum(float(r["wall_sec"]) for r in rows) / n))
    out.sort(key=lambda r: (r["family"], r["params"], -r["acc"]))
    return out


def fmt(v, d=1):
    return "-" if v is None else f"{v:.{d}f}"


def write_summary(summ):
    srcs = sorted({k for r in summ for k in r if k.startswith("acc_") and k != "acc"})
    with (RES / "summary.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(summ[0].keys()))
        w.writeheader()
        w.writerows(summ)
    L = ["| Model | Family | Size | Quant | Acc % [95% CI] | File GB | Peak RAM GB | Gen tok/s | Unparsed |",
         "|---|---|---|---|---|---|---|---|---|"]
    for r in summ:
        L.append(f"| {r['model']} | {r['family']} | {r['size']} | {r['quant']} | "
                 f"{r['acc']:.1f} [{r['ci_lo']:.1f}, {r['ci_hi']:.1f}] | {fmt(r['file_gb'])} | "
                 f"{fmt(r['peak_rss_gb'], 2)} | {fmt(r['gen_tps'])} | {r['unparsed']} |")
    L += ["", "Per-source accuracy (%):", "",
          "| Model | " + " | ".join(s[4:] for s in srcs) + " |", "|---|" + "---|" * len(srcs)]
    for r in summ:
        L.append(f"| {r['model']} | " + " | ".join(fmt(r.get(s)) for s in srcs) + " |")
    (RES / "summary.md").write_text("\n".join(L), encoding="utf-8")


def paired(models):
    """Exact McNemar tests for the project's key comparisons (only those whose models are complete)."""
    def find(fam, size, quant):
        for t, m in models.items():
            if m["family"] == fam and m["size"] == size and m["quant"] == quant:
                return t
    fams = ["Qwen2.5", "Llama 3.2"]
    pairs = []
    for fam in fams:   # (1) precision effect at fixed size
        for size in ("0.5B", "1.5B", "3B", "7B", "1B"):
            for a, b in (("q4", "q8"), ("q8", "fp16"), ("q4", "fp16"), ("q2", "q4"), ("q3", "q4"), ("q2", "q3")):
                pairs.append((f"Precision effect, {fam} {size}: {a} vs {b}", find(fam, size, a), find(fam, size, b)))
    # (2) bigger-but-compressed vs smaller-but-precise (project's core question)
    for qa, sa, qb, sb in (("q2", "7B", "q8", "3B"), ("q2", "7B", "fp16", "1.5B"), ("q3", "7B", "q8", "3B"),
                           ("q4", "7B", "fp16", "3B"), ("q4", "7B", "q8", "3B"), ("q4", "7B", "q8", "1.5B"),
                           ("q4", "3B", "fp16", "1.5B"), ("q4", "3B", "q8", "1.5B"), ("q4", "7B", "q4", "3B")):
        pairs.append((f"Bigger+compressed vs smaller+precise, Qwen2.5: {sa} {qa} vs {sb} {qb}",
                      find("Qwen2.5", sa, qa), find("Qwen2.5", sb, qb)))
    L = ["| Comparison | A acc | B acc | A-only right | B-only right | exact McNemar p |", "|---|---|---|---|---|---|"]
    for name, a, b in pairs:
        if not a or not b:
            continue
        ra, rb = models[a]["rows"], models[b]["rows"]
        ids = ra.keys() & rb.keys()
        ao = sum(1 for i in ids if ra[i]["correct"] == "1" and rb[i]["correct"] == "0")
        bo = sum(1 for i in ids if ra[i]["correct"] == "0" and rb[i]["correct"] == "1")
        aa = 100 * sum(int(ra[i]["correct"]) for i in ids) / len(ids)
        ba = 100 * sum(int(rb[i]["correct"]) for i in ids) / len(ids)
        L.append(f"| {name} | {aa:.1f} | {ba:.1f} | {ao} | {bo} | {mcnemar_exact(ao, bo):.3f} |")
    (RES / "paired_tests.md").write_text("\n".join(L), encoding="utf-8")


def pareto_mask(pts, maximize_x):
    mask = []
    for i, (x, y) in enumerate(pts):
        dom = any(((ox >= x) if maximize_x else (ox <= x)) and oy >= y and
                  (((ox > x) if maximize_x else (ox < x)) or oy > y)
                  for j, (ox, oy) in enumerate(pts) if j != i)
        mask.append(not dom)
    return mask


def plot(summ, xkey, xlabel, fname, maximize_x, title):
    pts_rows = [r for r in summ if r.get(xkey)]
    if not pts_rows:
        return
    pts = [(r[xkey], r["acc"]) for r in pts_rows]
    mask = pareto_mask(pts, maximize_x)
    fig, ax = plt.subplots(figsize=(10, 7))
    colors = {"Qwen2.5": "#1f77b4", "Llama 3.2": "#d62728"}
    marks = {"fp16": "s", "q8": "D", "q6": "p", "q4": "o", "q3": "^", "q2": "v"}
    # connect same-size models across precisions
    groups = defaultdict(list)
    for r in pts_rows:
        groups[(r["family"], r["size"])].append(r)
    for (fam, size), g in groups.items():
        g.sort(key=lambda r: r[xkey])
        ax.plot([r[xkey] for r in g], [r["acc"] for r in g], "-", color=colors.get(fam, "gray"), alpha=0.35, zorder=1)
    for r, on in zip(pts_rows, mask):
        ax.errorbar(r[xkey], r["acc"], yerr=[[r["acc"] - r["ci_lo"]], [r["ci_hi"] - r["acc"]]],
                    color=colors.get(r["family"], "gray"), alpha=0.35, capsize=2, zorder=2)
        ax.scatter(r[xkey], r["acc"], s=130 if on else 70, marker=marks.get(r["quant"], "o"),
                   color=colors.get(r["family"], "gray"), edgecolors="black" if on else "none",
                   linewidths=1.8, zorder=3)
        short = "Llama" if r["family"].startswith("Llama") else "Qwen"
        ax.annotate(f"{short} {r['size']} {r['quant']}", (r[xkey], r["acc"]), textcoords="offset points",
                    xytext=(7, 6), fontsize=8)
    fr = sorted([p for p, on in zip(pts, mask) if on], key=lambda p: p[0])
    if len(fr) > 1:
        ax.plot([p[0] for p in fr], [p[1] for p in fr], "--", color="#2ca02c", lw=2, zorder=2, label="Pareto frontier")
    ax.set_xlabel(xlabel)
    ax.set_ylabel(f"Accuracy (%) on {N_EXPECTED} questions  (bars = 95% Wilson CI)")
    ax.set_title(title, fontweight="bold")
    ax.grid(alpha=0.3)
    from matplotlib.lines import Line2D
    handles, _ = ax.get_legend_handles_labels()
    handles += [Line2D([0], [0], marker="o", color="w", markerfacecolor=colors[f], markersize=9, label=f)
                for f in colors if any(r["family"] == f for r in pts_rows)]
    ax.legend(handles=handles, loc="lower right")
    plt.tight_layout()
    plt.savefig(RES / fname, dpi=150)
    plt.close()


def main():
    models = load()
    if not models:
        print("no complete runs yet")
        return
    summ = summarize(models)
    write_summary(summ)
    paired(models)
    plot(summ, "file_gb", "Model file size on disk (GB)  [proxy for RAM needed]", "acc_vs_size.png", False,
         "Accuracy vs. model size in memory (CPU-only, Ollama/GGUF)")
    plot(summ, "peak_rss_gb", "Peak runner RAM (GB)", "acc_vs_ram.png", False,
         "Accuracy vs. measured peak RAM")
    plot(summ, "gen_tps", "Generation speed (tokens/sec)", "acc_vs_speed.png", True,
         "Accuracy vs. generation speed (CPU-only, Ollama/GGUF)")
    print(f"analysed {len(models)} complete models -> {RES}")
    for r in summ:
        print(f"  {r['model']:34s} {r['acc']:5.1f}% [{r['ci_lo']:.1f},{r['ci_hi']:.1f}]  "
              f"size={fmt(r['file_gb'])}GB  tps={fmt(r['gen_tps'])}  unparsed={r['unparsed']}")


if __name__ == "__main__":
    main()
