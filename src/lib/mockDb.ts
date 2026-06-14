import { DocumentRecord } from '@/components/preview-pane';

export interface FolderRecord {
  id: string;
  name: string;
  family_id: string;
  created_at: string;
}

const DEFAULT_CATEGORIES = [
  { key: 'invoice', display_name: 'Invoice', description: 'Bill or request for payment from vendor', color_code: '#EF4444' },
  { key: 'receipt', display_name: 'Receipt', description: 'Proof of payment for retail or services', color_code: '#10B981' },
  { key: 'contract', display_name: 'Contract', description: 'Legally binding agreement or document', color_code: '#3B82F6' },
  { key: 'id_card', display_name: 'Identification', description: 'Passports, driving licenses, and IDs', color_code: '#8B5CF6' },
  { key: 'medical', display_name: 'Medical Document', description: 'Health records, prescription scans, or lab tests', color_code: '#EC4899' },
  { key: 'personal', display_name: 'Personal', description: 'General archives, letters, or household scans', color_code: '#F59E0B' },
  { key: 'other', display_name: 'Other', description: 'Unsorted or custom category types', color_code: '#6B7280' },
];

export interface MemberRecord {
  id: string;
  email: string;
  role: 'admin' | 'member';
  family_id: string;
  created_at: string;
}

const DEFAULT_MEMBERS: MemberRecord[] = [
  { id: 'demo-admin-id', email: 'admin@vaultfamily.io', role: 'admin', family_id: 'demo-family-789', created_at: new Date().toISOString() },
  { id: 'demo-member-id', email: 'member@vaultfamily.io', role: 'member', family_id: 'demo-family-789', created_at: new Date().toISOString() },
  { id: 'demo-grandpa-id', email: 'grandpa@vaultfamily.io', role: 'member', family_id: 'demo-family-789', created_at: new Date().toISOString() },
];

const DEFAULT_FOLDERS: FolderRecord[] = [
  { id: 'f-1', name: 'Tax Documents 2026', family_id: 'demo-family-789', created_at: new Date().toISOString() },
  { id: 'f-2', name: 'Identity & Passes', family_id: 'demo-family-789', created_at: new Date().toISOString() },
  { id: 'f-3', name: 'Home Bills & Utilities', family_id: 'demo-family-789', created_at: new Date().toISOString() },
];

