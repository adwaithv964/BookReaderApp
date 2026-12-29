export const ROUTES = {
  root: '/',
  library: '/library',
  reader: '/reader',
  readerBook: '/reader/:bookId',
  settings: '/settings',
  about: '/about',
} as const;

export function getReaderPath(bookId?: string): string {
  if (!bookId) {
    return ROUTES.reader;
  }
  return `${ROUTES.reader}/${encodeURIComponent(bookId)}`;
}
