"""Add departmental coordinator access and reusable event certificates."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "b6d2c4e8f901"
down_revision = "f4e7a1c8b2d5"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "perfiles_acceso",
        sa.Column("departamento", sa.String(length=20), server_default="incubadora", nullable=False),
    )
    op.create_check_constraint(
        "ck_perfil_departamento",
        "perfiles_acceso",
        "departamento IN ('incubadora','innovatec','institucional')",
    )
    op.execute(
        "UPDATE perfiles_acceso SET departamento = 'institucional' WHERE perfil = 'administrador'"
    )

    op.create_table(
        "plantillas_certificado",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("nombre", sa.String(length=160), nullable=False),
        sa.Column("departamento", sa.String(length=20), nullable=False),
        sa.Column("configuracion", sa.JSON(), server_default="{}", nullable=False),
        sa.Column("referencia_nombre", sa.String(length=240), nullable=True),
        sa.Column("referencia_mime", sa.String(length=100), nullable=True),
        sa.Column("referencia_contenido", sa.LargeBinary(), nullable=True),
        sa.Column("creado_por", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("creado_en", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("departamento IN ('incubadora','innovatec')", name="ck_certificado_departamento"),
        sa.ForeignKeyConstraint(["creado_por"], ["usuarios.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_plantillas_certificado_departamento",
        "plantillas_certificado",
        ["departamento"],
    )

    op.add_column(
        "eventos",
        sa.Column("departamento", sa.String(length=20), server_default="incubadora", nullable=False),
    )
    op.add_column(
        "eventos",
        sa.Column("sede", sa.String(length=300), server_default="", nullable=False),
    )
    op.add_column(
        "eventos",
        sa.Column("emite_certificado", sa.Boolean(), server_default=sa.false(), nullable=False),
    )
    op.add_column(
        "eventos",
        sa.Column("plantilla_certificado_id", postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.create_check_constraint(
        "ck_evento_departamento",
        "eventos",
        "departamento IN ('incubadora','innovatec')",
    )
    op.create_foreign_key(
        "fk_evento_plantilla_certificado",
        "eventos",
        "plantillas_certificado",
        ["plantilla_certificado_id"],
        ["id"],
    )


def downgrade():
    op.drop_constraint("fk_evento_plantilla_certificado", "eventos", type_="foreignkey")
    op.drop_constraint("ck_evento_departamento", "eventos", type_="check")
    op.drop_column("eventos", "plantilla_certificado_id")
    op.drop_column("eventos", "emite_certificado")
    op.drop_column("eventos", "sede")
    op.drop_column("eventos", "departamento")
    op.drop_index("ix_plantillas_certificado_departamento", table_name="plantillas_certificado")
    op.drop_table("plantillas_certificado")
    op.drop_constraint("ck_perfil_departamento", "perfiles_acceso", type_="check")
    op.drop_column("perfiles_acceso", "departamento")
