"""
Measures peak RAM used by a model's inference process (llama-server) while it
answers one prompt. Ollama runs each loaded model inside its own "llama-server"
child process, so we watch those processes directly (by newest PID, since
multiple models can be warm/loaded at once) rather than relying on a clean
baseline.

Usage:
    python measure_memory.py <model_name>

Example:
    python measure_memory.py llama3.2:1b
"""

import sys
import time
import threading
import requests
import psutil

OLLAMA_URL = "http://localhost:11434/api/generate"
TEST_PROMPT = "Explain what a neural network is in two sentences."


def get_llama_server_pids_before():
    pids = set()
    for proc in psutil.process_iter(["name", "pid"]):
        try:
            name = (proc.info["name"] or "").lower()
            if "llama-server" in name or "llama_server" in name:
                pids.add(proc.info["pid"])
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue
    return pids


def get_total_llama_server_memory_mb(exclude_pids=None):
    exclude_pids = exclude_pids or set()
    total = 0.0
    details = []
    for proc in psutil.process_iter(["name", "pid", "memory_info"]):
        try:
            name = (proc.info["name"] or "").lower()
            if ("llama-server" in name or "llama_server" in name) and proc.info["pid"] not in exclude_pids:
                mb = proc.info["memory_info"].rss / (1024 * 1024)
                total += mb
                details.append((proc.info["pid"], mb))
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue
    return total, details


def monitor_peak(stop_event, peak_holder, exclude_pids):
    peak = 0.0
    while not stop_event.is_set():
        mem, _ = get_total_llama_server_memory_mb(exclude_pids)
        if mem > peak:
            peak = mem
        time.sleep(0.2)
    peak_holder["peak"] = peak


def main():
    if len(sys.argv) < 2:
        print("Usage: python measure_memory.py <model_name>")
        sys.exit(1)

    model = sys.argv[1]

    # Any llama-server processes already running belong to OTHER models kept
    # warm from earlier tests -- exclude them so we only measure this model's
    # new process.
    pre_existing_pids = get_llama_server_pids_before()
    print(f"Pre-existing llama-server processes (excluded): {pre_existing_pids or 'none'}")

    stop_event = threading.Event()
    peak_holder = {"peak": 0.0}
    monitor_thread = threading.Thread(
        target=monitor_peak, args=(stop_event, peak_holder, pre_existing_pids)
    )
    monitor_thread.start()

    print(f"Sending prompt to {model} ...")
    start = time.time()
    try:
        response = requests.post(
            OLLAMA_URL,
            json={"model": model, "prompt": TEST_PROMPT, "stream": False},
            timeout=300,
        )
        response.raise_for_status()
    finally:
        # keep polling briefly after the response so we catch the post-load peak
        time.sleep(1)
        stop_event.set()
        monitor_thread.join()

    elapsed = time.time() - start
    peak_mb = peak_holder["peak"]

    print(f"\nModel: {model}")
    print(f"Response time: {elapsed:.2f}s")
    print(f"Peak new llama-server memory: {peak_mb:.1f} MB ({peak_mb/1024:.2f} GB)")


if __name__ == "__main__":
    main()
