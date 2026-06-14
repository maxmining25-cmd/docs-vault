import { createAdminClient } from '@/lib/supabaseServer';
import { uploadToDrive } from '@/lib/gdrive';
import { analyzeDocument } from '@/lib/gemini';

interface IngestOptions {
  fileBuffer: Buffer;
  fileName: string;
  mimeType: string;
  userId: string;
  familyId: string;
  folderId?: string | null;
  sourcePlatform: 'web' | 'telegram';
  telegramMessageId?: string | null;
}

export async function ingestDocument(options: IngestOptions) {
  const {
    fileBuffer,
    fileName,
    mimeType,
    userId,
    familyId,
    folderId = null,
    sourcePlatform,
    telegramMessageId = null,
  } = options;

  const supabase = createAdminClient();
  if (!supabase) {
    throw new Error('Supabase database is not configured');
  }

  // 1. Upload file to Google Drive
  let gDriveFileId = '';
  try {
    gDriveFileId = await uploadToDrive(fileBuffer, fileName, mimeType, familyId);
  } catch (error: any) {
    console.error('Google Drive upload error in ingest pipeline:', error);
    throw new Error(`Google Drive upload failed: ${error.message || error}`);
  }

  // 2. Insert document in Supabase with status = 'processing'
  const { data: doc, error: dbErr } = await supabase
    .from('documents')
    .insert({
      user_id: userId,
      family_id: familyId,
      folder_id: folderId || null,
      name: fileName,
      gdrive_file_id: gDriveFileId,
      mime_type: mimeType,
      source_platform: sourcePlatform,
      telegram_message_id: telegramMessageId || null,
      status: 'processing',
    })
    .select('*')
    .single();

  if (dbErr || !doc) {
    console.error('Database insert error in ingest pipeline:', dbErr);
    throw new Error(`Failed to create document record: ${dbErr?.message || 'unknown error'}`);
  }

  // 3. Perform Gemini OCR and Classification
  // We run this in the background, but we can do it in-line if needed.
  // In Next.js server actions / routes, we run it and await to complete.
  try {
    const analysis = await analyzeDocument(fileBuffer, mimeType);

    // 4. Update the Supabase record with classification results
    const { data: updatedDoc, error: updateErr } = await supabase
      .from('documents')
      .update({
        status: 'ready',
        ocr_text: analysis.ocr_text,
        category: analysis.category,
        metadata: {
          date: analysis.metadata.date,
          amount: analysis.metadata.amount,
          tags: analysis.metadata.tags,
        },
        updated_at: new Date().toISOString(),
      })
      .eq('id', doc.id)
      .select('*')
      .single();

    if (updateErr) {
      console.error('Database update error in ingest pipeline:', updateErr);
      throw new Error(`Failed to update document metadata: ${updateErr.message}`);
    }

    return updatedDoc;
  } catch (geminiError) {
    console.error('Gemini classification error in ingest pipeline:', geminiError);
    // Mark as failed in DB
    await supabase
      .from('documents')
      .update({
        status: 'failed',
        updated_at: new Date().toISOString(),
      })
      .eq('id', doc.id);

    throw geminiError;
  }
}
