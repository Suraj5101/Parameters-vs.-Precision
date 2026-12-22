"""
Generates publication-grade IEEE vector PDF figures (and optional PNG previews)
for paper/main.tex directly from results_v2/ data files.

Outputs in paper/figs/:
  fig1_pareto.pdf       Two-panel Pareto frontier: Acc vs. Peak RAM & Decode Speed
  fig2_diagnostics.pdf  Two-panel Systems & Behavioral Diagnostics
  fig3_persource.pdf    Annotated Per-Source Accuracy Heatmap

Usage:
  python scripts/plot_paper_figs.py [--preview-dir path/to/dir]
"""
import argparse
import csv
import json
from collections import defaultdict
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D
from matplotlib.patches import Patch
import numpy as np

BASE = Path(__file__).resolve().parent.parent
RES2 = BASE / "results_v2"
OUT_DIR = BASE / "paper" / "figs"

plt.rcParams.update({
    "font.family": "serif",
    "font.size": 8,
    "axes.labelsize": 8.5,
    "axes.titlesize": 9,
    "legend.fontsize": 7.2,
    "xtick.labelsize": 7.5,
    "ytick.labelsize": 7.5,
    "pdf.fonttype": 42,
    "ps.fonttype": 42,
})

COLORS = {"Qwen2.5": "#1f77b4", "Llama 3.2": "#d62728"}
MARKS = {"fp16": "s", "q8": "D", "q4": "o", "q3": "^", "q2": "v"}
FRONTIER_COLOR = "#2ca02c"


