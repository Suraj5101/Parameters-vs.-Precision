"""
Runs the benchmark questions against a given Ollama model and saves
results (response, time taken, tokens/sec, memory) to a CSV file.

Usage:
    python run_benchmark.py <model_name>

Example:
    python run_benchmark.py llama3.2:1b
    python run_benchmark.py llama3.2:3b-instruct-q4_K_M
"""

import sys
import json
import csv
import time
import requests
from pathlib import Path

OLLAMA_URL = "http://localhost:11434/api/generate"
BASE_DIR = Path(__file__).resolve().parent.parent
QUESTIONS_FILE = BASE_DIR / "benchmark" / "questions.json"
RESULTS_DIR = BASE_DIR / "results"


def ask_model(model, prompt):
    payload = {
        "model": model,
        "prompt": prompt,
        "stream": False
    }
    start = time.time()
    response = requests.post(OLLAMA_URL, json=payload, timeout=300)
    elapsed = time.time() - start
    response.raise_for_status()
    data = response.json()

    answer = data.get("response", "").strip()
    eval_count = data.get("eval_count", 0)          # tokens generated
    eval_duration_ns = data.get("eval_duration", 0)  # time spent generating, in nanoseconds

    tokens_per_sec = 0.0
    if eval_duration_ns > 0:
        tokens_per_sec = eval_count / (eval_duration_ns / 1e9)

    return {
        "answer": answer,
        "total_time_sec": round(elapsed, 3),
        "tokens_generated": eval_count,
        "tokens_per_sec": round(tokens_per_sec, 2),
    }


def main():
    if len(sys.argv) < 2:
        print("Usage: python run_benchmark.py <model_name>")
        print("Example: python run_benchmark.py llama3.2:1b")
        sys.exit(1)

    model = sys.argv[1]
    questions = json.loads(QUESTIONS_FILE.read_text(encoding="utf-8"))

    RESULTS_DIR.mkdir(exist_ok=True)
    safe_model_name = model.replace(":", "_").replace("/", "_")
    out_file = RESULTS_DIR / f"{safe_model_name}.csv"

    print(f"Running benchmark on model: {model}")
    print(f"Results will be saved to: {out_file}\n")

    rows = []
    for q in questions:
        print(f"[{q['id']:02d}/{len(questions)}] ({q['category']}) {q['question'][:60]}...")
        try:
            result = ask_model(model, q["question"])
        except Exception as e:
            print(f"  ERROR: {e}")
            result = {
                "answer": f"ERROR: {e}",
                "total_time_sec": None,
                "tokens_generated": None,
                "tokens_per_sec": None,
            }

        rows.append({
            "id": q["id"],
            "category": q["category"],
            "question": q["question"],
            "expected": q["expected"],
            "model_answer": result["answer"],
            "total_time_sec": result["total_time_sec"],
            "tokens_generated": result["tokens_generated"],
            "tokens_per_sec": result["tokens_per_sec"],
            "correct_0_1_partial": ""  # you fill this in manually: 1 = correct, 0.5 = partial, 0 = wrong
        })
        print(f"  -> {result['tokens_per_sec']} tok/s, {result['total_time_sec']}s")

    with out_file.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)

    print(f"\nDone. Now open {out_file} in Excel and fill in the 'correct_0_1_partial' column.")


if __name__ == "__main__":
    main()
