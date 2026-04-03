/**
 * 讯飞语音听写（流式版）WebSocket API 实现
 * 官方文档: https://www.xfyun.cn/doc/asr/voicedictation/API.html
 * 替代无法加载的 web-voice.iflytek.com SDK
 */

const IAT_WS_URL = 'wss://iat-api.xfyun.cn/v2/iat';
const FRAME_SIZE = 1280; // 40ms @ 16k 16bit = 1280 bytes
const FRAME_INTERVAL_MS = 40;
const SAMPLE_RATE = 16000;

interface XunfeiASRConfig {
  appId: string;
  apiKey: string;
  apiSecret: string;
  language?: string;
  accent?: string;
}

async function buildAuthUrl(apiKey: string, apiSecret: string): Promise<string> {
  if (!crypto?.subtle) {
    throw new Error('当前环境不支持 Web Crypto API，请使用 HTTPS 访问');
  }
  const host = 'iat-api.xfyun.cn';
  const path = '/v2/iat';
  const date = new Date().toUTCString();
  const requestLine = `GET ${path} HTTP/1.1`;
  const signStr = `host: ${host}\ndate: ${date}\n${requestLine}`;

  return crypto.subtle
    .importKey(
      'raw',
      new TextEncoder().encode(apiSecret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    )
    .then((key) =>
      crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signStr))
    )
    .then((sig) => {
      const signature = btoa(String.fromCharCode(...new Uint8Array(sig)));
      const authOrigin = `api_key="${apiKey}", algorithm="hmac-sha256", headers="host date request-line", signature="${signature}"`;
      const authorization = btoa(authOrigin);
      const params = new URLSearchParams({
        host,
        date,
        authorization,
      });
      return `${IAT_WS_URL}?${params.toString()}`;
    });
}

/** Float32 转 Int16 PCM */
function floatTo16BitPCM(float32: Float32Array): Int16Array {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return int16;
}

/** 降采样到 16k（支持 48k/44.1k 等） */
function downsampleTo16k(pcm: Int16Array, fromRate: number): Int16Array {
  const ratio = fromRate / SAMPLE_RATE;
  const outLen = Math.floor(pcm.length / ratio);
  const out = new Int16Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const srcIdx = i * ratio;
    const idx0 = Math.floor(srcIdx);
    const idx1 = Math.min(idx0 + 1, pcm.length - 1);
    const frac = srcIdx - idx0;
    out[i] = Math.round(pcm[idx0] * (1 - frac) + pcm[idx1] * frac);
  }
  return out;
}

export class XunfeiWebSocketASR {
  private config: XunfeiASRConfig;
  private ws: WebSocket | null = null;
  private stream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private sendTimer: number | null = null;
  private resultCallback: ((text: string, isFinal: boolean) => void) | null = null;
  private errorCallback: ((err: string) => void) | null = null;
  private fullText = '';
  private isFirstFrame = true;

  constructor(config: XunfeiASRConfig) {
    this.config = {
      language: 'zh_cn',
      accent: 'mandarin',
      ...config,
    };
  }

  onResult(cb: (text: string, isFinal: boolean) => void): void {
    this.resultCallback = cb;
  }

  onError(cb: (err: string) => void): void {
    this.errorCallback = cb;
  }

  private emitResult(text: string, isFinal: boolean): void {
    this.resultCallback?.(text, isFinal);
  }

  private emitError(err: string): void {
    this.errorCallback?.(err);
  }