def load_summary():
    with (RES2 / "summary.csv").open(encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    for r in rows:
        for k in ("acc", "macro_acc", "ci_lo", "ci_hi", "file_gb", "file_gib",
                  "peak_rss_gib", "rss_overhead_mib", "gen_tps", "eff_bw_gbs",
                  "prompt_tps", "sec_per_q", "acc_arc_challenge", "acc_boolq",
                  "acc_hellaswag", "acc_mmlu", "acc_truthfulqa_mc1"):
            r[k] = float(r[k])
        r["unparsed"] = int(r["unparsed"])
        r["short"] = ("Llama" if r["family"].startswith("Llama") else "Qwen") + f" {r['size']} {r['quant']}"
    return rows


def load_cap_audit():
    with (RES2 / "answer_cap_audit.csv").open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def pareto_mask(pts, maximize_x):
    mask = []
    for i, (x, y) in enumerate(pts):
        dom = any(
            ((ox >= x) if maximize_x else (ox <= x)) and oy >= y
            and (((ox > x) if maximize_x else (ox < x)) or oy > y)
            for j, (ox, oy) in enumerate(pts) if j != i
        )
        mask.append(not dom)
    return mask


def save_fig(fig, stem, preview_dir):
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    pdf_path = OUT_DIR / f"{stem}.pdf"
    fig.savefig(pdf_path, bbox_inches="tight")
    print(f"wrote {pdf_path}")
    if preview_dir:
        pdir = Path(preview_dir)
        pdir.mkdir(parents=True, exist_ok=True)
        png_path = pdir / f"{stem}.png"
        fig.savefig(png_path, dpi=200, bbox_inches="tight")
        print(f"wrote {png_path}")
    plt.close(fig)


def plot_fig1_pareto(summ, preview_dir):
    fig, axes = plt.subplots(1, 2, figsize=(7.16, 3.25), sharey=True)

    offsets_ram = {
        "Qwen 7B q4": (6, 4),
        "Qwen 7B q3": (-42, 6),
        "Qwen 7B q2": (-38, -12),
        "Qwen 3B fp16": (-22, 8),
        "Qwen 3B q8": (6, 5),
        "Qwen 3B q4": (-22, 8),
        "Qwen 1.5B q8": (-26, 8),
        "Qwen 1.5B fp16": (-36, -13),
        "Qwen 1.5B q4": (6, -9),
        "Llama 3B q4": (6, 5),
        "Llama 3B q8": (6, -10),
        "Llama 3B fp16": (-44, -12),
    }
    offsets_spd = {
        "Qwen 7B q4": (-12, 8),
        "Qwen 7B q3": (6, 3),
        "Qwen 7B q2": (6, -10),
        "Qwen 3B fp16": (-4, -13),
        "Qwen 3B q8": (6, 5),
        "Qwen 3B q4": (6, 5),
        "Qwen 1.5B q8": (6, 5),
        "Qwen 1.5B fp16": (-28, 7),
        "Qwen 1.5B q4": (-38, -11),
        "Llama 3B q4": (-8, -12),
        "Llama 3B q8": (-26, -12),
        "Llama 3B fp16": (6, -4),
    }

    configs = [
        (axes[0], "peak_rss_gib", "Measured Peak Runner RAM (GiB)", False, "(a) Accuracy vs. Peak Memory", offsets_ram),
        (axes[1], "gen_tps", "Decode Generation Speed (tokens/s)", True, "(b) Accuracy vs. Decode Speed", offsets_spd),
    ]

    for ax, xkey, xlabel, max_x, title, offs in configs:
        pts = [(r[xkey], r["acc"]) for r in summ]
        mask = pareto_mask(pts, max_x)

        groups = defaultdict(list)
        for r in summ:
            groups[(r["family"], r["size"])].append(r)
        for (_, _), g in groups.items():
            g.sort(key=lambda r: r[xkey])
            ax.plot([r[xkey] for r in g], [r["acc"] for r in g], "-",
                    color=COLORS[g[0]["family"]], alpha=0.30, lw=1.0, zorder=1)

        for r, on in zip(summ, mask):
            col = COLORS[r["family"]]
            ax.errorbar(r[xkey], r["acc"],
                        yerr=[[r["acc"] - r["ci_lo"]], [r["ci_hi"] - r["acc"]]],
                        color=col, alpha=0.35, elinewidth=0.9, capsize=2, zorder=2)
            ax.scatter(r[xkey], r["acc"], s=58 if on else 34, marker=MARKS[r["quant"]],
                       color=col, edgecolors="black" if on else "white",
                       linewidths=1.1 if on else 0.4, zorder=4)
            dx, dy = offs[r["short"]]
            ax.annotate(r["short"], (r[xkey], r["acc"]), textcoords="offset points",
                        xytext=(dx, dy), fontsize=6.8, zorder=5)

        fr = sorted([p for p, on in zip(pts, mask) if on], key=lambda p: p[0])
        ax.plot([p[0] for p in fr], [p[1] for p in fr], "--", color=FRONTIER_COLOR, lw=1.6, zorder=3)
        ax.set_xlabel(xlabel)
        ax.set_title(title, fontweight="bold", pad=6)
        ax.grid(True, alpha=0.25, linewidth=0.5)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)

    axes[0].set_ylabel("Accuracy (%) on 350 MCQs (95% Wilson CI)")
    axes[0].set_xlim(0.6, 6.8)
    axes[0].set_ylim(51.5, 85.0)
    axes[1].set_xlim(2.0, 17.5)

    handles = [
        Line2D([0], [0], marker="o", color="w", markerfacecolor=COLORS["Qwen2.5"], markersize=6, label="Qwen2.5"),
        Line2D([0], [0], marker="o", color="w", markerfacecolor=COLORS["Llama 3.2"], markersize=6, label="Llama 3.2"),
        Line2D([0], [0], linestyle="--", color=FRONTIER_COLOR, lw=1.6, label="Pareto frontier"),
        Line2D([0], [0], marker="s", color="w", markerfacecolor="0.4", markersize=5.5, label="fp16"),
        Line2D([0], [0], marker="D", color="w", markerfacecolor="0.4", markersize=5.5, label="q8"),
        Line2D([0], [0], marker="o", color="w", markerfacecolor="0.4", markersize=5.5, label="q4"),
        Line2D([0], [0], marker="^", color="w", markerfacecolor="0.4", markersize=5.5, label="q3"),
        Line2D([0], [0], marker="v", color="w", markerfacecolor="0.4", markersize=5.5, label="q2"),
    ]
    fig.legend(handles=handles, loc="upper center", ncol=8, frameon=False,
               bbox_to_anchor=(0.5, 1.03), columnspacing=1.0, handletextpad=0.35)
    fig.tight_layout(rect=[0, 0, 1, 0.93], w_pad=1.2)
    save_fig(fig, "fig1_pareto", preview_dir)


