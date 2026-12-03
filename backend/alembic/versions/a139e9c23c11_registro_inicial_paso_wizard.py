"""Persist the last completed intake form step."""
from alembic import op
import sqlalchemy as sa


revision = "a139e9c23c11"
down_revision = "637ddccf1603"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "registros_iniciales",
        sa.Column("wizard_step", sa.Integer(), nullable=False, server_default="0"),
    )


def downgrade():
    op.drop_column("registros_iniciales", "wizard_step")
