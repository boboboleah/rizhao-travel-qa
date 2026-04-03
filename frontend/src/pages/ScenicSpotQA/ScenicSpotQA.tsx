/**
 * 日照市旅游景点智能问答页面
 * 集成：RAG+LLM 问答、语音输入、地图导航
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
} from 'antd';
import { SendOutlined, RobotOutlined, EnvironmentOutlined } from '@ant-design/icons';
import { useAuthStore } from '../../store/auth.store';
import MarkdownRenderer from '../../components/common/MarkdownRenderer';
import { MapContainer } from '../../modules/map';
import { VoiceButton } from '../../modules/voice';
import type { MapConfig, MapMarker } from '../../modules/map';
import { ApiService } from '../../services/api.service';

const { Text } = Typography;
const { TextArea } = Input;

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  isStreaming?: boolean;
}

// 日照市主要景点关键词，用于从问题中提取并在地图上定位
// 注意：较长、更具体的关键词放前面，优先匹配
const SCENIC_KEYWORDS = [
  '日照海滨国家森林公园', '海滨国家森林公园', '万平口海滨风景区', '万平口海滨',
  '万平口', '灯塔', '海滨森林公园', '森林公园', '太公岛', '牡蛎公园',
  '潮汐塔', '金沙滩', '日照灯塔',
];

const ScenicSpotQA = () => {
  const { accessToken } = useAuthStore();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 地图相关
  const [mapMarkers, setMapMarkers] = useState<MapMarker[]>([]);
  const focusToPointRef = useRef<((point: { lat: number; lng: number }, zoom?: number) => void) | null>(null);
  const mapConfig: MapConfig = useMemo(() => ({
    center: { lat: 35.4164, lng: 119.5266 }, // 日照市中心
    zoom: 12,
    enableScrollWheelZoom: true,
    enableDragging: true,
    enableDoubleClickZoom: true,
    enableKeyboard: true,
    enableInertialDragging: true,
    enableContinuousZoom: true,
    enablePinchToZoom: true,
  }), []);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // 从用户问题中提取景点关键词，并调用后端地图API在地图上定位
  const searchAndShowOnMap = useCallback(async (question: string) => {
    const keyword = SCENIC_KEYWORDS.find(k => question.includes(k));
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
        setMapMarkers(prev => {
          const filtered = prev.filter(m => !newMarkers.some(nm => nm.id === m.id));
          return [...filtered, ...newMarkers];
        });
        // 聚焦到第一个 POI，确保地图自动定位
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
    if (!inputValue.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: inputValue.trim(),
      timestamp: Date.now(),
    };

    setMessages(prev => [...prev, userMessage]);
    const question = inputValue.trim();
    setInputValue('');
    setIsLoading(true);
    setError(null);

    // 添加占位消息用于流式更新
    const assistantMsgId = `assistant_${Date.now()}`;
    setMessages(prev => [...prev, {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      isStreaming: true,
    }]);

    // 尝试在地图上定位
    searchAndShowOnMap(question);

    try {
      const apiUrl = import.meta.env.VITE_API_BASE_URL
        ? `${import.meta.env.VITE_API_BASE_URL}/api/v1/chat/rag/stream`
        : '/api/v1/chat/rag/stream';

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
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
                setMessages(prev =>
                  prev.map(msg =>
                    msg.id === assistantMsgId
                      ? { ...msg, content: fullContent }
                      : msg
                  )
                );
              } else if (parsed.type === 'done') {
                setMessages(prev =>
                  prev.map(msg =>
                    msg.id === assistantMsgId
                      ? { ...msg, isStreaming: false }
                      : msg
                  )
                );
              }
            } catch {
              // 忽略解析错误
            }
          }
        }
      }

      setMessages(prev =>
        prev.map(msg =>
          msg.id === assistantMsgId ? { ...msg, isStreaming: false } : msg
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '问答失败');
      message.error('问答失败，请稍后重试');
      setMessages(prev =>
        prev.map(msg =>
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
      // 语音识别每次返回的是完整结果，直接替换而非追加，避免 "万万平万平口..." 重复
      setInputValue(text);
    }
  }, []);

  const quickHints = [
    '万平口门票多少钱？',
    '灯塔风景区怎么去？',
    '日照海滨森林公园开放时间',
    '日照有哪些好玩的海边景点？',
  ];

  return (
    <div style={{
      display: 'flex',
      height: 'calc(100vh - 64px - 48px)',
      overflow: 'hidden',
      background: '#f5f7fa',
    }}>
      {/* 左侧：问答区域 */}
      <div style={{
        flex: '0 0 50%',
        display: 'flex',
        flexDirection: 'column',
        background: 'white',
        borderRight: '1px solid #e8e8e8',
        boxShadow: '2px 0 8px rgba(0,0,0,0.06)',
      }}>
        <div style={{
          padding: '20px 24px',
          borderBottom: '1px solid #f0f0f0',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white',
        }}>
          <Space>
            <RobotOutlined style={{ fontSize: '24px' }} />
            <div>
              <Text strong style={{ fontSize: '18px', color: 'white' }}>
                日照市旅游景点智能问答
              </Text>
              <div style={{ fontSize: '13px', opacity: 0.9 }}>
                基于 RAG + LLM 技术，为您解答日照旅游相关问题
              </div>
            </div>
          </Space>
        </div>

        <div style={{
          flex: 1,
          overflowY: 'auto',
          padding: '20px 24px',
          background: 'linear-gradient(180deg, #ffffff 0%, #f8f9fa 100%)',
        }}>
          {messages.length === 0 && (
            <div style={{ textAlign: 'center', padding: '48px 0' }}>
              <RobotOutlined style={{ fontSize: '64px', color: '#667eea', marginBottom: '24px' }} />
              <Text type="secondary" style={{ fontSize: '16px', display: 'block', marginBottom: '16px' }}>
                您好！我是日照旅游智能助手，请问您想了解什么？
              </Text>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
                {quickHints.map(hint => (
                  <Button
                    key={hint}
                    size="small"
                    onClick={() => setInputValue(hint)}
                    style={{ borderRadius: '16px' }}
                  >
                    {hint}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {messages.map(msg => (
            <div
              key={msg.id}
              style={{
                display: 'flex',
                justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                marginBottom: '16px',
              }}
            >
              <div style={{
                maxWidth: '85%',
                background: msg.role === 'user' ? '#667eea' : '#f0f0f0',
                color: msg.role === 'user' ? 'white' : '#333',
                padding: '12px 16px',
                borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
              }}>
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
            <Alert
              message="错误"
              description={error}
              type="error"
              showIcon
              style={{ marginBottom: '16px' }}
            />
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* 输入区域 */}
        <div style={{
          padding: '16px 24px',
          borderTop: '1px solid #f0f0f0',
          background: 'white',
        }}>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
            <TextArea
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="输入您关于日照旅游的问题，如：万平口门票多少钱？"
              autoSize={{ minRows: 1, maxRows: 4 }}
              style={{ flex: 1, resize: 'none' }}
              disabled={isLoading}
            />
            <VoiceButton
              onResult={handleVoiceResult}
              disabled={isLoading}
              size="middle"
              type="default"
            />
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

      {/* 右侧：地图区域 */}
      <div style={{ flex: 1, position: 'relative' }}>
        <div style={{
          position: 'absolute',
          top: '12px',
          left: '12px',
          zIndex: 10,
          background: 'white',
          padding: '8px 12px',
          borderRadius: '8px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        }}>
          <Space>
            <EnvironmentOutlined style={{ color: '#667eea' }} />
            <Text type="secondary">提问景点名称可自动定位到地图</Text>
          </Space>
        </div>
        <MapContainer
          containerId="scenic-qa-map"
          config={mapConfig}
          markers={mapMarkers}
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
