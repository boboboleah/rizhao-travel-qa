/**
 * 简单的语音识别Hook
 * 使用浏览器MediaRecorder API录制音频，调用后端API进行识别
 */

import { useState, useCallback, useRef } from 'react';
import { message } from 'antd';
import { useAuthStore } from '../store/auth.store';

// Polyfill for navigator.mediaDevices in HTTP environments
// Note: This may not work in all browsers due to security restrictions
if (typeof navigator !== 'undefined' && !navigator.mediaDevices) {
  (navigator as any).mediaDevices = {};
  
  // Try to polyfill getUserMedia
  if ((navigator as any).getUserMedia) {
    (navigator.mediaDevices as any).getUserMedia = function(constraints: MediaStreamConstraints) {
      const getUserMedia = (navigator as any).getUserMedia || 
                          (navigator as any).webkitGetUserMedia || 
                          (navigator as any).mozGetUserMedia || 
                          (navigator as any).msGetUserMedia;
      
      if (!getUserMedia) {
        return Promise.reject(new Error('getUserMedia is not supported'));
      }
      
      return new Promise<MediaStream>((resolve, reject) => {
        getUserMedia.call(navigator, constraints, resolve, reject);
      });
    };
  }
}

interface UseSpeechRecognitionOptions {
  onResult?: (text: string) => void;
  onError?: (error: string) => void;
}

