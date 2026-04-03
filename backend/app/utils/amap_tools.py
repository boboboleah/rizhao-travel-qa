"""
高德地图工具函数
为系统提供 POI 搜索、地理编码、路线规划等功能
"""

import requests
from typing import Dict, List, Optional, Any
from app.core.config import settings


class AmapTools:
    """高德地图工具类"""

    def __init__(self):
        self.api_key = settings.AMAP_KEY
        self.base_url = "https://restapi.amap.com"

    def geocode(self, address: str, city: str = None) -> Optional[Dict[str, float]]:
        """
        地理编码 - 将地址转换为坐标
        https://lbs.amap.com/api/webservice/guide/api/georegeo
        """
        if not self.api_key:
            return None
        try:
            url = f"{self.base_url}/v3/geocode/geo"
            params = {"address": address, "key": self.api_key, "output": "json"}
            if city:
                params["city"] = city

            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()

            if data.get("status") == "1" and data.get("geocodes"):
                location = data["geocodes"][0]["location"]  # "lng,lat"
                lng, lat = map(float, location.split(","))
                return {"lat": lat, "lng": lng}
            return None
        except Exception as e:
            print(f"高德地理编码异常: {e}")
            return None

    def search_poi(
        self,
        keyword: str,
        city: str = "日照市",
        category: str = None,
        location: Dict[str, float] = None,
        radius: int = 10000,
        limit: int = 10,
        sort_keyword: str = None,
    ) -> Dict[str, Any]:
        """
        POI 关键字搜索
        https://restapi.amap.com/v3/place/text
        """
        if not self.api_key:
            return {"success": False, "error": "高德地图 Key 未配置"}
        try:
            url = f"{self.base_url}/v3/place/text"
            params = {
                "keywords": keyword,
                "city": city,
                "key": self.api_key,
                "offset": limit,
                "page": 1,
                "extensions": "all",
            }
            if location:
                params["location"] = f"{location['lng']},{location['lat']}"
            if category:
                type_map = {
                    "attraction": "110000",  # 旅游景点
                    "restaurant": "050000",  # 餐饮
                    "hotel": "100000",  # 住宿
                    "shopping": "060000",  # 购物
                    "transport": "150000",  # 交通
                    "entertainment": "080000",  # 娱乐
                }
                params["types"] = type_map.get(category, "110000")

            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()

            if data.get("status") == "1":
                pois = []
                for item in data.get("pois", []):
                    loc = item.get("location", "").split(",")
                    if len(loc) == 2:
                        lng, lat = float(loc[0]), float(loc[1])  # 高德返回 经度,纬度
                    else:
                        lat, lng = 0, 0
                    pois.append(
                        {
                            "id": item.get("id", ""),
                            "name": item.get("name", ""),
                            "address": item.get("address", ""),
                            "location": {"lat": lat, "lng": lng},
                            "category": item.get("type", ""),
                            "rating": 0,
                            "phone": item.get("tel", ""),
                            "website": item.get("website", ""),
                            "opening_hours": item.get("biz_ext", {}).get("opentime", ""),
                            "description": item.get("pname", "")
                            + item.get("cityname", "")
                            + item.get("adname", ""),
                        }
                    )

                # 名称包含 sort_keyword 的 POI 排前面，确保定位到正确景点
                if sort_keyword and sort_keyword.strip():
                    kw = sort_keyword.strip()
                    pois.sort(key=lambda p: (0 if kw in p.get("name", "") else 1, p.get("name", "")))

                return {
                    "success": True,
                    "data": {
                        "pois": pois,
                        "total": len(pois),
                        "keyword": keyword,
                        "city": city,
                    },
                }
            return {
                "success": False,
                "error": data.get("info", "POI 搜索失败"),
            }
        except Exception as e:
            return {"success": False, "error": f"POI 搜索异常: {str(e)}"}

    def calculate_route(
        self,
        origin: Dict[str, float],
        destination: Dict[str, float],
        mode: str = "driving",
    ) -> Dict[str, Any]:
        """
        驾车路线规划
        https://restapi.amap.com/v3/direction/driving
        """
        if not self.api_key:
            return {"success": False, "error": "高德地图 Key 未配置"}
        try:
            origin_str = f"{origin.get('lng', 0)},{origin.get('lat', 0)}"
            dest_str = f"{destination.get('lng', 0)},{destination.get('lat', 0)}"

            url = f"{self.base_url}/v3/direction/driving"
            params = {
                "origin": origin_str,
                "destination": dest_str,
                "key": self.api_key,
                "extensions": "all",
                "strategy": 0,  # 速度优先
            }

            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()

            if data.get("status") == "1" and data.get("route", {}).get("paths"):
                route = data["route"]
                paths = route.get("paths", [])
                if paths:
                    path = paths[0]
                    steps = path.get("steps", [])
                    points = []
                    bounds = {
                        "southwest": {"lat": float("inf"), "lng": float("inf")},
                        "northeast": {"lat": float("-inf"), "lng": float("-inf")},
                    }

                    for step in steps:
                        polyline = step.get("polyline", "")
                        for pt in polyline.split(";"):
                            if pt:
                                parts = pt.split(",")
                                if len(parts) == 2:
                                    lng, lat = float(parts[0]), float(parts[1])
                                    points.append(f"{lng},{lat}")
                                    bounds["southwest"]["lat"] = min(
                                        bounds["southwest"]["lat"], lat
                                    )
                                    bounds["southwest"]["lng"] = min(
                                        bounds["southwest"]["lng"], lng
                                    )
                                    bounds["northeast"]["lat"] = max(
                                        bounds["northeast"]["lat"], lat
                                    )
                                    bounds["northeast"]["lng"] = max(
                                        bounds["northeast"]["lng"], lng
                                    )

                    overview_polyline = ";".join(points) if points else ""

                    return {
                        "success": True,
                        "data": {
                            "distance": int(path.get("distance", 0)),
                            "duration": int(path.get("duration", 0)),
                            "overview_polyline": overview_polyline,
                            "bounds": bounds,
                            "steps": steps,
                            "mode": mode,
                            "origin": origin,
                            "destination": destination,
                        },
                    }
            return {
                "success": False,
                "error": data.get("info", "路线规划失败"),
            }
        except Exception as e:
            return {"success": False, "error": f"路线规划异常: {str(e)}"}

    def reverse_geocode(self, lat: float, lng: float) -> Dict[str, Any]:
        """逆地理编码"""
        if not self.api_key:
            return {"success": False, "error": "高德地图 Key 未配置"}
        try:
            url = f"{self.base_url}/v3/geocode/regeo"
            params = {
                "location": f"{lng},{lat}",
                "key": self.api_key,
                "extensions": "base",
            }
            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()

            if data.get("status") == "1":
                regeo = data.get("regeocode", {})
                addr = regeo.get("addressComponent", {})
                return {
                    "success": True,
                    "data": {
                        "address": regeo.get("formatted_address", ""),
                        "location": {"lat": lat, "lng": lng},
                        "business": regeo.get("business_area", [{}])[0].get("name", "")
                        if regeo.get("business_area")
                        else "",
                        "address_components": addr,
                    },
                }
            return {"success": False, "error": data.get("info", "逆地理编码失败")}
        except Exception as e:
            return {"success": False, "error": f"逆地理编码异常: {str(e)}"}


amap_tools = AmapTools()
