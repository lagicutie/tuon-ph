import { File } from 'expo-file-system';

import type { PickedFile } from '@/lib/files';

/** Android/iOS: read the picked file (copied to the cache by the picker) as bytes. */
export async function readPickedFile(file: PickedFile): Promise<ArrayBuffer> {
  const bytes = await new File(file.uri).bytes();
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
