'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Folder, FolderPlus, UploadCloud, Search, Filter, SortAsc, 
  Settings, LogOut, Sun, Moon, RefreshCw, AlertTriangle, FileText, 
  ChevronLeft, ChevronRight, User, Users, Copy, Check, MessageSquare, Globe, ExternalLink 
} from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import { supabase } from '@/lib/supabaseClient';
import { mockDb, FolderRecord } from '@/lib/mockDb';
import PreviewPane, { DocumentRecord } from '@/components/preview-pane';

export default function Dashboard() {
  const { theme, fontScale, toggleTheme, setFontScale } = useTheme();
  const router = useRouter();

  // Auth User state
  const [user, setUser] = useState<{ id: string; email: string; role: string; family_id: string; family_name?: string } | null>(null);
  const [isMock, setIsMock] = useState(false);

  // Core Data States
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [folders, setFolders] = useState<FolderRecord[]>([]);
  const [categories, setCategories] = useState<Array<{ key: string; display_name: string; color_code: string }>>([]);

  // UI Selection States
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null); // null = "All"
  const [selectedDoc, setSelectedDoc] = useState<DocumentRecord | null>(null);
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  
  // Search, Filters & Sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [sortBy, setSortBy] = useState('date_desc'); // date_desc, date_asc, name_asc, name_desc, amount_desc

  // Pagination (50 files per page)
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  // File Upload State
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Invite states
  const [inviteCopied, setInviteCopied] = useState(false);

  // Load user session
  useEffect(() => {
    const checkAuth = async () => {
      // 1. Check if mock demo user is active
      const storedDemo = localStorage.getItem('docvault-demo-user');
      if (storedDemo) {
        const parsed = JSON.parse(storedDemo);
        setUser(parsed);
        setIsMock(true);
        loadMockData();
        return;
      }

      // 2. Check real Supabase Auth
      if (supabase) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session && session.user) {
          // Fetch user profile from Database
          const { data: profile } = await supabase
            .from('users')
            .select('id, email, role, family_id')
            .eq('id', session.user.id)
            .single();

          if (profile) {
            // Get family workspace details
            const { data: family } = await supabase
              .from('families')
              .select('name')
              .eq('id', profile.family_id)
              .single();

            setUser({
              id: profile.id,
              email: profile.email,
              role: profile.role,
              family_id: profile.family_id,
              family_name: family?.name || 'My Family Workspace',
            });
            setIsMock(false);
            loadRealData(profile.family_id);
          } else {
            // Fallback if auth is OK but profile doesn't exist
            router.push('/');
          }
        } else {
          router.push('/');
        }
      } else {
        router.push('/');
      }
    };

    checkAuth();
  }, [router]);

  // Loaders
  const loadMockData = () => {
    setCategories(mockDb.getCategories());
    setFolders(mockDb.getFolders());
    setDocuments(mockDb.getDocuments());
  };

  const loadRealData = async (familyId: string) => {
    if (!supabase) return;
    
    // Categories lookup
    const { data: cats } = await supabase.from('document_categories').select('*');
    if (cats) setCategories(cats);

    // Folders
    const { data: fold } = await supabase.from('folders').select('*').eq('family_id', familyId);
    if (fold) setFolders(fold);

    // Documents
    const { data: docs } = await supabase.from('documents').select('*').eq('family_id', familyId);
    if (docs) setDocuments(docs);
  };

  const refreshData = async () => {
    if (isMock) {
      loadMockData();
    } else if (user) {
      loadRealData(user.family_id);
    }
  };

  // Sign out
  const handleSignOut = async () => {
    localStorage.removeItem('docvault-demo-user');
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.error('Error during Supabase sign out:', err);
      }
    }
    router.push('/');
  };

  // Copy Invite Code
  const handleCopyInvite = () => {
    if (!user) return;
    try {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(user.family_id);
        setInviteCopied(true);
        setTimeout(() => setInviteCopied(false), 2000);
      } else {
        throw new Error('Clipboard API not available');
      }
    } catch (err) {
      console.error('Copy failed, falling back:', err);
      alert(`Your Family Invite Code is: ${user.family_id}`);
    }
  };

  // Folder creation
  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newFolderName.trim();
    if (!cleanName || !user) return;

    if (cleanName.includes('/') || cleanName.includes('\\')) {
      alert('Folder name cannot contain slashes ("/" or "\\").');
      return;
    }

    if (cleanName.length > 50) {
      alert('Folder name cannot exceed 50 characters.');
      return;
    }

    try {
      if (isMock) {
        mockDb.createFolder(cleanName, user.family_id);
      } else if (supabase) {
        const { error } = await supabase.from('folders').insert({
          name: cleanName,
          family_id: user.family_id,
        });
        if (error) throw error;
      }
      setNewFolderName('');
      setIsCreateFolderOpen(false);
      refreshData();
    } catch (err) {
      console.error(err);
      alert('Error creating folder. Folder names must be unique.');
    }
  };

  // Document management actions (Update / Delete)
  const handleUpdateDocument = async (updatedDoc: DocumentRecord) => {
    try {
      if (isMock) {
        mockDb.updateDocument(updatedDoc);
      } else if (supabase) {
        const { error } = await supabase
          .from('documents')
          .update({
            category: updatedDoc.category,
            ocr_text: updatedDoc.ocr_text,
            metadata: updatedDoc.metadata,
            updated_at: new Date().toISOString(),
          })
          .eq('id', updatedDoc.id);
        if (error) throw error;
      }
      
      // Update selected state to match
      setSelectedDoc(updatedDoc);
      refreshData();
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleDeleteDocument = async (id: string) => {
    try {
      if (isMock) {
        mockDb.deleteDocument(id);
      } else if (supabase) {
        // Fetch document to delete from Google Drive?
        // Note: For full cleanup, we could hit an API endpoint that deletes from Drive
        // But the primary mandate is removing it from Supabase.
        const { error } = await supabase.from('documents').delete().eq('id', id);
        if (error) throw error;
      }
      setSelectedDoc(null);
      refreshData();
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  // Ingest simulation for Mock Sandbox uploads
  const simulateMockIngest = (file: File) => {
    if (!user) return;
    
    const reader = new FileReader();
    reader.onload = () => {
      const base64Data = reader.result as string;
      
      // Mock classifier simulation
      let simulatedCategory = 'other';
      let simulatedOcr = `Extracted Text from ${file.name}\n\n`;
      let amount: number | null = null;
      let tags = ['uploaded', 'sandbox'];

      const lowerName = file.name.toLowerCase();
      if (lowerName.includes('invoice') || lowerName.includes('bill')) {
        simulatedCategory = 'invoice';
        simulatedOcr += `INVOICE FOR SERVICES\nVendor: Acme Services Ltd\nDate: 2026-06-01\nTotal Amount Due: $249.99\n`;
        amount = 249.99;
        tags.push('bills', 'services');
      } else if (lowerName.includes('receipt') || lowerName.includes('store')) {
        simulatedCategory = 'receipt';
        simulatedOcr += `TASTY BURGERS CAFE\nSan Francisco, CA\nItems: 2x Combo Meals @ 12.00 : 24.00\nTotal Charge: $26.04\n`;
        amount = 26.04;
        tags.push('receipt', 'food', 'dining');
      } else if (lowerName.includes('passport') || lowerName.includes('id') || lowerName.includes('license')) {
        simulatedCategory = 'id_card';
        simulatedOcr += `DRIVER LICENSE\nName: John Doe\nLicense Number: CA-9821-JD\nExpiry Date: 2030-12-31\n`;
        tags.push('id', 'driver-license', 'official');
      } else if (lowerName.includes('contract') || lowerName.includes('agreement')) {
        simulatedCategory = 'contract';
        simulatedOcr += `MUTUAL NON-DISCLOSURE AGREEMENT\nThis Agreement is made on 2026-06-06 between Party A and Party B. Both parties agree to protect proprietary information...\n`;
        tags.push('nda', 'legal', 'agreement');
      }

      mockDb.createDocument({
        name: file.name,
        gdrive_file_id: base64Data, // Save dataUrl locally
        mime_type: file.type || 'application/octet-stream',
        source_platform: 'web',
        status: 'ready',
        ocr_text: simulatedOcr,
        category: simulatedCategory,
        metadata: {
          date: new Date().toISOString().split('T')[0],
          amount: amount,
          tags: tags,
        },
        folder_id: selectedFolderId,
        user_id: user.id,
        family_id: user.family_id,
      });

      setUploading(false);
      refreshData();
    };
    reader.readAsDataURL(file);
  };

  // File Upload Submission
  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || !user) return;
    setUploading(true);

    const file = files[0]; // Process one file at a time
    
    if (isMock) {
      simulateMockIngest(file);
      return;
    }

    try {
      const formData = new FormData();
      formData.append('file', file);
      if (selectedFolderId) {
        formData.append('folderId', selectedFolderId);
      }

      const res = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Server upload failed');
      }

      refreshData();
    } catch (err: any) {
      console.error(err);
      alert(`Upload Failed: ${err.message || 'unknown error'}`);
    } finally {
      setUploading(false);
    }
  };

  // Drag and drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleUploadFiles(e.dataTransfer.files);
    }
  };

  // Filter, Search, and Sort application on documents list
  const filteredDocuments = documents
    .filter((doc) => {
      // 1. Folder filter
      if (selectedFolderId && doc.folder_id !== selectedFolderId) return false;

      // 2. Category filter
      if (categoryFilter !== 'all' && doc.category !== categoryFilter) return false;

      // 3. Source platform filter
      if (sourceFilter !== 'all' && doc.source_platform !== sourceFilter) return false;

      // 4. Search query filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesName = doc.name.toLowerCase().includes(query);
        const matchesOcr = doc.ocr_text?.toLowerCase().includes(query) || false;
        const matchesTags = doc.metadata?.tags?.some(t => t.toLowerCase().includes(query)) || false;
        return matchesName || matchesOcr || matchesTags;
      }

      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'date_desc') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      if (sortBy === 'date_asc') {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      if (sortBy === 'name_asc') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'name_desc') {
        return b.name.localeCompare(a.name);
      }
      if (sortBy === 'amount_desc') {
        const amtA = a.metadata?.amount || 0;
        const amtB = b.metadata?.amount || 0;
        return amtB - amtA;
      }
      return 0;
    });

  // Calculate Paginated subset (enforcing display limits)
  const totalPages = Math.ceil(filteredDocuments.length / itemsPerPage);
  const paginatedDocuments = filteredDocuments.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Reset page when queries change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedFolderId, searchQuery, categoryFilter, sourceFilter, sortBy]);

  if (!user) {
    return (
      <div className="flex flex-1 items-center justify-center bg-background min-h-screen">
        <div className="text-center p-4">
          <span className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin block mx-auto mb-4"></span>
          <p className="text-sm font-semibold text-slate-400">Loading user workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 bg-background text-foreground min-h-screen relative">
      {/* Background glow decoration */}
      <div className="absolute top-0 right-0 w-[400px] h-[400px] rounded-full bg-primary/5 blur-[100px] pointer-events-none"></div>
      
      {/* Dashboard Top Navigation */}
      <header className="glass-panel mx-4 mt-4 p-4 border-slate-900 light-theme:border-slate-200 flex justify-between items-center z-10">
        <div className="flex items-center gap-3">
          <FileText className="w-6 h-6 text-primary" />
          <div>
            <h1 className="font-extrabold text-lg bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              DocVault Dashboard
            </h1>
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-semibold mt-0.5">
              <Users className="w-3.5 h-3.5 text-slate-500" />
              <span className="truncate max-w-[200px]" title={user.family_name}>
                {user.family_name}
              </span>
              {isMock && (
                <span className="px-1.5 py-0.2 text-[9px] bg-cyan-950 text-cyan-300 border border-cyan-800 rounded-full font-bold">
                  SANDBOX
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Dashboard Actions */}
        <div className="flex items-center gap-3">
          
          {/* Invite Code Generator Button */}
          <button
            onClick={handleCopyInvite}
            className="hidden sm:flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-slate-900/60 light-theme:bg-slate-100 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 hover:text-slate-100 cursor-pointer shadow-sm"
            title="Copy Family Invite Code"
            id="btn-copy-invite"
          >
            {inviteCopied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                <span>Invite Member</span>
              </>
            )}
          </button>

          {/* Admin console Settings console Link */}
          {user.role === 'admin' && (
            <button
              onClick={() => router.push('/admin')}
              className="p-2 rounded-lg bg-slate-900/60 light-theme:bg-slate-100 hover:bg-slate-850 border border-slate-800 text-slate-350 hover:text-primary transition-all cursor-pointer shadow-sm"
              title="Admin Settings Console"
              id="btn-admin-console"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}

          {/* Font Scale Control */}
          <select
            value={fontScale}
            onChange={(e) => setFontScale(e.target.value as any)}
            className="py-1.5 px-2.5 rounded-lg bg-slate-900/60 light-theme:bg-slate-100 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 light-theme:text-slate-700 cursor-pointer shadow-sm focus:outline-none focus:ring-1 focus:ring-primary/50"
            title="Adjust Font Size"
            id="select-font-scale-dashboard"
          >
            <option value="small" className="bg-slate-950 text-slate-200">A- (Small)</option>
            <option value="medium" className="bg-slate-950 text-slate-200">A (Medium)</option>
            <option value="large" className="bg-slate-950 text-slate-200">A+ (Large)</option>
          </select>

          {/* Theme Control */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg bg-slate-900/60 light-theme:bg-slate-100 hover:bg-slate-850 border border-slate-800 text-slate-350 hover:text-primary transition-all cursor-pointer shadow-sm"
            title="Toggle theme"
          >
            <Sun className="w-4 h-4 block light-theme:hidden text-amber-400" />
            <Moon className="w-4 h-4 hidden light-theme:block text-slate-800" />
          </button>

          {/* Sign Out */}
          <button
            onClick={handleSignOut}
            className="flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-red-950/20 hover:bg-red-950/40 border border-red-900/25 text-xs font-bold text-red-400 hover:text-red-350 transition-all cursor-pointer shadow-sm"
            title="Sign Out"
            id="btn-sign-out"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Sign Out</span>
          </button>

        </div>
      </header>

      {/* Workspace Grid Layout */}
      <main className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-5 p-4 z-10">
        
        {/* LEFT COLUMN: Sidebar (Folders & Upload) (Col 3) */}
        <div className="md:col-span-3 flex flex-col gap-4">
          
          {/* Virtual Folder Navigator */}
          <div className="glass-panel p-4 flex flex-col min-h-[200px]">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-xs font-extrabold text-slate-400 light-theme:text-slate-500 uppercase tracking-wider">
                Virtual Folders
              </h3>
              <button
                onClick={() => setIsCreateFolderOpen(!isCreateFolderOpen)}
                className="p-1 rounded bg-slate-900 light-theme:bg-slate-100 text-slate-400 hover:text-primary cursor-pointer border border-slate-800 light-theme:border-slate-200"
                title="Create New Folder"
                id="btn-open-create-folder"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Inline Folder Creation Form */}
            {isCreateFolderOpen && (
              <form onSubmit={handleCreateFolder} className="mb-3 flex gap-1 animate-fade-in">
                <input
                  type="text"
                  required
                  placeholder="Folder name..."
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  className="flex-1 px-2.5 py-1 rounded-md glass-input text-xs"
                  id="input-new-folder-name"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 bg-primary text-slate-950 rounded-md text-xs font-bold cursor-pointer hover:opacity-90"
                  id="btn-submit-folder"
                >
                  Create
                </button>
              </form>
            )}

            {/* Folders List */}
            <div className="flex-1 space-y-1 overflow-y-auto max-h-[220px] md:max-h-[300px]">
              <button
                onClick={() => setSelectedFolderId(null)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-left ${
                  selectedFolderId === null 
                    ? 'bg-primary/15 border border-primary/20 text-primary' 
                    : 'text-slate-300 hover:bg-slate-900/40 light-theme:hover:bg-slate-100 border border-transparent'
                }`}
              >
                <Folder className="w-4 h-4 flex-shrink-0" />
                <span>All Documents</span>
                <span className="ml-auto text-[10px] opacity-60 font-semibold">{documents.length}</span>
              </button>

              {folders.map((f) => {
                const count = documents.filter(d => d.folder_id === f.id).length;
                return (
                  <button
                    key={f.id}
                    onClick={() => setSelectedFolderId(f.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-left ${
                      selectedFolderId === f.id 
                        ? 'bg-primary/15 border border-primary/20 text-primary' 
                        : 'text-slate-300 hover:bg-slate-900/40 light-theme:hover:bg-slate-100 border border-transparent'
                    }`}
                  >
                    <Folder className="w-4 h-4 flex-shrink-0 text-slate-400" />
                    <span className="truncate">{f.name}</span>
                    <span className="ml-auto text-[10px] opacity-60 font-semibold">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Upload Documents Zone */}
          <div 
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            className={`glass-panel p-6 border-dashed flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 ${
              dragActive ? 'border-primary bg-primary/5' : 'border-slate-800 light-theme:border-slate-300 hover:border-slate-650'
            }`}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={(e) => handleUploadFiles(e.target.files)}
              className="hidden"
              accept=".pdf,.png,.jpg,.jpeg"
            />
            {uploading ? (
              <div className="space-y-2.5">
                <span className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin block mx-auto"></span>
                <span className="text-xs font-bold text-slate-400 block">Uploading & Processing...</span>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-full bg-slate-900 light-theme:bg-slate-100 border border-slate-800 light-theme:border-slate-200 flex items-center justify-center mx-auto text-slate-400">
                  <UploadCloud className="w-5 h-5 text-slate-300" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-200 light-theme:text-slate-800 block">
                    Upload new scan
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-1">
                    Drag & drop or click to browse<br/>PDF, PNG, JPG files
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Telegram Ingest Instructions */}
          <div className="glass-panel p-4 border-slate-900 light-theme:border-slate-200 text-xs space-y-3">
            <h4 className="font-bold text-slate-200 light-theme:text-slate-800 flex items-center gap-1.5">
              <svg className="w-4.5 h-4.5 fill-current text-[#0088cc] flex-shrink-0" viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69.01-.03.01-.14-.07-.2-.08-.06-.19-.04-.27-.02-.12.02-1.98 1.25-5.59 3.69-.53.36-1 .54-1.42.53-.46-.01-1.35-.26-2.01-.48-.81-.27-1.46-.41-1.4-.87.03-.24.36-.49.99-.75 3.87-1.68 6.45-2.79 7.74-3.32 3.68-1.53 4.44-1.8 4.94-1.8.11 0 .35.03.5.15.13.1.17.24.19.34.02.13.03.35.01.52z"/>
              </svg>
              <span>Ingest via Telegram</span>
            </h4>
            <div className="space-y-2 text-slate-400 light-theme:text-slate-500 pl-1 leading-relaxed text-[11px]">
              <p>
                1. Chat with the bot and send <code className="bg-slate-900 light-theme:bg-slate-100 border border-slate-800 light-theme:border-slate-300 px-1 py-0.5 rounded text-[10px] text-slate-200 light-theme:text-slate-800 font-mono">/start</code> or <code className="bg-slate-900 light-theme:bg-slate-100 border border-slate-800 light-theme:border-slate-300 px-1 py-0.5 rounded text-[10px] text-slate-200 light-theme:text-slate-800 font-mono">/link</code> to get your Chat ID.
              </p>
              <p>
                2. Input your Chat ID on the Web Settings console to authorize your link.
              </p>
              <p className="font-bold text-slate-300 light-theme:text-slate-700 pt-0.5">
                Telegram Message Format:
              </p>
              <ul className="list-disc list-inside space-y-1 pl-1 text-[10px]">
                <li><span className="font-semibold text-slate-200 light-theme:text-slate-700">Documents:</span> Attach or forward any PDF file directly.</li>
                <li><span className="font-semibold text-slate-200 light-theme:text-slate-700">Photos:</span> Send photos of receipts, paper scans, or bills.</li>
                <li><span className="font-semibold text-slate-200 light-theme:text-slate-700">AI Automation:</span> The bot reads text via OCR and tags documents instantly.</li>
              </ul>
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: Document Table & Controls (Col 9) */}
        <div className="md:col-span-9 flex flex-col gap-4">
          
          {/* Controls top bar */}
          <div className="glass-panel p-4 border-slate-900 light-theme:border-slate-200 flex flex-col md:flex-row gap-3 md:items-center justify-between">
            {/* Search */}
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Search scans, OCR content, tags..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-1.5 rounded-lg glass-input text-xs"
                id="input-search"
              />
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>

            {/* Filters & Sorters */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Category Filter */}
              <div className="flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-slate-500" />
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-md glass-input text-[11px] font-semibold"
                >
                  <option value="all">All Categories</option>
                  {categories.map(c => (
                    <option key={c.key} value={c.key}>{c.display_name}</option>
                  ))}
                </select>
              </div>

              {/* Source Filter */}
              <div className="flex items-center gap-1.5">
                <select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-md glass-input text-[11px] font-semibold"
                >
                  <option value="all">All Sources</option>
                  <option value="web">Web Uploads</option>
                  <option value="telegram">Telegram Bot</option>
                </select>
              </div>

              {/* Sort selector */}
              <div className="flex items-center gap-1.5">
                <SortAsc className="w-3.5 h-3.5 text-slate-500" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-2.5 py-1.5 rounded-md glass-input text-[11px] font-semibold"
                >
                  <option value="date_desc">Newest First</option>
                  <option value="date_asc">Oldest First</option>
                  <option value="name_asc">Name A-Z</option>
                  <option value="name_desc">Name Z-A</option>
                  <option value="amount_desc">Amount High-Low</option>
                </select>
              </div>

              {/* Manual Reload */}
              <button 
                onClick={refreshData}
                className="p-1.5 rounded-md bg-slate-900 light-theme:bg-slate-100 hover:bg-slate-800 text-slate-450 hover:text-slate-200 border border-slate-800 light-theme:border-slate-200 cursor-pointer shadow-sm"
                title="Refresh Documents list"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Documents View Grid/List */}
          <div className="glass-panel flex-1 border-slate-900 light-theme:border-slate-200 flex flex-col overflow-hidden min-h-[400px]">
            <div className="flex-1 overflow-x-auto overflow-y-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-900 light-theme:border-slate-200 text-slate-400 light-theme:text-slate-500 font-extrabold uppercase bg-slate-950/20">
                    <th className="py-3 px-4">Document Title</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Amount</th>
                    <th className="py-3 px-3">Channel</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3 text-center">G-Drive</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900 light-theme:divide-slate-200">
                  {paginatedDocuments.map((doc) => {
                    const catObj = categories.find(c => c.key === doc.category);
                    const docTags = doc.metadata?.tags || [];

                    return (
                      <tr 
                        key={doc.id}
                        onClick={() => setSelectedDoc(doc)}
                        className={`hover:bg-primary/5 light-theme:hover:bg-slate-100 transition-all cursor-pointer ${
                          selectedDoc?.id === doc.id ? 'bg-primary/10 light-theme:bg-slate-100' : ''
                        }`}
                      >
                        {/* Name & Mime/Tags */}
                        <td className="py-3.5 px-4 font-bold text-slate-100 light-theme:text-slate-800 max-w-[240px]">
                          <div className="truncate" title={doc.name}>{doc.name}</div>
                          {docTags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {docTags.slice(0, 3).map(t => (
                                <span key={t} className="px-1.5 py-0.2 rounded bg-slate-950/40 text-[9px] font-bold text-slate-400">
                                  {t}
                                </span>
                              ))}
                              {docTags.length > 3 && (
                                <span className="text-[9px] text-slate-500 font-semibold">
                                  +{docTags.length - 3} more
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Category Badge */}
                        <td className="py-3.5 px-3">
                          <span 
                            className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold"
                            style={{ 
                              backgroundColor: `${catObj?.color_code || '#6B7280'}20`, 
                              color: catObj?.color_code || '#94A3B8',
                              border: `1px solid ${catObj?.color_code || '#6B7280'}30`
                            }}
                          >
                            {catObj?.display_name || 'Other'}
                          </span>
                        </td>

                        {/* Date */}
                        <td className="py-3.5 px-3 text-slate-300 light-theme:text-slate-600 font-medium whitespace-nowrap">
                          {doc.metadata?.date || '—'}
                        </td>

                        {/* Amount */}
                        <td className="py-3.5 px-3 font-mono font-bold text-slate-200 light-theme:text-slate-800 whitespace-nowrap">
                          {doc.metadata?.amount ? `$${Number(doc.metadata.amount).toFixed(2)}` : '—'}
                        </td>

                        {/* Ingestion Source */}
                        <td className="py-3.5 px-3 text-slate-350 light-theme:text-slate-500">
                          {doc.source_platform === 'telegram' ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              <MessageSquare className="w-3 h-3 text-[#0088cc]" />
                              <span>Bot</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              <Globe className="w-3 h-3 text-cyan-400" />
                              <span>Web</span>
                            </span>
                          )}
                        </td>

                        {/* Ingestion Status */}
                        <td className="py-3.5 px-3 text-center">
                          <span className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            doc.status === 'ready' ? 'text-emerald-400 bg-emerald-950/20' :
                            doc.status === 'processing' ? 'text-cyan-400 bg-cyan-950/20 animate-pulse' :
                            'text-red-400 bg-red-950/20'
                          }`}>
                            {doc.status}
                          </span>
                        </td>

                        {/* Google Drive Link */}
                        <td className="py-3.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                          {isMock ? (
                            <button
                              onClick={() => alert("DocVault Sandbox: Google Drive storage is simulated. This file is saved inside your local browser storage.")}
                              className="p-1 rounded hover:bg-slate-900/60 light-theme:hover:bg-slate-200 text-slate-500 hover:text-primary transition-all cursor-pointer inline-flex items-center"
                              title="Google Drive (Simulated)"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <a
                              href={`https://drive.google.com/file/d/${doc.gdrive_file_id}/view`}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1 rounded hover:bg-slate-900/60 light-theme:hover:bg-slate-200 text-slate-500 hover:text-primary transition-all cursor-pointer inline-flex items-center"
                              title="Open in Google Drive"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </td>

                      </tr>
                    );
                  })}

                  {filteredDocuments.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500 font-semibold">
                        <AlertTriangle className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                        <p>No documents found matching the filters</p>
                        <p className="text-[10px] text-slate-500 mt-1 font-normal">
                          Try tweaking your query or upload new files above!
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {filteredDocuments.length > itemsPerPage && (
              <div className="p-4 border-t border-slate-900 light-theme:border-slate-200 flex justify-between items-center text-xs bg-slate-950/30">
                <span className="text-slate-400 font-semibold">
                  Showing {(currentPage - 1) * itemsPerPage + 1} - {Math.min(currentPage * itemsPerPage, filteredDocuments.length)} of {filteredDocuments.length}
                </span>
                
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(c => Math.max(c - 1, 1))}
                    disabled={currentPage === 1}
                    className="p-1.5 rounded bg-slate-900 hover:bg-slate-850 text-slate-350 hover:text-slate-100 disabled:opacity-50 border border-slate-800 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-slate-300 font-bold px-2">Page {currentPage} of {totalPages}</span>
                  <button
                    onClick={() => setCurrentPage(c => Math.min(c + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    className="p-1.5 rounded bg-slate-900 hover:bg-slate-850 text-slate-350 hover:text-slate-100 disabled:opacity-50 border border-slate-800 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>

      </main>

      {/* Slide-out Preview Pane */}
      {selectedDoc && (
        <PreviewPane
          document={selectedDoc}
          categories={categories}
          onClose={() => setSelectedDoc(null)}
          onUpdate={handleUpdateDocument}
          onDelete={handleDeleteDocument}
          isMockMode={isMock}
        />
      )}
    </div>
  );
}
