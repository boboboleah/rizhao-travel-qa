/**
 * 地图Hook
 * 管理地图实例和状态（高德地图）
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { amapService } from '../services/amap-map.service';
import { MapConfig, MapState, Point, MapMarker, TripInfo, TripStep, MarkerSelection } from '../types/map.types';

export function useMap(containerId: string, config: MapConfig) {
  const [mapState, setMapState] = useState<MapState>({
    center: config.center,
    zoom: config.zoom,
    markers: [],
    routes: [],
    currentTrip: undefined,
    tripSteps: [],
    selectedMarkers: [],
    isLoading: true,
    error: undefined
  });

  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<MapMarker[]>([]);
  const AMapRef = useRef<any>(null);

  const initializeMap = useCallback(async () => {
    try {
      setMapState(prev => ({ ...prev, isLoading: true, error: undefined }));

      await amapService.initialize();
      AMapRef.current = amapService.getAMap();

      const container = document.getElementById(containerId);
      if (!container) {
        throw new Error(`地图容器 "${containerId}" 未找到`);
      }

      const map = amapService.createMap(container, config.center, config.zoom);
      mapInstanceRef.current = map;

      map.on('zoomend', () => {
        const center = map.getCenter();
        const zoom = map.getZoom();
        setMapState(prev => ({
          ...prev,
          center: { lat: center.getLat(), lng: center.getLng() },
          zoom
        }));
      });

      map.on('moveend', () => {
        const center = map.getCenter();
        setMapState(prev => ({
          ...prev,
          center: { lat: center.getLat(), lng: center.getLng() }
        }));
      });

      setMapState(prev => ({
        ...prev,
        isLoading: false,
        error: undefined
      }));

    } catch (error) {
      console.error('地图初始化失败:', error);
      setMapState(prev => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : '地图加载失败'
      }));
    }
  }, [containerId, config]);

  const addMarker = useCallback((marker: MapMarker) => {
    if (!mapInstanceRef.current || !AMapRef.current) return;

    const amapMarker = new AMapRef.current.Marker({
      position: [marker.position.lng, marker.position.lat],
      title: marker.title,
    });

    if (marker.content) {
      const infoWindow = new AMapRef.current.InfoWindow({
        content: marker.content,
      });
      amapMarker.on('click', () => {
        infoWindow.open(mapInstanceRef.current, [marker.position.lng, marker.position.lat]);
      });
    }

    amapMarker.setMap(mapInstanceRef.current);
    markersRef.current.push(marker);

    mapInstanceRef.current.setCenter([marker.position.lng, marker.position.lat]);
    mapInstanceRef.current.setZoom(15);

    setMapState(prev => ({
      ...prev,
      markers: [...prev.markers, marker]
    }));
  }, []);

  const removeMarker = useCallback((markerId: string) => {
    const markerIndex = markersRef.current.findIndex(m => m.id === markerId);
    if (markerIndex === -1) return;
    markersRef.current.splice(markerIndex, 1);
    setMapState(prev => ({
      ...prev,
      markers: prev.markers.filter(m => m.id !== markerId)
    }));
  }, []);

  const clearMarkers = useCallback(() => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.clearMap();
    markersRef.current = [];
    setMapState(prev => ({ ...prev, markers: [] }));
  }, []);

  const setCenter = useCallback((center: Point, zoom?: number) => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.setCenter([center.lng, center.lat]);
    if (zoom !== undefined) {
      mapInstanceRef.current.setZoom(zoom);
    }
    setMapState(prev => ({
      ...prev,
      center,
      zoom: zoom ?? prev.zoom
    }));
  }, []);

  const setZoom = useCallback((zoom: number) => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.setZoom(zoom);
    setMapState(prev => ({ ...prev, zoom }));
  }, []);

  const getMapInstance = useCallback(() => mapInstanceRef.current, []);

  const destroyMap = useCallback(() => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.destroy();
      mapInstanceRef.current = null;
    }
    markersRef.current = [];
    setMapState({
      center: config.center,
      zoom: config.zoom,
      markers: [],
      routes: [],
      currentTrip: undefined,
      tripSteps: [],
      selectedMarkers: [],
      isLoading: false,
      error: undefined
    });
  }, [config]);

  useEffect(() => {
    initializeMap();
    return () => destroyMap();
  }, [initializeMap, destroyMap]);

  const createTrip = useCallback((tripInfo: Omit<TripInfo, 'id'>) => {
    const trip: TripInfo = {
      ...tripInfo,
      id: `trip_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };
    setMapState(prev => ({ ...prev, currentTrip: trip, tripSteps: [] }));
    return trip;
  }, []);

  const addTripStep = useCallback((step: Omit<TripStep, 'id'>) => {
    const newStep: TripStep = {
      ...step,
      id: `step_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };
    setMapState(prev => ({ ...prev, tripSteps: [...prev.tripSteps, newStep] }));
    addMarker({
      id: newStep.poi.id,
      position: newStep.poi.location,
      title: newStep.poi.name,
      content: `
        <div style="padding: 8px;">
          <h4>${newStep.poi.name}</h4>
          <p>${newStep.poi.address}</p>
          <p>步骤 ${newStep.order}</p>
          ${newStep.notes ? `<p>备注: ${newStep.notes}</p>` : ''}
        </div>
      `,
      poi: newStep.poi
    });
    return newStep;
  }, [addMarker]);

  const displayTrip = useCallback((trip: TripInfo) => {
    setMapState(prev => ({ ...prev, currentTrip: trip, tripSteps: [] }));
    clearMarkers();
    trip.waypoints.forEach((poi, index) => {
      addMarker({
        id: poi.id,
        position: poi.location,
        title: poi.name,
        content: `
          <div style="padding: 8px;">
            <h4>${poi.name}</h4>
            <p>${poi.address}</p>
            <p>第 ${index + 1} 站</p>
          </div>
        `,
        poi: poi
      });
    });
  }, [addMarker, clearMarkers]);

  const clearTrip = useCallback(() => {
    setMapState(prev => ({ ...prev, currentTrip: undefined, tripSteps: [] }));
    clearMarkers();
  }, [clearMarkers]);

  const addMarkerToSelection = useCallback((marker: Omit<MarkerSelection, 'selected'>) => {
    setMapState(prev => {
      if (prev.selectedMarkers.some(m => m.id === marker.id)) return prev;
      return { ...prev, selectedMarkers: [...prev.selectedMarkers, { ...marker, selected: false }] };
    });
  }, []);

  const toggleMarkerSelection = useCallback((markerId: string) => {
    setMapState(prev => ({
      ...prev,
      selectedMarkers: prev.selectedMarkers.map(m =>
        m.id === markerId ? { ...m, selected: !m.selected } : m
      )
    }));
  }, []);

  const clearMarkerSelection = useCallback(() => {
    setMapState(prev => ({
      ...prev,
      selectedMarkers: prev.selectedMarkers.map(m => ({ ...m, selected: false }))
    }));
  }, []);

  const getSelectedMarkers = useCallback(() => {
    return mapState.selectedMarkers.filter(m => m.selected);
  }, [mapState.selectedMarkers]);

  return {
    mapState,
    addMarker,
    removeMarker,
    clearMarkers,
    setCenter,
    setZoom,
    getMapInstance,
    destroyMap,
    createTrip,
    addTripStep,
    displayTrip,
    clearTrip,
    addMarkerToSelection,
    toggleMarkerSelection,
    clearMarkerSelection,
    getSelectedMarkers
  };
}
