"""The JSON used by the TypeScript mirror tests must match the Python engines."""

import importlib.util
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent.parent / "scripts" / "export_engine_fixtures.py"


def _load():
    spec = importlib.util.spec_from_file_location("export_engine_fixtures", SCRIPT)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_fixtures_up_to_date():
    mod = _load()
    assert mod.FIXTURE_PATH.exists(), "Run: python scripts/export_engine_fixtures.py"
    assert mod.FIXTURE_PATH.read_text(encoding="utf-8") == mod.render(), (
        "Engine fixtures are stale. Run: python scripts/export_engine_fixtures.py"
    )
