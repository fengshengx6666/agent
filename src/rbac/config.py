"""RBAC 模块配置：数据库 URL / JWT 密钥（环境变量 RBAC_DATABASE_URL / RBAC_JWT_SECRET 覆盖）。"""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """MVP 默认 SQLite；上线切 MySQL 时改 RBAC_DATABASE_URL 为
    mysql+pymysql://user:pwd@host:3306/xxy 即可（表结构映射见 docs/design/db/DB_DESIGN.md §7）。
    """

    model_config = SettingsConfigDict(env_prefix="RBAC_", env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./data/rbac.db"
    jwt_secret: str = "xxy-dev-secret"
    jwt_algorithm: str = "HS256"
    jwt_expires_minutes: int = 60 * 24 * 7  # NFR-01：7 天有效期

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")


def get_settings() -> Settings:
    return Settings()
