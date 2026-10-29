from __future__ import annotations

import logging


def configure_logging() -> None:
    """Plain structured-ish lines; never log CV content or tokens."""
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
