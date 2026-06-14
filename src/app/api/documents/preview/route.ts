import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabaseServer';
import { downloadFromDrive } from '@/lib/gdrive';

export async function GET(req: NextRequest) {
  try {
    const supabase = createServerClient();
    if (!supabase) {
      return NextResponse.json({ error: 'Database is not configured' }, { status: 500 });
    }

    // Authenticate user session
    const { data: { session } } = await supabase.auth.getSession();
    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized user session' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const gDriveFileId = searchParams.get('fileId');

    if (!gDriveFileId) {
      return NextResponse.json({ error: 'Missing fileId parameter' }, { status: 400 });
    }

    // Verify user is member of the family that owns this document
    // First retrieve the document to verify family ID matches
    const { data: doc, error: docErr } = await supabase
      .from('documents')
      .select('family_id')
      .eq('gdrive_file_id', gDriveFileId)
      .maybeSingle();

    if (docErr || !doc) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    const { data: userProfile } = await supabase
      .from('users')
      .select('family_id')
      .eq('id', session.user.id)
      .single();

    if (!userProfile || userProfile.family_id !== doc.family_id) {
      return NextResponse.json({ error: 'Access denied: document family mismatch' }, { status: 403 });
    }

    // Download file from Google Drive
    const file = await downloadFromDrive(gDriveFileId);

    const isDownload = searchParams.get('download') === 'true';

    // Stream/Return buffer with appropriate headers
    return new Response(new Uint8Array(file.buffer), {
      headers: {
        'Content-Type': file.mimeType,
        'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="${encodeURIComponent(file.fileName)}"`,
        'Cache-Control': 'private, max-age=3600',
      },
    });

  } catch (error: any) {
    console.error('File preview proxy error:', error);
    return NextResponse.json({ error: error.message || 'Internal proxy error' }, { status: 500 });
  }
}
