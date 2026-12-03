"""Add editable diploma templates for coordination."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = "f4e7a1c8b2d5"
down_revision = "e9f31a2c6b44"
depends_on = None
branch_labels = None


def upgrade():
    op.create_table(
        "plantillas_diploma",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("nombre", sa.String(length=160), nullable=False),
        sa.Column("alcance", sa.String(length=20), server_default="global", nullable=False),
        sa.Column("anio", sa.Integer(), nullable=True),
        sa.Column("equipo_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("configuracion", postgresql.JSON(astext_type=sa.Text()), server_default="{}", nullable=False),
        sa.Column("creado_en", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("actualizado_en", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("alcance IN ('global','anio','evento')", name="ck_diploma_plantilla_alcance"),
        sa.ForeignKeyConstraint(["equipo_id"], ["equipos_innovatec.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_plantillas_diploma_equipo_id", "plantillas_diploma", ["equipo_id"])


def downgrade():
    op.drop_index("ix_plantillas_diploma_equipo_id", table_name="plantillas_diploma")
    op.drop_table("plantillas_diploma")
