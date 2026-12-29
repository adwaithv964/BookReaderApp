import { Capacitor } from '@capacitor/core';
import {
  BookDocument,
  decodeBase64ToBytes,
} from './nativeBookDocument';
import type {
  DocumentPickerAdapter,
  PickDocumentResult,
  PickedDocument,
} from './types';

function isUserCancelError(err: unknown): boolean {
  if (!(err instanceof Error)) {
    return false;
  }
  const msg = err.message.toLowerCase();
  return msg.includes('cancel') || msg.includes('dismiss');
}

function isPermissionDeniedError(err: unknown): boolean {
  if (!(err instanceof Error)) {
    return false;
  }
  const msg = err.message.toLowerCase();
  return msg.includes('permission') || msg.includes('denied');
}

function createSessionUri(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `session://${crypto.randomUUID()}`;
  }
  return `session://${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function readBlobHeader(blob: Blob, maxBytes: number): Promise<Uint8Array> {
  const slice = blob.slice(0, Math.max(0, maxBytes));
  const buffer = await slice.arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * Native Android SAF picker backed by the audited `BookDocumentPlugin.java`.
 * Uses Intent.ACTION_OPEN_DOCUMENT + takePersistableUriPermission so selected
 * PDFs stay accessible across app restarts without copying full files into
 * app-private storage or requesting broad storage permissions.
 */
export function createNativeAndroidDocumentPicker(): DocumentPickerAdapter {
  return {
    async pickPdf(): Promise<PickDocumentResult> {
      try {
        const result = await BookDocument.pickPdfDocument();
        if (result.cancelled || !result.uri) {
          return { status: 'cancelled' };
        }
        const uri = result.uri;
        const document: PickedDocument = {
          name: result.name ?? 'Untitled.pdf',
          mimeType: result.mimeType ?? 'application/pdf',
          sizeBytes: result.sizeBytes ?? 0,
          reference: {
            kind: 'android-content-uri',
            uri,
            persisted: Boolean(result.persisted),
          },
          readHeaderBytes: async (maxBytes) => {
            const { base64 } = await BookDocument.readHeaderBytes({
              uri,
              maxBytes,
            });
            return decodeBase64ToBytes(base64);
          },
        };
        return { status: 'picked', document };
      } catch (err) {
        if (isUserCancelError(err)) {
          return { status: 'cancelled' };
        }
        if (isPermissionDeniedError(err)) {
          return {
            status: 'permission-denied',
            message:
              'Permission to access the selected document was denied. Grant access to import it.',
          };
        }
        return {
          status: 'error',
          message: 'Could not open the system document picker.',
        };
      }
    },
  };
}

/**
 * Web document picker using a hidden `<input type="file">`.
 * Returns a lazy header slice reader and keeps the File only in memory for the
 * current browser session (never copies raw PDF binaries into IndexedDB).
 */
export function createWebDocumentPicker(): DocumentPickerAdapter {
  return {
    pickPdf(): Promise<PickDocumentResult> {
      return new Promise<PickDocumentResult>((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'application/pdf,.pdf';
        input.style.display = 'none';

        let settled = false;
        const finish = (result: PickDocumentResult) => {
          if (settled) {
            return;
          }
          settled = true;
          input.remove();
          resolve(result);
        };

        input.addEventListener('change', () => {
          const file = input.files?.[0];
          if (!file) {
            finish({ status: 'cancelled' });
            return;
          }
          const picked: PickedDocument = {
            name: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            reference: {
              kind: 'web-session-file',
              uri: createSessionUri(),
              persisted: false,
            },
            readHeaderBytes: (maxBytes) => readBlobHeader(file, maxBytes),
            sessionFile: file,
          };
          finish({ status: 'picked', document: picked });
        });

        input.addEventListener('cancel', () => {
          finish({ status: 'cancelled' });
        });

        document.body.appendChild(input);
        input.click();
      });
    },
  };
}

export function createDocumentPicker(): DocumentPickerAdapter {
  if (Capacitor.isNativePlatform()) {
    return createNativeAndroidDocumentPicker();
  }
  return createWebDocumentPicker();
}
