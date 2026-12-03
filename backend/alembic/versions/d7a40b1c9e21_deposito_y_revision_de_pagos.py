"""Add private transfer receipts and payment review metadata."""
from alembic import op
import sqlalchemy as sa


revision = "d7a40b1c9e21"
down_revision = "c63d2108ef44"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("pagos", sa.Column("fecha_deposito", sa.Date(), nullable=True))
    op.add_column("pagos", sa.Column("comprobante_nombre", sa.String(), nullable=True))
    op.add_column("pagos", sa.Column("comprobante_tipo", sa.String(), nullable=True))
    op.add_column("pagos", sa.Column("comprobante_contenido", sa.LargeBinary(), nullable=True))
    op.add_column("pagos", sa.Column("revisado_por_id", sa.UUID(), nullable=True))
    op.add_column("pagos", sa.Column("revisado_en", sa.DateTime(timezone=True), nullable=True))
    op.add_column("pagos", sa.Column("observaciones", sa.String(), nullable=False, server_default=""))
    op.create_foreign_key("fk_pagos_revisado_por_id_usuarios", "pagos", "usuarios", ["revisado_por_id"], ["id"])


def downgrade():
    op.drop_constraint("fk_pagos_revisado_por_id_usuarios", "pagos", type_="foreignkey")
    for name in ("observaciones", "revisado_en", "revisado_por_id", "comprobante_contenido", "comprobante_tipo", "comprobante_nombre", "fecha_deposito"):
        op.drop_column("pagos", name)
