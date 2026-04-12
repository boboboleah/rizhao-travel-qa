/**
 * 日照市旅游景点智能问答页面
 * 集成：RAG+LLM 问答、语音输入、地图导航、本地会话持久化、日照天气
 */

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  Typography,
  Input,
  Button,
  Space,
  message,
  Spin,
  Alert,
  Card,
  List,
  Divider,
  AutoComplete,
  Select,
  InputNumber,
  Popconfirm,
} from 'antd';
import {
  SendOutlined,
  RobotOutlined,
  EnvironmentOutlined,
  PlusOutlined,
  CloudOutlined,
  HistoryOutlined,
  DeleteOutlined,
  CarOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../../store/auth.store';
import MarkdownRenderer from '../../components/common/MarkdownRenderer';
import { MapContainer } from '../../modules/map';
import { VoiceButton } from '../../modules/voice';
import type { MapConfig, MapMarker, RouteInfo, Point } from '../../modules/map';
import { ApiService } from '../../services/api.service';
import { BRAND_LOGO_URL } from '../../config/brand';

const { Text } = Typography;
const { TextArea } = Input;

const SIDEBAR_WIDTH = 280;
const RIZHAO_ADCODE = '371100';
const RIZHAO_CENTER: Point = { lat: 35.4164, lng: 119.5266 };
const RIZHAO_CITY = '日照市';

type TipPick = { name: string; location?: Point | null };

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  isStreaming?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  updatedAt: number;
  messages: Omit<ChatMessage, 'isStreaming'>[];
}

interface WeatherData {
  city: string;
  weather: string;
  temperature: string;
  wind_direction: string;
  wind_power: string;
  humidity: string;
  report_time: string;
}

function storageKey(userId: string) {
  return `scenic_qa_sessions_v1_${userId}`;
}

