"""
Builds the Pareto frontier charts for the project:
1. Accuracy vs. Speed (across different model sizes)
2. Accuracy vs. Memory (across different model sizes)
3. Accuracy vs. Speed for the precision comparison (same model, different bit-depths)

A point is on the "Pareto frontier" if no other point beats it on both axes
(higher accuracy AND higher speed / lower memory) at once.
"""

import matplotlib.pyplot as plt

# ---- Data from benchmark results ----
# name, params, speed (tok/s), accuracy (%), memory (GB)
models = [
    ("Llama 3.2 1B",   "1B",   18.7, 67.5, 1.42),
    ("Qwen 2.5 1.5B",  "1.5B", 22.5, 80.0, 1.09),
    ("Llama 3.2 3B",   "3B",   11.2, 87.5, 2.38),
    ("Phi-3.5 mini",   "3.8B", 4.4,  87.5, 3.55),
]

# name, precision, speed, accuracy, memory -- all same Llama 3.2 3B model
precision_variants = [
    ("Llama 3B (q4)",    "4-bit",  11.2, 87.5, 2.38),
    ("Llama 3B (q8)",    "8-bit",  6.76, 92.5, 3.69),
    ("Llama 3B (fp16)",  "16-bit", 3.87, 95.0, 6.49),
]


def is_dominated(point, others, maximize_x=True):
    """A point is dominated if another point has >= accuracy and a better x
    (higher speed, or lower memory) with at least one strictly better."""
    px, py = point
    for ox, oy in others:
        if (ox, oy) == (px, py):
            continue
        better_x = (ox >= px) if maximize_x else (ox <= px)
        better_y = oy >= py
        strictly_better = (ox > px if maximize_x else ox < px) or (oy > py)
        if better_x and better_y and strictly_better:
            return True
    return False


def plot_chart(points, labels, xlabel, ylabel, title, filename, maximize_x=True):
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]

    frontier_mask = [not is_dominated((x, y), points, maximize_x) for x, y in points]

    fig, ax = plt.subplots(figsize=(8, 6))

    # draw frontier line first (so points render on top of it)
    frontier_points = sorted([p for p, m in zip(points, frontier_mask) if m],
                              key=lambda p: p[0], reverse=not maximize_x)
    if len(frontier_points) > 1:
        fx = [p[0] for p in frontier_points]
        fy = [p[1] for p in frontier_points]
        ax.plot(fx, fy, linestyle="--", color="#2ca02c", alpha=0.6, zorder=2)

    # plot each point, adding a legend label only once per category
    optimal_labeled = False
    dominated_labeled = False
    for i, (x, y) in enumerate(points):
        if frontier_mask[i]:
            label = None if optimal_labeled else "Pareto-optimal"
            optimal_labeled = True
            ax.scatter(x, y, s=140, c="#2ca02c", marker="o", zorder=3,
                       edgecolors="black", linewidths=1, label=label)
        else:
            label = None if dominated_labeled else "Dominated"
            dominated_labeled = True
            ax.scatter(x, y, s=90, c="#999999", marker="x", zorder=3, label=label)
        ax.annotate(labels[i], (x, y), textcoords="offset points", xytext=(8, 8), fontsize=9)

    # pad axes so edge points and their labels aren't clipped or hidden by the legend
    all_x = [p[0] for p in points]
    all_y = [p[1] for p in points]
    x_pad = (max(all_x) - min(all_x)) * 0.15 or 1
    y_pad = (max(all_y) - min(all_y)) * 0.15 or 1
    ax.set_xlim(min(all_x) - x_pad, max(all_x) + x_pad)
    ax.set_ylim(min(all_y) - y_pad, max(all_y) + y_pad)

    ax.set_xlabel(xlabel, fontsize=11)
    ax.set_ylabel(ylabel, fontsize=11)
    ax.set_title(title, fontsize=13, fontweight="bold")
    ax.grid(True, alpha=0.3)
    ax.legend(loc="best")

    plt.tight_layout()
    plt.savefig(filename, dpi=150)
    print(f"Saved: {filename}")
    plt.close()


# Chart 1: Accuracy vs Speed (model size comparison)
points = [(m[2], m[3]) for m in models]
labels = [f"{m[0]} ({m[1]})" for m in models]
plot_chart(points, labels, "Speed (tokens/sec)", "Accuracy (%)",
           "Pareto Frontier: Accuracy vs. Speed (Model Size Comparison)",
           "results/pareto_speed_vs_accuracy.png", maximize_x=True)

# Chart 2: Accuracy vs Memory (model size comparison)
points = [(m[4], m[3]) for m in models]
plot_chart(points, labels, "Peak Memory Usage (GB)", "Accuracy (%)",
           "Pareto Frontier: Accuracy vs. Memory (Model Size Comparison)",
           "results/pareto_memory_vs_accuracy.png", maximize_x=False)

# Chart 3: Accuracy vs Speed (precision comparison, same model)
points = [(p[2], p[3]) for p in precision_variants]
labels = [f"{p[0]}" for p in precision_variants]
plot_chart(points, labels, "Speed (tokens/sec)", "Accuracy (%)",
           "Precision Trade-off: Llama 3.2 3B at Different Bit-Precisions",
           "results/precision_speed_vs_accuracy.png", maximize_x=True)

print("\nAll charts generated successfully.")
