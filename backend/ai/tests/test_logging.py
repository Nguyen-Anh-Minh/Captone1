"""Correlation id in AI logs (ADR-0006)."""
from __future__ import annotations

import logging

from app.core.logging import _RequestIdFilter, request_id, use_request_id


def test_keeps_a_well_formed_id_and_replaces_a_bad_one():
    assert use_request_id("abc12345-trace") == "abc12345-trace"
    new = use_request_id("bad id\nwith newline")
    assert new != "bad id\nwith newline" and len(new) == 32


def test_every_log_record_carries_the_current_id():
    use_request_id("evt-trace-0001")
    record = logging.LogRecord("x", logging.INFO, __file__, 1, "msg", None, None)
    assert _RequestIdFilter().filter(record) and record.request_id == "evt-trace-0001"
    assert request_id.get() == "evt-trace-0001"
