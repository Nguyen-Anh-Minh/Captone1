"""R-M0-03: no DELETE on a CV version that has no cv_skills rows (an empty-range DELETE takes an InnoDB gap lock)."""
import asyncio

from app.repositories.cv_repository import _delete_skills_if_any


class FakeCursor:
    def __init__(self, has_rows: bool):
        self.has_rows = has_rows
        self.sql: list[str] = []

    async def execute(self, sql, params=None):
        self.sql.append(sql)

    async def fetchone(self):
        return (1,) if self.has_rows else None


def test_new_version_without_skills_is_not_deleted():
    cur = FakeCursor(has_rows=False)
    asyncio.run(_delete_skills_if_any(cur, "v1"))
    assert not any(s.startswith("DELETE") for s in cur.sql)


def test_version_with_skills_is_cleared_first():
    cur = FakeCursor(has_rows=True)
    asyncio.run(_delete_skills_if_any(cur, "v1"))
    assert cur.sql[-1].startswith("DELETE FROM cv_skills WHERE cv_version_id")
