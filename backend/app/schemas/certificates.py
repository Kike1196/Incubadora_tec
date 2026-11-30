from typing import Literal
from pydantic import Field
from app.schemas.validation import RequestInput, Name


class CertificateTemplateInput(RequestInput):
    nombre: Name
    departamento: Literal["incubadora", "innovatec"]
    configuracion: dict = Field(default_factory=dict)
