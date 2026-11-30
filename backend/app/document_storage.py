"""Store private documents in PostgreSQL; access checks happen in portal routes."""
from uuid import uuid4


def store_bytes(db, content, media_type, namespace):
    return {"bucket": "postgres-local", "key": str(uuid4()), "content": content}


def read_bytes(bucket, key, content=None):
    if content is not None:
        return content
    from fastapi import HTTPException
    raise HTTPException(404, "Este registro no tiene un archivo adjunto.")