// Seed some highly realistic mock documents with OCR text
const DEFAULT_DOCUMENTS: DocumentRecord[] = [
  {
    id: 'doc-1',
    name: 'IRS_Tax_Return_Form_1040.pdf',
    gdrive_file_id: 'mock-pdf-1',
    mime_type: 'application/pdf',
    source_platform: 'web',
    status: 'ready',
    ocr_text: `DEPARTMENT OF THE TREASURY - INTERNAL REVENUE SERVICE\nU.S. Individual Income Tax Return 2025\n\nName: John Doe & Jane Doe\nFiling Status: Married filing jointly\nSocial Security Number: XXX-XX-6789\n\n1. Wages, salaries, tips: $125,000.00\n2. Taxable interest: $450.00\n3. Taxable amount: $118,400.00\n4. Standard deduction: $29,200.00\n5. Total income tax liability due: $12,450.00\n\nSign Here: John Doe, Jane Doe. Date: 2026-04-12.`,
    category: 'invoice',
    metadata: {
      date: '2026-04-12',
      amount: 12450.00,
      tags: ['taxes', 'irs', 'income', 'joint-return']
    },
    created_at: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(), // 3 days ago
    updated_at: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString()
  },
  {
    id: 'doc-2',
    name: 'Passport_John_Doe_Scan.png',
    gdrive_file_id: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><rect width="100%" height="100%" fill="%231e293b"/><text x="20" y="50" fill="%2338bdf8" font-family="sans-serif" font-weight="bold" font-size="18">PASSPORT</text><text x="20" y="90" fill="%23f8fafc" font-family="monospace" font-size="12">SURNAME: DOE</text><text x="20" y="110" fill="%23f8fafc" font-family="monospace" font-size="12">GIVEN NAME: JOHN</text><text x="20" y="130" fill="%23f8fafc" font-family="monospace" font-size="12">PASSPORT NO: A8983271</text><circle cx="230" cy="100" r="40" fill="%233b82f6" opacity="0.5"/></svg>',
    mime_type: 'image/png',
    source_platform: 'telegram',
    telegram_message_id: '501',
    status: 'ready',
    ocr_text: `UNITED STATES OF AMERICA PASSPORT\nType: P\nCode: USA\nPassport No: A8983271\nSurname: DOE\nGiven Names: JOHN\nNationality: UNITED STATES OF AMERICA\nDate of Birth: 15 OCT 1985\nSex: M\nPlace of Birth: CALIFORNIA, USA\nDate of Issue: 22 MAY 2020\nDate of Expiration: 21 MAY 2030`,
    category: 'id_card',
    metadata: {
      date: '2020-05-22',
      amount: null,
      tags: ['passport', 'id', 'travel', 'official']
    },
    created_at: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString()
  },
  {
    id: 'doc-3',
    name: 'Home_Depot_Receipt.jpg',
    gdrive_file_id: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300" viewBox="0 0 200 300"><rect width="100%" height="100%" fill="%23f1f5f9"/><text x="10" y="30" fill="%23ea580c" font-family="sans-serif" font-weight="bold" font-size="16">THE HOME DEPOT</text><line x1="10" y1="45" x2="190" y2="45" stroke="%23cbd5e1" stroke-width="2"/><text x="10" y="75" fill="%23334155" font-family="monospace" font-size="10">2x HAMMER @ 15.00 : 30.00</text><text x="10" y="95" fill="%23334155" font-family="monospace" font-size="10">1x LED LIGHTBULB : 12.50</text><text x="10" y="130" fill="%230f172a" font-family="monospace" font-weight="bold" font-size="12">TOTAL DUE: $42.50</text><circle cx="150" cy="220" r="30" fill="%2310b981" opacity="0.3"/></svg>',
    mime_type: 'image/jpeg',
    source_platform: 'telegram',
    telegram_message_id: '502',
    status: 'ready',
    ocr_text: `THE HOME DEPOT\nSTORE #4102 - SAN FRANCISCO, CA\nDATE: 2026-05-18 TIME: 14:23\n\nITEMS SOLD:\n2x 16oz STEEL HAMMER @ $15.00 = $30.00\n1x ECO-SMART LED LIGHTBULBS = $12.50\n\nSUBTOTAL: $42.50\nSALES TAX (8.5%): $3.61\nTOTAL AMOUNT DUE: $46.11\n\nPAID: VISA ************4321\nTHANK YOU FOR SHOPPING AT HOME DEPOT!`,
    category: 'receipt',
    metadata: {
      date: '2026-05-18',
      amount: 46.11,
      tags: ['receipt', 'tools', 'repair', 'hardware']
    },
    created_at: new Date(Date.now() - 12 * 3600 * 1000).toISOString(), // 12 hours ago
    updated_at: new Date(Date.now() - 12 * 3600 * 1000).toISOString()
  },
  {
    id: 'doc-4',
    name: 'PG_and_E_Electricity_Bill.pdf',
    gdrive_file_id: 'mock-pdf-4',
    mime_type: 'application/pdf',
    source_platform: 'web',
    status: 'ready',
    ocr_text: `PACIFIC GAS AND ELECTRIC COMPANY (PG&E)\nAccount Number: 987654321-0\nService Period: 2026-04-10 to 2026-05-09\n\nELECTRIC CHARGES:\nTier 1 usage (350 kWh): $87.50\nTier 2 usage (120 kWh): $38.40\nGAS CHARGES:\nUsage (22 therms): $29.10\n\nTOTAL CURRENT CHARGES DUE BY 2026-05-28: $155.00\n\nPlease pay promptly to avoid service interruptions.`,
    category: 'invoice',
    metadata: {
      date: '2026-05-09',
      amount: 155.00,
      tags: ['invoice', 'pge', 'electricity', 'utility', 'house']
    },
    created_at: new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString()
  }
];

