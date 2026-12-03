"""Prueba de integración: requiere PostgreSQL y permiso CREATE DATABASE.

Ejecutar desde backend: python -m unittest discover -s tests -v
"""
import os
import subprocess
import unittest
import uuid

from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, configure_mappers

from app.config import settings
from app.database import Base
from app.models import Usuario, RolUsuario, Proyecto, IntegranteProyecto, Documento, HistorialEstatus


UNMODELED_SHARED_TABLES = {
    "borradores_registro_incubadora",
    "plantillas_diploma",
    "plantillas_certificado",
}
UNMODELED_SHARED_COLUMNS = {
    ("registros_iniciales", "wizard_step"),
    ("integrantes_innovatec", "usuario_id"),
    ("pagos", "fecha_deposito"),
    ("pagos", "comprobante_nombre"),
    ("pagos", "comprobante_tipo"),
    ("pagos", "comprobante_contenido"),
    ("pagos", "revisado_por_id"),
    ("pagos", "revisado_en"),
    ("pagos", "observaciones"),
    ("eventos", "cuenta_pago"),
    ("eventos", "titular_pago"),
    ("eventos", "banco_pago"),
    ("eventos", "departamento"),
    ("eventos", "sede"),
    ("eventos", "emite_certificado"),
    ("eventos", "plantilla_certificado_id"),
    ("perfiles_acceso", "departamento"),
}
UNMODELED_SHARED_CONSTRAINTS = {
    "fk_innova_integrante_usuario",
    "ck_innova_usuario_es_asesor",
    "uq_innova_team_docente",
    "ix_integrantes_innovatec_usuario_id",
    "fk_pagos_revisado_por_id_usuarios",
    "ck_perfil_departamento",
    "ck_evento_departamento",
    "fk_evento_plantilla_certificado",
}


def include_managed_schema_object(obj, name, type_, reflected, compare_to):
    if not reflected or compare_to is not None:
        return True
    if type_ == "table" and name in UNMODELED_SHARED_TABLES:
        return False
    table = getattr(obj, "table", None)
    if type_ == "column" and table is not None and (table.name, name) in UNMODELED_SHARED_COLUMNS:
        return False
    if type_ in {"index", "unique_constraint", "foreign_key_constraint", "check_constraint"}:
        return name not in UNMODELED_SHARED_CONSTRAINTS
    return True


