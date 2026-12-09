// Tuon PH T-001: reads an uploaded PDF page by page and saves its text in sections
// that keep their page numbers. Called by the app right after the upload finishes.
//
// Deploy: npx supabase functions deploy extract-file --project-ref <ref>

import { createClient } from 'npm:@supabase/supabase-js@2';
import { extractText, getDocumentProxy } from 'npm:unpdf@3.0.0';

import { buildSections, cleanPageText, isLikelyScanned, MAX_PAGES } from '../_shared/pdf-sections.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** Service key: legacy SUPABASE_SERVICE_ROLE_KEY, or the default key in SUPABASE_SECRET_KEYS. */
function serviceKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    return keys.default ?? Object.values(keys)[0] ?? '';
  } catch {
    return '';
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  // Admin client: bypasses RLS, so every query below checks ownership explicitly.
  const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', serviceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Who is calling?
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  const user = userData?.user;
  if (userError || !user) return json({ error: 'Please log in again.' }, 401);

  // 2. Which file? It must belong to the caller.
  let fileId: unknown;
  try {
    ({ fileId } = await req.json());
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }
  if (typeof fileId !== 'string' || !UUID.test(fileId)) return json({ error: 'Invalid file id.' }, 400);

  const { data: file, error: fileError } = await admin
    .from('files')
    .select('id, user_id, status')
    .eq('id', fileId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (fileError) return json({ error: 'Could not load the file.' }, 500);
  if (!file) return json({ error: 'File not found.' }, 404);

  const fail = async (message: string, status = 422) => {
    await admin.from('files').update({ status: 'failed', error: message, updated_at: new Date().toISOString() }).eq('id', fileId);
    return json({ status: 'failed', error: message }, status);
  };

  try {
    // 3. Download the PDF from the student's private folder.
    const { data: blob, error: downloadError } = await admin.storage
      .from('uploads')
      .download(`${user.id}/${fileId}.pdf`);
    if (downloadError || !blob) return await fail('We could not find the uploaded PDF. Please upload it again.', 404);

    // 4. Read the text page by page.
    let pages: string[];
    let totalPages: number;
    try {
      const pdf = await getDocumentProxy(new Uint8Array(await blob.arrayBuffer()));
      totalPages = pdf.numPages;
      if (totalPages > MAX_PAGES) {
        await pdf.loadingTask.destroy();
        return await fail(`This PDF has ${totalPages} pages. The limit is ${MAX_PAGES} pages for now.`);
      }
      const result = await extractText(pdf, { mergePages: false });
      await pdf.loadingTask.destroy();
      pages = (Array.isArray(result.text) ? result.text : [result.text]).map(cleanPageText);
    } catch (e) {
      console.error('PDF parse failed', fileId, e);
      return await fail('This file could not be opened as a PDF. It may be damaged or password-protected.');
    }

    // 5. Scanned / image-only PDFs have no real text.
    if (isLikelyScanned(pages)) {
      return await fail(
        'Couldn’t read text from this PDF. It looks scanned (pictures of pages). Please upload a text-based PDF or a DOCX instead.',
      );
    }

    // 6. Save sections (replacing any from an earlier attempt) and mark the file ready.
    const sections = buildSections(pages).map((s) => ({ ...s, file_id: fileId, user_id: user.id }));
    await admin.from('file_sections').delete().eq('file_id', fileId);
    for (let i = 0; i < sections.length; i += 500) {
      const { error } = await admin.from('file_sections').insert(sections.slice(i, i + 500));
      if (error) throw error;
    }

    await admin
      .from('files')
      .update({ status: 'ready', page_count: totalPages, error: null, updated_at: new Date().toISOString() })
      .eq('id', fileId);

    return json({ status: 'ready', pageCount: totalPages, sections: sections.length });
  } catch (e) {
    console.error('extract-file failed', fileId, e);
    return await fail('Something went wrong while reading your PDF. Please try again.', 500);
  }
});
