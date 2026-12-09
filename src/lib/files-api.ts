import { FunctionsHttpError } from '@supabase/supabase-js';

import type { PickedFile, StudyFile, Subject } from '@/lib/files';
import { readPickedFile } from '@/lib/read-picked-file';
import { supabase } from '@/lib/supabase';

const FILE_COLUMNS = 'id, name, size_bytes, labels, status, page_count, error, created_at, subject:subjects(id, name), quizzes(id, settings, item_count, created_at)';

export async function listSubjects(): Promise<Subject[]> {
  const { data, error } = await supabase.from('subjects').select('id, name, created_at').order('name');
  if (error) throw error;
  return data;
}

export async function createSubject(name: string): Promise<Subject> {
  const { data, error } = await supabase
    .from('subjects')
    .insert({ name: name.trim() })
    .select('id, name, created_at')
    .single();
  if (error) {
    if (error.code === '23505') throw new Error('You already have this subject.');
    throw error;
  }
  return data;
}

export async function listFiles(): Promise<StudyFile[]> {
  const { data, error } = await supabase.from('files').select(FILE_COLUMNS)
    .order('created_at', { ascending: false })
    .order('created_at', { referencedTable: 'quizzes', ascending: false })
    // Quizzes replaced by Regenerate are kept (with their scores) but not listed.
    .is('quizzes.replaced_at', null);
  if (error) throw error;
  return data as unknown as StudyFile[];
}

export type UploadStage = 'uploading' | 'reading';

/**
 * Creates the file record, uploads the PDF to the student's private folder,
 * then asks the server to extract its text. Resolves with the final file row.
 */
export async function uploadStudyFile(
  picked: PickedFile,
  subjectId: string,
  labels: string[],
  onStage?: (stage: UploadStage) => void,
): Promise<StudyFile> {
  onStage?.('uploading');
  const body = await readPickedFile(picked);

  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error('Please log in again.');

  const { data: row, error: insertError } = await supabase
    .from('files')
    .insert({ subject_id: subjectId, name: picked.name, size_bytes: body.byteLength, labels })
    .select('id')
    .single();
  if (insertError) throw insertError;

  const { error: uploadError } = await supabase.storage
    .from('uploads')
    .upload(`${userId}/${row.id}.pdf`, body, { contentType: 'application/pdf', upsert: false });
  if (uploadError) {
    // Don't leave a file in the Library that has no PDF behind it.
    await supabase.from('files').delete().eq('id', row.id);
    throw uploadError;
  }

  onStage?.('reading');
  const { error: fnError } = await supabase.functions.invoke('extract-file', { body: { fileId: row.id } });
  // A failed extraction (e.g. scanned PDF) is saved on the file row with its message,
  // so the Library shows it. Only a network/server problem is thrown here.
  if (fnError && !(fnError instanceof FunctionsHttpError && fnError.context.status === 422)) {
    if (fnError instanceof FunctionsHttpError) {
      const details = await fnError.context.json().catch(() => null);
      if (details?.error) throw new Error(details.error);
    }
    throw fnError;
  }

  const { data: file, error: readError } = await supabase.from('files').select(FILE_COLUMNS).eq('id', row.id).single();
  if (readError) throw readError;
  return file as unknown as StudyFile;
}

export async function retryExtraction(fileId: string): Promise<void> {
  const { error } = await supabase.functions.invoke('extract-file', { body: { fileId } });
  if (error && !(error instanceof FunctionsHttpError && error.context.status === 422)) throw error;
}
