"""Add manual payment account data to events."""
from alembic import op
import sqlalchemy as sa


revision = "e9f31a2c6b44"
down_revision = "d7a40b1c9e21"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("eventos", sa.Column("cuenta_pago", sa.String(length=100), nullable=True))
    op.add_column("eventos", sa.Column("titular_pago", sa.String(length=160), nullable=True))
    op.add_column("eventos", sa.Column("banco_pago", sa.String(length=160), nullable=True))


def downgrade():
    op.drop_column("eventos", "banco_pago")
    op.drop_column("eventos", "titular_pago")
    op.drop_column("eventos", "cuenta_pago")
