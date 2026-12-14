"""Load the mobility test definitions from data/tests/mobility_tests.json."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[3]  # repo root (this file is in legacy/src/analytics/)
DEFAULT_TESTS_PATH = PROJECT_ROOT / "data" / "tests" / "mobility_tests.json"


@dataclass(frozen=True)
class MobilityTest:
    id: str
    name: str
    body_area: str
    units: str
    instructions: tuple[str, ...]
    common_mistakes: str
    source_note: str
    source_url: str
    higher_is_better: bool = True
    source_checked: bool = False
    input_step: float = 0.5
    # Minimal detectable change from the source: smaller changes may be noise.
    mdc: float | None = None

    def within_error(self, change: float) -> bool:
        """True if a change is smaller than the source's minimal detectable change."""
        return self.mdc is not None and abs(round(change, 1)) < self.mdc


def load_tests(path: Path = DEFAULT_TESTS_PATH) -> list[MobilityTest]:
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    tests = []
    for item in raw["tests"]:
        tests.append(
            MobilityTest(
                id=item["id"],
                name=item["name"],
                body_area=item["body_area"],
                units=item["units"],
                instructions=tuple(item["instructions"]),
                common_mistakes=item.get("common_mistakes", ""),
                source_note=item.get("source_note", ""),
                source_url=item.get("source_url", "TODO"),
                higher_is_better=item.get("higher_is_better", True),
                source_checked=item.get("source_checked", False),
                input_step=float(item.get("input_step", 0.5)),
                mdc=item.get("mdc"),
            )
        )
    ids = [t.id for t in tests]
    if len(ids) != len(set(ids)):
        raise ValueError(f"Duplicate test ids in {path}")
    return tests
