import { google } from 'googleapis';
import { Readable } from 'stream';

const clientEmail = process.env.GOOGLE_CLIENT_EMAIL || '';
const privateKey = process.env.GOOGLE_PRIVATE_KEY || '';
const rootFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID || '';

const isConfigured = clientEmail && privateKey;

function getDriveClient() {
  if (!isConfigured) {
    throw new Error('Google Drive credentials are not configured');
  }

  // Handle newline escapes in private key (crucial for Windows/dotenv/Vercel)
  const formattedPrivateKey = privateKey.replace(/\\n/g, '\n');

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: formattedPrivateKey,
    scopes: ['https://www.googleapis.com/auth/drive']
  });

  return google.drive({ version: 'v3', auth });
}

/**
 * Searches for a folder with the given name under the parent folder, or creates it if it doesn't exist.
 */
export async function getOrCreateFamilyFolder(familyId: string): Promise<string> {
  const drive = getDriveClient();

  // 1. Search for existing folder named `familyId`
  let q = `mimeType = 'application/vnd.google-apps.folder' and name = '${familyId}' and trashed = false`;
  if (rootFolderId) {
    q += ` and '${rootFolderId}' in parents`;
  }

  const response = await drive.files.list({
    q,
    fields: 'files(id, name)',
    spaces: 'drive',
  });

  const files = response.data.files || [];
  if (files.length > 0 && files[0].id) {
    return files[0].id;
  }

  // 2. Create the folder if not found
  const fileMetadata: any = {
    name: familyId,
    mimeType: 'application/vnd.google-apps.folder',
  };

  if (rootFolderId) {
    fileMetadata.parents = [rootFolderId];
  }

  const folder = await drive.files.create({
    requestBody: fileMetadata,
    fields: 'id',
  });

  if (!folder.data.id) {
    throw new Error(`Failed to create Google Drive folder for family: ${familyId}`);
  }

  return folder.data.id;
}

/**
 * Uploads a file buffer to Google Drive inside the specific family folder.
 */
export async function uploadToDrive(
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string,
  familyId: string
): Promise<string> {
  const drive = getDriveClient();
  const folderId = await getOrCreateFamilyFolder(familyId);

  // Convert buffer to readable stream for googleapis body
  const stream = new Readable();
  stream.push(fileBuffer);
  stream.push(null);

  const fileMetadata = {
    name: fileName,
    parents: [folderId],
  };

  const media = {
    mimeType: mimeType,
    body: stream,
  };

  const response = await drive.files.create({
    requestBody: fileMetadata,
    media: media,
    fields: 'id',
  });

  if (!response.data.id) {
    throw new Error(`Failed to upload file ${fileName} to Google Drive`);
  }

  return response.data.id;
}

/**
 * Downloads a file from Google Drive as a Buffer.
 */
export async function downloadFromDrive(fileId: string): Promise<{ buffer: Buffer; mimeType: string; fileName: string }> {
  const drive = getDriveClient();

  // Get metadata first to get mimeType and name
  const meta = await drive.files.get({
    fileId,
    fields: 'name, mimeType',
  });

  const response = await drive.files.get(
    { fileId, alt: 'media' },
    { responseType: 'arraybuffer' }
  );

  return {
    buffer: Buffer.from(response.data as ArrayBuffer),
    mimeType: meta.data.mimeType || 'application/octet-stream',
    fileName: meta.data.name || 'document',
  };
}
