import { describe, expect, it } from 'vitest';
import { decodeBase64ToBytes } from './nativeBookDocument';

describe('nativeBookDocument helpers', () => {
  it('decodes base64 PDF header bytes accurately', () => {
    const header = '%PDF-1.7\n';
    const b64 = btoa(header);
    const bytes = decodeBase64ToBytes(b64);
    expect(new TextDecoder().decode(bytes)).toBe(header);
  });
});
