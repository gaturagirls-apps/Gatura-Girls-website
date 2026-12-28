export type ToastFn = (msg: string, type?: 'success' | 'error') => void;

export interface ConfirmModalConfig {
  title: string;
  message: string;
  actionLabel?: string;
  onConfirm: () => Promise<void> | void;
}

export type ConfirmFn = (config: ConfirmModalConfig) => void;

export type UploadImageFn = (file: File, setUrl: (url: string) => void) => Promise<void>;
