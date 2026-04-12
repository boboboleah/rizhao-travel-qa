"""Application configuration management"""

from pydantic_settings import BaseSettings
from pydantic import ConfigDict
from typing import List
from functools import lru_cache
import json


class Settings(BaseSettings):
    """Application settings loaded from environment variables"""
    
    # ===== Service Configuration =====
    ENVIRONMENT: str = "development"
    PORT: int = 8000
    HOST: str = "0.0.0.0"
    PROJECT_NAME: str = "AI Travel Planner API"
    VERSION: str = "1.0.0"
    DESCRIPTION: str = "基于AG-UI协议的AI旅行规划师后端服务"
    
    # ===== Database Configuration =====
    DATABASE_URL: str
    
    # ===== Redis Configuration =====
    REDIS_URL: str
    
    # ===== JWT Configuration =====
    SECRET_KEY: str  # 至少32字符，生产环境必须更改
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080  # 7 days
    REFRESH_TOKEN_EXPIRE_MINUTES: int = 43200  # 30 days
    
    # ===== Third-party APIs =====
    # 阿里云百炼平台
    ALIYUN_LLM_API_KEY: str = ""
    ALIYUN_LLM_ENDPOINT: str = "https://dashscope.aliyuncs.com/api/v1"
    
    # DeepSeek
    DEEPSEEK_API_KEY: str = ""
    DEEPSEEK_ENDPOINT: str = "https://api.deepseek.com/v1"
    
    # 科大讯飞
    XFYUN_APP_ID: str = ""
    XFYUN_API_KEY: str = ""
    XFYUN_API_SECRET: str = ""
    
    # 百度地图（已弃用，改用高德）
    BAIDU_MAP_AK: str = ""
    BAIDU_MAP_SK: str = ""

    # 高德地图
    AMAP_KEY: str = ""

    # 联网检索（可选，Tavily）
    TAVILY_API_KEY: str = ""
    
    # ===== CORS Configuration =====
    CORS_ORIGINS: str = '["http://localhost:5173","http://localhost:3000","http://localhost","http://localhost:80"]'
    
    @property
    def cors_origins_list(self) -> List[str]:
        """Parse CORS origins from JSON string"""
        try:
            origins = json.loads(self.CORS_ORIGINS)
            # 如果包含 "*"，在开发环境中允许所有来源
            if "*" in origins and self.ENVIRONMENT == "development":
                return ["*"]
            return origins
        except json.JSONDecodeError:
            return ["http://localhost:5173"]
    
    # ===== Logging Configuration =====
    LOG_LEVEL: str = "INFO"
    
    model_config = ConfigDict(
        env_file=".env",
        case_sensitive=True,
        extra="ignore",  # 忽略 .env 中未声明的变量，避免启动失败
    )


@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance"""
    return Settings()


# Global settings instance
settings = get_settings()

