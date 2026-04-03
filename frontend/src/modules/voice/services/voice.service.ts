/**
 * 语音服务
 * 使用讯飞开放平台 WebSocket API 实现语音识别（替代无法加载的 web-voice SDK）
 */

import { VoiceConfig, ASRResult, TTSResult, VoiceCommand } from '../types/voice.types';
import { XunfeiWebSocketASR } from './xunfei-websocket-asr';

class VoiceService {
  private config: VoiceConfig;
  private isInitialized: boolean = false;
  private recorder: XunfeiWebSocketASR | null = null;

  constructor(config: VoiceConfig) {
    this.config = config;
  }

  /**
   * 初始化语音服务（仅需校验配置，无外部依赖）
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    this.recorder = new XunfeiWebSocketASR({
      appId: this.config.appId,
      apiKey: this.config.apiKey,
      apiSecret: this.config.apiSecret,
      language: this.config.language || 'zh_cn',
      accent: this.config.accent || 'mandarin',
    });

    this.isInitialized = true;
  }

  /**
   * 开始语音识别
   */
  async startRecognition(): Promise<void> {
    if (!this.isInitialized || !this.recorder) {
      await this.initialize();
    }
    if (!this.recorder) throw new Error('语音服务未初始化');
    await this.recorder.start();
  }

  /**
   * 停止语音识别
   */
  async stopRecognition(): Promise<void> {
    if (this.recorder) {
      await this.recorder.stop();
    }
  }

  /**
   * 监听语音识别结果
   */
  onRecognitionResult(callback: (result: ASRResult) => void): void {
    if (!this.recorder) return;
    this.recorder.onResult((text, isFinal) => {
      callback({
        text,
        confidence: 0.9,
        isFinal,
        timestamp: Date.now(),
      });
    });
  }

  /**
   * 监听语音识别错误
   */
  onRecognitionError(callback: (error: string) => void): void {
    if (!this.recorder) return;
    this.recorder.onError(callback);
  }

  /**
   * 语音合成（暂不支持，需另行集成 TTS WebAPI）
   */
  async synthesize(_text: string): Promise<TTSResult> {
    throw new Error('语音合成暂不支持，请使用文字输入');
  }

  /**
   * 播放语音
   */
  async play(audioBlob: Blob): Promise<void> {
    return new Promise((resolve, reject) => {
      const audio = new Audio();
      audio.src = URL.createObjectURL(audioBlob);
      audio.onloadeddata = () => audio.play().then(resolve).catch(reject);
      audio.onerror = reject;
    });
  }

  /**
   * 停止播放
   */
  stop(): void {
    // 暂无 TTS 播放，无需实现
  }

  /**
   * 解析语音命令
   */
  parseCommand(text: string): VoiceCommand {
    const lowerText = text.toLowerCase();
    
    // 行程规划命令
    if (lowerText.includes('规划') || lowerText.includes('行程') || lowerText.includes('旅游')) {
      return {
        type: 'plan_trip',
        text,
        confidence: 0.9,
        entities: this.extractTripEntities(text)
      };
    }
    
    // 费用记录命令
    if (lowerText.includes('花费') || lowerText.includes('费用') || lowerText.includes('花钱')) {
      return {
        type: 'add_expense',
        text,
        confidence: 0.9,
        entities: this.extractExpenseEntities(text)
      };
    }
    
    // POI搜索命令
    if (lowerText.includes('搜索') || lowerText.includes('查找') || lowerText.includes('附近')) {
      return {
        type: 'search_poi',
        text,
        confidence: 0.9,
        entities: this.extractPOIEntities(text)
      };
    }
    
    // 通用命令
    return {
      type: 'general',
      text,
      confidence: 0.7
    };
  }

  /**
   * 提取行程相关实体
   */
  private extractTripEntities(text: string): Record<string, any> {
    const entities: Record<string, any> = {};
    
    // 提取地点
    const locationRegex = /(?:去|到|在)([^，。！？\s]+)/g;
    const locations = [];
    let match;
    while ((match = locationRegex.exec(text)) !== null) {
      locations.push(match[1]);
    }
    if (locations.length > 0) {
      entities.locations = locations;
    }
    
    // 提取时间
    const timeRegex = /(\d+)(?:天|日)/g;
    const timeMatch = timeRegex.exec(text);
    if (timeMatch) {
      entities.duration = parseInt(timeMatch[1]);
    }
    
    // 提取预算
    const budgetRegex = /(\d+)(?:万|千|元)/g;
    const budgetMatch = budgetRegex.exec(text);
    if (budgetMatch) {
      entities.budget = parseInt(budgetMatch[1]);
    }
    
    return entities;
  }

  /**
   * 提取费用相关实体
   */
  private extractExpenseEntities(text: string): Record<string, any> {
    const entities: Record<string, any> = {};
    
    // 提取金额
    const amountRegex = /(\d+(?:\.\d+)?)(?:元|块|块钱)/g;
    const amountMatch = amountRegex.exec(text);
    if (amountMatch) {
      entities.amount = parseFloat(amountMatch[1]);
    }
    
    // 提取类别
    const categories = ['交通', '住宿', '餐饮', '门票', '购物', '其他'];
    for (const category of categories) {
      if (text.includes(category)) {
        entities.category = category;
        break;
      }
    }
    
    return entities;
  }

  /**
   * 提取POI相关实体
   */
  private extractPOIEntities(text: string): Record<string, any> {
    const entities: Record<string, any> = {};
    
    // 提取关键词
    const keywordRegex = /(?:搜索|查找|附近)([^，。！？\s]+)/g;
    const keywordMatch = keywordRegex.exec(text);
    if (keywordMatch) {
      entities.keyword = keywordMatch[1];
    }
    
    // 提取类别
    const categories = ['景点', '餐厅', '酒店', '商场', '医院', '银行'];
    for (const category of categories) {
      if (text.includes(category)) {
        entities.category = category;
        break;
      }
    }
    
    return entities;
  }

  /**
   * 销毁服务
   */
  destroy(): void {
    if (this.recorder) {
      this.recorder.destroy();
      this.recorder = null;
    }
    this.isInitialized = false;
  }
}

export default VoiceService;
