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

    def _route_from_paths(
        self,
        paths: List[Dict[str, Any]],
        mode: str,
        origin: Dict[str, float],
        destination: Dict[str, float],
    ) -> Optional[Dict[str, Any]]:
        """从驾车/步行/骑行等 paths 结构解析路线。"""
        if not paths:
            return None
        path = paths[0]
        steps = path.get("steps", [])
        points: List[str] = []
        bounds = {
            "southwest": {"lat": float("inf"), "lng": float("inf")},
            "northeast": {"lat": float("-inf"), "lng": float("-inf")},
        }

        for step in steps:
            polyline = step.get("polyline", "")
            for pt in polyline.split(";"):
                if not pt:
                    continue
                parts = pt.split(",")
                if len(parts) == 2:
                    lng, lat = float(parts[0]), float(parts[1])
                    points.append(f"{lng},{lat}")
                    bounds["southwest"]["lat"] = min(bounds["southwest"]["lat"], lat)
                    bounds["southwest"]["lng"] = min(bounds["southwest"]["lng"], lng)
                    bounds["northeast"]["lat"] = max(bounds["northeast"]["lat"], lat)
                    bounds["northeast"]["lng"] = max(bounds["northeast"]["lng"], lng)

        overview_polyline = ";".join(points) if points else ""
        if bounds["southwest"]["lat"] == float("inf"):
            bounds = {
                "southwest": {"lat": origin.get("lat", 0), "lng": origin.get("lng", 0)},
                "northeast": {"lat": destination.get("lat", 0), "lng": destination.get("lng", 0)},
            }

        return {
            "distance": int(path.get("distance", 0)),
            "duration": int(path.get("duration", 0)),
            "overview_polyline": overview_polyline,
            "bounds": bounds,
            "steps": steps,
            "mode": mode,
            "origin": origin,
            "destination": destination,
        }

    def _transit_route(
        self,
        data: Dict[str, Any],
        mode: str,
        origin: Dict[str, float],
        destination: Dict[str, float],
    ) -> Optional[Dict[str, Any]]:
        """公交换乘：拼接各段 polyline。"""
        route = data.get("route") or {}
        transits = route.get("transits") or []
        if not transits:
            return None
        t0 = transits[0]
        segments = t0.get("segments") or []
        points: List[str] = []
        bounds = {
            "southwest": {"lat": float("inf"), "lng": float("inf")},
            "northeast": {"lat": float("-inf"), "lng": float("-inf")},
        }

        def add_polyline(pl: str) -> None:
            for pt in (pl or "").split(";"):
                if not pt:
                    continue
                parts = pt.split(",")
                if len(parts) != 2:
                    continue
                lng, lat = float(parts[0]), float(parts[1])
                points.append(f"{lng},{lat}")
                bounds["southwest"]["lat"] = min(bounds["southwest"]["lat"], lat)
                bounds["southwest"]["lng"] = min(bounds["southwest"]["lng"], lng)
                bounds["northeast"]["lat"] = max(bounds["northeast"]["lat"], lat)
                bounds["northeast"]["lng"] = max(bounds["northeast"]["lng"], lng)

        for seg in segments:
            for key in ("walking", "bus", "railway", "taxi"):
                sub = seg.get(key)
                if isinstance(sub, dict) and sub.get("polyline"):
                    add_polyline(sub["polyline"])

        overview_polyline = ";".join(points) if points else ""
        if bounds["southwest"]["lat"] == float("inf"):
            bounds = {
                "southwest": {"lat": origin.get("lat", 0), "lng": origin.get("lng", 0)},
                "northeast": {"lat": destination.get("lat", 0), "lng": destination.get("lng", 0)},
            }

        return {
            "distance": int(t0.get("distance", 0) or 0),
            "duration": int(t0.get("duration", 0) or 0),
            "overview_polyline": overview_polyline,
            "bounds": bounds,
            "steps": segments,
            "mode": mode,
            "origin": origin,
            "destination": destination,
        }

    def calculate_route(
        self,
        origin: Dict[str, float],
        destination: Dict[str, float],
        mode: str = "driving",
        transit_city: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        路线规划：驾车 / 步行 / 骑行 / 公交。
文档：https://lbs.amap.com/api/webservice/guide/api/direction
        """
        if not self.api_key:
            return {"success": False, "error": "高德地图 Key 未配置"}
        try:
            origin_str = f"{origin.get('lng', 0)},{origin.get('lat', 0)}"
            dest_str = f"{destination.get('lng', 0)},{destination.get('lat', 0)}"
            mode = (mode or "driving").lower()

            if mode == "transit":
                url = f"{self.base_url}/v3/direction/transit/integrated"
                city = transit_city or "日照市"
                params = {
                    "origin": origin_str,
                    "destination": dest_str,
                    "city": city,
                    "key": self.api_key,
                    "extensions": "all",
                }
            elif mode == "walking":
                url = f"{self.base_url}/v3/direction/walking"
                params = {
                    "origin": origin_str,
                    "destination": dest_str,
                    "key": self.api_key,
                }
            elif mode == "bicycling":
                url = f"{self.base_url}/v3/direction/bicycling"
                params = {
                    "origin": origin_str,
                    "destination": dest_str,
                    "key": self.api_key,
                }
            else:
                url = f"{self.base_url}/v3/direction/driving"
                params = {
                    "origin": origin_str,
                    "destination": dest_str,
                    "key": self.api_key,
                    "extensions": "all",
                    "strategy": 0,
                }

            response = requests.get(url, params=params, timeout=15)
            response.raise_for_status()
            data = response.json()

            if data.get("status") != "1":
                return {
                    "success": False,
                    "error": data.get("info", "路线规划失败"),
                }

            if mode == "transit":
                parsed = self._transit_route(data, mode, origin, destination)
                if parsed:
                    return {"success": True, "data": parsed}
                return {"success": False, "error": data.get("info", "未找到公交方案")}

            route = data.get("route") or {}
            paths = route.get("paths") or []
            parsed = self._route_from_paths(paths, mode, origin, destination)
            if parsed:
                return {"success": True, "data": parsed}
            return {
                "success": False,
                "error": data.get("info", "路线规划失败"),
            }
        except Exception as e:
            return {"success": False, "error": f"路线规划异常: {str(e)}"}

    def search_poi_around(
        self,
        location: Dict[str, float],
        keywords: str = "",
        types: str = "",
        radius: int = 3000,
        limit: int = 20,
    ) -> Dict[str, Any]:
        """
        周边搜索
        https://restapi.amap.com/v3/place/around
        """
        if not self.api_key:
            return {"success": False, "error": "高德地图 Key 未配置"}
        try:
            loc = f"{location.get('lng', 0)},{location.get('lat', 0)}"
            url = f"{self.base_url}/v3/place/around"
            params = {
                "location": loc,
                "radius": min(max(radius, 1), 50000),
                "key": self.api_key,
                "offset": limit,
                "page": 1,
                "extensions": "all",
            }
            if keywords:
                params["keywords"] = keywords
            if types:
                params["types"] = types

            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()

            if data.get("status") == "1":
                pois = []
                for item in data.get("pois", []):
                    loc_parts = item.get("location", "").split(",")
                    if len(loc_parts) == 2:
                        lng, lat = float(loc_parts[0]), float(loc_parts[1])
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
                return {
                    "success": True,
                    "data": {
                        "pois": pois,
                        "total": len(pois),
                        "location": location,
                        "radius": radius,
                    },
                }
            return {
                "success": False,
                "error": data.get("info", "周边搜索失败"),
            }
        except Exception as e:
            return {"success": False, "error": f"周边搜索异常: {str(e)}"}

    def input_tips(
        self,
        keywords: str,
        city: Optional[str] = None,
        datatype: str = "all",
    ) -> Dict[str, Any]:
        """
        输入提示
        https://restapi.amap.com/v3/assistant/inputtips
        """
        if not self.api_key:
            return {"success": False, "error": "高德地图 Key 未配置"}
        if not (keywords or "").strip():
            return {"success": True, "data": {"tips": []}}
        try:
            url = f"{self.base_url}/v3/assistant/inputtips"
            params = {
                "keywords": keywords.strip(),
                "key": self.api_key,
                "datatype": datatype or "all",
            }
            if city:
                params["city"] = city

            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()

            if data.get("status") == "1":
                tips_out = []
                for item in data.get("tips", []):
                    loc_str = item.get("location") or ""
                    lng_lat: Optional[Dict[str, float]] = None
                    if loc_str and "," in loc_str:
                        parts = loc_str.split(",")
                        if len(parts) == 2 and parts[0] and parts[1]:
                            try:
                                lng, lat = float(parts[0]), float(parts[1])
                                if lng and lat:
                                    lng_lat = {"lng": lng, "lat": lat}
                            except ValueError:
                                pass
                    tips_out.append(
                        {
                            "id": item.get("id", ""),
                            "name": item.get("name", ""),
                            "district": item.get("district", ""),
                            "adcode": item.get("adcode", ""),
                            "address": item.get("address", ""),
                            "location": lng_lat,
                        }
                    )
                return {"success": True, "data": {"tips": tips_out}}
            return {
                "success": False,
                "error": data.get("info", "输入提示失败"),
            }
        except Exception as e:
            return {"success": False, "error": f"输入提示异常: {str(e)}"}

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

    def get_weather(self, city_adcode: str = "371100") -> Dict[str, Any]:
        """
        实况天气（按行政区 adcode）
        https://lbs.amap.com/api/webservice/guide/api/weatherinfo
        371100 = 山东省日照市
        """
        if not self.api_key:
            return {"success": False, "error": "高德地图 Key 未配置"}
        try:
            url = f"{self.base_url}/v3/weather/weatherInfo"
            params = {
                "key": self.api_key,
                "city": city_adcode,
                "extensions": "base",
                "output": "json",
            }
            response = requests.get(url, params=params, timeout=10)
            response.raise_for_status()
            data = response.json()
            if data.get("status") != "1":
                return {
                    "success": False,
                    "error": data.get("info", "天气查询失败"),
                }
            lives = data.get("lives") or []
            if not lives:
                return {"success": False, "error": "无天气数据"}
            w = lives[0]
            return {
                "success": True,
                "data": {
                    "province": w.get("province", ""),
                    "city": w.get("city", ""),
                    "weather": w.get("weather", ""),
                    "temperature": w.get("temperature", ""),
                    "wind_direction": w.get("winddirection", ""),
                    "wind_power": w.get("windpower", ""),
                    "humidity": w.get("humidity", ""),
                    "report_time": w.get("reporttime", ""),
                },
            }
        except Exception as e:
            return {"success": False, "error": f"天气查询异常: {str(e)}"}


amap_tools = AmapTools()
