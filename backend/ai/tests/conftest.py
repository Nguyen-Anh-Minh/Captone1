import pytest

from app.core import pii


@pytest.fixture(autouse=True)
def no_local_ollama(monkeypatch):
    """Unit tests never reach a real Ollama: the PII Ollama layer finds nothing unless a test replaces it."""

    async def find_nothing(text: str) -> dict:
        return {"names": [], "addresses": []}

    monkeypatch.setattr(pii, "_ollama_find", find_nothing)
    pii._cache.clear()  # answers cached by one test must not leak into another
    yield
    pii._cache.clear()
