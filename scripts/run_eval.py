"""
Runs the 350-question multiple-choice benchmark (benchmark/questions_v2.json) against
one Ollama model, scores it automatically, and measures speed + peak memory.

Outputs (in results_v2/):
  <model>.csv         one row per question: prediction, gold, correct, token counts, latency
  <model>.speed.json  generation tok/s (fixed-length probe), prompt-eval tok/s, load time,
                      peak RSS of the Ollama runner process(es)

The run is RESUMABLE: re-running skips question ids already in the CSV.

Usage:
    python run_eval.py <model_tag> [--limit N]
Example:
    python run_eval.py qwen2.5:3b-instruct-q4_K_M
"""
import argparse
import csv
import json
import re
import sys
import threading
import time
from pathlib import Path

import psutil
import requests

OLLAMA = "http://localhost:11434"
BASE_DIR = Path(__file__).resolve().parent.parent
QUESTIONS = BASE_DIR / "benchmark" / "questions_v2.json"
OUT_DIR = BASE_DIR / "results_v2"
LETTERS = "ABCDEFGHIJKLM"  # TruthfulQA MC1 has items with up to 13 options

# Deterministic decoding; short answers only (we want the letter, not an essay).
ACC_OPTIONS = {"temperature": 0, "seed": 0, "num_predict": 12, "num_ctx": 2048}
SPEED_OPTIONS = {"temperature": 0, "seed": 0, "num_predict": 128, "num_ctx": 2048}
SPEED_PROMPTS = [
    "Explain how a refrigerator works, step by step.",
    "Write a short story about a lighthouse keeper who finds a message in a bottle.",
    "Describe the main differences between TCP and UDP.",
]


def build_prompt(q):
    parts = ["The following is a multiple-choice question. Reply with ONLY the letter of the correct answer."]
    if q.get("context"):
        parts.append("\nPassage: " + q["context"])
    parts.append("\nQuestion: " + q["question"])
    for i, c in enumerate(q["choices"]):
        parts.append(f"{LETTERS[i]}. {c}")
    parts.append("\nAnswer:")
    return "\n".join(parts)


_PATTERNS = [
    re.compile(r"^\W*\(?([A-M])\)?(?![A-Za-z])"),                      # "B", "B.", "(B)", "B) text"
    re.compile(r"answer\s*(?:is|:)?\s*\W*\(?([A-M])\)?(?![A-Za-z])", re.I),  # "The answer is C"
    re.compile(r"\b([A-M])\b"),                                         # any stray standalone letter
]


def parse_letter(text, n_choices):
    valid = LETTERS[:n_choices]
    for pat in _PATTERNS:
        m = pat.search(text.strip())
        if m and m.group(1).upper() in valid:
            return m.group(1).upper()
    return ""  # unparseable -> counted wrong


def generate(model, prompt, options):
    t0 = time.time()
    r = requests.post(f"{OLLAMA}/api/generate", timeout=900,
                      json={"model": model, "prompt": prompt, "stream": False,
                            "options": options, "keep_alive": "30m"})
    wall = time.time() - t0
    r.raise_for_status()
    d = r.json()
    d["_wall"] = wall
    return d


# ---------- memory monitor ----------
def runner_rss_mb():
    """Sum RSS (MB) of Ollama's model-runner processes (not the lightweight ollama app/server)."""
    total = 0.0
    for p in psutil.process_iter(["name", "cmdline", "memory_info"]):
        try:
            name = (p.info["name"] or "").lower()
            cmd = " ".join(p.info["cmdline"] or []).lower()
            if "llama-server" in name or "llama_server" in name or ("ollama" in name and "runner" in cmd):
                total += p.info["memory_info"].rss / 1048576
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            pass
    return total


class PeakMem(threading.Thread):
    def __init__(self):
        super().__init__(daemon=True)
        self.peak = 0.0
        self._halt = threading.Event()

    def run(self):
        while not self._halt.is_set():
            self.peak = max(self.peak, runner_rss_mb())
            time.sleep(0.25)

    def stop(self):
        self._halt.set()
        self.join()


