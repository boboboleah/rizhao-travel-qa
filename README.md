# 日照旅游智能问答系统

面向**日照市旅游场景**的全栈 Web 应用：基于 **RAG（检索增强生成）** 与 **大语言模型** 回答景点相关问题，集成**高德地图**定位与路线、**科大讯飞**语音输入、用户认证及**管理员知识库维护**。

---

## 功能概览

| 模块 | 说明 |
|------|------|
| **智能问答** | 基于 Chroma 向量库 + BGE 中文嵌入检索，DeepSeek 等兼容接口流式生成回答；知识库来源为 `backend/data/*.md` 及管理员添加的文档块 |
| **地图** | 高德地图 JS API（前端）+ Web 服务 API（后端 POI 搜索、路线等）；提问含景点关键词时可自动在地图上标注 |
| **语音** | 讯飞 WebSocket 语音听写，支持中文景点名识别 |
| **用户系统** | 注册 / 登录、JWT、个人中心；用户角色分为 **普通用户** 与 **管理员** |
| **知识库管理** | 仅管理员可见「知识库管理」入口，可查看 / 添加 / 删除向量库中的文档块（与 RAG 共用同一 Chroma 库） |

---

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | React 18、TypeScript、Vite、Ant Design、React Router |
| 后端 | Python 3.11+、FastAPI、SQLAlchemy、Alembic |
| 数据库 | PostgreSQL、Redis（按项目配置选用） |
| AI / RAG | LangChain、Chroma、HuggingFace BGE 嵌入、DeepSeek（OpenAI 兼容 API） |
| 地图 | 高德开放平台（Web 服务 Key + Web 端 JS API Key 与安全密钥） |
| 语音 | 科大讯飞开放平台 |

---

## 仓库结构（简要）

```
├── backend/                 # FastAPI 后端
│   ├── app/                 # 业务代码（api、services、models…）
│   ├── data/                # 日照旅游 Markdown 知识文档（构建向量库用）
│   ├── db_chroma/           # 本地 Chroma 向量库（默认不提交 git，需构建生成）
│   ├── build_knowledge.py   # 从 data/*.md 构建向量库
│   └── requirements.txt
├── frontend/                # React 前端
│   └── src/
│       ├── pages/           # 页面（首页、智能问答、知识库管理…）
│       └── modules/         # 地图、语音等模块
├── doc/                     # 补充文档（运行说明、设计说明等）
├── docker-compose.yml       # 可选：容器化部署
└── README.md                # 本文件
```

---

## 环境要求（本地开发）

- **Node.js** ≥ 18（推荐 20+）
- **Python** ≥ 3.11
- **PostgreSQL**（与 `backend/.env` 中 `DATABASE_URL` 一致）
- 可选：**Redis**（若配置中使用）

---

## 快速开始（本地开发）

### 1. 克隆仓库

```bash
git clone <你的仓库地址>
cd <克隆后的项目目录>
```

### 2. 后端配置

```bash
cd backend
# 复制环境变量模板并编辑（勿将含真实密钥的 .env 提交到 git）
copy ENV_TEMPLATE.txt .env   # Windows
# 或 cp ENV_TEMPLATE.txt .env

# 在 .env 中至少配置：
# - DATABASE_URL、REDIS_URL、SECRET_KEY
# - DEEPSEEK_API_KEY（或项目使用的 LLM）
# - AMAP_KEY（高德 Web 服务 Key，用于后端 POI/路线等；若模板未列出请自行添加一行）
```

安装依赖并启动（需在 `backend` 目录下，且已创建数据库）：

```bash
pip install -r requirements.txt
# 数据库迁移（若项目使用 Alembic，按实际迁移文件执行）
# alembic upgrade head

python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

默认 API 文档：<http://localhost:8000/docs>

### 3. 构建 RAG 知识库（首次必做）

在 **`backend` 目录**执行（会下载嵌入模型，首次可能较慢）：

```bash
python build_knowledge.py
```

生成向量数据默认写入 `backend/db_chroma/`（该目录已在 `.gitignore` 中忽略）。

### 4. 前端配置

```bash
cd frontend
# 复制模板为 .env（或参考 frontend/ENV_TEMPLATE.txt 自行创建）
copy ENV_TEMPLATE.txt .env
```

在 `frontend/.env` 中配置示例：

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_AMAP_KEY=<高德 Web 端(JS API) Key>
VITE_AMAP_SECURITY_KEY=<高德 JS API 安全密钥>
# 讯飞语音（若启用）
VITE_XUNFEI_APP_ID=...
VITE_XUNFEI_API_KEY=...
VITE_XUNFEI_API_SECRET=...
```

安装依赖并启动：

```bash
npm install
npm run dev
```

默认开发地址：<http://localhost:5173>（以 Vite 配置为准）。

### 5. 管理员账号

数据库中将用户 `role` 设为 `admin` 后，登录即可在导航栏看到「**知识库管理**」。修改角色后建议重新登录或刷新页面以同步权限。

---

## Docker 部署（可选）

若使用根目录 `docker-compose.yml` 与 `ENV_EXAMPLE.env`，可参考原说明进行构建与启动；端口与变量名以当前 `docker-compose` 与模板文件为准。更细的步骤见 **`doc/HOW_TO_RUN.md`**、**`doc/DOCKER_RUN.md`** 等。

---

## 常见问题

| 现象 | 建议 |
|------|------|
| 问答无依据或答「知识库未包含」 | 确认已执行 `build_knowledge.py`，且问题与 `data/` 内容相关 |
| 地图不显示 / 报错 | 检查高德 Key 类型（JS API + 安全密钥）与后端 `AMAP_KEY`（Web 服务） |
| 知识库管理页加载失败 | 确认后端可正常初始化 RAG（`DEEPSEEK_API_KEY` 等）；必要时查看后端日志 |
| `ModuleNotFoundError: No module named 'app'` | 启动 uvicorn 时**当前工作目录**应为 `backend` |

---

## 相关文档

- `doc/HOW_TO_RUN.md` — 运行方式汇总  
- `doc/PROJECT_STRUCTURE.md` — 目录说明  
- `doc/TECHNICAL_DESIGN.md` — 技术设计（若有）  
- `backend/README.md`、`frontend/README.md` — 子项目说明  

---

## 版权声明

本仓库为**毕业设计（论文）**相关代码，由作者保留相应权利。使用第三方服务（地图、大模型、语音、联网检索等）时，请遵守各平台用户协议；**切勿将 `backend/.env`、`frontend/.env` 及任何密钥提交到公开 Git 仓库**。
