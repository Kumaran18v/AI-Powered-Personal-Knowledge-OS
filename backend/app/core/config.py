from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List
from functools import cached_property


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # App
    APP_NAME: str = "AI-Powered Personal Knowledge OS"
    DEBUG: bool = False
    SECRET_KEY: str = "change-me-to-a-random-64-char-string"
    CORS_ORIGINS: List[str] = ["http://localhost:5173", "http://localhost:3000"]

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://pkm_user:pkm_pass@localhost:5432/pkm_db"

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # ChromaDB
    CHROMA_HOST: str = "localhost"
    CHROMA_PORT: int = 8001
    CHROMA_COLLECTION: str = "knowledge_base"

    # AI Provider
    OPENAI_API_KEY: str = ""
    USE_LOCAL_LLM: bool = False
    LOCAL_LLM_MODEL: str = "llama3"
    OLLAMA_BASE_URL: str = "http://localhost:11434"

    # Embedding
    EMBEDDING_MODEL: str = "text-embedding-3-small"

    # LLM
    LLM_MODEL: str = "gpt-4o"
    LLM_TEMPERATURE: float = 0.1
    MAX_TOKENS: int = 2048

    # RAG
    CHUNK_SIZE: int = 512
    CHUNK_OVERLAP: int = 64
    TOP_K_RETRIEVAL: int = 8

    # Files
    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_SIZE_MB: int = 50

    @cached_property
    def SYNC_DATABASE_URL(self) -> str:
        """Synchronous DB URL for Celery workers (no asyncpg driver)."""
        return self.DATABASE_URL.replace("+asyncpg", "")


settings = Settings()