// Helper to initialize local storage
function initializeStorage() {
  if (typeof window === 'undefined') return;
  
  if (!localStorage.getItem('docvault-seeded')) {
    localStorage.setItem('docvault-folders', JSON.stringify(DEFAULT_FOLDERS));
    localStorage.setItem('docvault-documents', JSON.stringify(DEFAULT_DOCUMENTS));
    localStorage.setItem('docvault-members', JSON.stringify(DEFAULT_MEMBERS));
    localStorage.setItem('docvault-seeded', 'true');
  }
}

export const mockDb = {
  getCategories: () => DEFAULT_CATEGORIES,

  getFolders: (): FolderRecord[] => {
    initializeStorage();
    if (typeof window === 'undefined') return DEFAULT_FOLDERS;
    const folders = localStorage.getItem('docvault-folders');
    return folders ? JSON.parse(folders) : DEFAULT_FOLDERS;
  },

  createFolder: (name: string, familyId: string): FolderRecord => {
    initializeStorage();
    const folders = mockDb.getFolders();
    const newFolder: FolderRecord = {
      id: `f-${Date.now()}`,
      name: name.trim(),
      family_id: familyId,
      created_at: new Date().toISOString()
    };
    localStorage.setItem('docvault-folders', JSON.stringify([...folders, newFolder]));
    return newFolder;
  },

  getDocuments: (): DocumentRecord[] => {
    initializeStorage();
    if (typeof window === 'undefined') return DEFAULT_DOCUMENTS;
    const docs = localStorage.getItem('docvault-documents');
    return docs ? JSON.parse(docs) : DEFAULT_DOCUMENTS;
  },

  createDocument: (doc: Omit<DocumentRecord, 'id' | 'created_at' | 'updated_at'>): DocumentRecord => {
    initializeStorage();
    const docs = mockDb.getDocuments();
    const newDoc: DocumentRecord = {
      ...doc,
      id: `doc-${Date.now()}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    localStorage.setItem('docvault-documents', JSON.stringify([newDoc, ...docs]));
    return newDoc;
  },

  updateDocument: (updatedDoc: DocumentRecord): DocumentRecord => {
    initializeStorage();
    const docs = mockDb.getDocuments();
    const newDocs = docs.map(d => d.id === updatedDoc.id ? updatedDoc : d);
    localStorage.setItem('docvault-documents', JSON.stringify(newDocs));
    return updatedDoc;
  },

  deleteDocument: (id: string): void => {
    initializeStorage();
    const docs = mockDb.getDocuments();
    const newDocs = docs.filter(d => d.id !== id);
    localStorage.setItem('docvault-documents', JSON.stringify(newDocs));
  },

  getMembers: (): MemberRecord[] => {
    initializeStorage();
    if (typeof window === 'undefined') return DEFAULT_MEMBERS;
    const members = localStorage.getItem('docvault-members');
    return members ? JSON.parse(members) : DEFAULT_MEMBERS;
  },

  updateMemberRole: (id: string, role: 'admin' | 'member'): void => {
    initializeStorage();
    const members = mockDb.getMembers();
    const updated = members.map(m => m.id === id ? { ...m, role } : m);
    localStorage.setItem('docvault-members', JSON.stringify(updated));
  },

  deleteMember: (id: string): void => {
    initializeStorage();
    const members = mockDb.getMembers();
    const filtered = members.filter(m => m.id !== id);
    localStorage.setItem('docvault-members', JSON.stringify(filtered));
  },
};
