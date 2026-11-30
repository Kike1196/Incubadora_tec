"""Production secrets must survive URL encoding and Alembic interpolation."""
from configparser import ConfigParser
import sys
import unittest
from unittest.mock import MagicMock, patch
from sqlalchemy.engine import make_url
from production_start import database_url, main
from app.auth.security import verify_password
from app.bootstrap_admin import bootstrap_initial_coordinator
from app.models import PerfilAcceso, RolUsuario, Usuario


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
                patch("production_start.os.execvp") as start, \
                patch("app.bootstrap_admin.bootstrap_initial_coordinator") as bootstrap:
            main()

        migrate.assert_called_once_with([sys.executable, "-m", "alembic", "upgrade", "head"])
        bootstrap.assert_called_once_with()
        start.assert_called_once_with(sys.executable, [sys.executable, "-m", "uvicorn", "app.production:app",
                                                       "--host", "0.0.0.0", "--port", "8000"])

    def test_migrate_and_start_does_not_start_server_after_migration_failure(self):
        with patch.dict("os.environ", {"DATABASE_URL": "postgresql://user:password@db/local"}), \
                patch("sys.argv", ["production_start.py", "migrate-and-start"]), \
                patch("production_start.subprocess.call", return_value=1), \
                patch("production_start.os.execvp") as start, \
                patch("app.bootstrap_admin.bootstrap_initial_coordinator") as bootstrap:
            self.assertEqual(main(), 1)

        bootstrap.assert_not_called()
        start.assert_not_called()

    def test_bootstrap_is_disabled_without_explicit_environment(self):
        with patch("app.bootstrap_admin.SessionLocal") as session_factory:
            self.assertFalse(bootstrap_initial_coordinator({}))

        session_factory.begin.assert_not_called()

    def test_bootstrap_requires_both_secret_values(self):
        with self.assertRaisesRegex(RuntimeError, "Configura BOOTSTRAP_ADMIN_EMAIL"):
            bootstrap_initial_coordinator({"BOOTSTRAP_ADMIN_EMAIL": "admin@example.com"})

    def test_bootstrap_creates_institutional_admin_with_hashed_password(self):
        db = MagicMock()
        db.scalar.side_effect = [None, None]
        db.get.return_value = None
        session_factory = MagicMock()
        session_factory.begin.return_value.__enter__.return_value = db
        env = {
            "BOOTSTRAP_ADMIN_NAME": "Coordinador inicial",
            "BOOTSTRAP_ADMIN_EMAIL": "  Coordinador@Example.com ",
            "BOOTSTRAP_ADMIN_PASSWORD": "A-strong-example-password-2026",
        }

        with patch("app.bootstrap_admin.SessionLocal", session_factory):
            self.assertTrue(bootstrap_initial_coordinator(env))

        user = next(call.args[0] for call in db.add.call_args_list if isinstance(call.args[0], Usuario))
        profile = next(call.args[0] for call in db.add.call_args_list if isinstance(call.args[0], PerfilAcceso))
        self.assertEqual(user.nombre, "Coordinador inicial")
        self.assertEqual(user.correo, "coordinador@example.com")
        self.assertEqual(user.rol, RolUsuario.admin)
        self.assertTrue(verify_password(env["BOOTSTRAP_ADMIN_PASSWORD"], user.password_hash))
        self.assertNotEqual(env["BOOTSTRAP_ADMIN_PASSWORD"], user.password_hash)
        self.assertEqual(profile.perfil, "administrador")
        self.assertEqual(profile.departamento, "institucional")

    def test_bootstrap_never_replaces_an_existing_admin(self):
        db = MagicMock()
        db.scalar.return_value = "existing-admin-id"
        session_factory = MagicMock()
        session_factory.begin.return_value.__enter__.return_value = db
        env = {
            "BOOTSTRAP_ADMIN_EMAIL": "admin@example.com",
            "BOOTSTRAP_ADMIN_PASSWORD": "A-strong-example-password-2026",
        }

        with patch("app.bootstrap_admin.SessionLocal", session_factory):
            self.assertFalse(bootstrap_initial_coordinator(env))

        db.add.assert_not_called()
