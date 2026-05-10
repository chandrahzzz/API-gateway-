from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str = "postgresql+asyncpg://gateway:gateway_secret@postgres:5432/gateway_db"

    # Redis
    REDIS_URL: str = "redis://:redis_secret@redis:6379/0"

    # JWT
    SECRET_KEY: str = "supersecretkey_change_me_in_production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Admin seed
    ADMIN_EMAIL: str = "admin@gateway.local"
    ADMIN_PASSWORD: str = "admin1234"

    # Rate limiting
    DEFAULT_RATE_LIMIT_PER_MINUTE: int = 60
    DEFAULT_BURST_MULTIPLIER: float = 2.0

    # Proxy
    PROXY_TIMEOUT: int = 30

    class Config:
        env_file = ".env"
        extra = "ignore"


@lru_cache()
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
