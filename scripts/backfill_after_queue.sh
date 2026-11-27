#!/bin/bash
# Waits for the main queue to finish, then re-runs the first model to fill the 2 questions
# (q273, q275) that errored under the old 8-letter limit. run_eval.py resumes, so only those run.
cd "D:/Parameters vs. Precision"
until grep -q "QUEUE DONE" results/queue_log.txt 2>/dev/null; do sleep 60; done
python -u scripts/run_eval.py qwen2.5:3b-instruct-q4_K_M --skip-speed > results/backfill_log.txt 2>&1
echo BACKFILL DONE >> results/backfill_log.txt
