import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabaseServer';
import { ingestDocument } from '@/lib/ingest';

export async function POST(req: NextRequest) {
  try {
    const supabase = createServerClient();
    if (!supabase) {
      return NextResponse.json({ error: 'Database is not configured' }, { status: 500 });
    }

    // Authenticate session
    const { data: { session } } = await supabase.auth.getSession();
    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized user session' }, { status: 401 });
    }

    // Fetch user details to get family_id
    const { data: userProfile, error: profileErr } = await supabase
      .from('users')
      .select('id, family_id, role')
      .eq('id', session.user.id)
      .single();

    if (profileErr || !userProfile || !userProfile.family_id) {
      return NextResponse.json({ error: 'User profile or family not found' }, { status: 400 });
    }

    // Parse form data
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const folderId = formData.get('folderId') as string | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    // Process ingestion
    const document = await ingestDocument({
      fileBuffer,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      userId: userProfile.id,
      familyId: userProfile.family_id,
      folderId: folderId || null,
      sourcePlatform: 'web',
    });

    return NextResponse.json({ success: true, document });
  } catch (error: any) {
    console.error('Web upload handler failed:', error);
    return NextResponse.json({ error: error.message || 'Internal upload error' }, { status: 500 });
  }
}