export function useSpeechRecognition(options: UseSpeechRecognitionOptions = {}) {
  const { onResult, onError } = options;
  const { accessToken } = useAuthStore();
  
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  // 获取 getUserMedia 的兼容性函数
  const getUserMedia = useCallback(() => {
    // 优先使用新的 API
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      return navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    }
    
    // 降级到旧的 API（用于兼容某些浏览器或 HTTP 环境）
    const legacyGetUserMedia = (navigator as any).getUserMedia;
    if (legacyGetUserMedia) {
      return (constraints: MediaStreamConstraints) => {
        return new Promise<MediaStream>((resolve, reject) => {
          legacyGetUserMedia.call(navigator, constraints, resolve, reject);
        });
      };
    }
    
    // 检查是否有 webkit 前缀的版本
    const getUserMediaWebkit = (navigator as any).webkitGetUserMedia || 
                               (navigator as any).mozGetUserMedia || 
                               (navigator as any).msGetUserMedia;
    if (getUserMediaWebkit) {
      return (constraints: MediaStreamConstraints) => {
        return new Promise<MediaStream>((resolve, reject) => {
          getUserMediaWebkit.call(navigator, constraints, resolve, reject);
        });
      };
    }
    
    return null;
  }, []);

  // 开始录音
  const startRecording = useCallback(async () => {
    try {
      console.log('开始录音...');
      console.log('浏览器信息:', {
        userAgent: navigator.userAgent,
        hasMediaDevices: !!navigator.mediaDevices,
        hasGetUserMedia: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
        hasLegacyGetUserMedia: !!(navigator as any).getUserMedia,
        protocol: location.protocol,
        hostname: location.hostname
      });
      
      // 获取兼容的 getUserMedia 函数
      const getUserMediaFn = getUserMedia();
      if (!getUserMediaFn) {
        console.error('无法找到 getUserMedia API');
        console.error('navigator.mediaDevices:', navigator.mediaDevices);
        console.error('navigator.getUserMedia:', (navigator as any).getUserMedia);
        
        // 检查是否是 HTTP 环境导致的问题
        if (location.protocol === 'http:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
          throw new Error('在 HTTP 环境下，Chrome 浏览器出于安全考虑禁用了麦克风访问。请使用 HTTPS 访问，或在浏览器地址栏左侧点击锁图标，允许"不安全的内容"（不推荐）。建议使用 HTTPS 协议以确保功能正常。');
        }
        
        throw new Error('您的浏览器不支持录音功能。请使用 Chrome、Firefox、Edge 等现代浏览器，并确保使用 HTTPS 协议访问。');
      }
      
      console.log('找到 getUserMedia 函数，准备请求权限');

      // 检查 MediaRecorder 支持
      if (!window.MediaRecorder) {
        throw new Error('您的浏览器不支持 MediaRecorder API');
      }

      // 请求麦克风权限
      console.log('正在请求麦克风权限...');
      let stream: MediaStream;
      try {
        const audioConstraints: any = {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        };
        
        stream = await getUserMediaFn({ audio: audioConstraints });
        console.log('麦克风权限已授予');
      } catch (permissionError: any) {
        console.error('麦克风权限请求失败:', permissionError);
        
        // 根据错误类型提供更详细的错误信息
        if (permissionError.name === 'NotAllowedError' || permissionError.name === 'PermissionDeniedError') {
          throw new Error('麦克风权限被拒绝。请在浏览器设置中允许此网站访问麦克风，然后刷新页面重试。');
        } else if (permissionError.name === 'NotFoundError' || permissionError.name === 'DevicesNotFoundError') {
          throw new Error('未检测到麦克风设备。请确保已连接麦克风并刷新页面重试。');
        } else if (permissionError.name === 'NotReadableError' || permissionError.name === 'TrackStartError') {
          throw new Error('麦克风被其他应用占用。请关闭其他使用麦克风的应用后重试。');
        } else if (permissionError.name === 'OverconstrainedError' || permissionError.name === 'ConstraintNotSatisfiedError') {
          throw new Error('麦克风不支持请求的配置。请尝试使用其他浏览器。');
        } else {
          throw new Error(`无法访问麦克风：${permissionError.message || permissionError.name}。请检查浏览器权限设置。`);
        }
      }
      
      streamRef.current = stream;

      // 尝试找到支持的 mimeType
      let mimeType = 'audio/webm;codecs=opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        // 尝试其他格式
        if (MediaRecorder.isTypeSupported('audio/webm')) {
          mimeType = 'audio/webm';
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          mimeType = 'audio/mp4';
        } else {
          mimeType = ''; // 使用浏览器默认格式
        }
      }

      // 创建MediaRecorder
      const options = mimeType ? { mimeType } : undefined;
      const mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      // 收集音频数据
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
          console.log('收到音频数据块，大小:', event.data.size);
        }
      };

      // 错误处理
      mediaRecorder.onerror = (event: any) => {
        console.error('MediaRecorder 错误:', event);
        message.error('录音过程中发生错误');
        setIsRecording(false);
      };

      // 开始录制
      mediaRecorder.start(1000); // 每1秒收集一次数据
      setIsRecording(true);
      console.log('录音已开始');
      message.success('开始录音，请说话...');
    } catch (error: any) {
      console.error('Start recording error:', error);
      
      // 清理已获取的流
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track: MediaStreamTrack) => track.stop());
        streamRef.current = null;
      }
      
      const errorMessage = error.message || '无法访问麦克风，请检查权限设置';
      message.error(errorMessage, 5); // 显示5秒
      onError?.(errorMessage);
      setIsRecording(false);
    }
  }, [onError, getUserMedia]);

  // 停止录音并识别
  const stopRecording = useCallback(async () => {
    if (!mediaRecorderRef.current || !isRecording) {
      console.log('停止录音：条件不满足', { hasRecorder: !!mediaRecorderRef.current, isRecording });
      return;
    }

    console.log('停止录音...');

    return new Promise<void>((resolve) => {
      mediaRecorderRef.current!.onstop = async () => {
        console.log('MediaRecorder onstop 事件触发');
        setIsRecording(false);
        setIsProcessing(true);

        // 停止媒体流
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track: MediaStreamTrack) => track.stop());
          streamRef.current = null;
        }

        try {
          // 检查是否有音频数据
          if (audioChunksRef.current.length === 0) {
            throw new Error('没有录制到音频数据，请重新录音');
          }

          // 将音频块合并为Blob
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          console.log('音频 Blob 大小:', audioBlob.size, 'bytes');
          
          if (audioBlob.size === 0) {
            throw new Error('录制的音频文件为空');
          }
          
          // 创建FormData
          const formData = new FormData();
          formData.append('audio_file', audioBlob, 'recording.webm');
          formData.append('language', 'zh_cn');

          // 调用后端API进行语音识别，使用相对路径
          if (!accessToken) {
            throw new Error('未登录，请先登录');
          }
          
          console.log('发送语音识别请求...');
          const response = await fetch('/api/v1/voice/asr', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${accessToken}`
            },
            body: formData
          });

          console.log('语音识别响应状态:', response.status);

          if (!response.ok) {
            const errorText = await response.text();
            console.error('语音识别失败，响应:', errorText);
            throw new Error(`语音识别失败: ${response.status} ${response.statusText}`);
          }

          const data = await response.json();
          console.log('语音识别结果:', data);
          
          if (data.success && data.text) {
            onResult?.(data.text);
            message.success('语音识别成功');
          } else {
            throw new Error(data.detail || '识别结果为空');
          }
        } catch (error: any) {
          const errorMessage = error.message || '语音识别失败，请重试';
          message.error(errorMessage);
          onError?.(errorMessage);
          console.error('Speech recognition error:', error);
        } finally {
          setIsProcessing(false);
          audioChunksRef.current = [];
          resolve();
        }
      };

      // 停止录制
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
          console.log('MediaRecorder.stop() 已调用');
        } catch (error) {
          console.error('停止 MediaRecorder 时出错:', error);
          // 即使停止失败，也继续处理
          mediaRecorderRef.current.onstop?.(new Event('stop') as any);
        }
      } else {
        console.warn('MediaRecorder 状态异常，无法停止');
        resolve();
      }
    });
  }, [isRecording, onResult, onError, accessToken]);

  // 切换录音状态
  const toggleRecording = useCallback(async (event?: any) => {
    // 阻止事件冒泡
    if (event) {
      event.preventDefault?.();
      event.stopPropagation?.();
    }
    
    console.log('toggleRecording 被调用', { isRecording, isProcessing });
    
    if (isProcessing) {
      message.warning('正在处理中，请稍候...');
      return;
    }
    
    if (isRecording) {
      console.log('停止录音');
      await stopRecording();
    } else {
      console.log('开始录音');
      // 确保在用户交互事件中调用
      await startRecording();
    }
  }, [isRecording, isProcessing, startRecording, stopRecording]);

  return {
    isRecording,
    isProcessing,
    startRecording,
    stopRecording,
    toggleRecording
  };
}

