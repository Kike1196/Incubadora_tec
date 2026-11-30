"""Create the first production coordinator only when explicitly configured."""
import os

from pydantic import ValidationError
from sqlalchemy import func, select, text

from app.auth.security import hash_password
from app.database import SessionLocal
from app.models import PerfilAcceso, RolUsuario, Usuario
from app.schemas.usuario import UsuarioCreate


_BOOTSTRAP_LOCK_ID = 832710451


def bootstrap_initial_coordinator(environ=None):
    env = os.environ if environ is None else environ
    name = env.get("BOOTSTRAP_ADMIN_NAME", "").strip()
    email = env.get("BOOTSTRAP_ADMIN_EMAIL", "").strip()
    password = env.get("BOOTSTRAP_ADMIN_PASSWORD", "")
    if not name and not email and not password:
        return False
    if not email or not password:
        raise RuntimeError("Configura BOOTSTRAP_ADMIN_EMAIL y BOOTSTRAP_ADMIN_PASSWORD juntos.")
    try:
        account = UsuarioCreate.model_validate({
            "nombre": name or "Administrador inicial",
            "correo": email,
            "password": password,
            "rol": RolUsuario.admin,
        })
    except ValidationError:
        raise RuntimeError("Las variables de bootstrap del administrador no son válidas.") from None

    with SessionLocal.begin() as db:
        db.execute(text("SELECT pg_advisory_xact_lock(:lock_id)"), {"lock_id": _BOOTSTRAP_LOCK_ID})
        existing_admin = db.scalar(
            select(Usuario.id).where(Usuario.rol == RolUsuario.admin).limit(1)
        )
        if existing_admin:
            return False

        user = db.scalar(
            select(Usuario)
            .where(func.lower(func.trim(Usuario.correo)) == str(account.correo))
            .with_for_update()
        )
        if user is None:
            user = Usuario(
                nombre=account.nombre,
                correo=str(account.correo),
                password_hash=hash_password(account.password),
                rol=RolUsuario.admin,
            )
            db.add(user)
            db.flush()
        else:
            user.nombre = account.nombre
            user.correo = str(account.correo)
            user.password_hash = hash_password(account.password)
            user.rol = RolUsuario.admin
            user.auth_version += 1

        profile = db.get(PerfilAcceso, user.id)
        if profile is None:
            db.add(PerfilAcceso(
                usuario_id=user.id,
                perfil="administrador",
                departamento="institucional",
                version=1,
                historial=[],
            ))
        else:
            profile.perfil = "administrador"
            profile.departamento = "institucional"
            profile.version += 1

    print("Initial coordinator account created.")
    return True
