/**
 * 高德地图服务
 * 封装高德地图 JS API 2.0 调用
 */

import {
  POISearchParams,
  POISearchResult,
  RouteInfo,
  Point,
  MapServiceConfig,
} from '../types/map.types';

declare global {
  interface Window {
    AMap: any;
    _AMapSecurityConfig: { securityJsCode: string };
  }
}

class AmapMapService {
  private config: MapServiceConfig;
  private isLoaded: boolean = false;
  private AMap: any = null;

  constructor(config: MapServiceConfig) {
    this.config = config;
  }

  /**
   * 初始化高德地图 API
   */
  async initialize(): Promise<void> {
    if (this.isLoaded && this.AMap) return;

    return new Promise((resolve, reject) => {
      if (window.AMap) {
        this.AMap = window.AMap;
        this.isLoaded = true;
        resolve();
        return;
      }

      const securityCode = this.config.securityJsCode || '';
      if (securityCode) {
        window._AMapSecurityConfig = { securityJsCode: securityCode };
      }

      const script = document.createElement('script');
      script.src = `https://webapi.amap.com/maps?v=2.0&key=${this.config.apiKey}`;
      script.async = true;
      script.onload = () => {
        this.AMap = window.AMap;
        this.isLoaded = true;
        resolve();
      };
      script.onerror = () => reject(new Error('高德地图 API 加载失败'));
      document.head.appendChild(script);
    });
  }

  /**
   * 创建地图实例
   */
  createMap(container: HTMLElement, center: Point, zoom: number = 15): any {
    if (!this.isLoaded || !this.AMap) {
      throw new Error('高德地图 API 未加载');
    }

    const map = new this.AMap.Map(container, {
      zoom,
      center: [center.lng, center.lat],
      viewMode: '2D',
      mapStyle: 'amap://styles/normal',
    });

    // Scale、ToolBar 为插件，需通过 plugin 异步加载后再添加
    this.AMap.plugin(['AMap.Scale', 'AMap.ToolBar'], () => {
      map.addControl(new this.AMap.Scale());
      map.addControl(new this.AMap.ToolBar());
    });

    return map;
  }

  /**
   * POI 搜索（前端使用 PlaceSearch，或可调用后端接口）
   */
  async searchPOI(_params: POISearchParams): Promise<POISearchResult> {
    if (!this.isLoaded) {
      throw new Error('高德地图 API 未加载');
    }
    // 前端 POI 搜索建议通过后端接口，此处保留接口兼容
    return { pois: [], total: 0, page: 1, hasMore: false };
  }

  /**
   * 创建标记
   */
  createMarker(point: Point, title: string, _content?: string): any {
    if (!this.isLoaded || !this.AMap) {
      throw new Error('高德地图 API 未加载');
    }
    const marker = new this.AMap.Marker({
      position: [point.lng, point.lat],
      title,
    });
    return marker;
  }

  /**
   * 创建信息窗体内容
   */
  createInfoWindow(_content: string, point: Point): any {
    if (!this.isLoaded || !this.AMap) return null;
    return new this.AMap.InfoWindow({
      content: `<div style="padding:8px;min-width:120px">${_content}</div>`,
      position: [point.lng, point.lat],
    });
  }

  /**
   * 添加路线覆盖层
   */
  addRouteOverlay(map: any, route: RouteInfo): void {
    if (!this.isLoaded || !route.overview_polyline) return;

    const points = route.overview_polyline
      .split(';')
      .filter((s) => s.trim())
      .map((s) => {
        const [lng, lat] = s.split(',').map(Number);
        return [lng, lat];
      });

    if (points.length < 2) return;

    const polyline = new this.AMap.Polyline({
      path: points,
      strokeColor: '#3388ff',
      strokeWeight: 4,
      strokeOpacity: 0.8,
    });
    map.add(polyline);
  }

  isApiLoaded(): boolean {
    return this.isLoaded;
  }

  getAMap(): any {
    return this.AMap;
  }
}

const amapService = new AmapMapService({
  apiKey: import.meta.env.VITE_AMAP_KEY || 'your_amap_key_here',
  baseUrl: 'https://restapi.amap.com',
  version: '2.0',
  timeout: 10000,
  securityJsCode: import.meta.env.VITE_AMAP_SECURITY_KEY || '',
});

export { AmapMapService, amapService };
