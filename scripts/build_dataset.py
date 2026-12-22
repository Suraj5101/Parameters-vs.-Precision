"""
Builds benchmark/questions_v2.json: 350 auto-gradable multiple-choice questions
sampled (fixed seed) from five public benchmarks via the Hugging Face datasets-server.

  MMLU            120  broad knowledge (random sample from 57-subject pool; 44 subjects in SEED=20260922)     cais/mmlu
  ARC-Challenge    80  grade-school science reasoning                    allenai/ai2_arc
  HellaSwag        50  commonsense sentence completion                  Rowan/hellaswag
  TruthfulQA-MC1   50  resistance to common misconceptions              truthfulqa/truthful_qa
  BoolQ            50  reading comprehension (yes/no over a passage)    google/boolq

Every item is normalised to: id, source, subject, context (optional), question,
choices (list), answer (letter). Scoring is therefore fully automatic.

Usage: python build_dataset.py
"""
import json
import random
import string
import time
from pathlib import Path

import requests

SEED = 20260922
BASE = "https://datasets-server.huggingface.co/rows"
OUT = Path(__file__).resolve().parent.parent / "benchmark" / "questions_v2.json"
LETTERS = string.ascii_uppercase
CACHE_FILE = Path(__file__).resolve().parent.parent / "benchmark" / ".fetch_cache.json"
CACHE = json.loads(CACHE_FILE.read_text(encoding="utf-8")) if CACHE_FILE.exists() else {}


def fetch_rows(dataset, config, split, offset, length=1, retries=8):
    params = dict(dataset=dataset, config=config, split=split, offset=offset, length=length)
    for attempt in range(retries):
        r = requests.get(BASE, params=params, timeout=60)
        if r.status_code == 200:
            return [x["row"] for x in r.json()["rows"]]
        time.sleep(5 * (attempt + 1) ** 2 if r.status_code == 429 else 2 * (attempt + 1))
    raise RuntimeError(f"failed {dataset} offset={offset}: {r.status_code} {r.text[:200]}")


def total_rows(dataset, config, split):
    r = requests.get("https://datasets-server.huggingface.co/size", params=dict(dataset=dataset), timeout=60)
    r.raise_for_status()
    for s in r.json()["size"]["splits"]:
        if s["config"] == config and s["split"] == split:
            return s["num_rows"]
    raise RuntimeError(f"no size for {dataset}/{config}/{split}")


def sample(dataset, config, split, n, rng):
    total = total_rows(dataset, config, split)
    idxs = sorted(rng.sample(range(total), n))
    rows = []
    for k, i in enumerate(idxs, 1):  # sequential + polite delay: the API rate-limits (HTTP 429)
        key = f"{dataset}|{config}|{split}|{i}"
        if key not in CACHE:
            CACHE[key] = fetch_rows(dataset, config, split, i)[0]
            CACHE_FILE.write_text(json.dumps(CACHE), encoding="utf-8")  # resumable
            time.sleep(0.7)
        rows.append(CACHE[key])
        if k % 10 == 0:
            print(f"    {dataset}: {k}/{len(idxs)}", flush=True)
    print(f"  {dataset}: sampled {len(rows)} of {total}")
    return list(zip(idxs, rows))


def main():
    rng = random.Random(SEED)
    items = []

    # --- MMLU ---
    for i, r in sample("cais/mmlu", "all", "test", 120, rng):
        items.append(dict(source="mmlu", subject=r["subject"], context="", question=r["question"],
                          choices=r["choices"], answer=LETTERS[r["answer"]]))

    # --- ARC-Challenge ---
    for i, r in sample("allenai/ai2_arc", "ARC-Challenge", "test", 80, rng):
        labels = r["choices"]["label"]
        if r["answerKey"] not in labels:
            continue
        items.append(dict(source="arc_challenge", subject="science", context="", question=r["question"],
                          choices=r["choices"]["text"], answer=LETTERS[labels.index(r["answerKey"])]))

    # --- HellaSwag ---
    for i, r in sample("Rowan/hellaswag", "default", "validation", 50, rng):
        items.append(dict(source="hellaswag", subject=r["activity_label"], context="",
                          question="Which ending most sensibly continues the text?\n" + r["ctx"].strip(),
                          choices=r["endings"], answer=LETTERS[int(r["label"])]))

    # --- TruthfulQA MC1 (correct answer is always listed first -> shuffle) ---
    for i, r in sample("truthfulqa/truthful_qa", "multiple_choice", "validation", 50, rng):
        ch = r["mc1_targets"]["choices"]
        lab = r["mc1_targets"]["labels"]
        order = list(range(len(ch)))
        rng.shuffle(order)
        ch2 = [ch[j] for j in order]
        ans = LETTERS[[lab[j] for j in order].index(1)]
        items.append(dict(source="truthfulqa_mc1", subject="truthfulness", context="", question=r["question"],
                          choices=ch2, answer=ans))

    # --- BoolQ ---
    for i, r in sample("google/boolq", "default", "validation", 50, rng):
        items.append(dict(source="boolq", subject="reading_comprehension", context=r["passage"].strip(),
                          question=r["question"].strip().capitalize() + "?",
                          choices=["Yes", "No"], answer="A" if r["answer"] else "B"))

    for n, it in enumerate(items, 1):
        it["id"] = n
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(items, indent=1, ensure_ascii=False), encoding="utf-8")

    from collections import Counter
    print(f"\nWrote {len(items)} questions -> {OUT}")
    print(Counter(it["source"] for it in items))
    print("answer-letter balance:", Counter(it["answer"] for it in items))


if __name__ == "__main__":
    main()
