# 旅行规划助手 - 项目运行文档

本文档说明如何从源码构建并运行项目。

## 环境要求

- Docker 20.10+
- Docker Compose 2.0+
- 至少 4GB 可用内存
- 至少 10GB 可用磁盘空间

## 快速开始

### 1. 克隆代码仓库

```bash
git clone git@github.com:1-211250009/LLM4SE_03.git
cd LLM4SE_03
```

### 2. 配置环境变量

```bash
# 复制环境变量模板
cp ENV_EXAMPLE.env .env

# 编辑 .env 文件，填入必需的 API 密钥
vim .env
```

**必需配置项**（请根据实际情况填写）：

```bash
# JWT 密钥（必需）
SECRET_KEY=your-secret-key-change-in-production-at-least-32-characters

# DeepSeek API 密钥（必需，用于 AI 对话）
# 申请地址: https://platform.deepseek.com/
DEEPSEEK_API_KEY=your_deepseek_api_key_here

# 百度地图 API 密钥（必需）
# 申请地址: https://lbsyun.baidu.com/
BAIDU_MAP_AK=your_baidu_map_ak_here
BAIDU_MAP_SK=your_baidu_map_sk_here
BAIDU_MAPS_API_KEY=your_baidu_maps_api_key_here

# 前端 API 地址（根据实际部署地址修改）
VITE_API_BASE_URL=http://localhost:28820

# 前端百度地图 API Key
VITE_BAIDU_MAPS_API_KEY=your_baidu_maps_api_key_here

# 科大讯飞配置（可选，用于语音功能）
# XFYUN_APP_ID=your_xfyun_app_id_here
# XFYUN_API_KEY=your_xfyun_api_key_here
# XFYUN_API_SECRET=your_xfyun_api_secret_here
# VITE_XUNFEI_APP_ID=your_xfyun_app_id_here
# VITE_XUNFEI_API_KEY=your_xfyun_api_key_here
# VITE_XUNFEI_API_SECRET=your_xfyun_api_secret_here
```

**如果部署到公网服务器**，需要修改 `VITE_API_BASE_URL`：

```bash
# 将 localhost 改为服务器公网 IP 或域名
VITE_API_BASE_URL=http://你的公网IP:28820
```

### 3. 构建并启动服务

```bash
# 停止旧服务（如果有）
docker-compose down

# 构建镜像并启动所有服务（后台运行）
docker-compose build --no-cache
docker-compose up -d

# 查看服务状态
docker-compose ps
```

### 4. 初始化数据库（⚠️ 重要步骤）

**首次运行必须执行以下步骤创建数据库表：**

```bash
# 1. 生成数据库迁移文件
docker-compose exec backend alembic revision --autogenerate -m "Initial migration"

# 2. 执行数据库迁移（创建所有表）
docker-compose exec backend alembic upgrade head

# 3. 验证表是否创建成功
docker-compose exec postgres psql -U admin -d travel_planner -c "\dt"
```

你应该看到以下数据表：
- `users` - 用户表
- `trips` - 旅行计划表
- `itineraries` - 行程安排表
- `itinerary_items` - 行程节点表
- `expenses` - 费用记录表
- `alembic_version` - 迁移版本表

### 5. 访问应用

- 🌐 **前端界面**: http://localhost:28810
- 🔧 **后端 API**: http://localhost:28820
- 📚 **API 文档**: http://localhost:28820/docs

如果部署到公网服务器，将 `localhost` 替换为服务器 IP。

## 常用管理命令

### 查看服务状态和日志

```bash
# 查看所有服务状态
docker-compose ps

# 查看所有服务日志
docker-compose logs -f

# 查看特定服务日志
docker-compose logs -f backend
docker-compose logs -f frontend
docker-compose logs -f postgres
```

### 重启服务

```bash
# 重启所有服务
docker-compose restart

# 重启特定服务
docker-compose restart backend
docker-compose restart frontend
```

### 停止服务

```bash
# 停止但保留容器和数据
docker-compose stop

# 停止并删除容器（保留数据卷）
docker-compose down

# 停止并删除容器和数据卷（⚠️ 会清空数据库）
docker-compose down -v
```

### 进入容器

```bash
# 进入后端容器
docker-compose exec backend bash

# 进入数据库容器
docker-compose exec postgres psql -U admin -d travel_planner

# 进入前端容器
docker-compose exec frontend sh
```

## 数据库管理

### 数据库迁移操作

```bash
# 查看当前迁移版本
docker-compose exec backend alembic current

# 查看迁移历史
docker-compose exec backend alembic history

# 生成新的迁移文件
docker-compose exec backend alembic revision --autogenerate -m "描述"

# 执行迁移（升级到最新版本）
docker-compose exec backend alembic upgrade head

# 回滚到上一个版本
docker-compose exec backend alembic downgrade -1
```

### 数据库备份与恢复

```bash
# 备份数据库
docker-compose exec postgres pg_dump -U admin travel_planner > backup.sql

# 恢复数据库
docker-compose exec -T postgres psql -U admin travel_planner < backup.sql
```

## 故障排查

### 问题 1：后端报错 "relation does not exist"

**原因**：数据库表未创建

**解决方案**：
```bash
docker-compose exec backend alembic revision --autogenerate -m "Initial migration"
docker-compose exec backend alembic upgrade head
```

### 问题 2：前端无法连接后端

**原因**：API 地址配置错误或 CORS 问题

**解决方案**：
1. 检查 `.env` 文件中的 `VITE_API_BASE_URL` 是否正确
2. 如果修改了 `.env`，必须重新构建前端：
```bash
docker-compose build frontend --no-cache
docker-compose up -d frontend
```

### 问题 3：构建过程中网络超时

**原因**：Docker 镜像或 npm/pip 包下载失败

**解决方案**：
1. 检查网络连接
2. 项目已配置腾讯云镜像源，如仍有问题可重试：
```bash
docker-compose build --no-cache
```

### 问题 4：端口被占用

**原因**：28810 或 28820 端口已被其他程序占用

**解决方案**：
```bash
# 查看端口占用
netstat -tulnp | grep 28810
netstat -tulnp | grep 28820

# 停止占用端口的程序，或修改 docker-compose.yml 中的端口映射
```

## 技术架构

- **前端**: React 18 + TypeScript + Vite + Ant Design
- **后端**: Python 3.11 + FastAPI + SQLAlchemy
- **数据库**: PostgreSQL 15 + Redis 7
- **地图**: 百度地图 API
- **AI**: DeepSeek API
- **容器化**: Docker + Docker Compose

## 项目结构

```
LLM4SE_03/
├── backend/              # 后端代码
│   ├── app/             # 应用主目录
│   │   ├── api/         # API 路由
│   │   ├── models/      # 数据库模型
│   │   ├── schemas/     # Pydantic 模型
│   │   ├── services/    # 业务逻辑
│   │   └── utils/       # 工具函数
│   ├── alembic/         # 数据库迁移
│   ├── Dockerfile       # 后端镜像
│   └── requirements.txt # Python 依赖
├── frontend/            # 前端代码
│   ├── src/            # 源代码
│   │   ├── components/ # 组件
│   │   ├── pages/      # 页面
│   │   ├── services/   # API 服务
│   │   └── modules/    # 功能模块
│   ├── Dockerfile      # 前端镜像
│   └── package.json    # Node 依赖
├── docker-compose.yml  # Docker 编排配置
└── .env               # 环境变量配置
```

## 开发团队

南京大学软件学院 LLM4SE 课程项目

## 许可证

本项目仅供学习使用