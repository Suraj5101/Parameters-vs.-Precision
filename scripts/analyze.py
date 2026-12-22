"""
Aggregates results_v2/*.csv + *.speed.json into:
  results_v2/summary.csv, results_v2/summary.md   (accuracy +/- 95% CI, macro acc, per-source accuracy, speed, memory)
  results_v2/paired_tests.md                      (exact McNemar tests on the same 350 questions)
  results_v2/*.png                                (accuracy vs memory / speed, with Pareto frontier)

Only models with a complete run (all questions answered) are included.
Usage: python analyze.py
"""
import csv
import json
import math
import urllib.request
from collections import defaultdict
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

BASE = Path(__file__).resolve().parent.parent
RES = BASE / "results_v2"
MANIFEST_PATH = RES / "model_manifest.json"
N_EXPECTED = len(json.loads((BASE / "benchmark" / "questions_v2.json").read_text(encoding="utf-8")))


def load_manifest():
    if not MANIFEST_PATH.exists():
        return {}
    return json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))


# (family, size label, params in B, quant label, order key) from the Ollama tag
def describe(tag, manifest=None):
    t = tag.lower()
    fam = "Qwen2.5" if t.startswith("qwen2.5") else "Llama 3.2" if t.startswith("llama3.2") else t.split(":")[0]
    rest = t.split(":", 1)[1] if ":" in t else t
    size = rest.split("-")[0]
    entry = (manifest or {}).get(tag, {})
    if entry.get("params_b") is not None:
        params = float(entry["params_b"])
    else:
        try:
            params = {"3b": 3.21, "1b": 1.24}.get(size) if fam == "Llama 3.2" else float(size.rstrip("b"))
        except ValueError:
            params = 0.0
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


def bonett_price_ci(a_only, b_only, n, z=1.96):
    """Adjusted Wald confidence interval (Bonett & Price, 2012) for paired proportions (in pp)."""
    ao_adj = a_only + 1
    bo_adj = b_only + 1
    n_adj = n + 2
    diff_adj = (ao_adj - bo_adj) / n_adj
    se = math.sqrt((ao_adj + bo_adj) / (n_adj ** 2) - ((ao_adj - bo_adj) ** 2) / (n_adj ** 3))
    return 100 * (diff_adj - z * se), 100 * (diff_adj + z * se)


def file_sizes(manifest=None):
    sizes = {
        tag: int(info["file_bytes"])
        for tag, info in (manifest or {}).items()
        if info.get("file_bytes") is not None
    }
    try:
        with urllib.request.urlopen("http://localhost:11434/api/tags", timeout=2) as resp:
            r = json.loads(resp.read().decode("utf-8"))
        for m in r.get("models", []):
            if m.get("name") and m.get("size") is not None:
                sizes[m["name"]] = int(m["size"])
    except Exception:
        pass
    return sizes


