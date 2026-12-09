import type { PickedFile } from '@/lib/files';

/** Web: the picker hands us the browser's File object. */
export async function readPickedFile(file: PickedFile): Promise<ArrayBuffer> {
  if (file.webFile) return file.webFile.arrayBuffer();
  const response = await fetch(file.uri);
  return response.arrayBuffer();
}
