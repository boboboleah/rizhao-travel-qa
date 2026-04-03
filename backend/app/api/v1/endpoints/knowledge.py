"""
知识库管理 API（仅管理员）
"""

import logging
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import List, Optional

from app.api.deps import get_admin_user
from app.models.user import User
from app.services.rag_service import get_rag_service

logger = logging.getLogger(__name__)
router = APIRouter()


class AddDocumentRequest(BaseModel):
    """添加文档请求"""
    content: str = Field(..., description="文档内容")
    source: str = Field(default="manual", description="来源标识")


class DeleteDocumentsRequest(BaseModel):
    """删除文档请求"""
    ids: List[str] = Field(..., description="要删除的文档块 ID 列表")


@router.get("/list")
async def list_documents(
    limit: int = 500,
    current_user: User = Depends(get_admin_user),
):
    """列出知识库中的文档块"""
    try:
        rag = get_rag_service()
        docs = rag.list_documents(limit=limit)
        return {"success": True, "data": docs, "total": len(docs)}
    except Exception as e:
        logger.exception("知识库列表加载失败")
        # 失败时返回空列表，避免页面无法加载；用户仍可通过「添加」功能写入
        return {"success": True, "data": [], "total": 0, "warning": str(e)}


@router.post("/add")
async def add_document(
    request: AddDocumentRequest,
    current_user: User = Depends(get_admin_user),
):
    """添加文档到知识库"""
    try:
        rag = get_rag_service()
        result = rag.add_document(content=request.content, source=request.source)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/delete")
async def delete_documents(
    request: DeleteDocumentsRequest,
    current_user: User = Depends(get_admin_user),
):
    """从知识库删除文档块"""
    try:
        rag = get_rag_service()
        result = rag.delete_documents(ids=request.ids)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
