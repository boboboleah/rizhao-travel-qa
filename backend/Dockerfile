# 使用Python 3.11官方镜像
FROM docker.m.daocloud.io/python:3.11-slim

# 设置工作目录
WORKDIR /app

# 设置环境变量
ENV PYTHONPATH=/app
ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1
# 配置 Poetry 使用腾讯云镜像源（环境变量方式）
ENV PIP_INDEX_URL=https://mirrors.cloud.tencent.com/pypi/simple/
ENV PIP_TRUSTED_HOST=mirrors.cloud.tencent.com

# 安装系统依赖（包括ffmpeg用于音频转换）
RUN apt-get update && apt-get install -y \
    gcc \
    g++ \
    libpq-dev \
    ffmpeg \
    curl \
    && rm -rf /var/lib/apt/lists/*

# 安装Poetry（会自动使用上面设置的环境变量中的镜像源）
RUN pip install poetry

# 配置Poetry
RUN poetry config virtualenvs.create false && \
    poetry config installer.max-workers 10

# 复制Poetry配置文件
COPY pyproject.toml ./

# 安装Python依赖（会使用环境变量中配置的腾讯云镜像源）
RUN poetry install --only=main --no-interaction

# 复制应用代码
COPY . .

# 创建必要的目录
RUN mkdir -p uploads/audio uploads/avatars

# 创建非root用户
RUN useradd --create-home --shell /bin/bash app && chown -R app:app /app
USER app

# 暴露端口
EXPOSE 28820

# 健康检查
HEALTHCHECK --interval=30s --timeout=30s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:28820/health || exit 1

# 启动命令
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "28820"]
