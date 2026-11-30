from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """
    Configuración centralizada del backend. Todo lo que venga de variables
    de entorno se define aquí, en vez de leer os.environ regado por el código.
    """

    # Base de datos
    database_url: str

    # Auth
    jwt_secret: str
    jwt_algorithm: str = "HS256"
    jwt_expiration_minutes: int = 30

    # Pagos
    stripe_secret_key: str = ""
    demo_payments_enabled: bool = False
    payment_account_number: str = ""
    payment_account_holder: str = ""
    payment_bank_name: str = ""

    # CORS - dominios permitidos, separados por coma
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
