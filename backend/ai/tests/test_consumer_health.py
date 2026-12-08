"""/health reports whether the RabbitMQ consumers are connected (06/12 incident: consumers detached after a broker
re-create while /health still said ok)."""
from fastapi.testclient import TestClient

from app.consumers import runner
from app.main import app


def test_health_ok_only_when_consumers_connected():
    client = TestClient(app)  # lifespan not started: no RabbitMQ needed
    old = dict(runner.STATE)
    try:
        runner.STATE.update(connected=False, lastError="ConnectionError: closed")
        body = client.get("/health").json()
        assert body["status"].startswith("degraded")
        assert body["consumers"]["lastError"] == "ConnectionError: closed"
        runner.STATE.update(connected=True, lastError=None)
        assert client.get("/health").json()["status"] == "ok"
    finally:
        runner.STATE.clear()
        runner.STATE.update(old)


def test_runner_uses_plain_connection_with_close_callbacks():
    import inspect
    src = inspect.getsource(runner.run_consumers)
    assert "connect_robust" not in src and "close_callbacks.add" in src and "lost.wait()" in src
