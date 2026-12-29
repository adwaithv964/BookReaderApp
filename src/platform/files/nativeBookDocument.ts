import { Capacitor, registerPlugin } from '@capacitor/core';

export interface NativePickPdfResponse {
  readonly cancelled: boolean;
  readonly uri?: string;
  readonly name?: string;
  readonly mimeType?: string;
  readonly sizeBytes?: number;
  readonly persisted?: boolean;
}

export interface BookDocumentPluginInterface {
  pickPdfDocument(): Promise<NativePickPdfResponse>;
  verifyAccess(options: { readonly uri: string }): Promise<{ readonly accessible: boolean }>;
  readHeaderBytes(options: {
    readonly uri: string;
    readonly maxBytes?: number;
  }): Promise<{ readonly base64: string }>;
  releasePermission(options: { readonly uri: string }): Promise<void>;
}

export const BookDocument = registerPlugin<BookDocumentPluginInterface>('BookDocument');

export function decodeBase64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Resolves a native Android `content://` URI into a Capacitor local-server
 * streaming URL (`/_capacitor_content_/...`) so PDFs are read without
 * base64-encoding the entire file into JS heap memory.
 */
export function resolveNativeContentUrl(contentUri: string): string {
  return Capacitor.convertFileSrc(contentUri);
}
