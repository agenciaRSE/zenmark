/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Extension only: API origin. Defaults to https://zenmark.one. */
  readonly VITE_API_ORIGIN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
