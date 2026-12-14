"""Download free-exercise-db and keep only the stretching exercises.

Source: https://github.com/yuhonas/free-exercise-db (released into the public
domain under the Unlicense). See data/exercises/SOURCE.md.

Usage (from the project root):
    python scripts/fetch_exercises.py
"""

from __future__ import annotations

import json
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

DATASET_URL = (
    "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json"
)
# Images live in the same repo; prefix this to each entry in "images".
IMAGE_BASE_URL = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/"
CATEGORY = "stretching"

PROJECT_ROOT = Path(__file__).resolve().parents[2]  # repo root (this file is in legacy/scripts/)
OUTPUT_PATH = PROJECT_ROOT / "data" / "exercises" / "stretches.json"


def download(url: str, timeout: float = 30.0) -> list[dict]:
    request = urllib.request.Request(url, headers={"User-Agent": "mobility-app-fetcher"})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.load(response)


def filter_stretches(exercises: list[dict]) -> list[dict]:
    stretches = [e for e in exercises if e.get("category") == CATEGORY]
    return sorted(stretches, key=lambda e: e["name"].lower())


def main() -> int:
    print(f"Downloading {DATASET_URL} ...")
    try:
        exercises = download(DATASET_URL)
    except Exception as exc:  # network, HTTP, or JSON errors
        print(f"Download failed: {exc}", file=sys.stderr)
        return 1

    stretches = filter_stretches(exercises)
    if not stretches:
        print(f"No '{CATEGORY}' exercises found; the dataset format may have changed.",
              file=sys.stderr)
        return 1

    payload = {
        "source": DATASET_URL,
        "image_base_url": IMAGE_BASE_URL,
        "license": "Unlicense (public domain)",
        "fetched_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "count": len(stretches),
        "exercises": stretches,
    }
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n",
                           encoding="utf-8")
    print(f"Saved {len(stretches)} of {len(exercises)} exercises to "
          f"{OUTPUT_PATH.relative_to(PROJECT_ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