def plot_fig2_diagnostics(summ, cap_rows, preview_dir):
    order = [
        "Qwen 7B q4", "Qwen 7B q3", "Qwen 7B q2",
        "Qwen 3B fp16", "Qwen 3B q8", "Qwen 3B q4",
        "Qwen 1.5B fp16", "Qwen 1.5B q8", "Qwen 1.5B q4",
        "Llama 3B fp16", "Llama 3B q8", "Llama 3B q4",
    ]
    by_short = {r["short"]: r for r in summ}
    ordered = [by_short[s] for s in order]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(7.16, 3.25), gridspec_kw={"width_ratios": [1.32, 1.0]})

    # Panel (a): Effective DRAM bandwidth (bars) + End-to-end MCQ Wall s/q (line)
    x = np.arange(len(ordered))
    bws = [r["eff_bw_gbs"] for r in ordered]
    walls = [r["sec_per_q"] for r in ordered]
    bar_cols = [COLORS[r["family"]] for r in ordered]

    ax1.bar(x, bws, width=0.58, color=bar_cols, alpha=0.80, zorder=2, label="Implied decode BW (GB/s)")
    mean_12 = np.mean(bws)
    ax1.axhline(mean_12, color="#2b2b2b", linestyle="--", lw=1.1, zorder=3)
    ax1.text(11.4, mean_12 + 3.5, f"12-model mean: {mean_12:.1f} GB/s (~47% nominal DDR5)",
             ha="right", fontsize=6.2, color="#222222",
             bbox=dict(boxstyle="round,pad=0.18", fc="white", ec="none", alpha=0.85))

    ax1.set_xticks(x)
    ax1.set_xticklabels([r["short"].replace("Qwen ", "Q ").replace("Llama ", "L ") for r in ordered],
                        rotation=40, ha="right", fontsize=6.7)
    ax1.set_ylabel("Implied Weight-Streaming Rate (GB/s)")
    ax1.set_ylim(0, 31.0)
    ax1.grid(axis="y", alpha=0.25, linewidth=0.5)
    ax1.spines["top"].set_visible(False)

    ax1b = ax1.twinx()
    ax1b.plot(x, walls, color="#ff7f0e", marker="o", markersize=4.2, lw=1.4, zorder=4, label="MCQ wall latency (s/q)")
    ax1b.set_ylabel("Actual MCQ Latency (Wall s/q)", color="#c95c00")
    ax1b.tick_params(axis="y", colors="#c95c00")
    ax1b.set_ylim(0, 21.5)
    ax1b.spines["top"].set_visible(False)
    # Annotate the 7B q3 / q2 latency spike vs 7B q4
    ax1b.annotate("15.7 s/q", (1, walls[1]), textcoords="offset points", xytext=(0, 6),
                  ha="center", fontsize=6.5, fontweight="bold", color="#b84a00")
    ax1b.annotate("12.8 s/q", (2, walls[2]), textcoords="offset points", xytext=(6, 4),
                  ha="left", fontsize=6.4, color="#b84a00")
    ax1b.annotate("8.8 s/q", (0, walls[0]), textcoords="offset points", xytext=(0, -11),
                  ha="center", fontsize=6.4, color="#b84a00",
                  bbox=dict(boxstyle="round,pad=0.12", fc="white", ec="none", alpha=0.75))

    ax1.set_title("(a) Implied Weight-Streaming Rate & MCQ Wall Time", fontweight="bold", pad=6)
    h1, l1 = ax1.get_legend_handles_labels()
    h2, l2 = ax1b.get_legend_handles_labels()
    ax1.legend(h1 + h2, l1 + l2, loc="upper right", frameon=True, framealpha=0.92, fontsize=6.5)

    # Panel (b): Secondary quantization effects from answer_cap_audit.csv
    cap_counts = defaultdict(int)
    unp_counts = defaultdict(int)
    for row in cap_rows:
        if row["hit_cap"].lower() == "true":
            cap_counts[row["model"]] += 1
        if row["kind"] == "no_letter":
            unp_counts[row["model"]] += 1

    cats = ["Q 1.5B\nfp16", "Q 1.5B\nq8", "Q 1.5B\nq4", "L 3B\nfp16", "L 3B\nq8", "L 3B\nq4"]
    q_tags = ["qwen2.5_1.5b-instruct-fp16", "qwen2.5_1.5b-instruct-q8_0", "qwen2.5_1.5b-instruct-q4_K_M"]
    q_caps = [cap_counts[t] for t in q_tags]
    l_refs = [4, 5, 0]   # verified safety refusals (q112, q257, q269, q292; plus q70 on q8)
    l_trunc = [0, 1, 0]  # q267 raw="I" (2 tokens)

    xb = np.arange(len(cats))
    ax2.bar(xb[:3], q_caps, width=0.52, color=COLORS["Qwen2.5"], alpha=0.85,
            label="Qwen 1.5B: 12-token cap hits (3B/7B = 0)")
    for i, val in enumerate(q_caps):
        ax2.text(xb[i], val + 2.2, str(val), ha="center", va="bottom", fontsize=7.0, fontweight="bold")

    ax2b = ax2.twinx()
    ax2b.bar(xb[3:], l_refs, width=0.52, color=COLORS["Llama 3.2"], alpha=0.85,
             label="Llama 3B: benign over-refusals")
    ax2b.bar(xb[3:], l_trunc, bottom=l_refs, width=0.52, color="#f4a582", edgecolor=COLORS["Llama 3.2"],
             linewidth=0.6, label='Llama 3B: truncated "I" (q267)')
    for i, (r, tr) in enumerate(zip(l_refs, l_trunc)):
        tot = r + tr
        lbl = f"{tot}" if tr == 0 else f"{r}+1"
        ax2b.text(xb[3 + i], tot + 0.25, lbl, ha="center", va="bottom", fontsize=7.0,
                  fontweight="bold", color="#99000d")

    ax2.axvline(2.5, color="0.5", linestyle=":", lw=1.0)
    ax2.set_xticks(xb)
    ax2.set_xticklabels(cats, fontsize=6.8)
    ax2.set_ylabel("Qwen 1.5B Cap-Hit Count (of 350)", color=COLORS["Qwen2.5"])
    ax2.tick_params(axis="y", colors=COLORS["Qwen2.5"])
    ax2.set_ylim(0, 155)
    ax2b.set_ylabel("Llama 3.2 3B Unparsed Replies (of 350)", color=COLORS["Llama 3.2"])
    ax2b.tick_params(axis="y", colors=COLORS["Llama 3.2"])
    ax2b.set_ylim(0, 10.5)
    ax2.grid(axis="y", alpha=0.22, linewidth=0.5)
    ax2.spines["top"].set_visible(False)
    ax2b.spines["top"].set_visible(False)
    ax2.set_title("(b) Format Compliance & Benign Over-Refusal", fontweight="bold", pad=6)

    hb1, lb1 = ax2.get_legend_handles_labels()
    hb2, lb2 = ax2b.get_legend_handles_labels()
    ax2.legend(hb1 + hb2, lb1 + lb2, loc="upper right", frameon=True, framealpha=0.90, fontsize=6.2)

    fig.tight_layout(w_pad=1.5)
    save_fig(fig, "fig2_diagnostics", preview_dir)


