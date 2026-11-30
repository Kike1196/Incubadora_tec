"""Persist simplified Incubadora registration drafts by owner."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = 'c63d2108ef44'
down_revision = 'b25e6f7a9012'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'borradores_registro_incubadora',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('usuario_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('datos', sa.JSON(), server_default='{}', nullable=False),
        sa.Column('paso', sa.Integer(), server_default='0', nullable=False),
        sa.Column('version', sa.Integer(), server_default='1', nullable=False),
        sa.Column('actualizado_en', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint('paso BETWEEN 0 AND 3', name='ck_borrador_registro_paso'),
        sa.ForeignKeyConstraint(['usuario_id'], ['usuarios.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('usuario_id', name='uq_borrador_registro_usuario'),
    )


def downgrade():
    op.drop_table('borradores_registro_incubadora')