  async start(): Promise<void> {
    this.fullText = '';
    this.isFirstFrame = true;

    const url = await buildAuthUrl(this.config.apiKey, this.config.apiSecret);
    this.ws = new WebSocket(url);

    await new Promise<void>((resolve, reject) => {
      if (!this.ws) return reject(new Error('WebSocket 未创建'));
      this.ws.onopen = () => resolve();
      this.ws.onerror = () => reject(new Error('WebSocket 连接失败'));
      this.ws.onmessage = (e) => this.handleMessage(e.data);
    });

    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = new AudioContext();
    this.audioContext = ctx;
    const sampleRate = ctx.sampleRate; // 通常 44100 或 48000，使用实际采样率

    const source = ctx.createMediaStreamSource(this.stream);
    this.source = source;

    const processor = ctx.createScriptProcessor(4096, 1, 1);
    this.processor = processor;

    const buffer: number[] = [];
    processor.onaudioprocess = (e) => {
      const input = e.inputBuffer.getChannelData(0);
      for (let i = 0; i < input.length; i++) buffer.push(input[i]);
    };

    source.connect(processor);
    processor.connect(ctx.destination);

    this.sendTimer = window.setInterval(() => {
      if (buffer.length < 4096) return;
      const chunk = buffer.splice(0, 4096);
      const float32 = new Float32Array(chunk);
      const pcm16 = floatTo16BitPCM(float32);
      const pcm16k = downsampleTo16k(pcm16, sampleRate);
      this.sendAudio(pcm16k);
    }, FRAME_INTERVAL_MS);
  }

  private sendAudio(pcm: Int16Array): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    for (let offset = 0; offset < pcm.length; offset += FRAME_SIZE) {
      const chunk = pcm.subarray(offset, Math.min(offset + FRAME_SIZE, pcm.length));
      if (chunk.length === 0) continue;

      const base64 = btoa(
        String.fromCharCode(...new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength))
      );

      const payload: Record<string, unknown> = {
        data: {
          status: this.isFirstFrame ? 0 : 1,
          format: 'audio/L16;rate=16000',
          encoding: 'raw',
          audio: base64,
        },
      };

      if (this.isFirstFrame) {
        (payload as any).common = { app_id: this.config.appId };
        (payload as any).business = {
          language: this.config.language,
          domain: 'iat',
          accent: this.config.accent,
          dwa: 'wpgs', // 开启动态修正，识别效果更好；未启用时返回格式不同可能导致无法解析
          ltc: 2, // 只出中文
        };
        this.isFirstFrame = false;
      }

      this.ws.send(JSON.stringify(payload));
    }
  }

  private handleMessage(raw: string): void {
    try {
      const msg = JSON.parse(raw);
      if (msg.code && msg.code !== 0) {
        this.emitError(msg.message || `错误码: ${msg.code}`);
        return;
      }
      if (msg.data?.result?.ws) {
        const text = this.parseWsResult(msg.data.result);
        if (text) {
          const isFinal = msg.data.result?.ls === true;
          const pgs = msg.data.result?.pgs;

          if (pgs === 'rpl' && msg.data.result?.rg) {
            this.fullText = '';
          }
          // wpgs 模式下每次多为完整结果，替换；否则追加（增量）
          if (text.length >= this.fullText.length || text.startsWith(this.fullText)) {
            this.fullText = text;
          } else {
            this.fullText += text;
          }
          this.emitResult(this.fullText, isFinal);
        }
      }
    } catch {
      // ignore parse errors
    }
  }

  private parseWsResult(result: { ws?: Array<{ cw?: Array<{ w?: string }> }> }): string {
    let text = '';
    for (const ws of result.ws || []) {
      for (const cw of ws.cw || []) {
        if (cw.w) text += cw.w;
      }
    }
    return text;
  }

  async stop(): Promise<void> {
    if (this.sendTimer) {
      clearInterval(this.sendTimer);
      this.sendTimer = null;
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ data: { status: 2 } }));
      this.ws.close();
      this.ws = null;
    }

    if (this.processor && this.source) {
      this.source.disconnect();
      this.processor.disconnect();
      this.processor = null;
      this.source = null;
    }
    if (this.audioContext) {
      await this.audioContext.close();
      this.audioContext = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
  }

  destroy(): void {
    this.stop();
    this.resultCallback = null;
    this.errorCallback = null;
  }
}