def unload_all():
    """Unload every resident model so each measurement starts from a clean RAM state."""
    try:
        for m in requests.get(f"{OLLAMA}/api/ps", timeout=10).json().get("models", []):
            requests.post(f"{OLLAMA}/api/generate", json={"model": m["name"], "keep_alive": 0}, timeout=60)
        time.sleep(3)
    except Exception as e:
        print("  (unload warning)", e)


# ---------- speed probe ----------
def speed_probe(model):
    unload_all()
    mon = PeakMem()
    mon.start()
    first = generate(model, SPEED_PROMPTS[0], SPEED_OPTIONS)   # includes cold load
    load_s = first.get("load_duration", 0) / 1e9
    gens, pevals = [], []
    for p in SPEED_PROMPTS:                                     # warm, measured runs
        d = generate(model, p, SPEED_OPTIONS)
        if d.get("eval_duration", 0) > 0:
            gens.append(d["eval_count"] / (d["eval_duration"] / 1e9))
        if d.get("prompt_eval_duration", 0) > 0 and d.get("prompt_eval_count", 0) > 5:
            pevals.append(d["prompt_eval_count"] / (d["prompt_eval_duration"] / 1e9))
    mon.stop()
    return {
        "model": model,
        "gen_tokens_per_sec": round(sum(gens) / len(gens), 2) if gens else None,
        "gen_tps_runs": [round(g, 2) for g in gens],
        "prompt_eval_tokens_per_sec": round(sum(pevals) / len(pevals), 2) if pevals else None,
        "load_time_sec": round(load_s, 2),
        "peak_runner_rss_mb": round(mon.peak, 1),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("model")
    ap.add_argument("--limit", type=int, default=None)
    ap.add_argument("--skip-speed", action="store_true")
    args = ap.parse_args()

    questions = json.loads(QUESTIONS.read_text(encoding="utf-8"))
    if args.limit:
        questions = questions[: args.limit]
    OUT_DIR.mkdir(exist_ok=True)
    safe = args.model.replace(":", "_").replace("/", "_")
    csv_path = OUT_DIR / f"{safe}.csv"
    speed_path = OUT_DIR / f"{safe}.speed.json"

    if not args.skip_speed and not speed_path.exists():
        print(f"[speed] probing {args.model} ...", flush=True)
        sp = speed_probe(args.model)
        speed_path.write_text(json.dumps(sp, indent=2))
        print("[speed]", sp, flush=True)

    fields = ["id", "source", "gold", "pred", "correct", "raw", "prompt_tokens", "gen_tokens", "wall_sec"]
    done = set()
    if csv_path.exists():
        with csv_path.open(encoding="utf-8") as f:
            done = {int(r["id"]) for r in csv.DictReader(f)}
    new_file = not csv_path.exists()
    f = csv_path.open("a", newline="", encoding="utf-8")
    w = csv.DictWriter(f, fieldnames=fields)
    if new_file:
        w.writeheader()

    todo = [q for q in questions if q["id"] not in done]
    print(f"[eval] {args.model}: {len(todo)} to run ({len(done)} already done)", flush=True)
    correct_ct = 0
    t_start = time.time()
    for k, q in enumerate(todo, 1):
        try:
            d = generate(args.model, build_prompt(q), ACC_OPTIONS)
            raw = d.get("response", "")
            pred = parse_letter(raw, len(q["choices"]))
            row = dict(id=q["id"], source=q["source"], gold=q["answer"], pred=pred,
                       correct=int(pred == q["answer"]), raw=raw.strip().replace("\n", " ")[:80],
                       prompt_tokens=d.get("prompt_eval_count"), gen_tokens=d.get("eval_count"),
                       wall_sec=round(d["_wall"], 3))
        except Exception as e:
            print(f"  ERROR on q{q['id']}: {e}", flush=True)
            continue  # not written -> retried on next run
        w.writerow(row)
        f.flush()
        correct_ct += row["correct"]
        if k % 25 == 0 or k == len(todo):
            el = time.time() - t_start
            print(f"  {k}/{len(todo)}  running-acc={correct_ct / k:.3f}  elapsed={el / 60:.1f}m", flush=True)
    f.close()
    print("[eval] done", args.model, flush=True)


if __name__ == "__main__":
    main()
