"""API v1 router aggregation - 日照市旅游景点智能问答系统"""

from fastapi import APIRouter
from app.api.v1.endpoints import auth, chat, voice, map as map_endpoints, knowledge

# Create main API router
api_router = APIRouter()

# Include authentication routes
api_router.include_router(
    auth.router,
    prefix="/auth",
    tags=["认证 Authentication"]
)

# Include chat routes (RAG + LLM 日照旅游问答)
api_router.include_router(
    chat.router,
    prefix="/chat",
    tags=["聊天对话 Chat"]
)

# Include voice routes
api_router.include_router(
    voice.router,
    prefix="/voice",
    tags=["语音交互 Voice"]
)

# Include map routes (景点定位与导航)
api_router.include_router(
    map_endpoints.router,
    prefix="/map",
    tags=["地图服务 Map"]
)

# Include knowledge base routes (仅管理员)
api_router.include_router(
    knowledge.router,
    prefix="/knowledge",
    tags=["知识库管理 Knowledge"]
)

# Future: Include other route modules
# api_router.include_router(
#     agent.router,
#     prefix="/agent",
#     tags=["AG-UI Agent"]
# )
# api_router.include_router(
#     trip.router,
#     prefix="/trips",
#     tags=["行程管理 Trips"]
# )
# api_router.include_router(
#     budget.router,
#     prefix="/budget",
#     tags=["费用管理 Budget"]
# )

