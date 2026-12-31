/** Web / iOS: there is no system "Save as" screen to open, so the caller uses the print dialog or share sheet instead. */
export async function saveAs(_sourceUri: string, _fileName: string, _mimeType: string): Promise<'saved' | 'cancelled' | 'unavailable'> {
  return 'unavailable';
}
