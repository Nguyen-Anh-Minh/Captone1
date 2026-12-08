"""Redis down must cost one failed call, not one per key (TC-REL-FAULT-001, 06/12)."""
import asyncio

from app.adapters import cache


class DownRedis:
    def __init__(self):
        self.calls = 0

    async def get(self, key):
        self.calls += 1
        raise ConnectionError("redis down")

    async def set(self, *a, **k):
        self.calls += 1
        raise ConnectionError("redis down")


def test_one_failure_bypasses_the_cache_for_a_while(monkeypatch):
    fake = DownRedis()
    monkeypatch.setattr(cache, "_redis", fake)
    monkeypatch.setattr(cache, "_down_until", 0.0)
    assert asyncio.run(cache.get_match("k1")) is None
    assert fake.calls == 1
    for i in range(50):
        assert asyncio.run(cache.get_match(f"k{i}")) is None
        asyncio.run(cache.set_match(f"k{i}", {"x": 1}))
    assert fake.calls == 1  # bypassed, no new attempt
    monkeypatch.setattr(cache, "_down_until", 0.0)  # window over
    asyncio.run(cache.get_match("again"))
    assert fake.calls == 2
