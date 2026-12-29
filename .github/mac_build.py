"""Coordinate independent, build-only Mac runs for the Desktop workflow."""

import json
import os
import signal
import subprocess
import time

QUEUE_GRACE = 120
MAX_WAIT = 45 * 60


def api(path, *args):
    endpoint = f"repos/{os.environ['GITHUB_REPOSITORY']}/actions/{path}"
    cmd = ["gh", "api", "-H", "X-GitHub-Api-Version: 2026-03-10", endpoint, *args]
    # A dispatch is not idempotent. Retry only status reads.
    for attempt in range(3):
        try:
            response = subprocess.check_output(cmd, timeout=30)
            return json.loads(response) if response else None
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            if args or attempt == 2:
                raise
            time.sleep(5)


def dispatch(intel):
    runner = "macos-15-intel" if intel else "macos-15"
    result = api("workflows/desktop-macos.yml/dispatches",
                 "-f", "ref=" + os.environ["GITHUB_REF_NAME"],
                 "-f", "inputs[runner]=" + runner)
    print(f"Requested {runner}: {result['html_url']}", flush=True)
    return int(result["workflow_run_id"])


def wait(active, intel_only):
    start = time.monotonic()
    primary = dispatch(intel_only)
    active.add(primary)
    fallback = not intel_only
    while time.monotonic() - start < MAX_WAIT:
        for run_id in sorted(active):
            run = api(f"runs/{run_id}")
            if run["head_sha"] != os.environ["GITHUB_SHA"]:
                raise RuntimeError("The ref moved before the Mac build started")
            if run["status"] == "completed":
                active.remove(run_id)
                if run["conclusion"] != "success":
                    raise RuntimeError(f"Mac build {run_id}: {run['conclusion']}")
                return run_id
            if fallback and time.monotonic() - start >= QUEUE_GRACE:
                jobs = api(f"runs/{primary}/jobs")["jobs"]
                # A queued job may have a started_at timestamp without a VM.
                if not jobs or all(j["status"] in ("queued", "waiting", "pending") and not j.get("runner_id") for j in jobs):
                    print("Apple Silicon still queued, requesting Intel", flush=True)
                    active.add(dispatch(True))
                fallback = False
        time.sleep(15)
    raise TimeoutError("No macOS build completed within 45 minutes")


def main():
    active = set()
    signal.signal(signal.SIGTERM, signal.default_int_handler)
    try:
        winner = wait(active, os.environ.get("INTEL_ONLY") == "true")
        print(f"Using universal macOS packages from run {winner}")
        with open(os.environ["GITHUB_OUTPUT"], "a") as output:
            print(f"run_id={winner}", file=output)
    finally:
        # Only cancel workers dispatched by this exact attempt.
        for run_id in active:
            try:
                api(f"runs/{run_id}/cancel", "-X", "POST")
            except subprocess.SubprocessError:
                print(f"::warning::Could not cancel Mac run {run_id}")


if __name__ == "__main__":
    main()
