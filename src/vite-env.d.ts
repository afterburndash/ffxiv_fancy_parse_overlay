/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional override for the OverlayPlugin shared library URL. */
  readonly VITE_OVERLAYPLUGIN_COMMON_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