function loadSessions(userId: string): ChatSession[] {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function saveSessions(userId: string, sessions: ChatSession[]) {
  localStorage.setItem(storageKey(userId), JSON.stringify(sessions));
}

function messagesToPersistable(msgs: ChatMessage[]): ChatSession['messages'] {
  return msgs
    .filter((m) => !m.isStreaming && (m.role !== 'assistant' || m.content.trim() !== ''))
    .map(({ id, role, content, timestamp }) => ({ id, role, content, timestamp }));
}

function sessionTitleFromMessages(msgs: ChatMessage[]): string {
  const firstUser = msgs.find((m) => m.role === 'user' && m.content.trim());
  if (!firstUser) return '新对话';
  const t = firstUser.content.trim();
  return t.length > 22 ? `${t.slice(0, 22)}…` : t;
}

// 日照市主要景点关键词，用于从问题中提取并在地图上定位
const SCENIC_KEYWORDS = [
  '日照海滨国家森林公园', '海滨国家森林公园', '万平口海滨风景区', '万平口海滨',
  '万平口',
  '\u9f99\u95e8\u5cea\u98ce\u666f\u533a',
  '\u9f99\u95e8\u5cea',
  '灯塔',
  '海滨森林公园',
  '森林公园',
  '太公岛',
  '牡蛎公园',
  '潮汐塔',
  '金沙滩',
  '日照灯塔',
];

function extractMapKeyword(question: string): string | null {
  const q = question.trim();
  if (!q) return null;
  const fromList = SCENIC_KEYWORDS.find((k) => q.includes(k));
  if (fromList) return fromList;
  if (q.length >= 2 && q.length <= 28) {
    if (!/[？?。！!；;，,]/.test(q)) return q;
    const first = q.split(/[？?。！!；;，,]/)[0]?.trim() ?? '';
    if (first.length >= 2 && first.length <= 28) return first;
  }
  return null;
}

const ScenicSpotQA = () => {
  const { accessToken, user } = useAuthStore();
  const userId = user?.id ?? '';

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  const [mapMarkers, setMapMarkers] = useState<MapMarker[]>([]);
  const [mapRoutes, setMapRoutes] = useState<RouteInfo[]>([]);
  const [routeMode, setRouteMode] = useState<'driving' | 'walking' | 'bicycling' | 'transit'>('driving');
  const [routeOriginInput, setRouteOriginInput] = useState('');
  const [routeDestInput, setRouteDestInput] = useState('');
  const [routeOriginPt, setRouteOriginPt] = useState<Point | null>(null);
  const [routeDestPt, setRouteDestPt] = useState<Point | null>(null);
  const [routeOriginOptions, setRouteOriginOptions] = useState<{ value: string; label: string }[]>([]);
  const [routeDestOptions, setRouteDestOptions] = useState<{ value: string; label: string }[]>([]);
  const [nearbyKeywords, setNearbyKeywords] = useState('');
  const [nearbyRadius, setNearbyRadius] = useState(3000);
  const [routePlanning, setRoutePlanning] = useState(false);
  const [nearbyLoading, setNearbyLoading] = useState(false);

  const routeOriginTipsRef = useRef<Record<string, TipPick>>({});
  const routeDestTipsRef = useRef<Record<string, TipPick>>({});
  const debounceRoRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debounceRdRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const focusToPointRef = useRef<((point: { lat: number; lng: number }, zoom?: number) => void) | null>(null);
  const mapConfig: MapConfig = useMemo(
    () => ({
      center: { ...RIZHAO_CENTER },
      zoom: 12,
      enableScrollWheelZoom: true,
      enableDragging: true,
      enableDoubleClickZoom: true,
      enableKeyboard: true,
      enableInertialDragging: true,
      enableContinuousZoom: true,
      enablePinchToZoom: true,
    }),
    []
  );

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // 初始化 / 切换用户：加载本地会话
  useEffect(() => {
    if (!userId) return;
    const list = loadSessions(userId);
    if (list.length === 0) {
      const sid = `sess_${Date.now()}`;
      const initial: ChatSession[] = [
        { id: sid, title: '新对话', updatedAt: Date.now(), messages: [] },
      ];
      saveSessions(userId, initial);
      setSessions(initial);
      setActiveSessionId(sid);
      setMessages([]);
      return;
    }
    const sorted = [...list].sort((a, b) => b.updatedAt - a.updatedAt);
    setSessions(sorted);
    const first = sorted[0];
    setActiveSessionId(first.id);
    setMessages(
      first.messages.map((m) => ({
        ...m,
      }))
    );
  }, [userId]);

  // 无流式生成时，将会话写回 localStorage
  useEffect(() => {
    if (!userId || !activeSessionId) return;
    if (messages.some((m) => m.isStreaming)) return;

    const persistable = messagesToPersistable(messages);
    const title = sessionTitleFromMessages(messages);
    setSessions((prev) => {
      const others = prev.filter((s) => s.id !== activeSessionId);
      const updated: ChatSession = {
        id: activeSessionId,
        title: title || '新对话',
        updatedAt: Date.now(),
        messages: persistable,
      };
      const next = [updated, ...others].sort((a, b) => b.updatedAt - a.updatedAt);
      saveSessions(userId, next);
      return next;
    });
  }, [messages, userId, activeSessionId]);

  const fetchWeather = useCallback(async () => {
    setWeatherLoading(true);
    try {
      const res = await ApiService.get<{
        success?: boolean;
        data?: WeatherData;
      }>(`/map/weather?city=${RIZHAO_ADCODE}`);
      if (res?.success && res.data) {
        setWeather(res.data);
      }
    } catch {
      /* 静默失败，卡片内展示不可用 */
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeather();
    const t = window.setInterval(fetchWeather, 10 * 60 * 1000);
    return () => window.clearInterval(t);
  }, [fetchWeather]);

  const flushMessagesIntoSessions = useCallback(
    (sessionId: string, msgs: ChatMessage[]) => {
      if (!userId) return;
      const persistable = messagesToPersistable(msgs);
      const title = sessionTitleFromMessages(msgs);
      setSessions((prev) => {
        const others = prev.filter((s) => s.id !== sessionId);
        const updated: ChatSession = {
          id: sessionId,
          title: title || '新对话',
          updatedAt: Date.now(),
          messages: persistable,
        };
        const next = [updated, ...others].sort((a, b) => b.updatedAt - a.updatedAt);
        saveSessions(userId, next);
        return next;
      });
    },
    [userId]
  );

  const handleNewSession = useCallback(() => {
    if (!userId) return;
    if (activeSessionId && messages.some((m) => m.isStreaming)) {
      message.warning('请等待当前回复完成');
      return;
    }
    if (activeSessionId) {
      flushMessagesIntoSessions(activeSessionId, messages);
    }
    const sid = `sess_${Date.now()}`;
    const empty: ChatSession = { id: sid, title: '新对话', updatedAt: Date.now(), messages: [] };
    setSessions((prev) => {
      const next = [empty, ...prev].sort((a, b) => b.updatedAt - a.updatedAt);
      saveSessions(userId, next);
      return next;
    });
    setActiveSessionId(sid);
    setMessages([]);
    setError(null);
  }, [userId, activeSessionId, messages, flushMessagesIntoSessions]);

  const handleSelectSession = useCallback(
    (sessionId: string) => {
      if (sessionId === activeSessionId) return;
      if (messages.some((m) => m.isStreaming)) {
        message.warning('请等待当前回复完成再切换');
        return;
      }
      if (!userId || !activeSessionId) return;

      const persistable = messagesToPersistable(messages);
      const title = sessionTitleFromMessages(messages);
      const list = loadSessions(userId);
      const others = list.filter((s) => s.id !== activeSessionId);
      const updated: ChatSession = {
        id: activeSessionId,
        title: title || '新对话',
        updatedAt: Date.now(),
        messages: persistable,
      };
      const merged = [updated, ...others].sort((a, b) => b.updatedAt - a.updatedAt);
      saveSessions(userId, merged);
      setSessions(merged);

      const target = merged.find((x) => x.id === sessionId);
      setActiveSessionId(sessionId);
      setMessages((target?.messages ?? []).map((m) => ({ ...m })));
      setError(null);
    },
    [activeSessionId, messages, userId]
  );

  const resolveAddressToPoint = useCallback(async (text: string): Promise<Point | null> => {
    const t = text.trim();
    if (!t) return null;
    try {
      const res = await ApiService.post<{ lat?: number; lng?: number; error?: string }>('/map/geocode', {
        address: t,
        city: RIZHAO_CITY,
      });
      if (res?.lat != null && res?.lng != null) {
        return { lat: res.lat, lng: res.lng };
      }
      message.warning(res?.error || '无法解析地址坐标');
    } catch {
      message.error('地理编码失败');
    }
    return null;
  }, []);

  const fetchInputTipOptions = useCallback(async (q: string, which: 'routeOrigin' | 'routeDest') => {
    const kw = q.trim();
    if (!kw) {
      if (which === 'routeOrigin') setRouteOriginOptions([]);
      else setRouteDestOptions([]);
      return;
    }
    try {
      const res = await ApiService.get<{
        success?: boolean;
        data?: { tips: { id?: string; name?: string; address?: string; location?: Point | null }[] };
      }>(`/map/inputtips?keywords=${encodeURIComponent(kw)}&city=${encodeURIComponent(RIZHAO_CITY)}`);
      const tips = res?.data?.tips ?? [];
      const map: Record<string, TipPick> = {};
      const opts = tips.map((t, i) => {
        const key = `tip_${which}_${i}_${t.id || ''}`;
        map[key] = { name: t.name || '', location: t.location || null };
        return {
          value: key,
          label: `${t.name || ''}${t.address ? ` · ${t.address}` : ''}`,
        };
      });
      if (which === 'routeOrigin') {
        routeOriginTipsRef.current = map;
        setRouteOriginOptions(opts);
      } else {
        routeDestTipsRef.current = map;
        setRouteDestOptions(opts);
      }
    } catch {
      if (which === 'routeOrigin') setRouteOriginOptions([]);
      else setRouteDestOptions([]);
    }
  }, []);

  const scheduleTips = useCallback(
    (q: string, which: 'routeOrigin' | 'routeDest') => {
      const ref = which === 'routeOrigin' ? debounceRoRef : debounceRdRef;
      if (ref.current) clearTimeout(ref.current);
      ref.current = setTimeout(() => {
        ref.current = null;
        void fetchInputTipOptions(q, which);
      }, 320);
    },
    [fetchInputTipOptions]
  );

  const handlePlanRoute = useCallback(async () => {
    if (!routeOriginInput.trim() || !routeDestInput.trim()) {
      message.warning('请填写起点和终点');
      return;
    }
    setRoutePlanning(true);
    try {
      let o = routeOriginPt;
      let d = routeDestPt;
      if (!o) o = await resolveAddressToPoint(routeOriginInput);
      if (!d) d = await resolveAddressToPoint(routeDestInput);
      if (!o || !d) {
        message.error('起点或终点无法定位，请从下拉中选择带坐标的结果或换更具体的名称');
        return;
      }
      const res = await ApiService.post<{
        success?: boolean;
        error?: string;
        data?: RouteInfo & { origin?: Point; destination?: Point; overview_polyline?: string };
      }>('/map/route', {
        origin: o,
        destination: d,
        mode: routeMode,
        transit_city: RIZHAO_CITY,
      });
      if (!res?.success || !res.data) {
        message.error(res?.error || '路线规划失败');
        return;
      }
      const raw = res.data as RouteInfo & {
        overview_polyline?: string;
        origin?: Point;
        destination?: Point;
      };
      const routeForMap: RouteInfo = {
        distance: raw.distance,
        duration: raw.duration,
        overview_polyline: raw.overview_polyline,
        bounds: raw.bounds,
        steps: Array.isArray(raw.steps) ? (raw.steps as RouteInfo['steps']) : [],
      };
      setMapRoutes([routeForMap]);
      const km = (raw.distance / 1000).toFixed(1);
      const min = Math.round(raw.duration / 60);
      message.success(`路线已显示：约 ${km} km，预计 ${min} 分钟`);
      if (focusToPointRef.current) {
        focusToPointRef.current({ lat: (o.lat + d.lat) / 2, lng: (o.lng + d.lng) / 2 }, 12);
      }
    } finally {
      setRoutePlanning(false);
    }
  }, [
    routeOriginInput,
    routeDestInput,
    routeOriginPt,
    routeDestPt,
    routeMode,
    resolveAddressToPoint,
  ]);

  const handleClearRoutes = useCallback(() => {
    setMapRoutes([]);
    message.info('已清除路线');
  }, []);

  const nearbySearchCenter = useCallback((): Point => {
    const m = mapMarkers[0];
    if (m?.position?.lat != null && m?.position?.lng != null) {
      return { lat: m.position.lat, lng: m.position.lng };
    }
    return { ...RIZHAO_CENTER };
  }, [mapMarkers]);

  const handleNearbySearch = useCallback(async () => {
    setNearbyLoading(true);
    try {
      const center = nearbySearchCenter();
      const res = await ApiService.post<{ success?: boolean; error?: string; data?: { pois: any[] } }>(
        '/map/poi/nearby',
        {
          location: center,
          keywords: nearbyKeywords.trim(),
          types: '',
          radius: nearbyRadius,
          limit: 25,
        }
      );
      const pois = res?.data?.pois;
      if (res?.success === false && res?.error) {
        message.error(res.error);
        return;
      }
      if (res?.success && pois?.length) {
        const newMarkers: MapMarker[] = pois.map((poi: any) => ({
          id: `near_${poi.id || `${Date.now()}_${Math.random()}`}`,
          position: poi.location || { ...RIZHAO_CENTER },
          title: poi.name,
          content: `
            <div style="padding: 8px;">
              <h4 style="margin: 0 0 4px 0; font-size: 14px;">${poi.name}</h4>
              <p style="margin: 0; font-size: 12px; color: #666;">${poi.address || ''}</p>
            </div>
          `,
          poi: {
            id: poi.id,
            name: poi.name,
            address: poi.address,
            location: poi.location,
            category: 'attraction',
          },
        }));
        setMapMarkers((prev) => {
          const filtered = prev.filter((x) => !x.id?.toString().startsWith('near_'));
          return [...filtered, ...newMarkers];
        });
        const firstLoc = pois[0]?.location;
        if (firstLoc?.lat != null && firstLoc?.lng != null && focusToPointRef.current) {
          focusToPointRef.current({ lat: firstLoc.lat, lng: firstLoc.lng }, 14);
        }
        message.success(`周边找到 ${pois.length} 个结果`);
      } else {
        message.info('周边暂无结果，可换关键词或扩大半径');
      }
    } catch (e: any) {
      message.error(e?.response?.data?.detail || '周边搜索失败');
    } finally {
      setNearbyLoading(false);
    }
  }, [nearbyKeywords, nearbyRadius, nearbySearchCenter]);

  const handleDeleteSession = useCallback(
    (sessionId: string) => {
      if (!userId) return;
      if (sessionId === activeSessionId && messages.some((m) => m.isStreaming)) {
        message.warning('请等待当前回复完成后再删除');
        return;
      }
      let list: ChatSession[];
      if (sessionId === activeSessionId) {
        list = loadSessions(userId).filter((s) => s.id !== sessionId);
      } else {
        if (activeSessionId) {
          flushMessagesIntoSessions(activeSessionId, messages);
        }
        list = loadSessions(userId).filter((s) => s.id !== sessionId);
      }
      if (list.length === 0) {
        const sid = `sess_${Date.now()}`;
        const fresh: ChatSession[] = [{ id: sid, title: '新对话', updatedAt: Date.now(), messages: [] }];
        saveSessions(userId, fresh);
        setSessions(fresh);
        setActiveSessionId(sid);
        setMessages([]);
        setError(null);
        message.success('已删除，已新建空白对话');
        return;
      }
      saveSessions(userId, list);
      const sorted = [...list].sort((a, b) => b.updatedAt - a.updatedAt);
      setSessions(sorted);
      if (sessionId === activeSessionId) {
        const next = sorted[0];
        setActiveSessionId(next.id);
        setMessages(next.messages.map((m) => ({ ...m })));
        setError(null);
      }
      message.success('已删除该会话');
    },
    [userId, activeSessionId, messages, flushMessagesIntoSessions]
  );

  const searchAndShowOnMap = useCallback(async (question: string) => {
    const keyword = extractMapKeyword(question);
    if (!keyword) return;

    try {
      const result = await ApiService.post<{ success?: boolean; error?: string; data?: { pois: any[] } }>(
        '/map/poi/search',
        {
          keyword: `日照市 ${keyword}`,
          city: '日照市',
          category: 'attraction',
          scenic_keyword: keyword,
        }
      );

      const pois = result?.data?.pois;
      if (result?.success === false && result?.error) {
        message.error(result.error || '景点定位失败');
        return;
      }
      if (result?.success && pois?.length) {
        const newMarkers: MapMarker[] = pois.map((poi: any) => ({
          id: poi.id || `poi_${Date.now()}_${Math.random()}`,
          position: poi.location || { lat: 35.4164, lng: 119.5266 },
          title: poi.name,
          content: `
            <div style="padding: 8px;">
              <h4 style="margin: 0 0 4px 0; font-size: 14px;">${poi.name}</h4>
              <p style="margin: 0; font-size: 12px; color: #666;">${poi.address || ''}</p>
            </div>
          `,
          poi: {
            id: poi.id,
            name: poi.name,
            address: poi.address,
            location: poi.location,
            category: 'attraction',
          },
        }));
        setMapMarkers((prev) => {
          const filtered = prev.filter((m) => !newMarkers.some((nm) => nm.id === m.id));
          return [...filtered, ...newMarkers];
        });
        const firstLoc = pois[0]?.location;
        if (firstLoc?.lat != null && firstLoc?.lng != null && focusToPointRef.current) {
          focusToPointRef.current({ lat: firstLoc.lat, lng: firstLoc.lng }, 16);
        }
        message.success(`已在地图上定位：${keyword}`);
      } else if (!pois?.length) {
        message.info(`未找到「${keyword}」相关景点`);
      }
    } catch (e: any) {
      console.warn('地图POI搜索失败:', e);
      const status = e?.response?.status;
      const detail = e?.response?.data?.detail;
      let msg = '景点定位失败，请检查网络或稍后重试';
      if (status === 401) msg = '请先登录后再使用地图定位';
      else if (status === 500 && detail) msg = `服务异常: ${typeof detail === 'string' ? detail : detail}`;
      else if (e?.message) msg = e.message;
      message.error(msg);
    }
  }, []);

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading || !activeSessionId) return;

    const userMessage: ChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: inputValue.trim(),
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMessage]);
    const question = inputValue.trim();
    setInputValue('');
    setIsLoading(true);
    setError(null);

    const assistantMsgId = `assistant_${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
        isStreaming: true,
      },
    ]);

    searchAndShowOnMap(question);

    try {
      const apiUrl = import.meta.env.VITE_API_BASE_URL
        ? `${import.meta.env.VITE_API_BASE_URL}/api/v1/chat/rag/stream`
        : '/api/v1/chat/rag/stream';

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ message: question }),
      });

      if (!response.ok) {
        throw new Error(`请求失败: ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('无法读取响应流');

      const decoder = new TextDecoder();
      let buffer = '';
      let fullContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim();
            if (data === '[DONE]') continue;

            try {
              const parsed = JSON.parse(data);
              if (parsed.type === 'chunk' && parsed.content) {
                fullContent += parsed.content;
                setMessages((prev) =>
                  prev.map((msg) => (msg.id === assistantMsgId ? { ...msg, content: fullContent } : msg))
                );
              } else if (parsed.type === 'done') {
                setMessages((prev) =>
                  prev.map((msg) => (msg.id === assistantMsgId ? { ...msg, isStreaming: false } : msg))
                );
              }
            } catch {
              // 忽略解析错误
            }
          }
        }
      }

      setMessages((prev) =>
        prev.map((msg) => (msg.id === assistantMsgId ? { ...msg, isStreaming: false } : msg))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '问答失败');
      message.error('问答失败，请稍后重试');
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantMsgId
            ? { ...msg, content: '抱歉，回答生成失败，请重试。', isStreaming: false }
            : msg
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleVoiceResult = useCallback((text: string) => {
    if (text?.trim()) {
      setInputValue(text);
    }
  }, []);

  const quickHints = [
    '万平口门票多少钱？',
    '灯塔风景区怎么去？',
    '日照海滨森林公园开放时间',
    '日照有哪些好玩的海边景点？',
  ];

  const sortedSessions = useMemo(
    () => [...sessions].sort((a, b) => b.updatedAt - a.updatedAt),
    [sessions]
  );

  return (
    <div
      style={{
        display: 'flex',
        height: 'calc(100vh - 64px - 48px)',
        overflow: 'hidden',
        background: '#f5f7fa',
      }}
    >
      {/* 最左侧：天气 + 历史会话 */}
      <aside
        style={{
          width: SIDEBAR_WIDTH,
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          background: '#fff',
          borderRight: '1px solid #e8e8e8',
          height: '100%',
        }}
      >
        <Card
          size="small"
          title={
            <Space size={6}>
              <CloudOutlined style={{ color: '#1890ff' }} />
              <span>当前天气</span>
            </Space>
          }
          style={{ margin: 10, flexShrink: 0 }}
          styles={{ body: { paddingTop: 8 } }}
        >
          {weatherLoading && !weather ? (
            <Spin size="small" />
          ) : weather ? (
            <div>
              <Text strong style={{ fontSize: 16 }}>
                {weather.city || '日照市'}
              </Text>
              <div style={{ marginTop: 8 }}>
                <Text style={{ fontSize: 22, fontWeight: 600 }}>{weather.temperature}°C</Text>
                <Text type="secondary" style={{ marginLeft: 8 }}>
                  {weather.weather}
                </Text>
              </div>
              <div style={{ marginTop: 6, fontSize: 12, color: '#666' }}>
                {weather.wind_direction}风 {weather.wind_power} · 湿度 {weather.humidity}%
              </div>
              {weather.report_time && (
                <div style={{ marginTop: 4, fontSize: 11, color: '#999' }}>更新：{weather.report_time}</div>
              )}
            </div>
          ) : (
            <Text type="secondary">暂时无法获取天气</Text>
          )}
        </Card>

        <Divider style={{ margin: '0 10px' }} />

        <div style={{ padding: '0 10px 8px', flexShrink: 0 }}>
          <Button type="primary" icon={<PlusOutlined />} block onClick={handleNewSession}>
            新对话
          </Button>
        </div>

        <Card
          size="small"
          title={
            <Space size={6}>
              <CarOutlined style={{ color: '#667eea' }} />
              <span>路径规划</span>
            </Space>
          }
          style={{ margin: '0 10px 10px', flexShrink: 0 }}
          styles={{ body: { paddingTop: 8 } }}
        >
          <Space direction="vertical" style={{ width: '100%' }} size={8}>
            <AutoComplete
              options={routeOriginOptions}
              value={routeOriginInput}
              onChange={(v) => {
                setRouteOriginInput(String(v));
                setRouteOriginPt(null);
                scheduleTips(String(v), 'routeOrigin');
              }}
              onSelect={(key) => {
                const t = routeOriginTipsRef.current[key];
                if (t) {
                  setRouteOriginInput(t.name);
                  setRouteOriginPt(t.location || null);
                }
              }}
              filterOption={false}
              style={{ width: '100%' }}
            >
              <Input size="small" placeholder="起点（支持输入提示）" allowClear />
            </AutoComplete>
            <AutoComplete
              options={routeDestOptions}
              value={routeDestInput}
              onChange={(v) => {
                setRouteDestInput(String(v));
                setRouteDestPt(null);
                scheduleTips(String(v), 'routeDest');
              }}
              onSelect={(key) => {
                const t = routeDestTipsRef.current[key];
                if (t) {
                  setRouteDestInput(t.name);
                  setRouteDestPt(t.location || null);
                }
              }}
              filterOption={false}
              style={{ width: '100%' }}
            >
              <Input size="small" placeholder="终点（支持输入提示）" allowClear />
            </AutoComplete>
            <Select
              size="small"
              value={routeMode}
              onChange={(v) => setRouteMode(v)}
              style={{ width: '100%' }}
              options={[
                { value: 'driving', label: '驾车' },
                { value: 'walking', label: '步行' },
                { value: 'bicycling', label: '骑行' },
                { value: 'transit', label: '公交' },
              ]}
            />
            <Space wrap>
              <Button type="primary" size="small" loading={routePlanning} onClick={() => void handlePlanRoute()}>
                规划路线
              </Button>
              <Button size="small" onClick={handleClearRoutes} disabled={mapRoutes.length === 0}>
                清除路线
              </Button>
            </Space>
          </Space>
        </Card>

        <Card
          size="small"
          title={
            <Space size={6}>
              <SearchOutlined style={{ color: '#764ba2' }} />
              <span>周边搜索</span>
            </Space>
          }
          style={{ margin: '0 10px 10px', flexShrink: 0 }}
          styles={{ body: { paddingTop: 8 } }}
        >
          <Space direction="vertical" style={{ width: '100%' }} size={8}>
            <Text type="secondary" style={{ fontSize: 11 }}>
              以地图上最近一次景点结果或日照市中心为圆心
            </Text>
            <Input
              size="small"
              placeholder="关键词（如停车场、厕所）"
              value={nearbyKeywords}
              onChange={(e) => setNearbyKeywords(e.target.value)}
              allowClear
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                半径(米)
              </Text>
              <InputNumber
                size="small"
                min={500}
                max={10000}
                step={500}
                value={nearbyRadius}
                onChange={(v) => setNearbyRadius(typeof v === 'number' ? v : 3000)}
                style={{ flex: 1 }}
              />
            </div>
            <Button
              type="default"
              size="small"
              block
              loading={nearbyLoading}
              onClick={() => void handleNearbySearch()}
            >
              搜索周边
            </Button>
          </Space>
        </Card>

        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            padding: '0 10px 10px',
          }}
        >
          <Space size={6} style={{ marginBottom: 8, paddingLeft: 4 }}>
            <HistoryOutlined style={{ color: '#764ba2' }} />
            <Text strong>对话记录</Text>
          </Space>
          <List
            size="small"
            style={{ flex: 1, overflowY: 'auto', border: '1px solid #f0f0f0', borderRadius: 8 }}
            dataSource={sortedSessions}
            locale={{ emptyText: '暂无记录' }}
            renderItem={(item) => (
              <List.Item
                onClick={() => handleSelectSession(item.id)}
                actions={[
                  <Popconfirm
                    key="del"
                    title="删除此会话？"
                    okText="删除"
                    cancelText="取消"
                    onConfirm={() => handleDeleteSession(item.id)}
                  >
                    <Button
                      type="text"
                      danger
                      size="small"
                      icon={<DeleteOutlined />}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </Popconfirm>,
                ]}
                style={{
                  cursor: 'pointer',
                  padding: '10px 12px',
                  background: item.id === activeSessionId ? 'rgba(102, 126, 234, 0.12)' : undefined,
                  borderBottom: '1px solid #f5f5f5',
                }}
              >
                <List.Item.Meta
                  title={
                    <Text ellipsis style={{ maxWidth: SIDEBAR_WIDTH - 80, fontSize: 13 }}>
                      {item.title}
                    </Text>
                  }
                  description={
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      {new Date(item.updatedAt).toLocaleString()}
                    </Text>
                  }
                />
              </List.Item>
            )}
          />
        </div>
      </aside>

      {/* 中间：问答区域 */}
      <div
        style={{
          flex: '1 1 0',
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          background: 'white',
          borderRight: '1px solid #e8e8e8',
          boxShadow: '2px 0 8px rgba(0,0,0,0.06)',
        }}
      >
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid #f0f0f0',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: 'white',
          }}
        >
          <Space align="center">
            <img src={BRAND_LOGO_URL} alt="" width={40} height={40} aria-hidden style={{ display: 'block' }} />
            <RobotOutlined style={{ fontSize: '24px' }} />
            <div>
              <Text strong style={{ fontSize: '18px', color: 'white' }}>
                我是海宝
              </Text>
              <div style={{ fontSize: '13px', opacity: 0.9 }}>
                基于 RAG + LLM，为您解答日照旅游相关问题
              </div>
            </div>
          </Space>
        </div>

        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '20px 24px',
            background: 'linear-gradient(180deg, #ffffff 0%, #f8f9fa 100%)',
          }}
        >
          {messages.length === 0 && (
            <div style={{ textAlign: 'center', padding: '48px 0' }}>
              <RobotOutlined style={{ fontSize: '64px', color: '#667eea', marginBottom: '24px' }} />
              <Text type="secondary" style={{ fontSize: '16px', display: 'block', marginBottom: '16px' }}>
                您好！我是海宝，请问您想了解什么？
              </Text>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
                {quickHints.map((hint) => (
                  <Button key={hint} size="small" onClick={() => setInputValue(hint)} style={{ borderRadius: '16px' }}>
                    {hint}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              style={{
                display: 'flex',
                justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                marginBottom: '16px',
              }}
            >
              <div
                style={{
                  maxWidth: '85%',
                  background: msg.role === 'user' ? '#667eea' : '#f0f0f0',
                  color: msg.role === 'user' ? 'white' : '#333',
                  padding: '12px 16px',
                  borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
                }}
              >
                {msg.role === 'user' ? (
                  msg.content
                ) : (
                  <>
                    <MarkdownRenderer content={msg.content || '思考中...'} className="markdown-content" />
                    {msg.isStreaming && <Spin size="small" style={{ marginLeft: '8px' }} />}
                  </>
                )}
              </div>
            </div>
          ))}

          {error && (
            <Alert message="错误" description={error} type="error" showIcon style={{ marginBottom: '16px' }} />
          )}

          <div ref={messagesEndRef} />
        </div>

        <div
          style={{
            padding: '16px 24px',
            borderTop: '1px solid #f0f0f0',
            background: 'white',
          }}
        >
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', flex: 1, minWidth: 0 }}>
            <TextArea
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="输入您关于日照旅游的问题，如：万平口门票多少钱？"
              autoSize={{ minRows: 1, maxRows: 4 }}
              style={{ flex: 1, minWidth: 0, resize: 'none' }}
              disabled={isLoading}
            />
            <VoiceButton onResult={handleVoiceResult} disabled={isLoading} size="middle" type="default" />
            <Button
              type="primary"
              icon={<SendOutlined />}
              onClick={handleSendMessage}
              loading={isLoading}
              disabled={!inputValue.trim()}
              style={{
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                border: 'none',
              }}
            >
              发送
            </Button>
          </div>
        </div>
      </div>

      {/* 右侧：地图 */}
      <div style={{ flex: '1 1 0', minWidth: 0, position: 'relative' }}>
        <div
          style={{
            position: 'absolute',
            top: '12px',
            left: '12px',
            zIndex: 10,
            background: 'white',
            padding: '8px 12px',
            borderRadius: '8px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
          }}
        >
          <Space>
            <EnvironmentOutlined style={{ color: '#667eea' }} />
            <Text type="secondary">提问景点可自动定位；左侧可进行路径规划与周边搜索</Text>
          </Space>
        </div>
        <MapContainer
          containerId="scenic-qa-map"
          config={mapConfig}
          markers={mapMarkers}
          routes={mapRoutes}
          onMapReady={(focusToPoint) => {
            focusToPointRef.current = focusToPoint;
          }}
          style={{ height: '100%', width: '100%' }}
        />
      </div>
    </div>
  );
};

export default ScenicSpotQA;
