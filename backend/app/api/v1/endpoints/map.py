"""
地图API端点
提供POI搜索、地理编码、路线规划等地图服务
"""

import logging
from fastapi import APIRouter, Depends, HTTPException

logger = logging.getLogger(__name__)
from sqlalchemy.orm import Session
from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field

from app.api.deps import get_current_user, get_db
from app.models.user import User
from app.utils.amap_tools import amap_tools

router = APIRouter()


# 请求/响应模型
class POISearchRequest(BaseModel):
    """POI搜索请求"""
    keyword: str = Field(..., description="搜索关键词")
    city: str = Field(..., description="城市名称")
    category: str = Field("attraction", description="POI类别")
    scenic_keyword: Optional[str] = Field(None, description="景点关键词，用于结果排序，名称包含此词的 POI 优先")


class RouteRequest(BaseModel):
    """路线计算请求"""
    origin: Dict[str, float] = Field(..., description="起点坐标 {lat, lng}")
    destination: Dict[str, float] = Field(..., description="终点坐标 {lat, lng}")
    mode: str = Field("driving", description="交通方式：driving/walking/transit/bicycling")


class GeocodeRequest(BaseModel):
    """地理编码请求"""
    address: str = Field(..., description="地址")
    city: str = Field(None, description="城市（可选）")


@router.post("/poi/search")
async def search_poi(
    request: POISearchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """搜索POI"""
    try:
        logger.info("POI搜索请求: keyword=%s, city=%s", request.keyword, request.city)
        result = amap_tools.search_poi(
            keyword=request.keyword,
            city=request.city,
            category=request.category,
            sort_keyword=request.scenic_keyword,
        )
        if not result.get("success"):
            logger.warning("POI搜索失败: %s", result.get("error", "未知错误"))
        return result
    except Exception as e:
        logger.exception("POI搜索异常")
        raise HTTPException(status_code=500, detail=f"POI搜索失败: {str(e)}")


@router.post("/route")
async def calculate_route(
    request: RouteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """计算路线"""
    try:
        result = amap_tools.calculate_route(
            origin=request.origin,
            destination=request.destination,
            mode=request.mode
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"路线计算失败: {str(e)}")


@router.post("/geocode")
async def geocode_address(
    request: GeocodeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """地理编码 - 地址转坐标"""
    try:
        address = f"{request.city or ''}{request.address}".strip() or request.address
        coords = amap_tools.geocode(address, request.city)
        return coords if coords else {"error": "地理编码失败"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"地理编码失败: {str(e)}")


@router.get("/health")
async def map_health():
    """地图服务健康检查"""
    return {
        "status": "healthy",
        "service": "map",
        "version": "1.0.0"
    }

