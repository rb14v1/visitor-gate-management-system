from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "GateFlow Visitor Gate Management"
    mongodb_uri: str = "mongodb://localhost:27017"
    mongodb_db: str = "visitor_gate_db"
    # Required: supplied via the JWT_SECRET environment variable (sourced from Key Vault in deployed environments).
    jwt_secret: str
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 720
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    # Optional seed account passwords; a random password is generated when unset.
    seed_admin_password: str | None = None
    seed_guard_password: str | None = None
    seed_host_password: str | None = None
    # Required: no defaults, so startup fails fast if these are not set in the environment.
    mongodb_uri: str
    mongodb_db: str
    jwt_secret: str
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 720
    cors_origins: str

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


settings = Settings()
