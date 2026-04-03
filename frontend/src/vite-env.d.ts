/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_AMAP_KEY?: string;
  readonly VITE_AMAP_SECURITY_KEY?: string;
  readonly VITE_XUNFEI_APP_ID?: string;
  readonly VITE_XUNFEI_API_KEY?: string;
  readonly VITE_XUNFEI_API_SECRET?: string;
  readonly VITE_ENABLE_VOICE?: string;
  readonly VITE_APP_TITLE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

