'use client';

import React, { useState, useEffect } from 'react';
import { 
  RotateCw, ZoomIn, ZoomOut, Sun, Copy, Check, Save, Trash2, 
  Tag, Calendar, DollarSign, X, FileText, Download, Eye, ExternalLink 
} from 'lucide-react';

export interface DocumentRecord {
  id: string;
  name: string;
  gdrive_file_id: string;
  mime_type: string;
  source_platform: 'web' | 'telegram';
  telegram_message_id?: string | null;
  status: 'pending' | 'processing' | 'ready' | 'failed';
  ocr_text?: string | null;
  category?: string | null;
  metadata?: {
    date?: string | null;
    amount?: number | null;
    tags?: string[];
  };
  folder_id?: string | null;
  user_id?: string;
  family_id?: string;
  created_at: string;
  updated_at: string;
}

interface PreviewPaneProps {
  document: DocumentRecord;
  categories: Array<{ key: string; display_name: string; color_code: string }>;
  onClose: () => void;
  onUpdate: (doc: DocumentRecord) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  isMockMode?: boolean;
}

export default function PreviewPane({ 
  document, 
  categories, 
  onClose, 
  onUpdate, 
  onDelete,
  isMockMode = false
}: PreviewPaneProps) {
  // Visual adjustments
  const [rotate, setRotate] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [brightness, setBrightness] = useState(100);

  const [ocrText, setOcrText] = useState(document.ocr_text || '');
  const [filenameCopied, setFilenameCopied] = useState(false);
  
  // Edit states
  const [category, setCategory] = useState(document.category || 'other');
  const [docDate, setDocDate] = useState(document.metadata?.date || '');
  const [amount, setAmount] = useState<string>(document.metadata?.amount?.toString() || '');
  const [tags, setTags] = useState<string[]>(document.metadata?.tags || []);
  const [newTag, setNewTag] = useState('');
  
  // Utility states
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Sync edits when document changes
  useEffect(() => {
    setCategory(document.category || 'other');
    setDocDate(document.metadata?.date || '');
    setAmount(document.metadata?.amount?.toString() || '');
    setTags(document.metadata?.tags || []);
    setOcrText(document.ocr_text || '');
    setRotate(0);
    setZoom(1);
    setBrightness(100);
  }, [document]);

  // Adjustments handlers
  const handleRotate = () => {
    setRotate((r) => (r + 90) % 360);
  };

  const handleZoomIn = () => {
    setZoom((z) => Math.min(z + 0.2, 3));
  };

  const handleZoomOut = () => {
    setZoom((z) => Math.max(z - 0.2, 0.5));
  };

  // Copy OCR text
  const handleCopyText = () => {
    if (!ocrText) return;
    navigator.clipboard.writeText(ocrText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyFilename = () => {
    try {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(document.name);
        setFilenameCopied(true);
        setTimeout(() => setFilenameCopied(false), 2000);
      } else {
        throw new Error('Clipboard API not available');
      }
    } catch (err) {
      console.error(err);
      alert(`Filename: ${document.name}`);
    }
  };

  // Tag management
  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTag = newTag.trim().toLowerCase();
    if (cleanTag && !tags.includes(cleanTag)) {
      setTags([...tags, cleanTag]);
      setNewTag('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(t => t !== tagToRemove));
  };

  // Save changes
  const handleSave = async () => {
    const parsedAmount = amount ? parseFloat(amount) : null;
    if (parsedAmount !== null && isNaN(parsedAmount)) {
      alert('Amount must be a valid number.');
      return;
    }

    setSaving(true);
    try {
      const updatedDoc: DocumentRecord = {
        ...document,
        category,
        ocr_text: ocrText || null,
        metadata: {
          ...document.metadata,
          date: docDate || null,
          amount: parsedAmount,
          tags: tags,
        },
        updated_at: new Date().toISOString(),
      };
      await onUpdate(updatedDoc);
    } catch (err) {
      console.error(err);
      alert('Failed to save document updates.');
    } finally {
      setSaving(false);
    }
  };

  // Delete document
  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this document? This cannot be undone.')) return;
    setDeleting(true);
    try {
      await onDelete(document.id);
      onClose();
    } catch (err) {
      console.error(err);
      alert('Failed to delete document.');
    } finally {
      setDeleting(false);
    }
  };

  // File Preview Source URL
  const previewUrl = isMockMode 
    ? (document.gdrive_file_id.startsWith('data:') ? document.gdrive_file_id : '')
    : `/api/documents/preview?fileId=${document.gdrive_file_id}`;

  const isImage = document.mime_type.startsWith('image/');
  const isPdf = document.mime_type === 'application/pdf';

  return (
    <div className="fixed inset-y-0 right-0 z-40 w-full md:w-[650px] bg-slate-950/95 light-theme:bg-white/95 backdrop-blur-md border-l border-slate-900 light-theme:border-slate-200 shadow-2xl flex flex-col animate-fade-in">
      {/* Pane Header */}
      <div className="p-4 border-b border-slate-900 light-theme:border-slate-200 flex justify-between items-center bg-slate-950 light-theme:bg-slate-50">
        <div className="flex items-center gap-2 overflow-hidden mr-4 flex-1">
          <FileText className="w-5 h-5 text-primary flex-shrink-0" />
          <h3 className="font-bold text-slate-100 light-theme:text-slate-800 truncate" title={document.name}>
            {document.name}
          </h3>
          <button
            onClick={handleCopyFilename}
            className="p-1 rounded bg-slate-900 light-theme:bg-white border border-slate-850 light-theme:border-slate-200 text-slate-400 hover:text-primary transition-all cursor-pointer flex-shrink-0"
            title="Copy Filename"
          >
            {filenameCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          </button>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-900 light-theme:hover:bg-slate-200 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Pane Workspace */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6 flex flex-col md:grid md:grid-cols-12 md:gap-5 md:space-y-0">
        
        {/* Left Side: Viewer & Actions (Col 7) */}
        <div className="md:col-span-7 flex flex-col gap-4">
          {/* Controls Bar */}
          <div className="flex items-center justify-between p-2 rounded-lg bg-slate-900/60 light-theme:bg-slate-100 border border-slate-900 light-theme:border-slate-200 text-xs">
            <div className="flex items-center gap-1.5">
              <button 
                onClick={handleRotate} 
                className="p-1.5 rounded bg-slate-950 hover:bg-slate-850 light-theme:bg-white text-slate-350 hover:text-primary cursor-pointer flex items-center gap-1"
                title="Rotate 90°"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Rotate</span>
              </button>
              <button 
                onClick={handleZoomOut} 
                className="p-1.5 rounded bg-slate-950 hover:bg-slate-850 light-theme:bg-white text-slate-350 hover:text-primary cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-slate-400 px-1 font-semibold">{Math.round(zoom * 100)}%</span>
              <button 
                onClick={handleZoomIn} 
                className="p-1.5 rounded bg-slate-950 hover:bg-slate-850 light-theme:bg-white text-slate-350 hover:text-primary cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              {!isMockMode && document.status === 'ready' && (
                <a
                  href={`${previewUrl}&download=true`}
                  download={document.name}
                  className="p-1.5 rounded bg-slate-950 hover:bg-slate-850 light-theme:bg-white text-slate-350 hover:text-primary cursor-pointer flex items-center gap-1"
                  title="Download File"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Download</span>
                </a>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Sun className="w-3.5 h-3.5 text-slate-450" />
              <input 
                type="range" 
                min="50" 
                max="150" 
                value={brightness}
                onChange={(e) => setBrightness(parseInt(e.target.value))}
                className="w-16 accent-primary cursor-pointer"
              />
              <span className="text-[10px] text-slate-400 font-semibold">{brightness}%</span>
            </div>
          </div>

          {/* Visual Container */}
          <div className="flex-1 min-h-[300px] md:min-h-[400px] rounded-xl border border-slate-900 light-theme:border-slate-200 bg-slate-950/80 light-theme:bg-slate-50 flex items-center justify-center overflow-hidden relative group">
            {document.status === 'processing' ? (
              <div className="text-center p-4">
                <span className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin block mx-auto mb-3"></span>
                <p className="text-sm font-semibold text-slate-400">Processing Document...</p>
                <p className="text-xs text-slate-500 mt-1">Google Drive & Gemini OCR pipelines active</p>
              </div>
            ) : document.status === 'failed' ? (
              <div className="text-center p-4">
                <X className="w-10 h-10 text-red-500 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-300 light-theme:text-slate-800">Processing Failed</p>
                <p className="text-xs text-slate-500 mt-1">Please re-upload or try again</p>
              </div>
            ) : previewUrl ? (
              <div 
                className="w-full h-full flex items-center justify-center transition-all duration-200"
                style={{ 
                  transform: `scale(${zoom}) rotate(${rotate}deg)`,
                  filter: `brightness(${brightness}%)`
                }}
              >
                {isImage && (
                  <img 
                    src={previewUrl} 
                    alt={document.name}
                    className="max-w-full max-h-full object-contain rounded-lg shadow-md"
                  />
                )}
                {isPdf && !isMockMode && (
                  <iframe 
                    src={`${previewUrl}#toolbar=0`} 
                    className="w-full h-full min-h-[350px] md:min-h-[420px] rounded-lg border-0"
                  />
                )}
                {isPdf && isMockMode && (
                  <div className="text-center p-6 text-slate-400">
                    <FileText className="w-12 h-12 text-primary mx-auto mb-2" />
                    <span className="font-bold block text-slate-200">Mock PDF Document</span>
                    <span className="text-xs block text-slate-500 mt-1">{document.name}</span>
                    <span className="text-[10px] bg-slate-900 border border-slate-800 text-slate-300 rounded px-2 py-0.5 inline-block mt-3">
                      View OCR Text in sidebar
                    </span>
                  </div>
                )}
                {!isImage && !isPdf && (
                  <div className="text-center p-4">
                    <Eye className="w-10 h-10 text-primary mx-auto mb-2" />
                    <p className="text-sm text-slate-200 font-semibold">{document.mime_type}</p>
                    <p className="text-xs text-slate-500 mt-1">Preview not supported natively</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center text-slate-500">
                <p>No preview source available</p>
              </div>
            )}
            
            {/* Direct Open Link */}
            {!isMockMode && document.status === 'ready' && (
              <a
                href={previewUrl}
                target="_blank"
                rel="noreferrer"
                className="absolute bottom-3 right-3 p-2 bg-slate-900/80 hover:bg-slate-950 text-slate-200 rounded-lg border border-slate-800 transition-all opacity-0 group-hover:opacity-100 flex items-center gap-1.5 text-xs font-bold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in Tab</span>
              </a>
            )}
          </div>
        </div>

        {/* Right Side: Metadata Editor & OCR (Col 5) */}
        <div className="md:col-span-5 flex flex-col gap-4 overflow-y-auto md:max-h-[85vh]">
          
          {/* Metadata Section */}
          <div className="p-4 rounded-xl border border-slate-900 light-theme:border-slate-200 bg-slate-900/30 light-theme:bg-slate-50 space-y-4">
            <h4 className="text-xs font-bold text-slate-400 light-theme:text-slate-600 uppercase tracking-wider">
              Document Metadata
            </h4>
            
            {document.status === 'processing' && (
              <div className="p-3 text-[10px] text-cyan-400 bg-cyan-950/25 border border-cyan-800/40 rounded-lg text-center animate-pulse font-medium">
                ⏳ Editing is disabled until AI document ingestion is complete.
              </div>
            )}

            {/* Category selection */}
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-slate-450">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={document.status === 'processing'}
                className="w-full px-3 py-2 rounded-lg glass-input text-xs disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {categories.map((cat) => (
                  <option key={cat.key} value={cat.key} className="bg-slate-950 text-slate-200">
                    {cat.display_name}
                  </option>
                ))}
              </select>
            </div>

            {/* Date Input */}
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-slate-450 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-slate-500" />
                <span>Document Date</span>
              </label>
              <input
                type="date"
                value={docDate}
                onChange={(e) => setDocDate(e.target.value)}
                disabled={document.status === 'processing'}
                className="w-full px-3 py-1.5 rounded-lg glass-input text-xs disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>

            {/* Amount Input */}
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-slate-450 flex items-center gap-1">
                <DollarSign className="w-3 h-3 text-slate-500" />
                <span>Extract Amount</span>
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 19.99"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={document.status === 'processing'}
                className="w-full px-3 py-1.5 rounded-lg glass-input text-xs disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>

            {/* Tags Input & Badges */}
            <div className="space-y-2">
              <label className="block text-[11px] font-semibold text-slate-450 flex items-center gap-1">
                <Tag className="w-3 h-3 text-slate-500" />
                <span>Tags</span>
              </label>
              
              <div className="flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <span 
                    key={t} 
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-primary/10 border border-primary/20 text-[10px] font-bold text-primary"
                  >
                    <span>{t}</span>
                    <button 
                      type="button" 
                      onClick={() => handleRemoveTag(t)}
                      disabled={document.status === 'processing'}
                      className="hover:text-red-400 focus:outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
                {tags.length === 0 && (
                  <span className="text-[10px] text-slate-500 italic">No tags applied</span>
                )}
              </div>

              <form onSubmit={handleAddTag} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Add tag..."
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  disabled={document.status === 'processing'}
                  className="flex-1 px-2.5 py-1 rounded-md glass-input text-[11px] disabled:opacity-50 disabled:cursor-not-allowed"
                />
                <button
                  type="submit"
                  disabled={document.status === 'processing'}
                  className="px-2.5 py-1 bg-slate-850 hover:bg-slate-800 text-[11px] font-bold text-slate-200 rounded-md border border-slate-800 light-theme:border-slate-250 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Add
                </button>
              </form>
            </div>
          </div>
          {/* OCR text display */}
          <div className="flex-1 flex flex-col p-4 rounded-xl border border-slate-900 light-theme:border-slate-200 bg-slate-900/30 light-theme:bg-slate-50 min-h-[180px] max-h-[300px]">
            <div className="flex justify-between items-center mb-2">
              <h4 className="text-xs font-bold text-slate-400 light-theme:text-slate-600 uppercase tracking-wider">
                Extracted OCR Text
              </h4>
              {ocrText && (
                <button
                  onClick={handleCopyText}
                  className="p-1 rounded bg-slate-950 light-theme:bg-white hover:bg-slate-850 text-slate-350 hover:text-primary transition-all flex items-center gap-1.5 text-[10px] font-bold border border-slate-800 light-theme:border-slate-200 cursor-pointer"
                  title="Copy text to clipboard"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              )}
            </div>
 
            {document.status === 'processing' ? (
              <div className="flex-1 overflow-y-auto rounded-lg bg-slate-950/80 light-theme:bg-white border border-slate-950 p-3 text-[11px] font-mono leading-relaxed text-slate-500 italic">
                AI is running OCR text extraction...
              </div>
            ) : (
              <textarea
                value={ocrText}
                onChange={(e) => setOcrText(e.target.value)}
                disabled={document.status === 'processing'}
                placeholder="No text extracted from document."
                className="flex-1 w-full h-full min-h-[120px] max-h-[250px] overflow-y-auto rounded-lg bg-slate-950/80 light-theme:bg-white border border-slate-950 p-3 text-[11px] font-mono leading-relaxed text-slate-350 light-theme:text-slate-700 whitespace-pre-wrap select-text resize-none focus:outline-none focus:ring-1 focus:ring-primary/50"
              />
            )}
          </div>
          {/* Action buttons */}
          <div className="flex gap-3 pt-2">
            <button
              onClick={handleDelete}
              disabled={deleting || saving || document.status === 'processing'}
              className="flex-1 py-2 px-3 border border-red-900/50 hover:bg-red-950/20 text-red-400 rounded-lg text-xs font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete File</span>
            </button>
 
            <button
              onClick={handleSave}
              disabled={saving || deleting || document.status === 'processing'}
              className="flex-1 py-2 px-3 bg-primary text-slate-950 hover:opacity-90 rounded-lg text-xs font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-1.5"
            >
              {saving ? (
                <span className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></span>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>

        </div>

      </div>
    </div>
  );
}