class MigracionesTest(unittest.TestCase):
    def test_enlaces_neon_revision_upgrades_incubadora_route_schema(self):
        name = "test_incubadora_merge_" + uuid.uuid4().hex
        admin = create_engine(settings.database_url, isolation_level="AUTOCOMMIT")
        engine = None
        created = False
        try:
            with admin.connect() as connection:
                connection.execute(text(f'CREATE DATABASE "{name}"'))
            created = True
            url = make_url(settings.database_url).set(database=name)
            engine = create_engine(url)
            env = dict(os.environ, DATABASE_URL=url.render_as_string(hide_password=False))

            def migrate(*args):
                subprocess.run(["alembic", *args], env=env, check=True, capture_output=True, text=True)

            migrate("upgrade", "b6d2c4e8f901")
            with engine.connect() as connection:
                columns = set(connection.execute(text(
                    "SELECT column_name FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND "
                    "((table_name = 'configuracion_incubadora' AND column_name IN "
                    "('margen_minimo', 'meses_recuperacion_max', 'plantillas_ruta')) "
                    "OR (table_name = 'atenciones_incubadora' AND column_name = 'evidencia_esperada'))"
                )).scalars())
                self.assertEqual(columns, set())

            migrate("upgrade", "head")
            with engine.connect() as connection:
                columns = set(connection.execute(text(
                    "SELECT table_name || '.' || column_name FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND "
                    "((table_name = 'configuracion_incubadora' AND column_name IN "
                    "('margen_minimo', 'meses_recuperacion_max', 'plantillas_ruta')) "
                    "OR (table_name = 'atenciones_incubadora' AND column_name = 'evidencia_esperada'))"
                )).scalars())
                self.assertEqual(columns, {
                    "configuracion_incubadora.margen_minimo",
                    "configuracion_incubadora.meses_recuperacion_max",
                    "configuracion_incubadora.plantillas_ruta",
                    "atenciones_incubadora.evidencia_esperada",
                })
                self.assertEqual(connection.scalar(text("SELECT version_num FROM alembic_version")), "d9f4b7a261ce")
        finally:
            if engine is not None:
                engine.dispose()
            if created:
                with admin.connect() as connection:
                    connection.execute(text(f'DROP DATABASE "{name}" WITH (FORCE)'))
            admin.dispose()

    def test_esquema_nuevo_y_legacy(self):
        name = "test_incubadora_" + uuid.uuid4().hex
        admin = create_engine(settings.database_url, isolation_level="AUTOCOMMIT")
        engine = None
        created = False
        try:
            with admin.connect() as connection:
                connection.execute(text(f'CREATE DATABASE "{name}"'))
            created = True
            url = make_url(settings.database_url).set(database=name)
            engine = create_engine(url)
            env = dict(os.environ, DATABASE_URL=url.render_as_string(hide_password=False))

            def migrate(*args):
                subprocess.run(["alembic", *args], env=env, check=True, capture_output=True, text=True)

            migrate("upgrade", "head")
            configure_mappers()
            with engine.connect() as connection:
                context = MigrationContext.configure(connection, opts={"include_object": include_managed_schema_object})
                self.assertEqual(compare_metadata(context, Base.metadata), [])
            with Session(engine) as session:
                from app.models import AuditoriaAcceso
                audit_id = uuid.uuid4()
                session.add(AuditoriaAcceso(id=audit_id, actor_id=uuid.uuid4(), entidad='prueba_sintetica', registro_id='rollback', operacion='crear', campos=['nombre']))
                session.commit()
                with self.assertRaises(subprocess.CalledProcessError):
                    migrate('downgrade', '526ccbbe0502')
                self.assertEqual(session.scalar(text('SELECT count(*) FROM auditoria_acceso')), 1)
                # Remove only this synthetic fixture from the isolated database to test empty rollback.
                session.execute(text('DELETE FROM auditoria_acceso WHERE id = :id'), {'id': audit_id})
                session.commit()
                from app.models import PreguntaFrecuente
                faq = PreguntaFrecuente(seccion='incubadora', pregunta='Prueba de conservación', respuesta='Datos sintéticos', orden=0)
                session.add(faq)
                session.commit()
                with self.assertRaises(subprocess.CalledProcessError):
                    migrate('downgrade', '0c7df40d5311')
                self.assertEqual(session.scalar(text('SELECT count(*) FROM preguntas_frecuentes')), 1)
                session.delete(faq)
                session.commit()
                from app.models.innovatec import ConvocatoriaInnovaTec
                call = ConvocatoriaInnovaTec(anio=2026, datos={})
                session.add(call)
                session.commit()
                with self.assertRaises(subprocess.CalledProcessError):
                    migrate('downgrade', '3a608b5c8533')
                self.assertEqual(session.scalar(text('SELECT count(*) FROM convocatorias_innovatec')), 1)
                self.assertEqual(session.scalar(text('SELECT version_num FROM alembic_version')), ScriptDirectory.from_config(Config('alembic.ini')).get_current_head())
                # Only this synthetic record is removed to test the empty-table rollback below.
                session.delete(call)
                session.commit()
                user = Usuario(nombre="Prueba", correo="prueba@example.test", password_hash="test", rol=RolUsuario.estudiante)
                project = Proyecto(nombre="Prueba", propietario=user)
                session.add(project)
                session.commit()
                user_id, project_id = user.id, project.id
                with self.assertRaises(IntegrityError):
                    session.execute(text("UPDATE proyectos SET progreso = 101 WHERE id = :id"), {"id": project_id})
                session.rollback()
                session.add(Usuario(nombre="Duplicado", correo="PRUEBA@example.test", password_hash="test", rol=RolUsuario.estudiante))
                with self.assertRaises(IntegrityError):
                    session.commit()
                session.rollback()
                session.add(IntegranteProyecto(proyecto_id=project_id, usuario_id=user_id))
                session.commit()
                session.add(IntegranteProyecto(proyecto_id=project_id, usuario_id=user_id))
                with self.assertRaises(IntegrityError):
                    session.commit()
                session.rollback()
                session.add(IntegranteProyecto(proyecto_id=uuid.uuid4(), usuario_id=user_id))
                with self.assertRaises(IntegrityError):
                    session.commit()
                session.rollback()
                session.add_all([
                    Documento(proyecto_id=project_id, subido_por_id=user_id, nombre="Plan.pdf", tipo="plan", bucket="test", clave_archivo="plan.pdf"),
                    HistorialEstatus(proyecto_id=project_id, cambiado_por_id=user_id, estatus_nuevo="En revisión"),
                ])
                session.commit()
            migrate("downgrade", "8881ea422f6a")
            # Reproduce la instalación previa: revisión vacía y tablas con datos.
            migrate("upgrade", "head")
            with engine.connect() as connection:
                self.assertEqual(connection.scalar(text("SELECT count(*) FROM usuarios")), 1)
                self.assertEqual(connection.scalar(text("SELECT count(*) FROM proyectos")), 1)
                context = MigrationContext.configure(connection, opts={"include_object": include_managed_schema_object})
                self.assertEqual(compare_metadata(context, Base.metadata), [])
        finally:
            if engine is not None:
                engine.dispose()
            if created:
                with admin.connect() as connection:
                    connection.execute(text(f'DROP DATABASE "{name}" WITH (FORCE)'))
            admin.dispose()
