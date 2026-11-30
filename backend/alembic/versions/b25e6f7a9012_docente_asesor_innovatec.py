"""Add the docente role and link InnovaTec advisor rows to accounts."""
from alembic import op
import sqlalchemy as sa


revision = "b25e6f7a9012"
down_revision = "a139e9c23c11"
branch_labels = None
depends_on = None


def upgrade():
    # PostgreSQL enum values are additive. Keep the value on downgrade so no
    # existing docente accounts can make a rollback destructive.
    op.execute("ALTER TYPE rolusuario ADD VALUE IF NOT EXISTS 'docente'")
    op.add_column("integrantes_innovatec", sa.Column("usuario_id", sa.UUID(), nullable=True))
    op.create_foreign_key("fk_innova_integrante_usuario", "integrantes_innovatec", "usuarios", ["usuario_id"], ["id"], ondelete="RESTRICT")
    op.create_index("ix_integrantes_innovatec_usuario_id", "integrantes_innovatec", ["usuario_id"])
    op.create_index("uq_innova_team_docente", "integrantes_innovatec", ["equipo_id", "usuario_id"], unique=True, postgresql_where=sa.text("usuario_id IS NOT NULL"))
    op.create_check_constraint("ck_innova_usuario_es_asesor", "integrantes_innovatec", "usuario_id IS NULL OR tipo = 'asesor'")


def downgrade():
    op.drop_constraint("ck_innova_usuario_es_asesor", "integrantes_innovatec", type_="check")
    op.drop_index("uq_innova_team_docente", table_name="integrantes_innovatec")
    op.drop_index("ix_integrantes_innovatec_usuario_id", table_name="integrantes_innovatec")
    op.drop_constraint("fk_innova_integrante_usuario", "integrantes_innovatec", type_="foreignkey")
    op.drop_column("integrantes_innovatec", "usuario_id")
