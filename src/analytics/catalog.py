"""Load the mobility test definitions from data/tests/mobility_tests.json."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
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
            )
        )
    ids = [t.id for t in tests]
    if len(ids) != len(set(ids)):
        raise ValueError(f"Duplicate test ids in {path}")
    return tests
