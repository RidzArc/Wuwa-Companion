/** Generate short unique IDs for account entity instances */
export function generateId(prefix?: string): string {
  const random = Math.random().toString(36).substring(2, 10);
  const time = Date.now().toString(36).substring(4);
  return prefix ? `${prefix}_${time}${random}` : `${time}${random}`;
}