def load():
    manifest = load_manifest()
    sizes = file_sizes(manifest)
    models = {}
    for csvp in sorted(RES.glob("*.csv")):
        if csvp.name.startswith("summary") or "audit" in csvp.name:
            continue
        with csvp.open(encoding="utf-8-sig") as f:
            rows = list(csv.DictReader(f))
        if len({r["id"] for r in rows}) < N_EXPECTED:
            print(f"skipping incomplete: {csvp.name} ({len(rows)}/{N_EXPECTED})")
            continue
        sp_path = csvp.with_suffix(".speed.json")
        sp = json.loads(sp_path.read_text(encoding="utf-8")) if sp_path.exists() else {}
        tag = sp.get("model")
        if not tag:  # recover tag from filename: first '_' is the ':' separator
            stem = csvp.stem
            tag = stem.replace("_", ":", 1)
        by_id = {int(r["id"]): r for r in rows}
        fam, size, params, q, bits = describe(tag, manifest)
        models[tag] = dict(tag=tag, family=fam, size=size, params=params, quant=q, bits=bits,
                           rows=by_id, speed=sp, file_bytes=sizes.get(tag))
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
        src_accs = {f"acc_{s}": 100 * v[0] / v[1] for s, v in sorted(src.items())}
        macro_acc = sum(src_accs.values()) / len(src_accs) if src_accs else 0.0
        unparsed = sum(1 for r in rows if not r["pred"])
        sp = m["speed"]
        fbytes = m["file_bytes"]
        file_gb = fbytes / 1e9 if fbytes is not None else None
        file_gib = fbytes / (1024 ** 3) if fbytes is not None else None
        peak_rss_gib = (sp.get("peak_runner_rss_mb") or 0) / 1024 or None
        rss_overhead_mib = (peak_rss_gib - file_gib) * 1024 if (peak_rss_gib is not None and file_gib is not None) else None
        gen_tps = sp.get("gen_tokens_per_sec")
        eff_bw_gbs = file_gb * gen_tps if (file_gb is not None and gen_tps is not None) else None
        eff_bpw = (fbytes * 8) / (m["params"] * 1e9) if (fbytes is not None and m["params"]) else None
        out.append(dict(
            model=tag, family=m["family"], size=m["size"], quant=m["quant"], params=m["params"],
            eff_bpw=eff_bpw, n=n, correct=k, acc=100 * k / n, macro_acc=macro_acc,
            ci_lo=100 * lo, ci_hi=100 * hi, unparsed=unparsed, **src_accs,
            file_gb=file_gb, file_gib=file_gib, peak_rss_gib=peak_rss_gib,
            rss_overhead_mib=rss_overhead_mib, gen_tps=gen_tps,
            eff_bw_gbs=eff_bw_gbs, prompt_tps=sp.get("prompt_eval_tokens_per_sec"),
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
    L = ["| Model | Family | Size | Quant | Acc % [95% CI] | Macro % | File GiB | Peak RAM GiB | Gen tok/s | Wall s/q | Unparsed |",
         "|---|---|---|---|---|---|---|---|---|---|---|"]
    for r in summ:
        L.append(f"| {r['model']} | {r['family']} | {r['size']} | {r['quant']} | "
                 f"{r['acc']:.1f} [{r['ci_lo']:.1f}, {r['ci_hi']:.1f}] | {r['macro_acc']:.1f} | "
                 f"{fmt(r['file_gib'], 2)} | {fmt(r['peak_rss_gib'], 2)} | {fmt(r['gen_tps'])} | "
                 f"{fmt(r['sec_per_q'], 2)} | {r['unparsed']} |")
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
    # (3) cross-family at equal size and precision
    for q in ("q4", "q8", "fp16"):
        pairs.append((f"Cross-family, 3B {q}: Qwen2.5 vs Llama 3.2",
                      find("Qwen2.5", "3B", q), find("Llama 3.2", "3B", q)))
    L = ["| Comparison | A acc | B acc | Diff (pp) | 95% CI (pp) | 90% TOST CI (pp) | A-only right | B-only right | exact McNemar p |",
         "|---|---|---|---|---|---|---|---|---|"]
    for name, a, b in pairs:
        if not a or not b:
            continue
        ra, rb = models[a]["rows"], models[b]["rows"]
        ids = ra.keys() & rb.keys()
        ao = sum(1 for i in ids if ra[i]["correct"] == "1" and rb[i]["correct"] == "0")
        bo = sum(1 for i in ids if ra[i]["correct"] == "0" and rb[i]["correct"] == "1")
        aa = 100 * sum(int(ra[i]["correct"]) for i in ids) / len(ids)
        ba = 100 * sum(int(rb[i]["correct"]) for i in ids) / len(ids)
        diff_pp = 100 * (ao - bo) / len(ids)
        ci95_lo, ci95_hi = bonett_price_ci(ao, bo, len(ids), 1.96)
        ci90_lo, ci90_hi = bonett_price_ci(ao, bo, len(ids), 1.6449)
        L.append(f"| {name} | {aa:.1f} | {ba:.1f} | {diff_pp:+.1f} | [{ci95_lo:+.1f}, {ci95_hi:+.1f}] | "
                 f"[{ci90_lo:+.1f}, {ci90_hi:+.1f}] | {ao} | {bo} | {mcnemar_exact(ao, bo):.4f} |")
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
    plot(summ, "file_gib", "Model file size on disk (GiB)", "acc_vs_size.png", False,
         "Accuracy vs. model file size on disk (CPU-only, Ollama/GGUF)")
    plot(summ, "peak_rss_gib", "Peak runner RAM (GiB)", "acc_vs_ram.png", False,
         "Accuracy vs. measured peak RAM (CPU-only, Ollama/GGUF)")
    plot(summ, "gen_tps", "Generation speed (tokens/sec)", "acc_vs_speed.png", True,
         "Accuracy vs. generation speed (CPU-only, Ollama/GGUF)")
    print(f"analysed {len(models)} complete models -> {RES}")
    for r in summ:
        print(f"  {r['model']:34s} {r['acc']:5.1f}% [{r['ci_lo']:.1f},{r['ci_hi']:.1f}]  macro={r['macro_acc']:5.1f}%  "
              f"size={fmt(r['file_gib'], 2)}GiB  ram={fmt(r['peak_rss_gib'], 2)}GiB  tps={fmt(r['gen_tps'])}  "
              f"wall={fmt(r['sec_per_q'], 2)}s/q  unparsed={r['unparsed']}")


if __name__ == "__main__":
    main()
