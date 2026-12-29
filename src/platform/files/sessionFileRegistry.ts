/**
 * In-memory registry of live browser File handles for the current session.
 * Raw PDF binaries are intentionally NOT stored in IndexedDB.
 */
const sessionFiles = new Map<string, File>();

export function registerSessionFile(bookId: string, file: File): void {
  sessionFiles.set(bookId, file);
}

export function getSessionFile(bookId: string): File | undefined {
  return sessionFiles.get(bookId);
}

export function removeSessionFile(bookId: string): void {
  sessionFiles.delete(bookId);
}

export function clearSessionFiles(): void {
  sessionFiles.clear();
}
