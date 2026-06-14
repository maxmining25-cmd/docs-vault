import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabaseServer';
import { ingestDocument } from '@/lib/ingest';

// Webhook payload interfaces
interface PhotoSize {
  file_id: string;
  file_unique_id: string;
  width: number;
  height: number;
  file_size?: number;
}

interface TelegramDocument {
  file_id: string;
  file_unique_id: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}

interface TelegramMessage {
  message_id: number;
  chat: {
    id: number;
    type: string;
  };
  from: {
    id: number;
    first_name?: string;
    username?: string;
  };
  text?: string;
  photo?: PhotoSize[];
  document?: TelegramDocument;
  date: number;
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
}

export async function POST(req: NextRequest) {
  const token = process.env.TELEGRAM_BOT_TOKEN || '';
  if (!token) {
    return NextResponse.json({ error: 'TELEGRAM_BOT_TOKEN is not configured' }, { status: 500 });
  }

  // 1. Webhook Signature Verification
  const secretToken = crypto.createHash('sha256').update(token).digest('hex');
  const headerToken = req.headers.get('X-Telegram-Bot-Api-Secret-Token');

  if (!headerToken || headerToken !== secretToken) {
    return NextResponse.json({ error: 'Unauthorized signature' }, { status: 401 });
  }

  try {
    const update = (await req.json()) as TelegramUpdate;
    if (!update.message) {
      return NextResponse.json({ ok: true });
    }

    const { chat, text, photo, document, message_id } = update.message;
    const chatIdStr = chat.id.toString();

    const supabase = createAdminClient();
    if (!supabase) {
      return NextResponse.json({ error: 'Database is not configured' }, { status: 500 });
    }

    // 2. Fetch User Profile linked with this Telegram Chat ID
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, email, family_id')
      .eq('telegram_chat_id', chatIdStr)
      .maybeSingle();

    // 3. Handle Linking & Help Commands
    if (text?.startsWith('/start') || text?.startsWith('/link') || text?.startsWith('/help')) {
      if (user) {
        await sendTelegramMessage(
          chat.id,
          `✅ *DocVault is Linked!*\n\nYou are logged in as *${user.email}*.\nSend me any document scans, receipts, or photos, and I will upload them directly to your family folder and auto-categorize them!`
        );
      } else {
        await sendTelegramMessage(
          chat.id,
          `👋 *Welcome to DocVault!*\n\nTo link this Telegram account with your DocVault workspace:\n1. Copy your Chat ID: \`${chat.id}\`\n2. Open the Web Dashboard.\n3. Go to profile settings and paste your Chat ID.\n\nAfter linking, you can send any PDFs or photos here for automated ingestion!`
        );
      }
      return NextResponse.json({ ok: true });
    }

    // If user is not linked, reject further files
    if (userError || !user || !user.family_id) {
      await sendTelegramMessage(
        chat.id,
        `⚠️ *Unauthorized Access!*\n\nPlease register and link your Telegram account in the DocVault Web Dashboard.\n\nYour Telegram Chat ID: \`${chat.id}\``
      );
      return NextResponse.json({ ok: true });
    }

    // 4. Check for Ingestible content (photo or document)
    let fileId: string | null = null;
    let fileName = '';
    let mimeType = '';

    if (photo && photo.length > 0) {
      // Get the largest photo size
      const largestPhoto = photo[photo.length - 1];
      fileId = largestPhoto.file_id;
      fileName = `telegram_photo_${Date.now()}.jpg`;
      mimeType = 'image/jpeg';
    } else if (document) {
      fileId = document.file_id;
      fileName = document.file_name || `telegram_document_${Date.now()}`;
      mimeType = document.mime_type || 'application/octet-stream';
    }

    if (!fileId) {
      await sendTelegramMessage(chat.id, '❓ Please send a PDF document, receipt, or photo to ingest into DocVault.');
      return NextResponse.json({ ok: true });
    }

    // Notify user processing has started
    const statusMsgId = await sendTelegramMessage(chat.id, '⏳ *Ingesting file...* Downloading and saving to Google Drive...');

    // 5. Download file from Telegram API
    const fileUrl = await getTelegramFileUrl(fileId, token);
    const fileRes = await fetch(fileUrl);
    if (!fileRes.ok) {
      await editTelegramMessage(chat.id, statusMsgId, '❌ Failed to download file from Telegram server.');
      return NextResponse.json({ ok: true });
    }

    const arrayBuffer = await fileRes.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    // 6. Process the document ingestion via helper
    try {
      const dbDoc = await ingestDocument({
        fileBuffer,
        fileName,
        mimeType,
        userId: user.id,
        familyId: user.family_id,
        sourcePlatform: 'telegram',
        telegramMessageId: message_id.toString(),
      });

      const categoryLabel = (dbDoc.category || 'other').toUpperCase();
      const tagsList = dbDoc.metadata?.tags?.length > 0 
        ? dbDoc.metadata.tags.map((t: string) => `#${t}`).join(' ') 
        : 'none';
      const extractedAmt = dbDoc.metadata?.amount 
        ? `*Amount:* $${Number(dbDoc.metadata.amount).toFixed(2)}\n` 
        : '';
      const extractedDate = dbDoc.metadata?.date 
        ? `*Date:* ${dbDoc.metadata.date}\n` 
        : '';

      const sanitizedOcr = (dbDoc.ocr_text || '').replace(/`/g, "'").substring(0, 150);
      const summary = `✅ *Document Ingested!*
      
📁 *Category:* ${categoryLabel}
${extractedAmt}${extractedDate}🏷️ *Tags:* ${tagsList}
📝 *OCR Text Snippet:*
\`\`\`text
${sanitizedOcr}${dbDoc.ocr_text && dbDoc.ocr_text.length > 150 ? '...' : ''}
\`\`\``;

      await editTelegramMessage(chat.id, statusMsgId, summary);
    } catch (ingestErr: any) {
      console.error('Ingest error in webhook:', ingestErr);
      await editTelegramMessage(chat.id, statusMsgId, `❌ Document ingestion failed: ${ingestErr.message || 'unknown error'}`);
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error('Webhook endpoint failure:', err);
    return NextResponse.json({ error: 'Internal processing error' }, { status: 500 });
  }
}

// Telegram API helper operations

async function getTelegramFileUrl(fileId: string, token: string): Promise<string> {
  const fileRes = await fetch(`https://api.telegram.org/bot${token}/getFile?file_id=${fileId}`);
  if (!fileRes.ok) {
    throw new Error('Could not get file path from Telegram API');
  }
  const fileData = await fileRes.json();
  const filePath = fileData.result?.file_path;
  if (!filePath) {
    throw new Error('Telegram API returned empty file path');
  }
  return `https://api.telegram.org/file/bot${token}/${filePath}`;
}

async function sendTelegramMessage(chatId: number, text: string): Promise<number> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: text,
      parse_mode: 'Markdown',
    }),
  });
  if (!res.ok) {
    console.error('Error sending Telegram message:', await res.text());
    return 0;
  }
  const data = await res.json();
  return data.result?.message_id || 0;
}

async function editTelegramMessage(chatId: number, messageId: number, text: string): Promise<void> {
  if (!messageId) return;
  const token = process.env.TELEGRAM_BOT_TOKEN;
  await fetch(`https://api.telegram.org/bot${token}/editMessageText`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      message_id: messageId,
      text: text,
      parse_mode: 'Markdown',
    }),
  });
}
