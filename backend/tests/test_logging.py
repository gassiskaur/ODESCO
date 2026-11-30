import logging
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


def test_application_info_logs_are_enabled_so_model_timings_are_visible():
    import main  # noqa: F401  (importing configures logging)
    assert logging.getLogger("processing_agent.agent").isEnabledFor(logging.INFO)


def test_chatty_libraries_are_quieted():
    import main  # noqa: F401
    assert not logging.getLogger("httpx").isEnabledFor(logging.INFO)
