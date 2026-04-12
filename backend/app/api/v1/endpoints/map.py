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
    transit_city: Optional[str] = Field(
        "日照市",
        description="公交换乘时的城市名（高德 integrated 必填）",
    )


class POINearbyRequest(BaseModel):
    """周边 POI 搜索"""
    location: Dict[str, float] = Field(..., description="中心点 {lat, lng}")
    keywords: str = Field("", description="关键词，可为空表示按类型搜")
    types: str = Field("", description="高德 POI 类型码，如 050000 餐饮；空则不限")
    radius: int = Field(3000, description="半径（米），1–50000")
    limit: int = Field(20, ge=1, le=50)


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
            mode=request.mode,
            transit_city=request.transit_city,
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


@router.post("/poi/nearby")
async def search_poi_nearby(
    request: POINearbyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """周边 POI 搜索（高德 place/around）"""
    try:
        result = amap_tools.search_poi_around(
            location=request.location,
            keywords=request.keywords or "",
            types=request.types or "",
            radius=request.radius,
            limit=request.limit,
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"周边搜索失败: {str(e)}")


@router.get("/inputtips")
async def map_input_tips(
    keywords: str,
    city: Optional[str] = "日照市",
    datatype: str = "all",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """输入提示（高德 assistant/inputtips）"""
    try:
        return amap_tools.input_tips(
            keywords=keywords,
            city=city,
            datatype=datatype,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"输入提示失败: {str(e)}")


@router.get("/health")
async def map_health():
    """地图服务健康检查"""
    return {
        "status": "healthy",
        "service": "map",
        "version": "1.0.0"
    }


@router.get("/weather")
async def get_live_weather(
    city: str = "371100",
    current_user: User = Depends(get_current_user),
):
    """实况天气（默认日照市 adcode 371100）"""
    result = amap_tools.get_weather(city_adcode=city)
    if not result.get("success"):
        raise HTTPException(
            status_code=500,
            detail=result.get("error", "天气查询失败"),
        )
    return result

