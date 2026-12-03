import os
import sys
import unittest
from unittest.mock import patch

import production_start


class ProductionStartTest(unittest.TestCase):
    def test_migrate_and_start_runs_migrations_before_server(self):
        with (
            patch.dict(os.environ, {"DATABASE_URL": "postgresql://example"}),
            patch.object(sys, "argv", ["production_start.py", "migrate-and-start"]),
            patch.object(production_start.subprocess, "call", return_value=0) as migrate,
            patch.object(production_start.os, "execvp") as start,
        ):
            production_start.main()

        migrate.assert_called_once_with(["alembic", "upgrade", "head"])
        start.assert_called_once_with(
            sys.executable,
            [sys.executable, "-m", "uvicorn", "app.production:app", "--host", "0.0.0.0", "--port", "8000"],
        )

    def test_migrate_and_start_does_not_start_server_when_migration_fails(self):
        with (
            patch.dict(os.environ, {"DATABASE_URL": "postgresql://example"}),
            patch.object(sys, "argv", ["production_start.py", "migrate-and-start"]),
            patch.object(production_start.subprocess, "call", return_value=1) as migrate,
            patch.object(production_start.os, "execvp") as start,
        ):
            result = production_start.main()

        self.assertEqual(result, 1)
        migrate.assert_called_once_with(["alembic", "upgrade", "head"])
        start.assert_not_called()


if __name__ == "__main__":
    unittest.main()
