"""Production secrets must survive URL encoding and Alembic interpolation."""
from configparser import ConfigParser
import sys
import unittest
from unittest.mock import patch
from sqlalchemy.engine import make_url
from production_start import database_url, main


class ProductionConfigTest(unittest.TestCase):
    def test_password_special_characters_and_tls(self):
        password = "fake@password:/%?#"
        value = database_url({"DB_USER": "app", "DB_PASSWORD": password, "DB_HOST": "db.example"})
        config = ConfigParser()
        config.add_section("alembic")
        config.set("alembic", "sqlalchemy.url", value.replace("%", "%%"))
        parsed = make_url(config.get("alembic", "sqlalchemy.url"))
        self.assertEqual(parsed.password, password)
        self.assertEqual(parsed.query["sslmode"], "verify-full")
        self.assertEqual(parsed.query["sslrootcert"], "/etc/ssl/certs/ca-certificates.crt")

    def test_existing_database_url_is_preserved(self):
        value = "postgresql://user:password@db/local"
        self.assertEqual(database_url({"DATABASE_URL": value}), value)

    def test_migrate_and_start_runs_migrations_before_server(self):
        with patch.dict("os.environ", {"DATABASE_URL": "postgresql://user:password@db/local"}), \
                patch("sys.argv", ["production_start.py", "migrate-and-start"]), \
                patch("production_start.subprocess.call", return_value=0) as migrate, \
                patch("production_start.os.execvp") as start:
            main()

        migrate.assert_called_once_with([sys.executable, "-m", "alembic", "upgrade", "head"])
        start.assert_called_once_with(sys.executable, [sys.executable, "-m", "uvicorn", "app.production:app",
                                                       "--host", "0.0.0.0", "--port", "8000"])

    def test_migrate_and_start_does_not_start_server_after_migration_failure(self):
        with patch.dict("os.environ", {"DATABASE_URL": "postgresql://user:password@db/local"}), \
                patch("sys.argv", ["production_start.py", "migrate-and-start"]), \
                patch("production_start.subprocess.call", return_value=1), \
                patch("production_start.os.execvp") as start:
            self.assertEqual(main(), 1)

        start.assert_not_called()