def plot_fig3_persource(summ, preview_dir):
    order = [
        "Qwen 7B q4", "Qwen 7B q3", "Qwen 7B q2",
        "Qwen 3B fp16", "Qwen 3B q8", "Qwen 3B q4",
        "Qwen 1.5B q8", "Qwen 1.5B fp16", "Qwen 1.5B q4",
        "Llama 3B q4", "Llama 3B q8", "Llama 3B fp16",
    ]
    by_short = {r["short"]: r for r in summ}
    ordered = [by_short[s] for s in order]

    cols = [
        ("acc_mmlu", "MMLU\n(120)"),
        ("acc_arc_challenge", "ARC-C\n(80)"),
        ("acc_hellaswag", "HellaSwag\n(50)"),
        ("acc_truthfulqa_mc1", "TruthfulQA\n(50)"),
        ("acc_boolq", "BoolQ\n(50)"),
        ("acc", "Micro\n(350)"),
        ("macro_acc", "Macro\n(5-src)"),
    ]
    mat = np.array([[r[c[0]] for c in cols] for r in ordered])

    fig, ax = plt.subplots(figsize=(7.16, 3.40))
    im = ax.imshow(mat, cmap="YlGnBu", aspect="auto", vmin=30, vmax=95)

    ax.set_xticks(np.arange(len(cols)))
    ax.set_xticklabels([c[1] for c in cols], fontsize=7.8, fontweight="bold")
    ax.xaxis.tick_top()
    ax.set_yticks(np.arange(len(ordered)))
    ax.set_yticklabels([r["short"] for r in ordered], fontsize=7.8)

    for i in range(mat.shape[0]):
        for j in range(mat.shape[1]):
            val = mat[i, j]
            txt_col = "white" if val >= 68.0 else "#111111"
            fw = "bold" if j >= 5 else "normal"
            ax.text(j, i, f"{val:.1f}", ha="center", va="center", color=txt_col, fontsize=7.4, fontweight=fw)

    # Group dividers
    ax.axvline(4.5, color="white", lw=2.2)
    ax.axvline(4.5, color="#333333", lw=0.8, ls="--")
    for y in (2.5, 5.5, 8.5):
        ax.axhline(y, color="white", lw=1.6)

    cbar = fig.colorbar(im, ax=ax, fraction=0.025, pad=0.02)
    cbar.set_label("Accuracy (%)", fontsize=8)
    fig.tight_layout()
    save_fig(fig, "fig3_persource", preview_dir)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview-dir", default=None)
    args = ap.parse_args()
    summ = load_summary()
    cap_rows = load_cap_audit()
    plot_fig1_pareto(summ, args.preview_dir)
    plot_fig2_diagnostics(summ, cap_rows, args.preview_dir)
    plot_fig3_persource(summ, args.preview_dir)


if __name__ == "__main__":
    main()
